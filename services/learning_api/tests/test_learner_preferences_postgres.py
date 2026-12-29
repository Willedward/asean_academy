"""Learner preferences and the server clock on disposable PostgreSQL."""

from __future__ import annotations

from datetime import UTC, date, datetime
from uuid import uuid4

import psycopg
import pytest
from test_two_course_postgres import ROOT, SEC1, _accept, _database_url, _invite, _request

from learning_api.account_deletion_repository import PostgresAccountDeletionRepository
from learning_api.config import Settings
from learning_api.engagement_policy import EngagementPolicy
from learning_api.engagement_repository import EngagementRepository
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.learner_clock import PostgresLearnerClock
from learning_api.learner_preferences_repository import PostgresLearnerPreferencesRepository
from learning_api.main import create_app

pytestmark = pytest.mark.postgres
SECRET = "learner-preferences-test-secret-32-characters"


def _application(database_url: str, learners: dict[str, tuple[str, str]], *, limits=False):
    """Rate limits are off by default: they are stored in the shared test database."""

    return create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=ROOT,
            allow_draft_content=True,
            development_learner_id=None,
            database_url=database_url,
            rate_limits_enabled=limits,
            abuse_hash_secret="learner-preferences-" + uuid4().hex,
        ),
        token_verifier=StaticTokenVerifier(
            {
                token: AuthenticatedLearner(learner_id, "authenticated", email)
                for token, (learner_id, email) in learners.items()
            }
        ),
    )


def _learners(count: int = 2):
    """Create invited, enrolled learners. Returns the app, ids and bearer tokens."""

    database_url = _database_url()
    people = [(str(uuid4()), f"preferences-{uuid4().hex}@example.test") for _ in range(count)]
    tokens = {f"token-{index}": person for index, person in enumerate(people)}
    with psycopg.connect(database_url, autocommit=True) as connection:
        codes = []
        for learner_id, email in people:
            connection.execute(
                "insert into auth.users (id, email) values (%s, %s)", (learner_id, email)
            )
            codes.append(_invite(connection, email, SEC1))
    app = _application(database_url, tokens)
    accepted = [_accept(app, token, code) for token, code in zip(tokens, codes, strict=True)]
    return database_url, app, [person[0] for person in people], list(tokens), accepted


def _row(database_url: str, learner_id: str):
    with psycopg.connect(database_url) as connection:
        return connection.execute(
            """select hornbill_name, look, focus_outfits, test_month, league_nickname_key,
                      avatar_key from learner_preferences where student_id = %s""",
            (learner_id,),
        ).fetchone()


def _patch(app, token: str, body: dict):
    return _request(app, "PATCH", "/api/v1/me/preferences", token, json=body)


def test_me_and_onboarding_return_default_preferences_and_the_database_clock():
    _, app, _, (token, _), (accepted, _) = _learners()

    me = _request(app, "GET", "/api/v1/me", token)

    assert me.status_code == 200, me.text
    for payload in (accepted, me.json()):
        assert payload["preferences"] == {
            "hornbill_name": None,
            "look": None,
            "focus_outfits": None,
            "test_month": None,
            "league_nickname_key": None,
            "league_nickname": None,
            "avatar_key": None,
            "study_days": None,
            "study_mix": None,
            "updated_at": None,
        }
        clock = payload["clock"]
        assert clock["timezone"] == "Asia/Jakarta"
        assert clock["policy_key"] is None
        assert date.fromisoformat(clock["week_start"]).weekday() == 0
        server_time = datetime.fromisoformat(clock["server_time"])
        assert abs((datetime.now(UTC) - server_time).total_seconds()) < 60
    home = _request(app, "GET", "/api/v1/learning-home", token)
    assert home.status_code == 200, home.text
    assert home.json()["clock"]["local_date"] == me.json()["clock"]["local_date"]


def test_learner_saves_validated_preferences_and_partial_updates_keep_other_fields():
    database_url, app, (learner_id, _), (token, _), _ = _learners()
    clock = PostgresLearnerClock(database_url).clock(learner_id)
    this_month = clock["local_date"].strftime("%Y-%m")

    saved = _patch(
        app,
        token,
        {
            "hornbill_name": "  Enggi   Biru ",
            "look": "focus",
            "focus_outfits": True,
            "test_month": this_month,
            "league_nickname_key": "swift-hornbill-27",
            "avatar_key": "turtle",
        },
    )

    assert saved.status_code == 200, saved.text
    body = saved.json()
    assert body["hornbill_name"] == "Enggi Biru"
    assert body["league_nickname"] == "Swift Hornbill 27"
    assert body["updated_at"] is not None
    assert _row(database_url, learner_id) == (
        "Enggi Biru", "focus", True, this_month, "swift-hornbill-27", "turtle",
    )

    partial = _patch(app, token, {"look": None, "test_month": "unsure"})
    assert partial.status_code == 200, partial.text
    assert _row(database_url, learner_id) == (
        "Enggi Biru", None, True, "unsure", "swift-hornbill-27", "turtle",
    )
    me = _request(app, "GET", "/api/v1/me", token).json()
    assert me["preferences"] == partial.json()
    assert me["preferences"]["hornbill_name"] == "Enggi Biru"


@pytest.mark.parametrize(
    ("body", "code"),
    [
        ({"hornbill_name": "Enggi 2"}, "hornbill_name_invalid"),
        ({"hornbill_name": "A" * 25}, "hornbill_name_invalid"),
        ({"hornbill_name": "Bangsat"}, "hornbill_name_not_allowed"),
        ({"look": "dark"}, "look_invalid"),
        ({"test_month": "2020-01"}, "test_month_out_of_range"),
        ({"test_month": "April 2027"}, "test_month_invalid"),
        ({"league_nickname_key": "rude-hornbill-27"}, "league_nickname_not_allowed"),
        ({"avatar_key": "dragon"}, "avatar_not_allowed"),
        ({}, "preferences_empty"),
    ],
)
def test_invalid_values_are_rejected_and_nothing_is_stored(body, code):
    database_url, app, (learner_id, _), (token, _), _ = _learners()

    response = _patch(app, token, body)

    assert response.status_code == 422, response.text
    assert response.json()["error"]["code"] == code
    assert _row(database_url, learner_id) is None


def test_malformed_requests_fail_contract_validation():
    database_url, app, (learner_id, _), (token, _), _ = _learners()

    for body in ({"focus_outfits": "yes"}, {"role": "academic_admin"}, {"student_id": str(uuid4())}):
        response = _patch(app, token, body)
        assert response.status_code == 422, response.text
    assert _row(database_url, learner_id) is None


def test_another_learner_cannot_read_or_change_these_preferences():
    database_url, app, (owner, other), (owner_token, other_token), _ = _learners()
    assert _patch(app, owner_token, {"hornbill_name": "Enggi", "look": "focus"}).status_code == 200

    # There is no learner id in any route: the token alone selects the row.
    other_me = _request(app, "GET", "/api/v1/me", other_token).json()
    assert other_me["preferences"]["hornbill_name"] is None
    assert other_me["profile"]["learner_id"] == other
    forged = _patch(app, other_token, {"hornbill_name": "Paruh", "student_id": owner})
    assert forged.status_code == 422
    changed = _patch(app, other_token, {"hornbill_name": "Paruh"})
    assert changed.status_code == 200, changed.text

    assert _row(database_url, owner)[:2] == ("Enggi", "focus")
    assert _row(database_url, other)[:2] == ("Paruh", None)
    assert _request(app, "GET", "/api/v1/me", owner_token).json()["preferences"][
        "hornbill_name"
    ] == "Enggi"


def test_signed_in_account_without_an_enrolment_cannot_save_preferences():
    database_url = _database_url()
    stranger = str(uuid4())
    with psycopg.connect(database_url, autocommit=True) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s)",
            (stranger, f"{stranger}@example.test"),
        )
    app = _application(database_url, {"token": (stranger, f"{stranger}@example.test")})

    response = _patch(app, "token", {"hornbill_name": "Enggi"})

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "onboarding_required"
    assert _row(database_url, stranger) is None


def test_browser_roles_have_no_access_and_the_database_checks_are_the_last_line():
    database_url, _, (learner_id, _), _, _ = _learners()
    with psycopg.connect(database_url) as connection:
        assert connection.execute(
            "select relrowsecurity from pg_class where oid = 'learner_preferences'::regclass"
        ).fetchone() == (True,)
        for role in ("anon", "authenticated"):
            for privilege in ("select", "insert", "update", "delete"):
                assert connection.execute(
                    "select has_table_privilege(%s, 'learner_preferences', %s)", (role, privilege)
                ).fetchone() == (False,), (role, privilege)
        for column, value in (
            ("hornbill_name", "Enggi 2"),
            ("look", "dark"),
            ("test_month", "2027-13"),
            ("league_nickname_key", "Swift Hornbill 27"),
            ("avatar_key", "Bird!"),
        ):
            with pytest.raises(psycopg.errors.CheckViolation):
                with connection.transaction():
                    connection.execute(
                        psycopg.sql.SQL(
                            "insert into learner_preferences (student_id, {}) values (%s, %s)"
                        ).format(psycopg.sql.Identifier(column)),
                        (learner_id, value),
                    )


def test_an_engagement_account_pins_the_clock_to_its_policy_timezone():
    database_url, app, (learner_id, _), (token, _), _ = _learners()
    policy_key = "clock-" + uuid4().hex
    engagement = EngagementRepository(database_url)
    engagement.register_policy(
        EngagementPolicy.model_validate(
            {
                "policy_key": policy_key,
                "timezone": "Asia/Jayapura",
                "daily_xp_cap": 100,
                "time_assignment": "server_receipt",
                "week_boundary": "monday_0000",
                "rules": [
                    {
                        "subject": "maths",
                        "action": "practice_completed",
                        "points": 10,
                        "qualifies_streak": True,
                    }
                ],
            }
        )
    )
    engagement.register_account(learner_id, policy_key)

    clock = _request(app, "GET", "/api/v1/me", token).json()["clock"]
    home = _request(app, "GET", "/api/v1/learning-home", token).json()["clock"]

    assert (clock["timezone"], clock["policy_key"]) == ("Asia/Jayapura", policy_key)
    assert (home["timezone"], home["policy_key"]) == ("Asia/Jayapura", policy_key)


def test_account_deletion_counts_and_removes_the_preferences_row():
    database_url, _, (learner_id,), _, _ = _learners(1)
    administrator = str(uuid4())
    with psycopg.connect(database_url, autocommit=True) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s)",
            (administrator, f"{administrator}@example.test"),
        )
        connection.execute(
            "insert into profiles (id, email, display_name, role) values (%s, %s, %s, %s)",
            (administrator, f"{administrator}@example.test", "Admin", "academic_admin"),
        )
    PostgresLearnerPreferencesRepository(database_url).update(
        learner_id, {"hornbill_name": "Enggi"}
    )
    repository = PostgresAccountDeletionRepository(database_url, SECRET)

    preview = repository.preview(learner_id)
    assert preview["counts"]["learner_preferences"] == 1
    result = repository.execute(
        AuthenticatedLearner(administrator, "academic_admin"),
        learner_id,
        preview_token=preview["preview_token"],
        confirmation_email=preview["email"],
        reason="Synthetic preferences erasure check.",
        request_id="preferences-erasure-" + learner_id,
    )

    assert result["deleted"]
    assert _row(database_url, learner_id) is None


def test_preference_writes_are_rate_limited_per_learner():
    database_url, _, (learner_id,), (token,), _ = _learners(1)
    with psycopg.connect(database_url) as connection:
        email = connection.execute(
            "select email from profiles where id = %s", (learner_id,)
        ).fetchone()[0]
    # A fresh hash secret gives this app its own rate-limit subjects in the shared database.
    limited = _application(database_url, {token: (learner_id, email)}, limits=True)

    statuses = [
        _patch(limited, token, {"focus_outfits": bool(index % 2)}).status_code
        for index in range(31)
    ]

    assert statuses[:30] == [200] * 30
    assert statuses[30] == 429


def test_the_study_plan_is_saved_on_the_account():
    database_url, app, (learner_id, _), (token, _), _ = _learners()
    week = [True, False, True, False, True, False, True]
    saved = _patch(app, token, {"study_days": week, "study_mix": "english"})
    assert saved.status_code == 200, saved.text
    assert saved.json()["study_days"] == week and saved.json()["study_mix"] == "english"
    refused = _patch(app, token, {"study_days": [True, False, False, False, False, False, False]})
    assert refused.status_code == 422 and refused.json()["error"]["code"] == "study_days_too_few"
    kept = _patch(app, token, {"look": "focus"}).json()
    assert kept["study_days"] == week and kept["study_mix"] == "english"
