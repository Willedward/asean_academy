"""Live tutor-lab calls count against the tutor spend caps (security review L5)."""

from __future__ import annotations

import asyncio
import os
from dataclasses import replace
from datetime import UTC, datetime
from uuid import uuid4

import psycopg
import pytest

from learning_api.admin_repository import BetaOperationsError, PostgresBetaOperationsRepository
from learning_api.config import Settings
from learning_api.identity import AuthenticatedLearner
from learning_api.tutor_evaluation_lab import _lab_spend


@pytest.fixture
def lab():
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires a disposable database")
    admin = uuid4()
    with psycopg.connect(url) as connection:
        connection.execute("insert into auth.users(id, email) values (%s, %s)", (admin, f"{admin}@example.test"))
    settings = Settings(environment="test", cors_origins=(), log_level="INFO", database_url=url)
    administrator = AuthenticatedLearner(str(admin), "academic_admin", f"{admin}@example.test")
    yield PostgresBetaOperationsRepository(url), settings, administrator, url
    with psycopg.connect(url) as connection:
        connection.execute("delete from auth.users where id=%s", (admin,))


def _row(url, administrator):
    month = datetime.now(UTC).date().replace(day=1)
    with psycopg.connect(url) as connection:
        return connection.execute(
            "select reserved_cost_micros_sgd, actual_cost_micros_sgd from tutor_usage_monthly "
            "where student_id=%s and usage_month=%s", (administrator.learner_id, month)).fetchone()


def _academy(url):
    month = datetime.now(UTC).date().replace(day=1)
    with psycopg.connect(url) as connection:
        return connection.execute(
            "select coalesce(sum(actual_cost_micros_sgd + reserved_cost_micros_sgd), 0) "
            "from tutor_usage_monthly where usage_month=%s", (month,)).fetchone()[0]


@pytest.mark.postgres
def test_live_lab_calls_are_reserved_then_charged(lab):
    repository, settings, administrator, url = lab

    async def run():
        async with _lab_spend(repository, settings, administrator, "gemini") as spend:
            assert _row(url, administrator) == (settings.tutor_max_turn_cost_micros_sgd, 0)
            spend.actual_micros_sgd = 1234

    asyncio.run(run())
    assert _row(url, administrator) == (0, 1234)


@pytest.mark.postgres
def test_a_failed_lab_call_releases_its_hold(lab):
    repository, settings, administrator, url = lab

    async def run():
        async with _lab_spend(repository, settings, administrator, "gemini"):
            raise RuntimeError("provider down")

    with pytest.raises(RuntimeError):
        asyncio.run(run())
    assert _row(url, administrator) == (0, 0)


@pytest.mark.postgres
def test_synthetic_runs_cost_nothing(lab):
    repository, settings, administrator, url = lab

    async def run():
        async with _lab_spend(repository, settings, administrator, "synthetic"):
            pass

    asyncio.run(run())
    assert _row(url, administrator) is None


@pytest.mark.postgres
def test_lab_refuses_past_the_monthly_and_academy_caps(lab):
    repository, settings, administrator, url = lab

    async def run(limits):
        async with _lab_spend(repository, limits, administrator, "gemini"):
            pass

    monthly = replace(settings, tutor_monthly_cost_limit_micros_sgd=settings.tutor_max_turn_cost_micros_sgd - 1)
    with pytest.raises(BetaOperationsError) as caught:
        asyncio.run(run(monthly))
    assert caught.value.code == "tutor_evaluation_monthly_cap_reached"

    academy = replace(settings, tutor_academy_monthly_cost_limit_micros_sgd=_academy(url)
                      + settings.tutor_max_turn_cost_micros_sgd - 1)
    with pytest.raises(BetaOperationsError) as caught:
        asyncio.run(run(academy))
    assert caught.value.code == "tutor_evaluation_academy_cap_reached"
    assert _row(url, administrator) is None  # A refusal holds nothing.
