"""Server-only XP, streak and opt-in league persistence foundation.

No learner route or automatic completion hook is registered. A trusted completion
adapter must verify ownership, completion and canonical reward identity first.
"""

from __future__ import annotations

import hashlib
import json
import re
import secrets
from collections.abc import Callable
from datetime import date, datetime
from uuid import UUID

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from .db import connect
from .engagement_policy import (
    EngagementPolicy,
    activity_day,
    aware_utc,
    streak_summary,
    week_bounds,
    week_start,
)

OPAQUE_KEY = re.compile(r"^[A-Za-z0-9][A-Za-z0-9:._-]{0,199}$")
REASON = re.compile(r"^[a-z][a-z0-9_]{0,79}$")


class EngagementError(Exception):
    def __init__(self, code: str, message: str, status: int = 409):
        super().__init__(message)
        self.code, self.status = code, status


class EngagementRepository:
    def __init__(self, database_url: str, *, clock: Callable[[], datetime] | None = None):
        self.database_url = database_url
        # Test seam only. Production adapters use PostgreSQL's clock, never a request timestamp.
        self.clock = clock

    def _connect(self):
        return connect(
            self.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row
        )

    def _now(self, connection):
        value = (
            self.clock()
            if self.clock
            else connection.execute("select clock_timestamp() as now").fetchone()["now"]
        )
        return aware_utc(value)

    @staticmethod
    def _key(value):
        if not isinstance(value, str) or not OPAQUE_KEY.fullmatch(value):
            raise EngagementError(
                "engagement_invalid_key", "Use an opaque activity identifier.", 422
            )

    @staticmethod
    def _account(connection, learner_id, *, lock=False):
        query = """select accounts.*,policies.payload from engagement_accounts accounts
                   join engagement_policies policies using(policy_key) where student_id=%s"""
        if lock:
            query += " for update of accounts"
        row = connection.execute(query, (UUID(learner_id),)).fetchone()
        if row is None:
            raise EngagementError(
                "engagement_not_registered", "Engagement is not configured for this learner.", 404
            )
        return row, EngagementPolicy.model_validate(row["payload"])

    @staticmethod
    def _eligible(account):
        if not account["eligible"]:
            raise EngagementError(
                "engagement_ineligible", "This account is excluded from XP and leagues.", 403
            )

    def register_policy(self, policy: EngagementPolicy) -> None:
        policy = EngagementPolicy.model_validate(policy.model_dump(mode="json"))
        payload = policy.model_dump(mode="json")
        digest = hashlib.sha256(
            json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()
        ).hexdigest()
        with self._connect() as connection:
            connection.execute(
                """insert into engagement_policies(policy_key,content_sha256,payload)
                values(%s,%s,%s) on conflict do nothing""",
                (policy.policy_key, digest, Jsonb(payload)),
            )
            existing = connection.execute(
                "select content_sha256 from engagement_policies where policy_key=%s",
                (policy.policy_key,),
            ).fetchone()
            if existing["content_sha256"] != digest:
                raise EngagementError(
                    "engagement_policy_conflict",
                    "Create a new policy version instead of editing one.",
                )

    def register_account(self, learner_id: str, policy_key: str) -> None:
        with self._connect() as connection:
            connection.execute(
                """insert into engagement_accounts(student_id,policy_key) values(%s,%s)
                                  on conflict do nothing""",
                (UUID(learner_id), policy_key),
            )
            account, _ = self._account(connection, learner_id, lock=True)
            if account["policy_key"] != policy_key:
                raise EngagementError(
                    "engagement_policy_pinned", "The account's policy and timezone are pinned."
                )

    def set_eligible(self, learner_id: str, eligible: bool) -> None:
        if type(eligible) is not bool:
            raise ValueError("Eligibility must be a boolean")
        with self._connect() as connection:
            self._account(connection, learner_id, lock=True)
            connection.execute(
                "update engagement_accounts set eligible=%s where student_id=%s",
                (eligible, UUID(learner_id)),
            )

    @staticmethod
    def _receipt(row, *, replayed):
        return {
            "event_id": str(row["id"]),
            "kind": row["kind"],
            "points": row["points"],
            "subject": row["subject"],
            "action": row["action"],
            "source_key": row["source_key"],
            "credit_day": row["credit_day"].isoformat(),
            "credit_week": row["credit_week"].isoformat(),
            "credited_at": row["credited_at"].isoformat(),
            "created_at": row["created_at"].isoformat(),
            "reverses_event_id": str(row["reverses_event_id"])
            if row["reverses_event_id"]
            else None,
            "replayed": replayed,
        }

    def award(self, learner_id: str, *, subject: str, action: str, source_key: str) -> dict:
        """Accept only a trusted, persisted completion's stable semantic identity."""
        self._key(source_key)
        with self._connect() as connection:
            return self._award(
                connection, learner_id, subject=subject, action=action, source_key=source_key
            )

    def _award(self, connection, learner_id, *, subject, action, source_key, credited_at=None):
        """Share the delivery transaction; receipt time comes only from persisted server evidence."""
        self._key(source_key)
        account, policy = self._account(connection, learner_id, lock=True)
        self._eligible(account)
        rule = next((r for r in policy.rules if (r.subject, r.action) == (subject, action)), None)
        if rule is None:
            raise EngagementError(
                "engagement_action_ineligible", "This activity has no XP rule.", 422
            )
        existing = connection.execute(
            """select * from engagement_xp_events where student_id=%s
            and subject=%s and action=%s and source_key=%s and kind='award'""",
            (UUID(learner_id), subject, action, source_key),
        ).fetchone()
        if existing:
            return self._receipt(existing, replayed=True)
        now = aware_utc(credited_at) if credited_at is not None else self._now(connection)
        day = activity_day(now, policy.timezone)
        used = connection.execute(
            """select coalesce(sum(points),0) as used from engagement_xp_events
            where student_id=%s and credit_day=%s""",
            (UUID(learner_id), day),
        ).fetchone()["used"]
        points = max(0, min(rule.points, policy.daily_xp_cap - used))
        row = connection.execute(
            """insert into engagement_xp_events(
            student_id,policy_key,kind,subject,action,source_key,points,qualifies_streak,
            credited_at,credit_day,credit_week,created_at)
            values(%s,%s,'award',%s,%s,%s,%s,%s,%s,%s,%s,%s) returning *""",
            (
                UUID(learner_id),
                policy.policy_key,
                subject,
                action,
                source_key,
                points,
                rule.qualifies_streak,
                now,
                day,
                week_start(day),
                self._now(connection),
            ),
        ).fetchone()
        return self._receipt(row, replayed=False)

    def reverse(self, learner_id: str, event_id: str, *, reason_code: str) -> dict:
        """Full, idempotent compensation; historical period totals can be restated."""
        if not isinstance(reason_code, str) or not REASON.fullmatch(reason_code):
            raise EngagementError(
                "engagement_invalid_reason", "Use a safe correction reason code.", 422
            )
        with self._connect() as connection:
            self._account(connection, learner_id, lock=True)
            original = connection.execute(
                """select * from engagement_xp_events
                where id=%s and student_id=%s and kind='award'""",
                (UUID(event_id), UUID(learner_id)),
            ).fetchone()
            if original is None:
                raise EngagementError(
                    "engagement_event_not_found", "The XP award was not found.", 404
                )
            existing = connection.execute(
                "select * from engagement_xp_events where reverses_event_id=%s", (original["id"],)
            ).fetchone()
            if existing:
                if existing["reason_code"] != reason_code:
                    raise EngagementError(
                        "engagement_reversal_conflict",
                        "This award already has a different correction.",
                    )
                return self._receipt(existing, replayed=True)
            row = connection.execute(
                """insert into engagement_xp_events(
                student_id,policy_key,kind,subject,action,source_key,points,qualifies_streak,
                credited_at,credit_day,credit_week,created_at,reverses_event_id,reason_code)
                values(%s,%s,'reversal',%s,%s,%s,%s,false,%s,%s,%s,%s,%s,%s) returning *""",
                (
                    UUID(learner_id),
                    original["policy_key"],
                    original["subject"],
                    original["action"],
                    original["source_key"],
                    -original["points"],
                    original["credited_at"],
                    original["credit_day"],
                    original["credit_week"],
                    self._now(connection),
                    original["id"],
                    reason_code,
                ),
            ).fetchone()
            return self._receipt(row, replayed=False)

    def progress(self, learner_id: str) -> dict:
        with self._connect() as connection:
            _, policy = self._account(connection, learner_id, lock=True)
            return self._progress(connection, learner_id, policy)

    def _progress(self, connection, learner_id, policy):
        now = self._now(connection)
        day = activity_day(now, policy.timezone)
        start = week_start(day)
        totals = connection.execute(
            """select coalesce(sum(points),0) as total,
            coalesce(sum(points) filter(where credit_week=%s),0) as weekly,
            coalesce(sum(points) filter(where credit_day=%s),0) as daily
            from engagement_xp_events where student_id=%s and created_at<=%s""",
            (start, day, UUID(learner_id), now),
        ).fetchone()
        rows = connection.execute(
            """select distinct credit_day from engagement_xp_events awards
            where student_id=%s and kind='award' and qualifies_streak and created_at<=%s
            and not exists(select 1 from engagement_xp_events corrections
                           where corrections.reverses_event_id=awards.id and corrections.created_at<=%s)""",
            (UUID(learner_id), now, now),
        ).fetchall()
        return {
            "policy_key": policy.policy_key,
            "timezone": policy.timezone,
            "server_time": now.isoformat(),
            "day": day.isoformat(),
            "week_start": start.isoformat(),
            "total_xp": totals["total"],
            "week_xp": totals["weekly"],
            "day_xp": totals["daily"],
            "streak": streak_summary({r["credit_day"] for r in rows}, day),
        }

    def create_league(self, league_key: str, *, policy_key: str, title: str) -> None:
        self._key(league_key)
        if (
            len(league_key) > 120
            or not isinstance(title, str)
            or not 1 <= len(title.strip()) <= 200
        ):
            raise ValueError("Invalid league key or title")
        with self._connect() as connection:
            connection.execute(
                """insert into engagement_leagues(league_key,policy_key,title) values(%s,%s,%s)
                on conflict do nothing""",
                (league_key, policy_key, title),
            )
            existing = connection.execute(
                "select * from engagement_leagues where league_key=%s", (league_key,)
            ).fetchone()
            if existing["policy_key"] != policy_key or existing["title"] != title:
                raise EngagementError(
                    "engagement_league_conflict",
                    "This league already has a different configuration.",
                )

    def register_membership(self, learner_id: str, league_key: str) -> None:
        """Trusted cohort assignment only; membership always starts opted out."""
        with self._connect() as connection:
            account, _ = self._account(connection, learner_id, lock=True)
            league = connection.execute(
                "select * from engagement_leagues where league_key=%s", (league_key,)
            ).fetchone()
            if league is None or league["policy_key"] != account["policy_key"]:
                raise EngagementError(
                    "engagement_league_unavailable", "This cohort league is not available.", 404
                )
            connection.execute(
                """insert into engagement_memberships(league_key,student_id,public_alias)
                values(%s,%s,%s) on conflict(league_key,student_id) do nothing""",
                (league_key, UUID(learner_id), "Hornbill " + secrets.token_hex(6).upper()),
            )

    def set_opt_in(self, learner_id: str, league_key: str, opted_in: bool) -> dict:
        if type(opted_in) is not bool:
            raise ValueError("Opt-in must be a boolean")
        with self._connect() as connection:
            account, _ = self._account(connection, learner_id, lock=True)
            if opted_in:
                self._eligible(account)
            row = connection.execute(
                """select members.* from engagement_memberships members
                join engagement_leagues leagues using(league_key)
                where members.league_key=%s and members.student_id=%s and leagues.policy_key=%s""",
                (league_key, UUID(learner_id), account["policy_key"]),
            ).fetchone()
            if row is None:
                raise EngagementError(
                    "engagement_membership_not_found",
                    "No membership was found for this learner.",
                    404,
                )
            since = (
                self._now(connection) if opted_in and not row["opted_in"] else row["ranking_since"]
            )
            connection.execute(
                "update engagement_memberships set opted_in=%s,ranking_since=%s where id=%s",
                (opted_in, since, row["id"]),
            )
        return {
            "league_key": league_key,
            "opted_in": opted_in,
            "public_alias": row["public_alias"] if opted_in else None,
        }

    def leaderboard(self, learner_id: str, league_key: str, *, start: date | None = None) -> dict:
        with self._connect() as connection:
            account, policy = self._account(connection, learner_id, lock=True)
            self._eligible(account)
            member = connection.execute(
                """select members.* from engagement_memberships members
                join engagement_leagues leagues using(league_key)
                where members.league_key=%s and members.student_id=%s and members.opted_in
                  and leagues.policy_key=%s""",
                (league_key, UUID(learner_id), policy.policy_key),
            ).fetchone()
            if member is None:
                raise EngagementError(
                    "engagement_opt_in_required",
                    "Opt in to your assigned cohort league first.",
                    403,
                )
            now = self._now(connection)
            current = week_start(activity_day(now, policy.timezone))
            start = current if start is None else start
            if start > current:
                raise EngagementError(
                    "engagement_future_week", "Future league weeks are unavailable.", 422
                )
            begin, end = week_bounds(start, policy.timezone)
            rows = connection.execute(
                """with scores as (
                select members.id,members.public_alias,coalesce(sum(events.points),0)::integer as xp
                from engagement_memberships members
                join engagement_accounts accounts on accounts.student_id=members.student_id
                left join engagement_xp_events events on events.student_id=members.student_id
                  and events.credited_at >= %s and events.credited_at < %s
                  and events.credited_at >= members.ranking_since and events.created_at <= %s
                where members.league_key=%s and members.opted_in and accounts.eligible
                  and members.ranking_since < %s and accounts.policy_key=%s
                group by members.id,members.public_alias
            ) select id,public_alias,xp,rank() over(order by xp desc) as rank
              from scores order by xp desc,id""",
                (begin, end, now, league_key, end, policy.policy_key),
            ).fetchall()
        return {
            "league_key": league_key,
            "timezone": policy.timezone,
            "week_start": start.isoformat(),
            "starts_at": begin.isoformat(),
            "ends_at": end.isoformat(),
            "entries": [
                {
                    "entry_id": str(r["id"]),
                    "alias": r["public_alias"],
                    "xp": r["xp"],
                    "rank": r["rank"],
                    "is_you": r["id"] == member["id"],
                }
                for r in rows
            ],
        }
