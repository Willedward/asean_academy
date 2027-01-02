from __future__ import annotations

import asyncio
from datetime import UTC, datetime
from pathlib import Path
from uuid import UUID

import httpx

from learning_api.config import Settings
from learning_api.dependencies import (
    admin_analytics_repository,
    beta_operations_repository,
)
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.main import create_app

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
CONTENT_ADMIN_ID = "00000000-0000-4000-8000-000000000020"
ACADEMIC_ADMIN_ID = "00000000-0000-4000-8000-000000000021"
STUDENT_ID = "00000000-0000-4000-8000-000000000022"
NOW = datetime.now(UTC)


class FakeRoleRepository:
    def role_for(self, learner_id: str) -> str:
        return {
            CONTENT_ADMIN_ID: "content_admin",
            ACADEMIC_ADMIN_ID: "academic_admin",
        }.get(learner_id, "student")


class FakeAdminAnalyticsRepository:
    def __init__(self):
        self.changed_role = None

    @staticmethod
    def student():
        return {
            "learner_id": UUID(STUDENT_ID),
            "email": "student@example.test",
            "display_name": "Student",
            "target_track": "g3-sec1-math",
            "enrolment_status": "active",
            "course_keys": ["g3-sec1-math"],
            "enrolled_at": NOW,
            "last_activity_at": NOW,
            "lessons_started": 2,
            "lessons_proficient": 1,
            "lessons_mastered": 0,
            "practice_sessions": 3,
            "attempts": 8,
            "correct_attempts": 5,
            "accuracy_percentage": 62.5,
            "retry_question_count": 2,
        }

    def list_students(self, *, search, limit, offset):
        assert search in {None, "Student"}
        return {
            "students": [self.student()],
            "total": 1,
            "limit": limit,
            "offset": offset,
        }

    def student_detail(self, learner_id):
        assert learner_id == UUID(STUDENT_ID)
        return {
            "student": self.student(),
            "lessons": [
                {
                    "lesson_key": "n1-primes",
                    "lesson_title": "Primes and prime factorisation",
                    "state": "proficient",
                    "question_count": 3,
                    "resolved_count": 3,
                    "correct_count": 3,
                    "gave_up_count": 0,
                    "eventual_correct_percentage": 100,
                    "checkpoint_passed": False,
                    "started_at": NOW,
                    "updated_at": NOW,
                    "completed_at": NOW,
                }
            ],
            "difficulty_performance": [
                {
                    "difficulty": 1,
                    "attempts": 5,
                    "correct_attempts": 4,
                    "accuracy_percentage": 80,
                }
            ],
            "english_lessons": [
                {
                    "lesson_key": "e1-lesson-01",
                    "state": "proficient",
                    "question_count": 6,
                    "resolved_count": 6,
                    "correct_count": 5,
                    "incorrect_count": 1,
                    "retry_question_count": 1,
                    "updated_at": NOW,
                }
            ],
            "english_checkpoints": [
                {
                    "module_code": "E1",
                    "state": "not_passed",
                    "attempt_count": 1,
                    "last_session_id": UUID("00000000-0000-4000-8000-000000000023"),
                    "last_form_key": "english-checkpoint-e1-vocabulary-a-v1",
                    "last_percentage": 60,
                    "updated_at": NOW,
                }
            ],
        }

    def overview(self):
        return {
            "total_students": 12,
            "active_enrolments": 9,
            "active_students_last_7_days": 6,
            "active_students_last_30_days": 9,
            "lessons_started": 25,
            "lessons_mastered": 8,
            "practice_sessions": 31,
            "completed_practice_sessions": 27,
            "attempts": 120,
            "correct_attempts": 84,
            "overall_accuracy_percentage": 70,
            "hint_reveals": 30,
            "give_ups": 4,
            "students_with_retries": 5,
            "checkpoint_attempts": 3,
            "checkpoint_passes": 2,
            "diagnostic_sessions_started": 7,
            "diagnostic_sessions_submitted": 5,
            "diagnostic_sessions_in_progress": 2,
            "diagnostic_resets": 1,
            "question_reports_total": 4,
            "question_reports_open": 1,
            "question_reports_in_review": 1,
            "question_reports_resolved": 2,
            "question_reports_dismissed": 0,
            "rate_limit_rejections_last_24_hours": 3,
        }

    def question_analytics(self, *, difficulty, outcome, limit, offset):
        assert difficulty in {None, 1, 5}
        assert outcome is None
        return {
            "questions": [
                {
                    "question_key": "n1-l1-01",
                    "title": "Prime recognition",
                    "difficulty": 1,
                    "outcome_code": "1.1",
                    "attempt_count": 10,
                    "unique_students": 5,
                    "correct_attempts": 7,
                    "accuracy_percentage": 70,
                    "hint_reveals": 3,
                    "give_up_count": 1,
                    "queued_for_retry_students": 2,
                }
            ],
            "total": 1,
            "limit": limit,
            "offset": offset,
        }

    def change_role(self, administrator, learner_id, role, request_id):
        assert administrator.learner_id == ACADEMIC_ADMIN_ID
        assert request_id
        self.changed_role = (learner_id, role)
        return {
            "learner_id": learner_id,
            "email": "student@example.test",
            "display_name": "Student",
            "role": role,
            "updated_at": NOW,
        }


def application():
    analytics = FakeAdminAnalyticsRepository()
    app = create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=REPOSITORY_ROOT,
            allow_draft_content=True,
            development_learner_id=None,
        ),
        token_verifier=StaticTokenVerifier(
            {
                "content-admin-token": AuthenticatedLearner(
                    CONTENT_ADMIN_ID, "authenticated", "content@example.test"
                ),
                "academic-admin-token": AuthenticatedLearner(
                    ACADEMIC_ADMIN_ID, "authenticated", "academic@example.test"
                ),
                "student-token": AuthenticatedLearner(
                    STUDENT_ID, "authenticated", "student@example.test"
                ),
            }
        ),
    )
    app.dependency_overrides[beta_operations_repository] = FakeRoleRepository
    app.dependency_overrides[admin_analytics_repository] = lambda: analytics
    return app, analytics


def request(app, method: str, path: str, token: str, **kwargs):
    async def send():
        headers = dict(kwargs.pop("headers", {}))
        headers["Authorization"] = f"Bearer {token}"
        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.request(method, path, headers=headers, **kwargs)

    return asyncio.run(send())


def test_student_cannot_access_admin_analytics():
    app, _ = application()
    response = request(app, "GET", "/api/v1/admin/students", "student-token")
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "administrator_required"


def test_admins_read_student_and_aggregate_analytics():
    # Student pages are academic-only (security audit M1); aggregates stay open to content admins.
    app, _ = application()
    students = request(
        app,
        "GET",
        "/api/v1/admin/students?search=Student",
        "academic-admin-token",
    )
    detail = request(
        app,
        "GET",
        f"/api/v1/admin/students/{STUDENT_ID}",
        "academic-admin-token",
    )
    overview = request(
        app,
        "GET",
        "/api/v1/admin/analytics/overview",
        "content-admin-token",
    )
    questions = request(
        app,
        "GET",
        "/api/v1/admin/analytics/questions?difficulty=1",
        "content-admin-token",
    )

    assert students.status_code == 200
    assert students.json()["students"][0]["email"] == "student@example.test"
    assert detail.status_code == 200
    assert detail.json()["lessons"][0]["state"] == "proficient"
    assert overview.status_code == 200
    assert overview.json()["overall_accuracy_percentage"] == 70
    assert questions.status_code == 200
    assert questions.json()["questions"][0]["question_key"] == "n1-l1-01"
    assert "answers" not in questions.text
    for path in ("/api/v1/admin/students", f"/api/v1/admin/students/{STUDENT_ID}"):
        refused = request(app, "GET", path, "content-admin-token")
        assert refused.status_code == 403
        assert refused.json()["error"]["code"] == "academic_administrator_required"


def test_only_academic_admin_can_change_roles():
    app, analytics = application()
    denied = request(
        app,
        "PATCH",
        f"/api/v1/admin/users/{STUDENT_ID}/role",
        "content-admin-token",
        json={"role": "content_admin"},
    )
    allowed = request(
        app,
        "PATCH",
        f"/api/v1/admin/users/{STUDENT_ID}/role",
        "academic-admin-token",
        headers={"X-Request-ID": "role-change-test"},
        json={"role": "content_admin"},
    )

    assert denied.status_code == 403
    assert denied.json()["error"]["code"] == "academic_administrator_required"
    assert allowed.status_code == 200
    assert allowed.json()["role"] == "content_admin"
    assert analytics.changed_role == (UUID(STUDENT_ID), "content_admin")


def test_question_analytics_filters_are_bounded():
    app, _ = application()
    response = request(
        app,
        "GET",
        "/api/v1/admin/analytics/questions?difficulty=6",
        "academic-admin-token",
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


def test_question_analytics_accepts_level_five():
    app, _ = application()
    response = request(
        app,
        "GET",
        "/api/v1/admin/analytics/questions?difficulty=5",
        "academic-admin-token",
    )

    assert response.status_code == 200


def test_search_matches_percent_and_underscore_literally():
    import os

    import psycopg
    import pytest

    from learning_api.admin_analytics_repository import contains_pattern

    assert contains_pattern("a%b_c\\d") == "%a\\%b\\_c\\\\d%"
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires a disposable database")
    with psycopg.connect(url) as connection:
        matches = [
            connection.execute("select %s ilike %s", (text, contains_pattern(typed))).fetchone()[0]
            for text, typed in (("anyone@example.test", "%"), ("ab@x.test", "_"), ("50%_off@x.test", "%_"))
        ]
    assert matches == [False, False, True]
