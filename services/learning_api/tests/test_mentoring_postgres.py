"""Mentoring from invite to report: the team, a mentor, a parent and a child, with a fixed clock."""

from __future__ import annotations

import os
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import psycopg
import pytest
from test_admin import request

from learning_api import mentoring_rules as rules
from learning_api.config import Settings
from learning_api.dependencies import current_learner
from learning_api.identity import AuthenticatedLearner
from learning_api.main import create_app

START = datetime(2027, 1, 4, 2, 0, tzinfo=UTC)  # Monday 10:00 in Singapore.
PROFILE = {
    "name": "Kak Rina", "from_city": "Surabaya", "school": "Raffles Girls' School", "year": 2015,
    "now": ["Data analyst in Singapore", "Analis data di Singapura"], "subjects": ["maths", "interview"],
    "entry": "Sec 1", "hello": ["Draw it first.", "Gambar dulu."], "about": ["I sat the test at 12.", "Saya ikut tes."],
    "helps": [["Word problems", "Soal cerita"]], "ask_me": "Ask me about my first week.",
}
REPORT = {"did": "Ratio with bars.", "went_well": "He drew the bars.", "practise": "Lesson 3 practice.",
          "next_step": "Percentages.", "send": True}


@pytest.fixture
def world():
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires a disposable database")
    names = ("staff", "mentor", "other_mentor", "parent", "child", "stranger")
    users = {name: uuid4() for name in names}
    emails = {name: f"{users[name]}@example.test" for name in names}
    with psycopg.connect(url) as connection:
        for name in names:
            connection.execute("insert into auth.users(id, email) values (%s, %s)", (users[name], emails[name]))
        connection.execute("insert into profiles(id, email, role) values (%s, %s, 'academic_admin')",
                           (users["staff"], emails["staff"]))
        connection.execute("insert into profiles(id, email, role, display_name, target_track) "
                           "values (%s, %s, 'student', 'Dimas Pratama', 'Sec 1 entry')",
                           (users["child"], emails["child"]))
        connection.execute("insert into profiles(id, email, role, display_name) values (%s, %s, 'guardian', 'Rahma')",
                           (users["parent"], emails["parent"]))
        connection.execute("insert into guardian_links (guardian_id, student_id) values (%s, %s)",
                           (users["parent"], users["child"]))
    clock = [START]
    settings = Settings(environment="test", cors_origins=(), log_level="INFO", database_url=url,
                        rate_limits_enabled=False, mentoring_enabled=True)
    app = create_app(settings)
    app.state.mentoring_clock = lambda: clock[0]

    def as_user(name):
        app.dependency_overrides[current_learner] = lambda: AuthenticatedLearner(
            str(users[name]), "authenticated", emails[name])

    def call(who, method, path, **kwargs):
        as_user(who)
        return request(app, method, path, **kwargs)

    return app, users, emails, call, clock, url


def _make_mentor(call, emails, who="mentor"):
    assert call("staff", "POST", "/api/v1/admin/mentoring/invites", json={"email": emails[who]}).status_code == 200
    me = call(who, "POST", "/api/v1/mentor/accept-invite", json={"full_name": "Rina Wijaya"})
    assert me.status_code == 200, me.text
    assert me.json()["status"] == "getting_ready" and not me.json()["ready_for_team"]
    for key in rules.TRAINING_KEYS:
        call(who, "PUT", f"/api/v1/mentor/me/training/{key}")
    call(who, "POST", "/api/v1/mentor/me/agreement", json={"name": "Rina Wijaya", "version": rules.AGREEMENT_VERSION})
    call(who, "PUT", "/api/v1/mentor/me/profile", json={"fields": PROFILE, "submit": True})
    slots = [{"weekday": d, "start": "17:00"} for d in range(7)]
    me = call(who, "PUT", "/api/v1/mentor/me/availability", json={
        "time_zone": "Asia/Singapore", "max_per_week": 6, "taking_bookings": True, "slots": slots, "away": []}).json()
    assert me["ready_for_team"], me["steps"]
    return me["mentor_id"]


def _activate(call, mentor_id):
    early = call("staff", "POST", f"/api/v1/admin/mentoring/mentors/{mentor_id}", json={"action": "activate"})
    assert early.status_code == 409 and "scholarship" in early.json()["error"]["message"]
    overview = call("staff", "GET", "/api/v1/admin/mentoring").json()
    version = next(v for v in overview["profiles_to_check"] if v["mentor_id"] == mentor_id)["version_id"]
    call("staff", "POST", f"/api/v1/admin/mentoring/profiles/{version}", json={"decision": "approve"})
    for action in ("confirm_scholarship", "call_done"):
        call("staff", "POST", f"/api/v1/admin/mentoring/mentors/{mentor_id}", json={"action": action})
    call("staff", "POST", f"/api/v1/admin/mentoring/mentors/{mentor_id}",
         json={"action": "set_room", "room_provider": "meet", "room_link": "https://meet.google.com/abc-defg-hij"})
    done = call("staff", "POST", f"/api/v1/admin/mentoring/mentors/{mentor_id}", json={"action": "activate"})
    assert done.status_code == 200 and done.json()["status"] == "active", done.text


@pytest.mark.postgres
def test_mentoring_from_invite_to_report(world):
    app, users, emails, call, clock, url = world
    child = str(users["child"])

    assert call("stranger", "POST", "/api/v1/mentor/accept-invite", json={"full_name": "Nobody"}).status_code == 404
    assert call("child", "POST", "/api/v1/admin/mentoring/invites", json={"email": "x@y.test"}).status_code == 403
    mentor_id = _make_mentor(call, emails)
    public = call("parent", "GET", "/api/v1/mentors").json()["mentors"]
    assert mentor_id not in {m["mentor_id"] for m in public}  # Not active yet.
    _activate(call, mentor_id)

    # No pack yet: free times show but booking fails.
    listed = call("parent", "GET", f"/api/v1/parent/mentoring/mentors?student_id={child}").json()["mentors"]
    (rina,) = [m for m in listed if m["mentor_id"] == mentor_id]
    assert rina["name"] == "Kak Rina" and rina["free"][0] == "2027-01-05T09:00:00+00:00"
    book = {"student_id": child, "mentor_id": mentor_id, "starts_at": rina["free"][0], "family_note": "Ratio please"}
    assert call("parent", "POST", "/api/v1/parent/mentoring/sessions", json=book).json()["error"]["code"] == \
        "no_sessions_left"
    pack = call("staff", "POST", "/api/v1/admin/mentoring/packs", json={"student_email": emails["child"],
                                                                         "kind": "pack4", "payment_reference": "Q1"})
    assert pack.status_code == 200, pack.text
    booked = call("parent", "POST", "/api/v1/parent/mentoring/sessions", json=book)
    assert booked.status_code == 200, booked.text
    (kid,) = booked.json()["children"]
    assert kid["packs"][0]["left"] == 3 and kid["sessions"][0]["status"] == "booked"
    session_id = kid["sessions"][0]["session_id"]
    again = call("parent", "POST", "/api/v1/parent/mentoring/sessions", json=book)
    assert again.json()["error"]["code"] == "time_taken"
    assert call("stranger", "GET", f"/api/v1/parent/mentoring/mentors?student_id={child}").status_code == 404

    # The mentor sees the child; another mentor and the child's stranger do not.
    students = call("mentor", "GET", "/api/v1/mentor/students").json()["students"]
    assert [s["first_name"] for s in students] == ["Dimas"]
    snapshot = call("mentor", "GET", f"/api/v1/mentor/students/{child}").json()["snapshot"]
    assert snapshot["first_name"] == "Dimas" and snapshot["parent_first_name"] == "Rahma"
    assert "email" not in str(snapshot) and "Pratama" not in str(snapshot)
    other = _make_mentor(call, emails, "other_mentor")
    assert other
    assert call("other_mentor", "GET", f"/api/v1/mentor/students/{child}").status_code == 404
    assert call("other_mentor", "GET", f"/api/v1/mentor/sessions/{session_id}").status_code == 404
    assert call("parent", "GET", "/api/v1/mentor/home").json()["error"]["code"] == "mentor_required"

    # Before the start nothing can be said about how it went; the family can't cancel within a day.
    early = call("mentor", "POST", f"/api/v1/mentor/sessions/{session_id}/outcome", json={"outcome": "taught"})
    assert early.json()["error"]["code"] == "outcome_not_yet"
    clock[0] = datetime(2027, 1, 5, 1, 0, tzinfo=UTC)
    late = call("parent", "POST", f"/api/v1/parent/mentoring/sessions/{session_id}/cancel")
    assert late.json()["error"]["code"] == "change_late"

    clock[0] = datetime(2027, 1, 5, 9, 15, tzinfo=UTC)
    home = call("mentor", "GET", "/api/v1/mentor/home").json()
    assert home["coming_up"][0]["room_open"] and home["coming_up"][0]["room_link"].startswith("https://meet")
    taught = call("mentor", "POST", f"/api/v1/mentor/sessions/{session_id}/outcome", json={"outcome": "taught"})
    assert taught.status_code == 200 and taught.json()["session"]["status"] == "taught"
    half = call("mentor", "PUT", f"/api/v1/mentor/sessions/{session_id}/report", json={"did": "x", "send": True})
    assert half.json()["error"]["code"] == "report_incomplete"
    draft = call("mentor", "PUT", f"/api/v1/mentor/sessions/{session_id}/report", json={**REPORT, "send": False})
    assert draft.json()["report"]["status"] == "draft"
    assert call("parent", "GET", "/api/v1/parent/mentoring").json()["children"][0]["reports"] == []
    sent = call("mentor", "PUT", f"/api/v1/mentor/sessions/{session_id}/report", json=REPORT)
    assert sent.json()["report"]["status"] == "sent"
    assert call("mentor", "PUT", f"/api/v1/mentor/sessions/{session_id}/report",
                json=REPORT).json()["error"]["code"] == "report_sent"

    family = call("parent", "GET", "/api/v1/parent/mentoring").json()["children"][0]
    assert family["reports"][0]["did"] == "Ratio with bars." and family["reports"][0]["mentor_name"] == "Kak Rina"
    assert family["rating_due"] == [session_id]
    rated = call("parent", "PUT", f"/api/v1/parent/mentoring/sessions/{session_id}/rating",
                 json={"helpful": 5, "book_again": True, "uncomfortable": False})
    assert rated.json()["children"][0]["rating_due"] == []
    assert "private_ratings" not in call("mentor", "GET", "/api/v1/mentor/me").json()
    team = call("staff", "GET", f"/api/v1/admin/mentoring/mentors/{mentor_id}").json()
    assert team["private_ratings"]["helpful_average"] == 5
    assert {v["what"] for v in team["views"]} >= {"student", "session"}

    # Homework: set by the mentor, seen and ticked by the child.
    hw = call("mentor", "POST", f"/api/v1/mentor/students/{child}/homework", json={"kind": "try_again", "note": "5 a day"})
    assert hw.status_code == 200 and hw.json()["homework"][0]["title"] == "Try again set"
    mine = call("child", "GET", "/api/v1/me/mentoring").json()
    assert mine["mentor"]["name"] == "Kak Rina" and mine["homework"][0]["note"] == "5 a day"
    done = call("child", "POST", f"/api/v1/me/mentoring/homework/{mine['homework'][0]['homework_id']}/done")
    assert done.json()["homework"][0]["done"]
    bad_lesson = call("mentor", "POST", f"/api/v1/mentor/students/{child}/homework",
                      json={"kind": "lesson", "lesson_key": "not-a-lesson"})
    assert bad_lesson.json()["error"]["code"] == "lesson_not_in_course"
    # Homework may name a session only when that session is this mentor's with this child (audit L5).
    with psycopg.connect(url) as connection:
        other_session = connection.execute(
            """insert into mentoring_sessions (student_id, mentor_id, pack_id, starts_at, status, cancelled_by)
               select %s, mentor_id, pack_id, starts_at + interval '2 hours', 'cancelled', 'team'
               from mentoring_sessions where id = %s returning id""",
            (users["stranger"], session_id)).fetchone()[0]
    wrong = call("mentor", "POST", f"/api/v1/mentor/students/{child}/homework",
                 json={"kind": "try_again", "session_id": str(other_session)})
    assert wrong.status_code == 404 and wrong.json()["error"]["code"] == "session_not_found"
    right = call("mentor", "POST", f"/api/v1/mentor/students/{child}/homework",
                 json={"kind": "try_again", "session_id": session_id})
    assert right.status_code == 200, right.text

    # A worry goes to the team's inbox and can be closed.
    call("mentor", "POST", "/api/v1/mentor/concerns",
         json={"kind": "tech", "body": "Sound dropped twice.", "session_id": session_id})
    concerns = call("staff", "GET", "/api/v1/admin/mentoring").json()["concerns"]
    mine_c = next(c for c in concerns if c["session_id"] == session_id)
    assert mine_c["student_name"] == "Dimas Pratama"  # The team sees the full name; the mentor never does.
    assert call("staff", "POST", f"/api/v1/admin/mentoring/concerns/{mine_c['concern_id']}/close",
                json={}).status_code == 200

    # Pay counts the session; reviews wait for the team.
    month = call("mentor", "GET", "/api/v1/mentor/pay").json()["months"][0]
    assert month["sessions"] == 1 and month["reports_on_time"] == 1 and month["status"] == "counting"
    call("parent", "POST", "/api/v1/parent/mentoring/reviews",
         json={"mentor_id": mentor_id, "student_id": child, "body": "Patient and clear with Dimas."})
    assert call("mentor", "GET", "/api/v1/mentor/me").json()["reviews"] == []
    review_id = call("staff", "GET", "/api/v1/admin/mentoring").json()["reviews_to_check"][0]["review_id"]
    call("staff", "POST", f"/api/v1/admin/mentoring/reviews/{review_id}", json={"decision": "approve"})
    assert call("mentor", "GET", "/api/v1/mentor/me").json()["reviews"][0]["by_line"] == "Parent of a Sec 1 student"

    # 31 days after the last session the child drops off the mentor's list.
    clock[0] = datetime(2027, 1, 5, 9, 0, tzinfo=UTC) + timedelta(days=31)
    assert call("mentor", "GET", "/api/v1/mentor/students").json()["students"] == []
    assert call("mentor", "GET", f"/api/v1/mentor/students/{child}").status_code == 404
    with psycopg.connect(url) as connection:
        assert connection.execute("select count(*) from mentor_student_views where mentor_id = %s",
                                  (mentor_id,)).fetchone()[0] >= 2


@pytest.mark.postgres
def test_family_cancels_early_and_the_mentor_absent_session_goes_back(world):
    app, users, emails, call, clock, url = world
    child = str(users["child"])
    mentor_id = _make_mentor(call, emails)
    _activate(call, mentor_id)
    call("staff", "POST", "/api/v1/admin/mentoring/packs", json={"student_email": emails["child"], "kind": "try1"})
    free = call("parent", "GET", f"/api/v1/parent/mentoring/mentors?student_id={child}").json()["mentors"]
    free = next(m for m in free if m["mentor_id"] == mentor_id)["free"]
    body = {"student_id": child, "mentor_id": mentor_id, "starts_at": free[2]}
    session_id = call("parent", "POST", "/api/v1/parent/mentoring/sessions",
                      json=body).json()["children"][0]["sessions"][0]["session_id"]
    moved = call("parent", "POST", f"/api/v1/parent/mentoring/sessions/{session_id}/move",
                 json={"starts_at": free[3]})
    assert moved.json()["children"][0]["sessions"][0]["moved_from"] is not None
    cancelled = call("parent", "POST", f"/api/v1/parent/mentoring/sessions/{session_id}/cancel").json()
    assert cancelled["children"][0]["packs"][0]["left"] == 1
    rebooked = call("parent", "POST", "/api/v1/parent/mentoring/sessions", json={**body, "starts_at": free[1]}).json()
    session_id = next(s["session_id"] for s in rebooked["children"][0]["sessions"] if s["status"] == "booked")
    clock[0] = datetime.fromisoformat(free[1]) + timedelta(minutes=12)
    absent = call("parent", "POST", f"/api/v1/parent/mentoring/sessions/{session_id}/mentor-absent").json()
    assert absent["children"][0]["packs"][0]["left"] == 1
    needs = call("staff", "GET", "/api/v1/admin/mentoring").json()["sessions_needing_team"]
    assert any(s["session_id"] == session_id and s["status"] == "mentor_absent" for s in needs)


@pytest.mark.postgres
def test_mentoring_is_off_by_default(world):
    app, users, emails, call, clock, url = world
    app.state.settings = Settings(environment="test", cors_origins=(), log_level="INFO", database_url=url,
                                  rate_limits_enabled=False)
    assert call("parent", "GET", "/api/v1/parent/mentoring").status_code == 404
    assert call("staff", "GET", "/api/v1/admin/mentoring").status_code == 404
