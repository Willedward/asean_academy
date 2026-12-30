"""Seed fixed identities and invitations into a fresh local E2E database."""

from __future__ import annotations

import hashlib
import os
from pathlib import Path
from urllib.parse import urlparse

import psycopg
from question_bank.diagnostic_plan import validate_diagnostic_plan
from question_bank.diagnostic_repository import DiagnosticFormImporter

ROOT = Path(__file__).resolve().parents[3]
DIAGNOSTIC_PLAN = ROOT / "backend_resources/diagnostics/g3_math/secondary_1_2/v1/plan.json"
DIAGNOSTIC_SYLLABUS = ROOT / "backend_resources/syllabi/g3_math/v1/catalogue.json"
ACADEMIC_ADMIN_ID = "10000000-0000-4000-8000-000000000001"
CONTENT_ADMIN_ID = "10000000-0000-4000-8000-000000000002"
STUDENT_A_ID = "20000000-0000-4000-8000-000000000001"
STUDENT_B_ID = "20000000-0000-4000-8000-000000000002"
# Sec 3-entry scholarship track journeys (apps/web/e2e/sec3-entry-*.spec.ts).
SEC3_TWO_COURSE_ID = "30000000-0000-4000-8000-000000000001"
SEC3_MASTERY_ID = "30000000-0000-4000-8000-000000000002"
SEC3_SUPPORT_ID = "30000000-0000-4000-8000-000000000003"
SEC3_REVIEW_ID = "30000000-0000-4000-8000-000000000004"
SEC3_ONE_INVITATION_ID = "30000000-0000-4000-8000-000000000005"
SEC3_DIAGNOSTIC_ID = "30000000-0000-4000-8000-000000000006"
LIVING_ISLANDS_ID = "30000000-0000-4000-8000-000000000007"
LIVING_ISLANDS_REVIEW_ID = "30000000-0000-4000-8000-000000000013"
LIVING_ISLANDS_LESSON_ID = "30000000-0000-4000-8000-000000000008"
LIVING_ISLANDS_PRACTICE_ID = "30000000-0000-4000-8000-000000000009"
LIVING_ISLANDS_CHECKPOINT_ID = "30000000-0000-4000-8000-000000000011"
LIVING_ISLANDS_HELP_ID = "30000000-0000-4000-8000-000000000016"
LIVING_ISLANDS_READINESS_ID = "30000000-0000-4000-8000-000000000010"
LIVING_ISLANDS_ENGLISH_ID = "30000000-0000-4000-8000-000000000014"
LIVING_ISLANDS_ENGLISH_TESTS_ID = "30000000-0000-4000-8000-000000000015"
LIVING_ISLANDS_ME_ID = "30000000-0000-4000-8000-000000000012"
LIVING_ISLANDS_LEAGUE_ID = "30000000-0000-4000-8000-000000000017"
LIVING_ISLANDS_GAT_ID = "30000000-0000-4000-8000-000000000018"
LIVING_ISLANDS_WRITING_ID = "30000000-0000-4000-8000-000000000019"
LIVING_ISLANDS_GAT_LIVE_ID = "30000000-0000-4000-8000-000000000020"
LIVING_ISLANDS_PARENT_CHILD_ID = "30000000-0000-4000-8000-000000000021"
# A parent has a sign-in but no academy profile until they link (apps/web/e2e/living-islands-parent.spec.ts).
PARENT_ID = "30000000-0000-4000-8000-000000000022"
PARENT_EMAIL = "parent.e2e@example.test"
# Owned by apps/web/e2e/axe-accessibility.spec.ts: a learner and a parent only that spec signs in as.
AXE_LEARNER_ID = "30000000-0000-4000-8000-000000000023"
AXE_LEARNER_EMAIL = "axe.e2e@example.test"
AXE_LEARNER_CODE = "e2e-axe-accessibility-invitation-2026"
AXE_PARENT_ID = "30000000-0000-4000-8000-000000000024"
AXE_PARENT_EMAIL = "axe.parent.e2e@example.test"

ACADEMIC_ADMIN_EMAIL = "academic.e2e@example.test"
CONTENT_ADMIN_EMAIL = "content.e2e@example.test"
STUDENT_A_EMAIL = "student.a.e2e@example.test"
STUDENT_B_EMAIL = "student.b.e2e@example.test"
SEC3_TWO_COURSE_EMAIL = "sec3.two-course.e2e@example.test"
SEC3_MASTERY_EMAIL = "sec3.mastery.e2e@example.test"
SEC3_SUPPORT_EMAIL = "sec3.support.e2e@example.test"
SEC3_REVIEW_EMAIL = "sec3.review.e2e@example.test"
SEC3_ONE_INVITATION_EMAIL = "sec3.one-invitation.e2e@example.test"
SEC3_DIAGNOSTIC_EMAIL = "sec3.diagnostic.e2e@example.test"
LIVING_ISLANDS_EMAIL = "living-islands.e2e@example.test"
LIVING_ISLANDS_REVIEW_EMAIL = "living-islands.review.e2e@example.test"
LIVING_ISLANDS_LESSON_EMAIL = "living-islands.lesson.e2e@example.test"
LIVING_ISLANDS_PRACTICE_EMAIL = "living-islands.practice.e2e@example.test"
LIVING_ISLANDS_CHECKPOINT_EMAIL = "living-islands.checkpoint.e2e@example.test"
LIVING_ISLANDS_HELP_EMAIL = "living-islands.help.e2e@example.test"
LIVING_ISLANDS_READINESS_EMAIL = "living-islands.readiness.e2e@example.test"
LIVING_ISLANDS_ENGLISH_EMAIL = "living-islands.english.e2e@example.test"
LIVING_ISLANDS_ENGLISH_TESTS_EMAIL = "living-islands.english-tests.e2e@example.test"
LIVING_ISLANDS_ME_EMAIL = "living-islands.me.e2e@example.test"
LIVING_ISLANDS_LEAGUE_EMAIL = "living-islands.league.e2e@example.test"
LIVING_ISLANDS_GAT_EMAIL = "living-islands.gat.e2e@example.test"
LIVING_ISLANDS_WRITING_EMAIL = "living-islands.writing.e2e@example.test"
LIVING_ISLANDS_GAT_LIVE_EMAIL = "living-islands.gat-live.e2e@example.test"
LIVING_ISLANDS_PARENT_CHILD_EMAIL = "living-islands.parent-child.e2e@example.test"

STUDENT_A_CODE = "e2e-student-a-invitation-2026"
STUDENT_B_CODE = "e2e-student-b-invitation-2026"
SEC3_TWO_COURSE_SEC1_CODE = "e2e-sec3-two-course-sec1-invitation-2026"
SEC3_TWO_COURSE_SEC2_CODE = "e2e-sec3-two-course-sec2-invitation-2026"
SEC3_MASTERY_CODE = "e2e-sec3-mastery-invitation-2026"
SEC3_SUPPORT_CODE = "e2e-sec3-support-invitation-2026"
SEC3_REVIEW_CODE = "e2e-sec3-review-invitation-2026"
SEC3_ONE_INVITATION_CODE = "e2e-sec3-one-invitation-2026"
SEC3_DIAGNOSTIC_CODE = "e2e-sec3-diagnostic-invitation-2026"
LIVING_ISLANDS_CODE = "e2e-living-islands-invitation-2026"
LIVING_ISLANDS_REVIEW_CODE = "e2e-living-islands-review-invitation-2026"
LIVING_ISLANDS_LESSON_CODE = "e2e-living-islands-lesson-invitation-2026"
LIVING_ISLANDS_PRACTICE_CODE = "e2e-living-islands-practice-invitation-2026"
LIVING_ISLANDS_CHECKPOINT_CODE = "e2e-living-islands-checkpoint-invitation-2026"
LIVING_ISLANDS_HELP_CODE = "e2e-living-islands-help-invitation-2026"
LIVING_ISLANDS_READINESS_CODE = "e2e-living-islands-readiness-invitation-2026"
LIVING_ISLANDS_ENGLISH_CODE = "e2e-living-islands-english-invitation-2026"
LIVING_ISLANDS_ENGLISH_TESTS_CODE = "e2e-living-islands-english-tests-invitation-2026"
LIVING_ISLANDS_ME_CODE = "e2e-living-islands-me-invitation-2026"
LIVING_ISLANDS_LEAGUE_CODE = "e2e-living-islands-league-invitation-2026"
LIVING_ISLANDS_GAT_CODE = "e2e-living-islands-gat-invitation-2026"
LIVING_ISLANDS_WRITING_CODE = "e2e-living-islands-writing-invitation-2026"
LIVING_ISLANDS_GAT_LIVE_CODE = "e2e-living-islands-gat-live-invitation-2026"
LIVING_ISLANDS_PARENT_CHILD_CODE = "e2e-living-islands-parent-child-invitation-2026"

# The review learner starts with one Give up that became due an hour ago. The API
# trusts database time and has no test clock, so a one-shot seed is the only way to
# exercise a due spaced review without sleeping for the two-day interval.
SEC3_REVIEW_DUE_QUESTION_KEY = "n1-l1-01"


def _database_url() -> str:
    value = os.getenv("E2E_DATABASE_URL", "").strip()
    if not value:
        raise SystemExit("Set E2E_DATABASE_URL to a fresh disposable local PostgreSQL database.")
    parsed = urlparse(value)
    if parsed.hostname not in {"127.0.0.1", "localhost", "::1"}:
        raise SystemExit("E2E_DATABASE_URL must point to local PostgreSQL.")
    if "e2e" not in parsed.path.casefold():
        raise SystemExit("The disposable database name must contain 'e2e'.")
    return value


def _digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def _current_course_version(connection, course_key: str):
    row = connection.execute(
        """
        select versions.id
        from course_versions versions
        join courses on courses.id = versions.course_id
        where courses.course_key = %s and versions.is_current
        """,
        (course_key,),
    ).fetchone()
    return None if row is None else row[0]


def _publish_diagnostics_for_e2e(connection) -> None:
    """Approve the diagnostic drafts in this disposable database only, so journeys can run them."""
    plan, _issues = validate_diagnostic_plan(DIAGNOSTIC_PLAN, DIAGNOSTIC_SYLLABUS)
    if plan is None:
        raise SystemExit("The diagnostic plan is invalid.")
    keys = [item.stable_key for form in plan.forms for item in form.items]
    connection.execute(
        "update math_questions set status = 'published' where stable_key = any(%s)", (keys,)
    )
    connection.execute(
        """
        update math_question_versions versions
        set reviewed_at = now()
        from math_questions questions
        where questions.id = versions.question_id and questions.stable_key = any(%s)
        """,
        (keys,),
    )
    result = DiagnosticFormImporter(connection).import_plan(
        plan.model_copy(update={"status": "published"})
    )
    if result["status"] != "published":
        raise SystemExit(f"The E2E diagnostic forms did not publish: {result}")


def main() -> None:
    database_url = _database_url()
    gat_students = (
        (
            ("10000000-0000-4000-8000-000000000003", "gat.learner@example.test"),
            ("10000000-0000-4000-8000-000000000004", "gat.other@example.test"),
        )
        if os.getenv("E2E_GAT_PREVIEW") == "true"
        else ()
    )
    identities = (
        (ACADEMIC_ADMIN_ID, ACADEMIC_ADMIN_EMAIL, "academic_admin"),
        (CONTENT_ADMIN_ID, CONTENT_ADMIN_EMAIL, "content_admin"),
    )
    students = (
        (STUDENT_A_ID, STUDENT_A_EMAIL, STUDENT_A_CODE),
        (STUDENT_B_ID, STUDENT_B_EMAIL, STUDENT_B_CODE),
        (SEC3_TWO_COURSE_ID, SEC3_TWO_COURSE_EMAIL, SEC3_TWO_COURSE_SEC1_CODE),
        (SEC3_MASTERY_ID, SEC3_MASTERY_EMAIL, SEC3_MASTERY_CODE),
        (SEC3_SUPPORT_ID, SEC3_SUPPORT_EMAIL, SEC3_SUPPORT_CODE),
        (SEC3_REVIEW_ID, SEC3_REVIEW_EMAIL, SEC3_REVIEW_CODE),
        # Owned by apps/web/e2e/living-islands-preview.spec.ts (Living Islands port).
        (LIVING_ISLANDS_ID, LIVING_ISLANDS_EMAIL, LIVING_ISLANDS_CODE),
        # Owned by apps/web/e2e/living-islands-review.spec.ts (port slice 3b); starts with one due review.
        (LIVING_ISLANDS_REVIEW_ID, LIVING_ISLANDS_REVIEW_EMAIL, LIVING_ISLANDS_REVIEW_CODE),
        # Owned by apps/web/e2e/living-islands-lesson.spec.ts (Living Islands port slice 2).
        (LIVING_ISLANDS_LESSON_ID, LIVING_ISLANDS_LESSON_EMAIL, LIVING_ISLANDS_LESSON_CODE),
        # Owned by apps/web/e2e/living-islands-practice.spec.ts (Living Islands port slice 3a).
        (LIVING_ISLANDS_PRACTICE_ID, LIVING_ISLANDS_PRACTICE_EMAIL, LIVING_ISLANDS_PRACTICE_CODE),
        # Owned by apps/web/e2e/living-islands-checkpoint.spec.ts (Living Islands port slice 4).
        (LIVING_ISLANDS_CHECKPOINT_ID, LIVING_ISLANDS_CHECKPOINT_EMAIL, LIVING_ISLANDS_CHECKPOINT_CODE),
        # Owned by apps/web/e2e/living-islands-help.spec.ts (Living Islands port slice 9).
        (LIVING_ISLANDS_HELP_ID, LIVING_ISLANDS_HELP_EMAIL, LIVING_ISLANDS_HELP_CODE),
        # Owned by apps/web/e2e/living-islands-readiness.spec.ts (Living Islands port slice 5).
        (LIVING_ISLANDS_READINESS_ID, LIVING_ISLANDS_READINESS_EMAIL, LIVING_ISLANDS_READINESS_CODE),
        # Owned by apps/web/e2e/living-islands-english.spec.ts (Living Islands port slice 7a).
        (LIVING_ISLANDS_ENGLISH_ID, LIVING_ISLANDS_ENGLISH_EMAIL, LIVING_ISLANDS_ENGLISH_CODE),
        # Owned by apps/web/e2e/living-islands-english-tests.spec.ts (Living Islands port slice 7b).
        (
            LIVING_ISLANDS_ENGLISH_TESTS_ID,
            LIVING_ISLANDS_ENGLISH_TESTS_EMAIL,
            LIVING_ISLANDS_ENGLISH_TESTS_CODE,
        ),
        # Owned by apps/web/e2e/living-islands-me.spec.ts (Living Islands port slice 6).
        (LIVING_ISLANDS_ME_ID, LIVING_ISLANDS_ME_EMAIL, LIVING_ISLANDS_ME_CODE),
        # Owned by apps/web/e2e/living-islands-league.spec.ts (Living Islands port slice 11).
        (LIVING_ISLANDS_LEAGUE_ID, LIVING_ISLANDS_LEAGUE_EMAIL, LIVING_ISLANDS_LEAGUE_CODE),
        # Owned by apps/web/e2e/living-islands-gat.spec.ts (Living Islands port slice 10).
        (LIVING_ISLANDS_GAT_ID, LIVING_ISLANDS_GAT_EMAIL, LIVING_ISLANDS_GAT_CODE),
        # Owned by apps/web/e2e/living-islands-writing.spec.ts (Living Islands port slice 8).
        (LIVING_ISLANDS_WRITING_ID, LIVING_ISLANDS_WRITING_EMAIL, LIVING_ISLANDS_WRITING_CODE),
        (LIVING_ISLANDS_GAT_LIVE_ID, LIVING_ISLANDS_GAT_LIVE_EMAIL, LIVING_ISLANDS_GAT_LIVE_CODE),
        # Owned by apps/web/e2e/living-islands-parent.spec.ts (parent accounts).
        (LIVING_ISLANDS_PARENT_CHILD_ID, LIVING_ISLANDS_PARENT_CHILD_EMAIL, LIVING_ISLANDS_PARENT_CHILD_CODE),
        # Owned by apps/web/e2e/axe-accessibility.spec.ts (automatic accessibility check).
        (AXE_LEARNER_ID, AXE_LEARNER_EMAIL, AXE_LEARNER_CODE),
    )
    with psycopg.connect(database_url) as connection:
        existing = connection.execute(
            "select count(*) from auth.users where id = any(%s::uuid[])",
            ([row[0] for row in (*identities, *students, *gat_students)],),
        ).fetchone()[0]
        if existing:
            raise SystemExit("The E2E database already contains fixture identities; recreate it.")
        # Synthetic GAT uses test authentication only, without inventing live enrolment policy.
        for user_id, email in gat_students:
            connection.execute(
                "insert into auth.users(id, email) values (%s, %s)", (user_id, email)
            )
        sec1_version = _current_course_version(connection, "g3-sec1-math")
        if sec1_version is None:
            raise SystemExit("Import the current course catalogue before seeding E2E identities.")
        sec2_version = _current_course_version(connection, "g3-sec2-math")
        if sec2_version is None:
            raise SystemExit("Import both Mathematics courses before seeding E2E identities.")
        for user_id, email, role in identities:
            connection.execute(
                "insert into auth.users(id, email) values (%s, %s)", (user_id, email)
            )
            connection.execute(
                """
                insert into profiles(id, email, display_name, role)
                values (%s, %s, %s, %s)
                """,
                (user_id, email, role.replace("_", " ").title(), role),
            )
        for user_id, email, invitation_code in students:
            connection.execute(
                "insert into auth.users(id, email) values (%s, %s)", (user_id, email)
            )
            connection.execute(
                """
                insert into beta_invitations(
                    token_sha256, email, course_version_id, max_uses,
                    expires_at, created_by, participant
                ) values (%s, %s, %s, 1, now() + interval '1 day', %s, 'adult')
                """,
                (_digest(invitation_code), email, sec1_version, ACADEMIC_ADMIN_ID),
            )
        connection.execute(
            """
            insert into beta_invitations(
                token_sha256, email, course_version_id, max_uses,
                expires_at, created_by, participant
            ) values (%s, %s, %s, 1, now() + interval '1 day', %s, 'adult')
            """,
            (
                _digest(SEC3_TWO_COURSE_SEC2_CODE),
                SEC3_TWO_COURSE_EMAIL,
                sec2_version,
                ACADEMIC_ADMIN_ID,
            ),
        )
        for user_id, email, code in (
            (SEC3_ONE_INVITATION_ID, SEC3_ONE_INVITATION_EMAIL, SEC3_ONE_INVITATION_CODE),
            (SEC3_DIAGNOSTIC_ID, SEC3_DIAGNOSTIC_EMAIL, SEC3_DIAGNOSTIC_CODE),
        ):
            connection.execute(
                "insert into auth.users(id, email) values (%s, %s)", (user_id, email)
            )
            track_invitation = connection.execute(
                """
                insert into beta_invitations(
                    token_sha256, email, course_version_id, target_track, max_uses,
                    expires_at, created_by, participant
                ) values (%s, %s, %s, 'sec3-entry', 1, now() + interval '1 day', %s, 'adult')
                returning id
                """,
                (_digest(code), email, sec1_version, ACADEMIC_ADMIN_ID),
            ).fetchone()[0]
            connection.execute(
                """
                insert into beta_invitation_additional_courses(invitation_id, course_version_id)
                values (%s, %s)
                """,
                (track_invitation, sec2_version),
            )
        connection.execute("insert into auth.users(id, email) values (%s, %s)", (PARENT_ID, PARENT_EMAIL))
        connection.execute(
            "insert into auth.users(id, email) values (%s, %s)", (AXE_PARENT_ID, AXE_PARENT_EMAIL)
        )
        _publish_diagnostics_for_e2e(connection)
        seeded_review = connection.execute(
            """
            insert into question_progress(
                student_id, question_id, latest_question_version_id, state,
                attempts_total, incorrect_total, last_attempted_at, due_at,
                interval_days, review_stage, review_streak, last_resolution
            )
            select %s, questions.id, versions.id, 'gave_up',
                   2, 2, now() - interval '2 days 1 hour', now() - interval '1 hour',
                   2, 0, 0, 'gave_up'
            from math_questions questions
            join math_question_versions versions on versions.question_id = questions.id
            where questions.stable_key = %s and versions.is_current
            """,
            (SEC3_REVIEW_ID, SEC3_REVIEW_DUE_QUESTION_KEY),
        ).rowcount
        # The same due Give up for the Living Islands review journey's own learner.
        seeded_review += connection.execute(
            """
            insert into question_progress(
                student_id, question_id, latest_question_version_id, state,
                attempts_total, incorrect_total, last_attempted_at, due_at,
                interval_days, review_stage, review_streak, last_resolution
            )
            select %s, questions.id, versions.id, 'gave_up',
                   2, 2, now() - interval '2 days 1 hour', now() - interval '1 hour',
                   2, 0, 0, 'gave_up'
            from math_questions questions
            join math_question_versions versions on versions.question_id = questions.id
            where questions.stable_key = %s and versions.is_current
            """,
            (LIVING_ISLANDS_REVIEW_ID, SEC3_REVIEW_DUE_QUESTION_KEY),
        ).rowcount
        if seeded_review != 2:
            raise SystemExit("Import the question catalogue before seeding E2E identities.")
    print(f"Seeded two administrators and {len(students) + 2} invitation-only learners.")


if __name__ == "__main__":
    main()
