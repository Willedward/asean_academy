"""Disposable-database XP, compensation, opt-in league and concurrency checks."""

from __future__ import annotations

import json
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo

from learning_api.engagement_policy import EngagementPolicy
from learning_api.engagement_repository import EngagementError, EngagementRepository

ROOT = Path(__file__).resolve().parents[3]
pytestmark = pytest.mark.postgres


def source():
    return {
        "policy_key": "test-engagement-v1",
        "timezone": "Asia/Jakarta",
        "daily_xp_cap": 25,
        "time_assignment": "server_receipt",
        "week_boundary": "monday_0000",
        "rules": [
            {
                "subject": "maths",
                "action": "practice_completed",
                "points": 10,
                "qualifies_streak": True,
            },
            {
                "subject": "english",
                "action": "lesson_completed",
                "points": 5,
                "qualifies_streak": True,
            },
        ],
    }


@pytest.fixture
def context():
    parent = os.getenv("TEST_DATABASE_URL")
    if not parent:
        pytest.skip("Requires disposable PostgreSQL with CREATE DATABASE permission")
    name = "engagement_test_" + uuid4().hex
    target = make_conninfo(parent, dbname=name)
    with psycopg.connect(parent, autocommit=True) as admin:
        admin.execute(sql.SQL("create database {}").format(sql.Identifier(name)))
    try:
        helper = (
            (ROOT / "scripts/validate_migrations.sh")
            .read_text()
            .split("<<'SQL'\n", 1)[1]
            .split("\nSQL", 1)[0]
        )
        learners = [str(uuid4()) for _ in range(3)]
        with psycopg.connect(target, autocommit=True) as connection:
            connection.execute(helper)
            connection.execute(
                (ROOT / "supabase/migrations/202611170056_engagement_foundation.sql").read_text()
            )
            for learner in learners:
                connection.execute(
                    "insert into auth.users(id,email) values(%s,%s)",
                    (learner, "private@example.invalid"),
                )
        clock = [datetime(2026, 11, 17, 5, tzinfo=UTC)]
        repository = EngagementRepository(target, clock=lambda: clock[0])
        policy = EngagementPolicy.model_validate(source())
        repository.register_policy(policy)
        repository.create_league(
            "test-cohort", policy_key=policy.policy_key, title="Synthetic cohort"
        )
        for learner in learners:
            repository.register_account(learner, policy.policy_key)
            repository.register_membership(learner, "test-cohort")
        yield target, learners, clock, repository
    finally:
        with psycopg.connect(parent, autocommit=True) as admin:
            admin.execute(sql.SQL("drop database {} with (force)").format(sql.Identifier(name)))


def award(repository, learner, key):
    return repository.award(learner, subject="maths", action="practice_completed", source_key=key)


def test_replay_cap_and_concurrent_awards_cannot_multiply_xp(context):
    _, learners, _, repository = context
    learner = learners[0]
    first = award(repository, learner, "practice:first-completion")
    replay = award(repository, learner, "practice:first-completion")
    assert first["event_id"] == replay["event_id"] and replay["replayed"]
    with ThreadPoolExecutor(max_workers=4) as executor:
        receipts = list(
            executor.map(lambda n: award(repository, learner, f"practice:{n}"), range(4))
        )
    assert sorted(r["points"] for r in receipts) == [0, 0, 5, 10]
    progress = repository.progress(learner)
    assert progress["day_xp"] == progress["total_xp"] == 25
    assert progress["streak"]["current_days"] == 1
    # A fresh repository/process still sees the same ledger and replay identity.
    url = context[0]
    restarted = EngagementRepository(url, clock=lambda: context[2][0])
    assert award(restarted, learner, "practice:first-completion")["event_id"] == first["event_id"]
    assert restarted.progress(learner)["total_xp"] == 25


def test_concurrent_duplicate_source_writes_one_event(context):
    url, learners, _, repository = context
    with ThreadPoolExecutor(max_workers=4) as executor:
        receipts = list(
            executor.map(lambda _: award(repository, learners[0], "same-source"), range(4))
        )
    assert len({r["event_id"] for r in receipts}) == 1
    with psycopg.connect(url) as connection:
        assert connection.execute("select count(*) from engagement_xp_events").fetchone()[0] == 1


def test_reversal_is_idempotent_owned_and_restates_xp_and_streak(context):
    url, learners, clock, repository = context
    first = award(repository, learners[0], "first")
    with pytest.raises(EngagementError) as missing:
        repository.reverse(learners[1], first["event_id"], reason_code="invalid_completion")
    assert missing.value.status == 404
    clock[0] += timedelta(days=8)
    correction = repository.reverse(
        learners[0], first["event_id"], reason_code="invalid_completion"
    )
    assert correction["points"] == -10
    assert correction["credit_week"] == first["credit_week"]
    assert correction["created_at"] != first["created_at"]
    assert repository.reverse(learners[0], first["event_id"], reason_code="invalid_completion")[
        "replayed"
    ]
    with pytest.raises(EngagementError, match="different correction"):
        repository.reverse(learners[0], first["event_id"], reason_code="another_reason")
    progress = repository.progress(learners[0])
    assert progress["total_xp"] == 0
    assert progress["streak"]["longest_days"] == 0
    # Replaying the source cannot undo the correction or award it again.
    award(repository, learners[0], "first")
    assert repository.progress(learners[0])["total_xp"] == 0
    with psycopg.connect(url, autocommit=True) as connection:
        with pytest.raises(psycopg.Error, match="append-only"):
            connection.execute(
                "update engagement_xp_events set points=100 where id=%s", (first["event_id"],)
            )
        with pytest.raises(psycopg.Error, match="append-only"):
            connection.execute("delete from engagement_xp_events where id=%s", (first["event_id"],))


def test_streak_midnight_gaps_and_late_receipts_use_fixed_policy_calendar(context):
    _, learners, clock, repository = context
    learner = learners[0]
    clock[0] = datetime(2026, 11, 17, 16, 59, 59, tzinfo=UTC)
    award(repository, learner, "one")
    clock[0] += timedelta(seconds=1)
    award(repository, learner, "two")
    assert repository.progress(learner)["streak"]["current_days"] == 2
    clock[0] += timedelta(days=1)
    assert repository.progress(learner)["streak"]["current_days"] == 2
    clock[0] += timedelta(days=1)
    assert repository.progress(learner)["streak"]["current_days"] == 0
    late = award(repository, learner, "delayed-completion")
    assert late["credit_day"] == "2026-11-20"
    assert repository.progress(learner)["streak"]["current_days"] == 1


def test_policy_and_timezone_cannot_change_under_existing_account(context):
    url, learners, _, repository = context
    changed = source()
    changed["timezone"] = "Asia/Singapore"
    with pytest.raises(EngagementError, match="new policy version"):
        repository.register_policy(EngagementPolicy.model_validate(changed))
    changed["policy_key"] = "test-engagement-v2"
    repository.register_policy(EngagementPolicy.model_validate(changed))
    with pytest.raises(EngagementError, match="pinned"):
        repository.register_account(learners[0], changed["policy_key"])
    with psycopg.connect(url, autocommit=True) as connection:
        with pytest.raises(psycopg.Error, match="pinned"):
            connection.execute(
                "update engagement_accounts set policy_key=%s where student_id=%s",
                (changed["policy_key"], learners[0]),
            )


def test_league_requires_opt_in_and_exposes_only_pseudonyms(context):
    _, learners, _, repository = context
    with pytest.raises(EngagementError, match="Opt in"):
        repository.leaderboard(learners[0], "test-cohort")
    for learner in learners[:2]:
        repository.set_opt_in(learner, "test-cohort", True)
        award(repository, learner, "one")
    board = repository.leaderboard(learners[0], "test-cohort")
    assert len(board["entries"]) == 2
    assert all(entry["rank"] == 1 for entry in board["entries"])
    assert sum(entry["is_you"] for entry in board["entries"]) == 1
    assert board == repository.leaderboard(learners[0], "test-cohort")
    assert all(entry["alias"].startswith("Hornbill ") for entry in board["entries"])
    encoded = json.dumps(board)
    assert all(learner not in encoded for learner in learners)
    assert "private@example.invalid" not in encoded
    repository.set_opt_in(learners[1], "test-cohort", False)
    assert len(repository.leaderboard(learners[0], "test-cohort")["entries"]) == 1
    assert repository.progress(learners[1])["total_xp"] == 10


def test_weekly_reset_and_membership_do_not_backfill_unconsented_periods(context):
    _, learners, clock, repository = context
    a, b, _ = learners
    clock[0] = datetime(2026, 11, 22, 16, 59, 59, tzinfo=UTC)
    repository.set_opt_in(a, "test-cohort", True)
    award(repository, a, "sunday")
    award(repository, b, "private-sunday")
    clock[0] += timedelta(seconds=1)
    repository.set_opt_in(b, "test-cohort", True)
    board = repository.leaderboard(a, "test-cohort")
    assert board["week_start"] == "2026-11-23"
    assert all(entry["xp"] == 0 for entry in board["entries"])
    prior = repository.leaderboard(a, "test-cohort", start=date(2026, 11, 16))
    assert len(prior["entries"]) == 1 and prior["entries"][0]["xp"] == 10
    # A delayed delivery is credited on Monday; no old week mutation/backfill.
    award(repository, a, "late-delivery")
    assert repository.leaderboard(a, "test-cohort")["entries"][0]["xp"] == 10
    assert repository.leaderboard(a, "test-cohort", start=date(2026, 11, 16)) == prior
    assert repository.progress(a)["total_xp"] == 20


def test_opt_out_exclusion_and_cohort_isolation_remove_public_rows(context):
    _, learners, _, repository = context
    a, b, c = learners
    repository.create_league(
        "other-cohort", policy_key=source()["policy_key"], title="Other cohort"
    )
    repository.register_membership(c, "other-cohort")
    for learner in (a, b):
        repository.set_opt_in(learner, "test-cohort", True)
        award(repository, learner, "one")
    repository.set_opt_in(c, "other-cohort", True)
    assert len(repository.leaderboard(c, "other-cohort")["entries"]) == 1
    repository.set_eligible(b, False)
    assert len(repository.leaderboard(a, "test-cohort")["entries"]) == 1
    with pytest.raises(EngagementError, match="excluded"):
        award(repository, b, "two")
    assert repository.progress(b)["total_xp"] == 10
    repository.set_opt_in(b, "test-cohort", False)


def test_rejoining_starts_a_new_public_window_and_preserves_private_totals(context):
    _, learners, clock, repository = context
    a, b, _ = learners
    for learner in (a, b):
        repository.set_opt_in(learner, "test-cohort", True)
    award(repository, b, "before-opt-out")
    repository.set_opt_in(b, "test-cohort", False)
    clock[0] += timedelta(seconds=1)
    award(repository, b, "while-private")
    clock[0] += timedelta(seconds=1)
    repository.set_opt_in(b, "test-cohort", True)
    board = repository.leaderboard(a, "test-cohort")
    assert all(entry["xp"] == 0 for entry in board["entries"])
    assert repository.progress(b)["total_xp"] == 20
    award(repository, b, "after-rejoin")
    assert repository.leaderboard(a, "test-cohort")["entries"][0]["xp"] == 5


def test_concurrent_compensation_is_single_and_restates_original_week(context):
    url, learners, clock, repository = context
    learner = learners[0]
    repository.set_opt_in(learner, "test-cohort", True)
    first = award(repository, learner, "one")
    prior_start = date.fromisoformat(first["credit_week"])
    clock[0] += timedelta(days=8)
    with ThreadPoolExecutor(max_workers=2) as executor:
        results = list(
            executor.map(
                lambda _: repository.reverse(
                    learner, first["event_id"], reason_code="invalid_completion"
                ),
                range(2),
            )
        )
    assert results[0]["event_id"] == results[1]["event_id"]
    assert (
        repository.leaderboard(learner, "test-cohort", start=prior_start)["entries"][0]["xp"] == 0
    )
    assert repository.progress(learner)["total_xp"] == 0
    with psycopg.connect(url) as connection:
        assert connection.execute("select count(*) from engagement_xp_events").fetchone()[0] == 2


def test_table_permissions_and_account_erasure_cover_compensated_events(context):
    url, learners, _, repository = context
    learner = learners[0]
    first = award(repository, learner, "one")
    repository.reverse(learner, first["event_id"], reason_code="invalid_completion")
    with psycopg.connect(url, autocommit=True) as connection:
        for table in (
            "engagement_policies",
            "engagement_accounts",
            "engagement_xp_events",
            "engagement_leagues",
            "engagement_memberships",
        ):
            assert connection.execute(
                "select relrowsecurity from pg_class where relname=%s", (table,)
            ).fetchone()[0]
            for role in ("anon", "authenticated"):
                assert not connection.execute(
                    "select has_table_privilege(%s,%s,'SELECT')", (role, table)
                ).fetchone()[0]
        connection.execute("delete from auth.users where id=%s", (learner,))
        assert connection.execute("select count(*) from engagement_xp_events").fetchone()[0] == 0
        assert (
            connection.execute(
                "select count(*) from engagement_memberships where student_id=%s", (learner,)
            ).fetchone()[0]
            == 0
        )
        assert (
            connection.execute(
                "select count(*) from engagement_accounts where student_id=%s", (learner,)
            ).fetchone()[0]
            == 0
        )
