"""Authenticated loopback-only preview of private XP and opt-in standings."""

from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import Field

from ..contracts import ApiModel
from ..dependencies import (
    LearnerDependency,
    LearnerProgressWriteRateLimitDependency,
    PracticeSupportRateLimitDependency,
)
from ..engagement_preview import LEAGUE_KEY, EngagementPreviewRepository
from ..engagement_repository import EngagementError
from ..local_test_database import local_test_database


class TestStreak(ApiModel):
    current_days: int
    longest_days: int
    active_today: bool
    last_activity_day: date | None


class TestLeagueMembership(ApiModel):
    title: str
    assigned: bool
    eligible: bool
    opted_in: bool
    alias: str | None


class TestEngagementProgress(ApiModel):
    test_preview: Literal[True]
    policy_key: str
    timezone: str
    server_time: datetime
    day: date
    week_start: date
    total_xp: int
    week_xp: int
    day_xp: int
    daily_xp_cap: int
    streak: TestStreak
    league: TestLeagueMembership


class TestLeagueOptIn(ApiModel):
    opted_in: bool = Field(strict=True)


class TestLeagueOptInReceipt(TestLeagueOptIn):
    league_key: str
    public_alias: str | None


class TestLeagueEntry(ApiModel):
    entry_id: UUID
    alias: str = Field(pattern=r"^Hornbill [0-9A-F]{12}$")
    xp: int
    rank: int
    is_you: bool


class TestLeagueStandings(ApiModel):
    league_key: str
    timezone: str
    week_start: date
    starts_at: datetime
    ends_at: datetime
    entries: list[TestLeagueEntry]


def preview_gate(request: Request):
    settings = request.app.state.settings
    if not (
        settings.environment == "test"
        and settings.engagement_test_preview_enabled
        and settings.e2e_auth_secret
        and settings.development_learner_id is None
        and local_test_database(settings.database_url)
    ):
        raise HTTPException(
            404,
            detail={
                "code": "engagement_preview_disabled",
                "message": "Engagement test preview is disabled.",
            },
        )


router = APIRouter(
    prefix="/api/v1/test/engagement",
    tags=["engagement-test-preview"],
    dependencies=[Depends(preview_gate)],
)


def repository(request: Request, learner: LearnerDependency):
    if learner.source != "e2e_signed":
        raise HTTPException(
            403,
            detail={
                "code": "engagement_test_identity_required",
                "message": "Sign in with a test learner account.",
            },
        )
    return EngagementPreviewRepository(request.app.state.settings.database_url)


Repository = Annotated[EngagementPreviewRepository, Depends(repository)]


def safe(call):
    try:
        return call()
    except EngagementError as exc:
        raise HTTPException(exc.status, detail={"code": exc.code, "message": str(exc)}) from exc
    except psycopg.Error as exc:
        raise HTTPException(
            503,
            detail={
                "code": "engagement_preview_unavailable",
                "message": "Test engagement storage is temporarily unavailable.",
            },
        ) from exc


@router.get(
    "/progress", response_model=TestEngagementProgress, operation_id="getTestEngagementProgress"
)
def progress(
    learner: LearnerDependency, repo: Repository, _limit: PracticeSupportRateLimitDependency
):
    return safe(lambda: repo.summary(learner.learner_id))


@router.put("/opt-in", response_model=TestLeagueOptInReceipt, operation_id="setTestLeagueOptIn")
def opt_in(
    body: TestLeagueOptIn,
    learner: LearnerDependency,
    repo: Repository,
    _limit: LearnerProgressWriteRateLimitDependency,
):
    return safe(lambda: repo.set_opt_in(learner.learner_id, LEAGUE_KEY, body.opted_in))


@router.get("/standings", response_model=TestLeagueStandings, operation_id="getTestLeagueStandings")
def standings(
    learner: LearnerDependency, repo: Repository, _limit: PracticeSupportRateLimitDependency
):
    return safe(lambda: repo.leaderboard(learner.learner_id, LEAGUE_KEY))
