"""The real league: joining, points from a verified completion, opt-in standings and the switch."""

from __future__ import annotations

from uuid import uuid4

import psycopg
import pytest
from test_engagement_delivery_postgres import context, maths, source  # noqa: F401 - shared fixtures

from learning_api.league import LEAGUE_KEY, LeagueRepository

pytestmark = pytest.mark.postgres


def _student(url):
    learner = str(uuid4())
    email = f"{learner}@example.invalid"
    with psycopg.connect(url) as connection:
        connection.execute("insert into auth.users(id,email) values(%s,%s)", (learner, email))
        connection.execute("insert into profiles(id,role,email,display_name) values(%s,'student',%s,'League')",
                           (learner, email))
        connection.execute(
            "insert into course_enrolments(student_id,course_id,course_version_id) select %s,c.id,v.id "
            "from courses c join course_versions v on v.course_id=c.id where c.course_key='g3-sec1-math' "
            "and v.is_current",
            (learner,),
        )
    return learner


def test_a_completed_lesson_earns_points_and_only_joined_learners_are_ranked(context):  # noqa: F811
    url, _people, _ledger, _delivery, catalogue = context
    league = LeagueRepository(url, catalogue, "Asia/Jakarta")
    first, second = _student(url), _student(url)
    for learner in (first, second):
        league.join(learner)
        league.join(learner)  # Joining twice changes nothing.
    summary = league.summary(first)
    assert summary["league"] == {"title": "NextScholar league", "assigned": True, "eligible": True,
                                 "opted_in": False, "alias": None}
    assert summary["total_xp"] == 0

    maths(context, learner=first)
    league.deliver()
    assert league.summary(first)["total_xp"] == 10  # Maths practice, under the proposed rules.

    league.set_opt_in(first, LEAGUE_KEY, True)
    table = league.leaderboard(first, LEAGUE_KEY)
    assert [(row["is_you"], row["alias"].startswith("Hornbill ")) for row in table["entries"]] == [(True, True)]
    league.set_opt_in(second, LEAGUE_KEY, True)
    assert len(league.leaderboard(second, LEAGUE_KEY)["entries"]) == 2

    # Leaving removes the name from the table; private points stay.
    league.set_opt_in(first, LEAGUE_KEY, False)
    assert [row["is_you"] for row in league.leaderboard(second, LEAGUE_KEY)["entries"]] == [True]
    assert league.summary(first)["total_xp"] == 10


def test_the_league_is_closed_unless_switched_on(context):  # noqa: F811
    from test_admin import request

    from learning_api.config import Settings
    from learning_api.main import create_app

    url = context[0]
    app = create_app(Settings(environment="test", cors_origins=(), log_level="INFO", database_url=url,
                              rate_limits_enabled=False))
    response = request(app, "GET", "/api/v1/league/progress", "token")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "league_disabled"


def test_the_staff_switch_overrides_the_deploy_setting(context):  # noqa: F811
    from learning_api.config import Settings
    from learning_api.league import read_league_switch, write_league_switch

    url = context[0]
    staff = _student(url)
    off = Settings(environment="test", cors_origins=(), log_level="INFO", database_url=url, league_enabled=False)
    on = Settings(environment="test", cors_origins=(), log_level="INFO", database_url=url, league_enabled=True)
    with psycopg.connect(url) as connection:
        connection.execute("delete from feature_switches")
    # Until staff use the switch, the deploy setting decides.
    assert read_league_switch(off).model_dump() == {"enabled": False, "source": "deploy_setting", "updated_at": None}
    assert read_league_switch(on).enabled is True

    opened = write_league_switch(off, True, staff, "league-open")
    assert (opened.enabled, opened.source) == (True, "staff")
    assert opened.updated_at is not None
    assert write_league_switch(on, False, staff, "league-close").enabled is False  # Staff choice wins.
    with psycopg.connect(url) as connection:
        assert connection.execute("select updated_by::text from feature_switches").fetchone()[0] == staff
    # Staff can hand the decision back to the deploy setting.
    reset = write_league_switch(on, None, staff, "league-reset")
    assert reset.model_dump() == {"enabled": True, "source": "deploy_setting", "updated_at": None}
    with psycopg.connect(url) as connection:
        changes = connection.execute(
            """select request_id, metadata->'enabled', metadata->>'source' from beta_audit_events
               where event_type = 'league_switch_changed' and actor_user_id = %s order by created_at""",
            (staff,),
        ).fetchall()
        assert changes == [("league-open", True, "staff"), ("league-close", False, "staff"),
                           ("league-reset", None, "deploy_setting")]
        connection.execute("delete from feature_switches")
