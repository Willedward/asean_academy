"""Parents link with a child's code, see progress, set consent and download data, but only request deletion."""

from __future__ import annotations

import json
import os
from datetime import datetime
from uuid import uuid4

import psycopg
import pytest
from test_admin import request

from learning_api.account_deletion_repository import PostgresAccountDeletionRepository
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
    with psycopg.connect(url) as connection:
        audit = connection.execute(
            """select actor_user_id, target_user_id, metadata from beta_audit_events
               where event_type = 'deletion_request_closed' and metadata->>'deletion_request_id' = %s""",
            (mine["request_id"],),
        ).fetchall()
    assert audit == [(users["staff"], child, {"deletion_request_id": mine["request_id"], "status": "done"})]
    # Closing drops the note and the guardian link; the row still shows it was handled.
    with psycopg.connect(url) as connection:
        assert connection.execute(
            "select note, guardian_id, status from guardian_deletion_requests where id = %s", (mine["request_id"],)
        ).fetchone() == (None, None, "done")


@pytest.mark.postgres
def test_deleting_the_account_keeps_the_parents_request_marked_done(family):
    app, users, as_user, url = family
    as_user("child")
    code = request(app, "POST", "/api/v1/me/parent-link-code").json()["code"]
    as_user("parent")
    _link(app, code)
    child = users["child"]
    note = f"Please delete {child}."
    request(app, "POST", f"/api/v1/parent/children/{child}/deletion-request", json={"note": note})
    with psycopg.connect(url) as connection:
        request_id = connection.execute(
            "select id from guardian_deletion_requests where student_id = %s and status = 'open'", (child,)
        ).fetchone()[0]
    repository = PostgresAccountDeletionRepository(url, "synthetic-erasure-secret-32-characters")
    preview = repository.preview(child)
    repository.execute(
        AuthenticatedLearner(str(users["staff"]), "academic_admin"), child,
        preview_token=preview["preview_token"], confirmation_email=preview["email"],
        reason="The parent asked for deletion.", request_id="parent-asked",
    )
    # The request outlives the account, but keeps no note and no guardian link (no guardian email).
    with psycopg.connect(url) as connection:
        kept = connection.execute(
            "select student_id, guardian_id, status, closed_at is not null, note from guardian_deletion_requests where id = %s",
            (request_id,),
        ).fetchall()
    assert kept == [(None, None, "done", True, None)]
    as_user("staff")
    listed = request(app, "GET", "/api/v1/admin/deletion-requests").json()["requests"]
    (closed,) = [item for item in listed if item["request_id"] == str(request_id)]
    assert closed["student_id"] is None and closed["guardian_email"] is None and closed["note"] is None
    assert closed["status"] == "done" and closed["student_email"] is None
    assert note not in json.dumps(listed)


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
def test_export_hides_running_mocks_and_other_guardians(family):
    app, users, as_user, url = family
    child, parent, other = users["child"], users["parent"], users["other"]
    for guardian in ("parent", "other"):
        as_user("child")
        code = request(app, "POST", "/api/v1/me/parent-link-code").json()["code"]
        as_user(guardian)
        assert _link(app, code).status_code == 200
    with psycopg.connect(url) as connection:
        connection.execute(
            """insert into maths_mock_sessions (id, student_id, paper_key, snapshot, started_at, deadline_at, answers)
               values (%s, %s, 'sec2-mock-1', %s, now(), now() + interval '1 hour', %s)""",
            (uuid4(), child, json.dumps({"questions": [{"answer": "SECRET-MOCK-ANSWER-42"}]}),
             json.dumps({"q1": "SECRET-CHILD-DRAFT"})),
        )
        plan = connection.execute(
            "insert into payment_plans (kind, tier, label, price_idr) values ('monthly', 'practice', %s, 299000) "
            "returning id", (f"Export {uuid4().hex[:6]}",),
        ).fetchone()[0]
        for name, phone, email in (("Ibu Rahma", "+6281111111111", f"{parent}@example.test"),
                                   ("Pak Budi", "+6289999999999", "other-payer@example.test")):
            connection.execute(
                """insert into payment_requests (status_token_sha256, reference, child_email, parent_name,
                       parent_whatsapp, parent_email, parent_agreed_on, parent_notice_version, student_id, plan_id,
                       plan_kind, plan_label, plan_tier, amount_idr, payment_method)
                   values (%s, %s, %s, %s, %s, %s, current_date, 'v1', %s, %s, 'monthly', 'Monthly', 'practice',
                           299000, 'qris')""",
                ("a" * 63 + str(len(name) % 10), f"NSP-{uuid4().hex[:6].upper()}", f"{child}@example.test",
                 name, phone, email, child, plan),
            )

    as_user("parent")
    exported = request(app, "GET", f"/api/v1/parent/children/{child}/export")
    assert exported.status_code == 200, exported.text
    text = exported.text
    records = json.loads(text)["records"]
    assert "SECRET-MOCK-ANSWER-42" not in text and "SECRET-CHILD-DRAFT" not in text and "snapshot" not in text
    (mock,) = records["maths_mock_sessions"]
    assert mock["status"] == "in_progress" and mock["answers"] is None and mock["result"] is None
    # The requester sees their own payer details, never the other payer's or the other guardian's.
    assert "+6281111111111" in text and f"{parent}@example.test" in text
    assert "+6289999999999" not in text and "other-payer@example.test" not in text and "Pak Budi" not in text
    assert str(other) not in text and "status_token_sha256" not in text and "code_sha256" not in text
    assert len(records["payment_requests"]) == 2 and len(records["guardian_links"]) == 1


@pytest.mark.postgres
def test_every_student_table_has_an_export_decision(family):
    from learning_api.parent_accounts import EXPORT_EXCLUDED, EXPORT_EXCLUDED_PARTS, EXPORT_TABLES

    _app, _users, _as_user, url = family
    with psycopg.connect(url) as connection:
        tables = {row[0] for row in connection.execute(
            "select table_name from information_schema.columns where table_schema = 'public' "
            "and column_name = 'student_id'").fetchall()}
    undecided = {table for table in tables - set(EXPORT_TABLES) - EXPORT_EXCLUDED
                 if not any(part in table for part in EXPORT_EXCLUDED_PARTS)}
    assert not undecided, f"Add these to EXPORT_TABLES or EXPORT_EXCLUDED: {sorted(undecided)}"
    assert not set(EXPORT_TABLES) & EXPORT_EXCLUDED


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


@pytest.mark.postgres
def test_child_removes_a_parent_which_ends_their_access(family, monkeypatch):
    """Security audit M2 (Jan 2027): a code read to the wrong adult must not link them for good."""
    from learning_api import parent_accounts

    sent = []

    class Sender:
        def send(self, email):
            sent.append(email)

    monkeypatch.setattr(parent_accounts, "email_sender_for", lambda settings: Sender())
    app, users, as_user, url = family
    child = users["child"]
    as_user("child")
    code = request(app, "POST", "/api/v1/me/parent-link-code").json()["code"]
    as_user("parent")
    _link(app, code)
    assert sent == []  # The first parent has no one to tell.
    as_user("child")
    code = request(app, "POST", "/api/v1/me/parent-link-code").json()["code"]
    as_user("other")
    assert _link(app, code, "Stranger").status_code == 200
    # The parent already linked is told, by email, that another parent linked.
    assert [email.to for email in sent] == [f"{users['parent']}@example.test"]
    assert "Stranger" in sent[0].body and "Dimas" in sent[0].body

    as_user("child")
    parents = request(app, "GET", "/api/v1/me/parent-link").json()["parents"]
    assert [p["guardian_id"] for p in parents] == [str(users["parent"]), str(users["other"])]
    assert request(app, "DELETE", f"/api/v1/me/parent-links/{users['other']}").status_code == 204
    again = request(app, "DELETE", f"/api/v1/me/parent-links/{users['other']}")
    assert again.status_code == 404 and again.json()["error"]["code"] == "parent_link_not_found"
    assert [p["guardian_id"] for p in request(app, "GET", "/api/v1/me/parent-link").json()["parents"]] == [
        str(users["parent"])]

    as_user("other")
    base = f"/api/v1/parent/children/{child}"
    assert request(app, "GET", "/api/v1/parent/children").json()["children"] == []
    for method, path in (("GET", f"{base}/export"), ("PUT", f"{base}/consents"), ("POST", f"{base}/deletion-request")):
        response = request(app, method, path, json={"consents": {"aiTutor": True}} if method == "PUT" else {})
        assert response.status_code == 404, (method, path)
    with psycopg.connect(url) as connection:
        audit = connection.execute(
            """select actor_user_id, target_user_id, metadata from beta_audit_events
               where event_type = 'guardian_unlinked' and target_user_id = %s""", (child,)).fetchall()
    assert audit == [(child, child, {"guardian_id": str(users["other"]), "removed_by": "student"})]

    # A child cannot remove a parent of another child: the link must be their own.
    as_user("parent")
    assert request(app, "DELETE", f"/api/v1/me/parent-links/{users['parent']}").status_code == 404

    as_user("staff")
    listed = request(app, "GET", f"/api/v1/admin/students/{child}/parent-links")
    assert [p["guardian_id"] for p in listed.json()["parents"]] == [str(users["parent"])]
    assert request(app, "DELETE",
                   f"/api/v1/admin/students/{child}/parent-links/{users['parent']}").status_code == 204
    as_user("parent")
    assert request(app, "GET", f"{base}/export").status_code == 404
