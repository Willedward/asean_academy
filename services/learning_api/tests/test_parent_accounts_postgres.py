"""Parents link with a child's code, see progress, set consent and download data, but only request deletion."""

from __future__ import annotations

import json
import os
from datetime import datetime
from uuid import uuid4

import psycopg
import pytest
from test_admin import request

from learning_api.config import Settings
from learning_api.dependencies import current_learner
from learning_api.identity import AuthenticatedLearner
from learning_api.main import create_app


@pytest.fixture
def family():
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires a disposable database")
    child, parent, other, staff = (uuid4() for _ in range(4))
    with psycopg.connect(url) as connection:
        for user in (child, parent, other, staff):
            connection.execute("insert into auth.users(id, email) values (%s, %s)", (user, f"{user}@example.test"))
        connection.execute("insert into profiles(id, email, role, display_name) values (%s, %s, 'student', 'Dimas')",
                           (child, f"{child}@example.test"))
        connection.execute("insert into profiles(id, email, role) values (%s, %s, 'academic_admin')",
                           (staff, f"{staff}@example.test"))
    app = create_app(Settings(environment="test", cors_origins=(), log_level="INFO", database_url=url,
                              rate_limits_enabled=False, tutor_enabled=True, tutor_provider="synthetic",
                              tutor_audience="everyone"))
    users = {"child": child, "parent": parent, "other": other, "staff": staff}
    roles = {"child": "student", "parent": "authenticated", "other": "authenticated", "staff": "academic_admin"}

    def as_user(name):
        app.dependency_overrides[current_learner] = lambda: AuthenticatedLearner(
            str(users[name]), roles[name], f"{users[name]}@example.test")

    return app, users, as_user, url


def _link(app, code, name="Ibu Rahma"):
    return request(app, "POST", "/api/v1/parent/links", json={"code": code, "display_name": name})


@pytest.mark.postgres
def test_parent_links_with_a_one_time_code(family):
    app, users, as_user, url = family
    as_user("child")
    first = request(app, "POST", "/api/v1/me/parent-link-code").json()["code"]
    code = request(app, "POST", "/api/v1/me/parent-link-code").json()["code"]  # Replaces the first.
    assert code.startswith("NS-") and code != first
    as_user("parent")
    assert _link(app, first).status_code == 404
    # A short code gets the same plain answer as any other wrong code (glitch check 25 Dec).
    short = _link(app, "abc")
    assert short.status_code == 404 and short.json()["error"]["code"] == "link_code_invalid"
    # Typed with spaces and without "NS-" still works.
    linked = _link(app, " ".join(code[3:].lower().replace("-", "")[i : i + 4] for i in (0, 4)))
    assert linked.status_code == 200, linked.text
    (child,) = linked.json()["children"]
    assert child["display_name"] == "Dimas"
    assert child["consents"] == {"learning": True, "aiTutor": False, "recordings": False,
                                 "monthlyReport": False, "marketing": False}
    as_user("other")
    assert _link(app, code).status_code == 404  # Used once only.
    as_user("child")
    assert _link(app, code).json()["error"]["code"] == "parent_account_required"
    with psycopg.connect(url) as connection:
        assert connection.execute("select role::text from profiles where id = %s",
                                  (users["parent"],)).fetchone()[0] == "guardian"


@pytest.mark.postgres
def test_consent_export_and_deletion_request(family):
    app, users, as_user, url = family
    as_user("child")
    code = request(app, "POST", "/api/v1/me/parent-link-code").json()["code"]
    as_user("parent")
    _link(app, code)
    child = users["child"]
    base = f"/api/v1/parent/children/{child}"
    turned = request(app, "PUT", f"{base}/consents", json={"consents": {"aiTutor": True}})
    assert turned.json()["children"][0]["consents"]["aiTutor"] is True
    refused = request(app, "PUT", f"{base}/consents", json={"consents": {"learning": False}})
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "consent_required"
    exported = request(app, "GET", f"{base}/export")
    assert exported.status_code == 200 and "attachment" in exported.headers["content-disposition"]
    body = json.loads(exported.text)
    assert body["profile"]["display_name"] == "Dimas" and "guardian_consent_events" in body["records"]
    assert not any("idempotency" in table or table.endswith("_keys") for table in body["records"])
    asked = request(app, "POST", f"{base}/deletion-request", json={"note": "We are moving abroad."})
    assert asked.json()["children"][0]["deletion_requested"] is True
    request(app, "POST", f"{base}/deletion-request", json={})  # A second request adds nothing.
    with psycopg.connect(url) as connection:
        assert connection.execute("select count(*) from guardian_deletion_requests where student_id = %s",
                                  (child,)).fetchone()[0] == 1
        assert connection.execute("select count(*) from profiles where id = %s", (child,)).fetchone()[0] == 1
        events = connection.execute("select consent_key, granted from guardian_consent_events where student_id = %s "
                                    "order by id", (child,)).fetchall()
    assert events == [("learning", True), ("aiTutor", True)]

    as_user("other")
    for method, path in (("GET", f"{base}/export"), ("PUT", f"{base}/consents"), ("POST", f"{base}/deletion-request")):
        response = request(app, method, path, json={"consents": {"aiTutor": False}} if method == "PUT" else {})
        assert response.status_code == 404, (method, path)

    as_user("staff")
    listed = request(app, "GET", "/api/v1/admin/deletion-requests").json()["requests"]
    mine = next(item for item in listed if item["student_id"] == str(child))
    assert mine["note"] == "We are moving abroad." and mine["status"] == "open"
    assert request(app, "POST", f"/api/v1/admin/deletion-requests/{mine['request_id']}",
                   json={"status": "done"}).status_code == 204


def _tutor_code(app):
    body = {"practice_session_id": str(uuid4()), "question_key": "n1-l1-01", "question_revision": 1}
    return request(app, "POST", "/api/v1/tutor/sessions", json=body).json().get("error", {}).get("code")


@pytest.mark.postgres
def test_the_tutor_switch_applies_only_once_a_parent_has_linked(family):
    app, users, as_user, url = family
    with psycopg.connect(url) as connection:
        course = connection.execute("select course_id, id from course_versions where is_current limit 1").fetchone()
        connection.execute("insert into course_enrolments(student_id, course_id, course_version_id) values (%s,%s,%s)",
                           (users["child"], course[0], course[1]))
    as_user("child")
    assert _tutor_code(app) != "tutor_disabled"  # Parents agreed outside the app: nothing is turned off.
    code = request(app, "POST", "/api/v1/me/parent-link-code").json()["code"]
    as_user("parent")
    _link(app, code)  # The AI tutor switch starts off.
    as_user("child")
    assert _tutor_code(app) == "tutor_disabled"
    as_user("parent")
    request(app, "PUT", f"/api/v1/parent/children/{users['child']}/consents", json={"consents": {"aiTutor": True}})
    as_user("child")
    assert _tutor_code(app) != "tutor_disabled"


@pytest.mark.postgres
def test_child_sees_the_live_code_and_linked_parents(family):
    app, users, as_user, url = family
    as_user("child")
    assert request(app, "GET", "/api/v1/me/parent-link").json() == {"code_expires_at": None, "parents": []}
    made = request(app, "POST", "/api/v1/me/parent-link-code").json()
    status = request(app, "GET", "/api/v1/me/parent-link").json()
    assert status["code_expires_at"] is not None and status["parents"] == []
    seen, made_at = (datetime.fromisoformat(v.replace("Z", "+00:00")) for v in (status["code_expires_at"], made["expires_at"]))
    assert abs((seen - made_at).total_seconds()) < 1  # The page matches it to the code it kept.
    as_user("parent")
    _link(app, made["code"], name="Ibu Rahma")
    as_user("child")
    status = request(app, "GET", "/api/v1/me/parent-link").json()
    assert status["code_expires_at"] is None  # Used.
    assert [p["display_name"] for p in status["parents"]] == ["Ibu Rahma"]


@pytest.mark.postgres
def test_two_codes_at_once_leave_one_live(family):
    from concurrent.futures import ThreadPoolExecutor

    app, users, as_user, url = family
    as_user("child")
    with ThreadPoolExecutor(4) as pool:
        codes = list(pool.map(lambda _: request(app, "POST", "/api/v1/me/parent-link-code").status_code, range(4)))
    assert codes == [200] * 4
    with psycopg.connect(url) as connection:
        live = connection.execute("""select count(*) from guardian_link_codes where student_id = %s
                                     and used_at is null and expires_at > now()""", (users["child"],)).fetchone()[0]
    assert live == 1


@pytest.mark.postgres
def test_parent_page_says_who_is_signed_in(family):
    app, users, as_user, url = family
    as_user("child")
    mine = request(app, "GET", "/api/v1/parent/children").json()
    assert mine["can_link"] is False and mine["signed_in_email"] == f"{users['child']}@example.test"
    as_user("parent")
    theirs = request(app, "GET", "/api/v1/parent/children").json()
    assert theirs["can_link"] is True and theirs["children"] == []


@pytest.mark.postgres
def test_a_parent_name_of_spaces_is_refused(family):
    app, users, as_user, url = family
    as_user("child")
    code = request(app, "POST", "/api/v1/me/parent-link-code").json()["code"]
    as_user("parent")
    assert _link(app, code, name="    ").status_code == 422
