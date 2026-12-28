"""The real league for enrolled learners, opened by the staff switch (or ASEAN_ACADEMY_LEAGUE_ENABLED until set).

It uses the engagement foundation unchanged: an append-only XP ledger fed only by verified completions of published
content, one cohort league per policy, opt-in standings under made-up names, and private progress that stays when a
learner leaves. Points are delivered when a learner opens the league, so no background worker is needed.
"""

from __future__ import annotations

import logging
from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Request
from psycopg.types.json import Jsonb
from pydantic import Field

from .admin_repository import audit_event_type_exists
from .contracts import ApiModel
from .conventions import current_request_id
from .db import connect
from .dependencies import (
    AcademicAdminLearnerDependency,
    AdminLearnerDependency,
    AdminWriteRateLimitDependency,
    EnrolledLearnerDependency,
    LearnerPageReadRateLimitDependency,
    LearnerProgressWriteRateLimitDependency,
)
from .engagement_delivery import EngagementDeliveryRepository
from .engagement_policy import EngagementPolicy, XpRule
from .engagement_repository import EngagementError

LOGGER = logging.getLogger("learning_api.league")
LEAGUE_KEY = "nextscholar-beta-league"
LEAGUE_TITLE = "NextScholar league"


def league_policy(timezone: str) -> EngagementPolicy:
    """Proposed rules, the same as the tested synthetic ones, until William approves the final rules.
    A changed rule needs a new policy key: accounts stay pinned to the policy they started on."""
    return EngagementPolicy(
        policy_key="nextscholar-league-v1",
        timezone=timezone,
        daily_xp_cap=50,
        time_assignment="server_receipt",
        week_boundary="monday_0000",
        rules=[
            XpRule(subject="maths", action="practice_completed", points=10, qualifies_streak=True),
            XpRule(subject="maths", action="checkpoint_passed", points=15, qualifies_streak=True),
            XpRule(subject="english", action="practice_completed", points=5, qualifies_streak=True),
            XpRule(subject="english", action="checkpoint_passed", points=10, qualifies_streak=True),
        ],
    )


class LeagueStreak(ApiModel):
    current_days: int
    longest_days: int
    active_today: bool
    last_activity_day: date | None


class LeagueMembership(ApiModel):
    title: str
    assigned: bool
    eligible: bool
    opted_in: bool
    alias: str | None


class LeagueProgress(ApiModel):
    policy_key: str
    timezone: str
    server_time: datetime
    day: date
    week_start: date
    total_xp: int
    week_xp: int
    day_xp: int
    daily_xp_cap: int
    streak: LeagueStreak
    league: LeagueMembership


class LeagueOptIn(ApiModel):
    opted_in: bool = Field(strict=True)


class LeagueOptInReceipt(LeagueOptIn):
    league_key: str
    public_alias: str | None


class LeagueEntry(ApiModel):
    entry_id: UUID
    alias: str = Field(pattern=r"^Hornbill [0-9A-F]{12}$")
    xp: int
    rank: int
    is_you: bool


class LeagueTable(ApiModel):
    league_key: str
    timezone: str
    week_start: date
    starts_at: datetime
    ends_at: datetime
    entries: list[LeagueEntry]


class LeagueRepository(EngagementDeliveryRepository):
    def __init__(self, database_url: str, catalogue, timezone: str):
        super().__init__(database_url, catalogue)
        self.policy = league_policy(timezone)

    def join(self, learner_id: str) -> None:
        """First visit: the account, an opted-out membership and delivery from now on. Earlier activity earns nothing."""
        self.register_policy(self.policy)
        self.create_league(LEAGUE_KEY, policy_key=self.policy.policy_key, title=LEAGUE_TITLE)
        self.register_account(learner_id, self.policy.policy_key)
        self.register_membership(learner_id, LEAGUE_KEY)
        with self._connect() as connection:
            connection.execute(
                "insert into engagement_delivery_accounts(student_id, enabled) values (%s, true) "
                "on conflict (student_id) do nothing",
                (UUID(learner_id),),
            )

    def deliver(self) -> None:
        """Turn waiting verified completions into points. Bounded, so a request never waits long."""
        self.reconcile(max_jobs=50)
        self.drain(max_jobs=50)

    def summary(self, learner_id: str) -> dict:
        with self._connect() as connection:
            account, policy = self._account(connection, learner_id, lock=True)
            membership = connection.execute(
                "select opted_in, public_alias from engagement_memberships where student_id=%s and league_key=%s",
                (UUID(learner_id), LEAGUE_KEY),
            ).fetchone()
            opted_in = bool(membership and membership["opted_in"])
            return {
                **self._progress(connection, learner_id, policy),
                "daily_xp_cap": policy.daily_xp_cap,
                "league": {
                    "title": LEAGUE_TITLE,
                    "assigned": membership is not None,
                    "eligible": account["eligible"],
                    "opted_in": opted_in,
                    "alias": membership["public_alias"]
                    if opted_in and account["eligible"]
                    else None,
                },
            }


class LeagueSwitch(ApiModel):
    enabled: bool
    source: Literal["staff", "deploy_setting"]
    updated_at: datetime | None = None


class LeagueSwitchUpdate(ApiModel):
    enabled: bool


def read_league_switch(settings) -> LeagueSwitch:
    """The staff switch wins once set; until then the deploy setting decides."""
    if not settings.database_url:
        return LeagueSwitch(enabled=False, source="deploy_setting")
    with connect(settings.database_url) as connection:
        row = connection.execute(
            "select enabled, updated_at from feature_switches where switch_key = 'league'"
        ).fetchone()
    if row is None:
        return LeagueSwitch(enabled=settings.league_enabled, source="deploy_setting")
    return LeagueSwitch(enabled=row[0], source="staff", updated_at=row[1])


def _audit_switch(connection, administrator_id, request_id: str, change: dict) -> None:
    if audit_event_type_exists(connection, "league_switch_changed"):
        connection.execute(
            """insert into beta_audit_events (event_type, actor_user_id, request_id, metadata)
               values ('league_switch_changed', %s, %s, %s)""",
            (administrator_id, request_id, Jsonb(change)),
        )


def write_league_switch(settings, enabled: bool | None, administrator_id: UUID, request_id: str) -> LeagueSwitch:
    """Open or close the league. None hands the decision back to the deploy setting."""
    with connect(settings.database_url) as connection:
        if enabled is None:
            connection.execute("delete from feature_switches where switch_key = 'league'")
        else:
            connection.execute(
                """insert into feature_switches (switch_key, enabled, updated_by) values ('league', %s, %s)
                   on conflict (switch_key) do update
                   set enabled = excluded.enabled, updated_by = excluded.updated_by, updated_at = clock_timestamp()""",
                (enabled, administrator_id),
            )
        _audit_switch(connection, administrator_id, request_id,
                      {"switch": "league", "enabled": enabled, "source": "deploy_setting" if enabled is None else "staff"})
    return read_league_switch(settings)


def league_gate(request: Request) -> None:
    settings = request.app.state.settings
    try:
        enabled = read_league_switch(settings).enabled
    except psycopg.Error:
        enabled = False
    if not enabled:
        raise HTTPException(
            404, detail={"code": "league_disabled", "message": "The league is not open yet."}
        )


router = APIRouter(prefix="/api/v1/league", tags=["league"], dependencies=[Depends(league_gate)])
admin_router = APIRouter(prefix="/api/v1/admin/league-switch", tags=["admin"])


def _admin_safe(call):
    try:
        return call()
    except psycopg.Error as exc:
        raise HTTPException(
            503,
            detail={
                "code": "league_switch_unavailable",
                "message": "The switch is unavailable. Try again soon.",
            },
        ) from exc


@admin_router.get(
    "",
    response_model=LeagueSwitch,
    operation_id="getLeagueSwitch",
    summary="Whether the league is open to students",
)
def get_switch(request: Request, administrator: AdminLearnerDependency):
    del administrator
    return _admin_safe(lambda: read_league_switch(request.app.state.settings))


@admin_router.put(
    "",
    response_model=LeagueSwitch,
    operation_id="setLeagueSwitch",
    summary="Open or close the league for students, without a redeploy",
)
def set_switch(
    body: LeagueSwitchUpdate,
    request: Request,
    # A founder decision: academic admins only (security review L6).
    administrator: AcademicAdminLearnerDependency,
    _limit: AdminWriteRateLimitDependency,
):
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(
            503,
            detail={"code": "league_switch_unavailable", "message": "No database is configured."},
        )
    result = _admin_safe(
        lambda: write_league_switch(
            settings, body.enabled, administrator.learner_id, current_request_id(request)
        )
    )
    LOGGER.info("league_switch_changed", extra={"enabled": body.enabled})
    return result


@admin_router.delete(
    "",
    response_model=LeagueSwitch,
    operation_id="resetLeagueSwitch",
    summary="Stop using the staff switch, so the deploy setting decides again",
)
def reset_switch(
    request: Request,
    # A founder decision: academic admins only (security review L6).
    administrator: AcademicAdminLearnerDependency,
    _limit: AdminWriteRateLimitDependency,
):
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(
            503,
            detail={"code": "league_switch_unavailable", "message": "No database is configured."},
        )
    result = _admin_safe(
        lambda: write_league_switch(settings, None, administrator.learner_id, current_request_id(request))
    )
    LOGGER.info("league_switch_reset")
    return result


def repository(request: Request, learner: EnrolledLearnerDependency) -> LeagueRepository:
    settings = request.app.state.settings
    repo = LeagueRepository(
        settings.database_url, request.app.state.course_catalogue, settings.learner_timezone
    )
    return _safe(lambda: (repo.join(learner.learner_id), repo.deliver(), repo)[-1])


Repository = Annotated[LeagueRepository, Depends(repository)]


def _safe(call):
    try:
        return call()
    except EngagementError as exc:
        raise HTTPException(exc.status, detail={"code": exc.code, "message": str(exc)}) from exc
    except psycopg.Error as exc:
        raise HTTPException(
            503,
            detail={
                "code": "league_unavailable",
                "message": "The league is unavailable. Try again soon.",
            },
        ) from exc


@router.get(
    "/progress",
    response_model=LeagueProgress,
    operation_id="getLeagueProgress",
    summary="The learner's own points, streak and league membership",
)
def progress(
    learner: EnrolledLearnerDependency, repo: Repository, _limit: LearnerPageReadRateLimitDependency
):
    return _safe(lambda: repo.summary(learner.learner_id))


@router.put(
    "/opt-in",
    response_model=LeagueOptInReceipt,
    operation_id="setLeagueOptIn",
    summary="Join or leave the league table; private points stay either way",
)
def opt_in(
    body: LeagueOptIn,
    learner: EnrolledLearnerDependency,
    repo: Repository,
    _limit: LearnerProgressWriteRateLimitDependency,
):
    return _safe(lambda: repo.set_opt_in(learner.learner_id, LEAGUE_KEY, body.opted_in))


@router.get(
    "/standings",
    response_model=LeagueTable,
    operation_id="getLeagueStandings",
    summary="This week's table, only for learners who joined it",
)
def standings(
    learner: EnrolledLearnerDependency, repo: Repository, _limit: LearnerPageReadRateLimitDependency
):
    return _safe(lambda: repo.leaderboard(learner.learner_id, LEAGUE_KEY))
