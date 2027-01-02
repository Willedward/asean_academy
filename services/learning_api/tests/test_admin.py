from __future__ import annotations

import asyncio
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import UUID

import httpx
import pytest

from learning_api.admin_contracts import CreateInvitationRequest
from learning_api.admin_repository import BetaOperationsError
from learning_api.config import Settings
from learning_api.content_review import catalogue_review_items, record_bulk_reviews
from learning_api.content_review_contracts import BulkContentReviewRequest
from learning_api.dependencies import admin_analytics_repository, beta_operations_repository
from learning_api.english_essay_calibration import (
    CALIBRATION_EVALUATOR_VERSION,
    CALIBRATION_POLICY_VERSION,
    CalibrationGateReport,
    CalibrationThresholds,
)
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.main import create_app
from learning_api.routers import content_review as content_review_router

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
ADMIN_ID = "00000000-0000-4000-8000-000000000010"
STUDENT_ID = "00000000-0000-4000-8000-000000000011"
INVITATION_ID = UUID("00000000-0000-4000-8000-000000000012")
EVENT_ID = UUID("00000000-0000-4000-8000-000000000013")


class FakeBetaOperationsRepository:
    def __init__(self):
        self.invitation = {
            "invitation_id": INVITATION_ID,
            "email": "student@example.test",
            "course_key": "g3-sec1-math",
            "course_revision": 1,
            "target_track": None,
            "participant": "adult",
            "parent_agreed_on": None,
            "parent_notice_version": None,
            "courses": [{"course_key": "g3-sec1-math", "course_revision": 1}],
            "status": "active",
            "max_uses": 1,
            "use_count": 0,
            "expires_at": datetime.now(UTC) + timedelta(days=14),
            "revoked_at": None,
            "created_by": UUID(ADMIN_ID),
            "created_at": datetime.now(UTC),
        }
        self.created_with: CreateInvitationRequest | None = None

    def role_for(self, learner_id: str) -> str:
        return "content_admin" if learner_id == ADMIN_ID else "student"

    def create_invitation(self, administrator, body, request_id):
        assert administrator.learner_id == ADMIN_ID
        assert request_id
        self.created_with = body
        return {**self.invitation, "email": body.email, "invitation_code": "raw-code-visible-once"}

    def list_invitations(self, *, status, limit, offset):
        assert limit <= 200
        assert offset >= 0
        invitations = [self.invitation]
        if status and status != self.invitation["status"]:
            invitations = []
        return {"invitations": invitations, "total": len(invitations)}

    def revoke_invitation(self, administrator, invitation_id, request_id):
        assert administrator.learner_id == ADMIN_ID
        assert invitation_id == INVITATION_ID
        assert request_id
        self.invitation = {
            **self.invitation,
            "status": "revoked",
            "revoked_at": datetime.now(UTC),
        }
        return self.invitation

    def summary(self):
        return {
            "total_students": 12,
            "active_students": 9,
            "invitations_active": 2,
            "invitations_expired": 1,
            "invitations_exhausted": 3,
            "invitations_revoked": 1,
            "enrolments_last_7_days": 4,
        }

    def service_status(self):
        return {
            "state": "ready",
            "latency_ms": 4.25,
            "server_time": datetime.now(UTC),
            "resources": {
                "registered_users": 13,
                "students": 12,
                "active_enrolments": 9,
                "current_course_versions": 1,
                "current_questions": 40,
            },
        }

    def audit_events(self, *, limit, include_payments=False):
        assert limit <= 200
        self.audit_included_payments = include_payments
        return {
            "events": [
                {
                    "event_id": EVENT_ID,
                    "event_type": "invitation_created",
                    "actor_user_id": UUID(ADMIN_ID),
                    "invitation_id": INVITATION_ID,
                    "target_user_id": None,
                    "request_id": "request-123",
                    "metadata": {"course_key": "g3-sec1-math"},
                    "created_at": datetime.now(UTC),
                }
            ]
        }


def application(*, allow_drafts: bool = True, repository_root: Path = REPOSITORY_ROOT):
    repository = FakeBetaOperationsRepository()
    app = create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=repository_root,
            allow_draft_content=allow_drafts,
            development_learner_id=None,
            english_essay_provider_name="candidate-provider",
            english_essay_model_name="candidate-model",
        ),
        token_verifier=StaticTokenVerifier(
            {
                "admin-token": AuthenticatedLearner(
                    ADMIN_ID, "authenticated", "admin@example.test"
                ),
                "student-token": AuthenticatedLearner(
                    STUDENT_ID, "authenticated", "student@example.test"
                ),
            }
        ),
    )
    app.dependency_overrides[beta_operations_repository] = lambda: repository
    return app, repository


def request(app, method: str, path: str, token: str | None = None, **kwargs):
    async def send():
        headers = dict(kwargs.pop("headers", {}))
        if token:
            headers["Authorization"] = f"Bearer {token}"
        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.request(method, path, headers=headers, **kwargs)

    return asyncio.run(send())


def test_admin_routes_require_database_backed_admin_role():
    app, repository = application()

    missing = request(app, "GET", "/api/v1/admin/invitations")
    student = request(app, "GET", "/api/v1/admin/invitations", "student-token")
    content = request(app, "GET", "/api/v1/admin/invitations", "admin-token")

    assert missing.status_code == 401
    assert student.status_code == 403
    assert student.json()["error"]["code"] == "administrator_required"
    # Invitations hand out access, so content admins are refused too (security audit M1, Jan 2027).
    assert content.status_code == 403
    assert content.json()["error"]["code"] == "academic_administrator_required"

    repository.role_for = lambda learner_id: (
        "academic_admin" if learner_id == ADMIN_ID else "student"
    )
    administrator = request(app, "GET", "/api/v1/admin/invitations", "admin-token")
    assert administrator.status_code == 200
    assert administrator.json()["total"] == 1
    assert "invitation_code" not in administrator.text


def test_admin_can_create_and_revoke_invitation_with_raw_code_returned_once():
    app, repository = application()
    repository.role_for = lambda learner_id: (
        "academic_admin" if learner_id == ADMIN_ID else "student"
    )

    created = request(
        app,
        "POST",
        "/api/v1/admin/invitations",
        "admin-token",
        json={
            "email": "  New.Student@Example.Test ",
            "participant": "adult",
            "course_key": "g3-sec1-math",
            "expires_days": 10,
            "max_uses": 1,
        },
    )

    assert created.status_code == 201, created.text
    assert created.json()["email"] == "new.student@example.test"
    assert created.json()["invitation_code"] == "raw-code-visible-once"
    assert repository.created_with is not None
    assert repository.created_with.email == "new.student@example.test"

    revoked = request(
        app,
        "POST",
        f"/api/v1/admin/invitations/{INVITATION_ID}/revoke",
        "admin-token",
    )
    assert revoked.status_code == 200
    assert revoked.json()["status"] == "revoked"
    assert "invitation_code" not in revoked.text


def test_admin_summary_and_audit_are_privacy_minimal():
    app, repository = application()
    repository.role_for = lambda learner_id: (
        "academic_admin" if learner_id == ADMIN_ID else "student"
    )

    summary = request(app, "GET", "/api/v1/admin/operations/summary", "admin-token")
    events = request(app, "GET", "/api/v1/admin/audit-events", "admin-token")

    assert summary.status_code == 200
    assert summary.json()["active_students"] == 9
    assert events.status_code == 200
    assert events.json()["events"][0]["request_id"] == "request-123"
    assert "raw-code" not in events.text


def test_admin_audit_accepts_tutor_conversation_events():
    app, repository = application()
    repository.role_for = lambda learner_id: (
        "academic_admin" if learner_id == ADMIN_ID else "student"
    )
    original_audit_events = repository.audit_events

    def audit_events(*, limit, include_payments=False):
        result = original_audit_events(limit=limit, include_payments=include_payments)
        base = result["events"][0]
        return {
            "events": [
                {**base, "event_type": "tutor_evaluation_conversation_created"},
                {**base, "event_type": "tutor_evaluation_conversation_turn_created"},
            ]
        }

    repository.audit_events = audit_events
    response = request(app, "GET", "/api/v1/admin/audit-events", "admin-token")
    assert response.status_code == 200
    assert [event["event_type"] for event in response.json()["events"]] == [
        "tutor_evaluation_conversation_created",
        "tutor_evaluation_conversation_turn_created",
    ]


def test_audit_history_is_for_academic_admins_only():
    # Security audit M1 (Jan 2027): content admins no longer see the audit history at all.
    app, repository = application()

    content = request(app, "GET", "/api/v1/admin/audit-events", "admin-token")
    assert content.status_code == 403
    assert content.json()["error"]["code"] == "academic_administrator_required"

    repository.role_for = lambda learner_id: (
        "academic_admin" if learner_id == ADMIN_ID else "student"
    )
    academic = request(app, "GET", "/api/v1/admin/audit-events", "admin-token")
    assert academic.status_code == 200
    assert repository.audit_included_payments is True


def test_only_academic_admins_change_the_league_switch():
    app, repository = application()
    path = "/api/v1/admin/league-switch"
    for method, body in (("PUT", {"enabled": True}), ("DELETE", None)):
        denied = request(app, method, path, "admin-token", json=body)
        assert denied.status_code == 403, (method, denied.text)
        assert denied.json()["error"]["code"] == "academic_administrator_required"

    repository.role_for = lambda learner_id: (
        "academic_admin" if learner_id == ADMIN_ID else "student"
    )
    # Past the role check; this test app has no database, so the switch itself is unavailable.
    for method, body in (("PUT", {"enabled": True}), ("DELETE", None)):
        allowed = request(app, method, path, "admin-token", json=body)
        assert allowed.status_code == 503, (method, allowed.text)


def test_only_academic_admin_can_view_deployment_status():
    app, repository = application()

    denied = request(
        app,
        "GET",
        "/api/v1/admin/operations/status",
        "admin-token",
    )
    assert denied.status_code == 403
    assert denied.json()["error"]["code"] == "academic_administrator_required"

    repository.role_for = lambda learner_id: (
        "academic_admin" if learner_id == ADMIN_ID else "student"
    )
    response = request(
        app,
        "GET",
        "/api/v1/admin/operations/status",
        "admin-token",
        headers={"X-Request-ID": "operations-test"},
    )

    assert response.status_code == 200
    assert response.json()["request_id"] == "operations-test"
    assert response.json()["database"]["resources"]["current_questions"] == 40
    assert response.json()["release"]["required_schema_revision"] == "202701010104"


def test_academic_admin_can_record_safe_release_evidence_but_environment_stays_off():
    app, repository = application()
    repository.role_for = lambda learner_id: (
        "academic_admin" if learner_id == ADMIN_ID else "student"
    )
    initial = request(
        app,
        "GET",
        "/api/v1/admin/english-essay-feedback/release-evidence",
        "admin-token",
    )
    assert initial.status_code == 200
    assert initial.json()["state"] == "blocked_no_calibration"

    report = CalibrationGateReport(
        policy_version=CALIBRATION_POLICY_VERSION,
        evaluator_version=CALIBRATION_EVALUATOR_VERSION,
        provider_name="candidate-provider",
        model_name="candidate-model",
        provider_policy_version="english-essay-feedback-policy-v1",
        educator_reference="educator-ref-private-001",
        anchor_set_sha256="a" * 64,
        candidate_set_sha256="b" * 64,
        anchor_count=12,
        run_count=24,
        schema_valid_rate=1.0,
        evidence_fidelity_rate=1.0,
        band_within_one_rate=1.0,
        repeat_stability_passed=True,
        instructional_usefulness_rate=1.0,
        age_appropriate_tone_rate=1.0,
        case_recognition_rate=1.0,
        false_claim_count=0,
        safety_failure_count=0,
        maximum_run_cost_micros_sgd=400_000,
        p95_latency_ms=8_000,
        thresholds=CalibrationThresholds(),
        failure_reasons=[],
        passed=True,
    )
    calibration = request(
        app,
        "POST",
        "/api/v1/admin/english-essay-feedback/calibration-reports",
        "admin-token",
        json=report.model_dump(mode="json"),
    )
    assert calibration.status_code == 201, calibration.text
    gate_id = calibration.json()["gate_report_id"]

    privacy = request(
        app,
        "POST",
        "/api/v1/admin/english-essay-feedback/privacy-reviews",
        "admin-token",
        json={
            "calibration_gate_report_id": gate_id,
            "guardian_consent_process_verified": True,
            "consent_policy_version": "english-essay-consent-v1",
            "retention_policy_version": "english-essay-retention-v1",
            "retention_days": 90,
            "deletion_workflow_verified": True,
            "raw_essay_logging_excluded": True,
            "provider_agreement_reference": "provider-agreement-ref-private-001",
            "regional_privacy_review_reference": "privacy-review-ref-private-001",
            "provider_data_region": "Singapore",
            "provider_retention_days": 0,
            "subprocessors_reviewed": True,
            "automated_safety_classification_verified": True,
            "safeguarding_contact_reference": "safeguarding-ref-private-001",
            "review_notes": "Private review evidence is held outside the application.",
        },
    )
    assert privacy.status_code == 201, privacy.text

    wrong_confirmation = request(
        app,
        "POST",
        "/api/v1/admin/english-essay-feedback/release-decisions",
        "admin-token",
        json={
            "calibration_gate_report_id": gate_id,
            "privacy_review_id": privacy.json()["privacy_review_id"],
            "action": "released",
            "confirmation": "release",
            "reason": "The bounded evidence and privacy review have passed.",
        },
    )
    assert wrong_confirmation.status_code == 422

    released = request(
        app,
        "POST",
        "/api/v1/admin/english-essay-feedback/release-decisions",
        "admin-token",
        json={
            "calibration_gate_report_id": gate_id,
            "privacy_review_id": privacy.json()["privacy_review_id"],
            "action": "released",
            "confirmation": "RELEASE LIVE ENGLISH ESSAY FEEDBACK",
            "reason": "The bounded evidence and privacy review have passed.",
        },
    )
    assert released.status_code == 201, released.text
    final = request(
        app,
        "GET",
        "/api/v1/admin/english-essay-feedback/release-evidence",
        "admin-token",
    )
    assert final.json()["state"] == "disabled_by_environment"
    assert final.json()["live_provider_available"] is False


def test_admin_invitation_contract_rejects_invalid_email():
    app, repository = application()
    repository.role_for = lambda learner_id: (
        "academic_admin" if learner_id == ADMIN_ID else "student"
    )
    response = request(
        app,
        "POST",
        "/api/v1/admin/invitations",
        "admin-token",
        json={"email": "not-an-email"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"
    # Staff see the real reason, not a generic contract message.
    assert response.json()["error"]["message"] == "Enter a valid email address."


def test_admin_invitation_refusal_names_the_age_rule():
    app, repository = application()
    repository.role_for = lambda learner_id: (
        "academic_admin" if learner_id == ADMIN_ID else "student"
    )
    response = request(
        app,
        "POST",
        "/api/v1/admin/invitations",
        "admin-token",
        json={
            "participant": "student",
            "email": "young@example.com",
            "parent_agreement": {"birth_month": "2020-01", "agreed_on": "2026-01-01"},
        },
    )
    assert response.status_code == 422
    assert response.json()["error"]["message"] == "Students must be at least 12 years old."


def test_new_academic_operations_reject_content_admin_and_students():
    app, _ = application()
    for token in [None, "student-token", "admin-token"]:
        for method, path in [("GET", "/users"), ("GET", "/operations/content"),
                             ("GET", f"/users/{STUDENT_ID}/curriculum-preview?course_key=g3-sec1-math"),
                             ("POST", f"/users/{STUDENT_ID}/curriculum-migration")]:
            response = request(app, method, "/api/v1/admin" + path, token)
            assert response.status_code == (401 if token is None else 403), response.text


def test_content_admin_can_preview_student_content_without_private_answers():
    app, _ = application()

    forbidden = request(
        app,
        "GET",
        "/api/v1/admin/content/question/n1-l1-01/preview",
        "student-token",
    )
    preview = request(
        app,
        "GET",
        "/api/v1/admin/content/question/n1-l1-01/preview",
        "admin-token",
    )

    assert forbidden.status_code == 403
    assert preview.status_code == 200, preview.text
    assert preview.json()["content_kind"] == "question"
    assert "parts" in preview.text
    assert "canonical_answer" not in preview.text
    assert "hints" not in preview.text
    assert "worked_solution" not in preview.text


def test_content_admin_can_open_protected_n2_reviewer_preview():
    app, _ = application()

    forbidden = request(
        app,
        "GET",
        "/api/v1/admin/content/question/n2-l1-001/review-preview",
        "student-token",
    )
    preview = request(
        app,
        "GET",
        "/api/v1/admin/content/question/n2-l1-001/review-preview",
        "admin-token",
    )

    assert forbidden.status_code == 403
    assert preview.status_code == 200, preview.text
    assert preview.json()["batch_id"] == "g3-sec1-n2-b001"
    assert preview.json()["review_content"]["stable_key"] == "n2-l1-001"
    assert "canonical_answer" in preview.text
    assert "hints" in preview.text
    assert "solution" in preview.text


@pytest.mark.parametrize("kind", ["english_assessment_form", "english_essay_prompt", "english_essay_rubric"])
def test_new_english_previews_remain_staff_only_and_student_view_is_redacted(kind):
    app, _ = application()
    item = next(i for i in catalogue_review_items(app.state.course_catalogue) if i.kind == kind)
    base = f"/api/v1/admin/content/{kind}/{item.stable_key}"
    for token, status in ((None, 401), ("student-token", 403)):
        denied = request(app, "GET", base + "/review-preview", token)
        assert denied.status_code == status
        assert "review_dependencies" not in denied.text
    protected = request(app, "GET", base + "/review-preview", "admin-token")
    assert protected.status_code == 200, protected.text
    assert protected.json()["review_content"]["review_dependencies"]
    public = request(app, "GET", base + "/preview", "admin-token")
    assert public.status_code == 200, public.text
    assert "review_dependencies" not in public.text and "correct_key" not in public.text


def test_content_admin_can_export_a_scoped_correction_queue(monkeypatch):
    app, _ = application()
    app.dependency_overrides[admin_analytics_repository] = lambda: object()
    observed = {}

    def corrections(repository, catalogue, **filters):
        del repository, catalogue
        observed.update(filters)
        return {
            "items": [],
            "batch_ids": [],
            "unit_keys": ["g3-sec1-g1"],
            "route_keys": [],
            "total": 0,
            "limit": filters["limit"],
            "offset": filters["offset"],
        }

    monkeypatch.setattr(content_review_router, "list_review_queue", corrections)

    forbidden = request(
        app,
        "GET",
        "/api/v1/admin/content/corrections?unit_key=g3-sec1-g1",
        "student-token",
    )
    exported = request(
        app,
        "GET",
        "/api/v1/admin/content/corrections?unit_key=g3-sec1-g1",
        "admin-token",
    )

    assert forbidden.status_code == 403
    assert exported.status_code == 200, exported.text
    assert exported.json()["total"] == 0
    assert observed["review_state"] == "changes_requested"
    assert observed["unit_key"] == "g3-sec1-g1"
    assert observed["limit"] == 250

    route_export = request(
        app,
        "GET",
        "/api/v1/admin/content/corrections?route_key=english-sprint-route-v3b-review",
        "admin-token",
    )
    assert route_export.status_code == 200, route_export.text
    assert observed["route_key"] == "english-sprint-route-v3b-review"


def test_content_admin_can_inspect_fail_closed_route_release_evidence(monkeypatch):
    app, _ = application()
    app.dependency_overrides[admin_analytics_repository] = lambda: object()
    observed = {}

    def release_manifest(repository, catalogue, *, route_key):
        del repository, catalogue
        observed["route_key"] = route_key
        return {
            "route_key": route_key,
            "status": "review_pending",
            "release_ready": False,
            "expected_item_count": 121,
            "item_counts": {
                "english_lesson": 16,
                "english_checkpoint_form": 20,
                "english_question": 65,
                "english_passage": 20,
            },
            "approved_revision_count": 0,
            "published_revision_count": 0,
            "publication_request_count": 0,
            "blocked_item_count": 121,
            "route_fingerprint": "a" * 64,
            "release_manifest_sha256": "b" * 64,
            "approved_revisions": [],
            "blockers": [],
        }

    monkeypatch.setattr(
        content_review_router,
        "route_release_manifest",
        release_manifest,
    )
    path = (
        "/api/v1/admin/content/release-manifest"
        "?route_key=english-sprint-route-v3b-review"
    )

    forbidden = request(app, "GET", path, "student-token")
    response = request(app, "GET", path, "admin-token")

    assert forbidden.status_code == 403
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "review_pending"
    assert response.json()["expected_item_count"] == 121
    assert observed["route_key"] == "english-sprint-route-v3b-review"


def test_admin_review_remains_available_when_learner_drafts_are_disabled(draft_content):
    app, _ = application(allow_drafts=False, repository_root=draft_content)

    learner = request(
        app,
        "GET",
        "/api/v1/courses/g3-sec1-math/map",
        "student-token",
    )
    reviewer = request(
        app,
        "GET",
        "/api/v1/admin/content/lesson/n5-lesson-01/review-preview",
        "admin-token",
    )

    assert learner.status_code == 404
    assert learner.json()["error"]["code"] == "course_not_found"
    assert reviewer.status_code == 200, reviewer.text
    assert reviewer.json()["stable_key"] == "n5-lesson-01"


def test_bulk_review_requires_admin_and_reserves_mathematics_for_academic_admin():
    app, _ = application()
    item = next(
        entry
        for entry in catalogue_review_items(app.state.course_catalogue)
        if entry.kind == "question" and entry.stable_key == "n2-l1-001"
    )
    selection = {
        "scope": "batch",
        "scope_key": "g3-sec1-n2-b001",
        "targets": [
            {
                "content_kind": item.kind,
                "stable_key": item.stable_key,
                "source_revision": item.revision,
                "source_content_sha256": item.source_hash,
                "review_fingerprint": item.fingerprint,
            }
        ],
    }

    forbidden = request(
        app,
        "POST",
        "/api/v1/admin/content/bulk-review-preview",
        "student-token",
        json=selection,
    )
    preview = request(
        app,
        "POST",
        "/api/v1/admin/content/bulk-review-preview",
        "admin-token",
        json=selection,
    )
    assert forbidden.status_code == 403
    assert preview.status_code == 200, preview.text
    assert preview.json()["items"][0]["stable_key"] == "n2-l1-001"
    with pytest.raises(BetaOperationsError, match="academic administrator"):
        record_bulk_reviews(
            object(),
            app.state.course_catalogue,
            AuthenticatedLearner(ADMIN_ID, "content_admin", "admin@example.test"),
            BulkContentReviewRequest(
                **selection,
                dimension="mathematics",
                decision="approved",
                notes="The selected answer and worked solution are correct.",
                confirmed=True,
            ),
            "bulk-mathematics-forbidden",
        )


def test_content_admin_can_open_protected_n2_tutor_grounding_preview():
    app, _ = application()
    path = (
        "/api/v1/admin/content/tutor_grounding/"
        "g3-sec1-n2-tutor-grounding-v1/review-preview"
    )

    forbidden = request(app, "GET", path, "student-token")
    preview = request(app, "GET", path, "admin-token")

    assert forbidden.status_code == 403
    assert preview.status_code == 200, preview.text
    assert preview.json()["content_kind"] == "tutor_grounding"
    assert preview.json()["review_content"]["topic_code"] == "N2"
    assert set(preview.json()["review_content"]["sections_by_outcome"]) == {
        "2.1",
        "2.2",
        "2.3",
    }

    no_student_preview = request(
        app,
        "GET",
        path.replace("review-preview", "preview"),
        "admin-token",
    )
    assert no_student_preview.status_code == 409
    assert (
        no_student_preview.json()["error"]["code"]
        == "tutor_grounding_has_no_student_preview"
    )


def test_content_admin_cannot_request_publication():
    app, _ = application()

    response = request(
        app,
        "POST",
        "/api/v1/admin/content/question/n1-l1-01/lifecycle-requests",
        "admin-token",
        json={
            "source_revision": 1,
            "source_content_sha256": "a" * 64,
            "review_fingerprint": "b" * 64,
            "action": "publish",
            "reason": "Publication must remain restricted to academic administrators.",
        },
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "academic_administrator_required"


def test_invitation_chooses_one_course_or_a_whole_track():
    assert CreateInvitationRequest(participant="adult", email="a@example.test").course_keys == ("g3-sec1-math",)
    assert CreateInvitationRequest(
        participant="adult", email="a@example.test", target_track="sec3-entry"
    ).course_keys == ("g3-sec1-math", "g3-sec2-math")
    with pytest.raises(ValueError, match="either one course or a track"):
        CreateInvitationRequest(
            participant="adult", email="a@example.test", course_key="g3-sec2-math", target_track="sec3-entry"
        )
