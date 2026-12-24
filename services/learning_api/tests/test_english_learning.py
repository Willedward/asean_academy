import asyncio
import json
from pathlib import Path

import httpx

from learning_api.config import Settings
from learning_api.english_essay_marking import process_essay_marking_job
from learning_api.english_essay_service import EnglishEssayService
from learning_api.main import create_app

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]


def application(*, allow_drafts: bool = True):
    return create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=REPOSITORY_ROOT,
            allow_draft_content=allow_drafts,
            development_learner_id="english-development-learner",
            rate_limits_enabled=False,
        )
    )


def request(app, method: str, path: str, **kwargs):
    async def send():
        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.request(method, path, **kwargs)

    return asyncio.run(send())


def create_session(
    app,
    key: str,
    *,
    mode: str = "guided_practice",
    lesson_key: str = "e1-lesson-01",
):
    return request(
        app,
        "POST",
        "/api/v1/english/practice-sessions",
        headers={"Idempotency-Key": key},
        json={"lesson_key": lesson_key, "mode": mode},
    )


def submit(app, session_id: str, question: dict, answer: str | list[str], key: str):
    return request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": key},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {"1": answer},
        },
    )


def seed_checkpoint_prerequisites(app, *lesson_keys: str):
    request(app, "GET", "/api/v1/english/progress")
    repository = app.state.english_learning_repository
    for lesson_key in lesson_keys:
        repository.lesson_progress[("english-development-learner", lesson_key)] = {
            "lesson_key": lesson_key,
            "lesson_revision": 1,
            "state": "proficient",
            "question_count": 1,
            "resolved_count": 1,
            "correct_count": 1,
            "incorrect_count": 0,
            "retry_question_count": 0,
            "last_session_id": None,
            "updated_at": "2026-10-28T00:00:00+00:00",
        }


def seed_e1_checkpoint_prerequisites(app):
    seed_checkpoint_prerequisites(app, "e1-lesson-01", "e1-lesson-06")


def create_checkpoint(app, key: str, *, module_code: str = "E1"):
    return request(
        app,
        "POST",
        "/api/v1/english/checkpoint-sessions",
        headers={"Idempotency-Key": key},
        json={"module_code": module_code},
    )


def submit_checkpoint(app, session_id: str, question: dict, answers: dict, key: str):
    return request(
        app,
        "POST",
        "/api/v1/english/checkpoint-attempts",
        headers={"Idempotency-Key": key},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": answers,
        },
    )


def diagnostic_answers(question_key: str) -> dict:
    source = json.loads(
        (
            REPOSITORY_ROOT / "backend_resources/english/v1/questions" / f"{question_key}.json"
        ).read_text()
    )
    answers = {}
    for part in source["parts"]:
        response = part["response"]
        if response["type"] == "single_choice":
            answer = response["correct_key"]
        elif response["type"] == "multiple_response":
            answer = response["correct_keys"]
        else:
            answer = response["canonical_answer"]
        answers[str(part["position"])] = answer
    return answers


def complete_diagnostic(app, session_id: str, key_prefix: str):
    attempts = []
    while True:
        next_response = request(
            app, "GET", f"/api/v1/english/diagnostic-sessions/{session_id}/next"
        )
        assert next_response.status_code == 200, next_response.text
        if next_response.json()["status"] == "completed":
            return attempts
        question = next_response.json()["question"]
        attempt = request(
            app,
            "POST",
            "/api/v1/english/diagnostic-attempts",
            headers={"Idempotency-Key": f"{key_prefix}-{len(attempts) + 1}"},
            json={
                "session_id": session_id,
                "question_key": question["stable_key"],
                "question_revision": question["revision"],
                "answers": diagnostic_answers(question["stable_key"]),
            },
        )
        assert attempt.status_code == 200, attempt.text
        attempts.append((question, attempt.json()))


def test_draft_english_foundation_is_hidden_without_preview_flag():
    response = request(application(allow_drafts=False), "GET", "/api/v1/english/course-map")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "english_course_not_found"


def test_essay_prompt_is_hidden_without_preview_flag():
    response = request(
        application(allow_drafts=False), "GET", "/api/v1/english/essay-prompts/current"
    )

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "essay_prompt_not_found"


def test_owned_essay_draft_is_idempotent_refresh_safe_and_conflict_protected():
    app = application()
    prompt = request(app, "GET", "/api/v1/english/essay-prompts/current")
    assert prompt.status_code == 200, prompt.text
    assert prompt.json()["stable_key"] == "english-essay-prompt-school-learning-transfer-v1"
    assert prompt.json()["time_limit_evidence"] == "candidate_reported"
    assert prompt.json()["word_count_status"] == "guidance"
    assert prompt.json()["development_preview"] is True

    stale_prompt = request(
        app,
        "POST",
        "/api/v1/english/essay-drafts",
        headers={"Idempotency-Key": "essay-draft-stale-prompt"},
        json={
            "prompt_key": "english-essay-prompt-school-learning-transfer-v1",
            "prompt_revision": 99,
        },
    )
    assert stale_prompt.status_code == 409
    assert stale_prompt.json()["error"]["code"] == "essay_prompt_changed"

    created = request(
        app,
        "POST",
        "/api/v1/english/essay-drafts",
        headers={"Idempotency-Key": "essay-draft-create"},
        json={
            "prompt_key": "english-essay-prompt-school-learning-transfer-v1",
            "prompt_revision": 2,
        },
    )
    assert created.status_code == 201, created.text
    draft = created.json()
    assert draft["body"] == ""
    assert draft["word_count"] == 0
    assert draft["edit_revision"] == 1
    assert draft["submission_available"] is True
    assert draft["ai_feedback_available"] is False

    repeated = request(
        app,
        "POST",
        "/api/v1/english/essay-drafts",
        headers={"Idempotency-Key": "essay-draft-create"},
        json={
            "prompt_key": "english-essay-prompt-school-learning-transfer-v1",
            "prompt_revision": 2,
        },
    )
    assert repeated.status_code == 201, repeated.text
    assert repeated.json()["draft_id"] == draft["draft_id"]

    content = "I learned to plan carefully. I now use that skill beyond school."
    saved = request(
        app,
        "PATCH",
        f"/api/v1/english/essay-drafts/{draft['draft_id']}",
        json={"body": content, "expected_edit_revision": 1},
    )
    assert saved.status_code == 200, saved.text
    assert saved.json()["body"] == content
    assert saved.json()["word_count"] == 12
    assert saved.json()["edit_revision"] == 2

    restored = request(app, "GET", f"/api/v1/english/essay-drafts/{draft['draft_id']}")
    assert restored.status_code == 200, restored.text
    assert restored.json() == saved.json()

    stale = request(
        app,
        "PATCH",
        f"/api/v1/english/essay-drafts/{draft['draft_id']}",
        json={"body": "A stale tab must not overwrite this.", "expected_edit_revision": 1},
    )
    assert stale.status_code == 409
    assert stale.json()["error"]["code"] == "essay_draft_conflict"
    assert "body" not in json.dumps(stale.json())

    after_conflict = request(app, "GET", f"/api/v1/english/essay-drafts/{draft['draft_id']}")
    assert after_conflict.json()["body"] == content


def test_essay_pre_submit_checks_and_immutable_submission_revisions():
    app = application()
    created = request(
        app,
        "POST",
        "/api/v1/english/essay-drafts",
        headers={"Idempotency-Key": "essay-submission-draft"},
        json={
            "prompt_key": "english-essay-prompt-school-learning-transfer-v1",
            "prompt_revision": 2,
        },
    )
    assert created.status_code == 201, created.text
    draft_id = created.json()["draft_id"]

    empty_checks = request(
        app,
        "POST",
        f"/api/v1/english/essay-drafts/{draft_id}/pre-submit",
        json={"expected_edit_revision": 1},
    )
    assert empty_checks.status_code == 200, empty_checks.text
    assert empty_checks.json()["can_submit"] is False
    assert any(
        check["check_key"] == "content_present" and check["status"] == "block"
        for check in empty_checks.json()["checks"]
    )

    content = "I learned to plan carefully.\n\nI now use that skill beyond school."
    saved = request(
        app,
        "PATCH",
        f"/api/v1/english/essay-drafts/{draft_id}",
        json={"body": content, "expected_edit_revision": 1},
    )
    assert saved.status_code == 200, saved.text
    assert saved.json()["edit_revision"] == 2

    stale_checks = request(
        app,
        "POST",
        f"/api/v1/english/essay-drafts/{draft_id}/pre-submit",
        json={"expected_edit_revision": 1},
    )
    assert stale_checks.status_code == 409
    assert stale_checks.json()["error"]["code"] == "essay_draft_conflict"

    checks = request(
        app,
        "POST",
        f"/api/v1/english/essay-drafts/{draft_id}/pre-submit",
        json={"expected_edit_revision": 2},
    )
    assert checks.status_code == 200, checks.text
    preview = checks.json()
    assert preview["can_submit"] is True
    assert preview["word_count"] == 12
    assert preview["paragraph_count"] == 2
    assert preview["prompt_revision"] == 2
    assert preview["rubric_key"] == "english-essay-rubric-instructional-v1"
    assert preview["rubric_revision"] == 2
    assert preview["continuous_timing_observed"] is False

    not_confirmed = request(
        app,
        "POST",
        "/api/v1/english/essay-submissions",
        headers={"Idempotency-Key": "essay-submission-one"},
        json={
            "draft_id": draft_id,
            "expected_edit_revision": 2,
            "confirmed": False,
        },
    )
    assert not_confirmed.status_code == 422

    submitted = request(
        app,
        "POST",
        "/api/v1/english/essay-submissions",
        headers={"Idempotency-Key": "essay-submission-one"},
        json={
            "draft_id": draft_id,
            "expected_edit_revision": 2,
            "confirmed": True,
        },
    )
    assert submitted.status_code == 201, submitted.text
    first = submitted.json()
    assert first["body"] == content
    assert first["draft_edit_revision"] == 2
    assert first["submission_revision"] == 1
    assert first["immutable"] is True
    assert first["ai_feedback_available"] is False
    assert first["official_score_available"] is False

    repeated = request(
        app,
        "POST",
        "/api/v1/english/essay-submissions",
        headers={"Idempotency-Key": "essay-submission-one"},
        json={
            "draft_id": draft_id,
            "expected_edit_revision": 2,
            "confirmed": True,
        },
    )
    assert repeated.status_code == 201, repeated.text
    assert repeated.json()["submission_id"] == first["submission_id"]

    duplicate_revision = request(
        app,
        "POST",
        "/api/v1/english/essay-submissions",
        headers={"Idempotency-Key": "essay-submission-duplicate-revision"},
        json={
            "draft_id": draft_id,
            "expected_edit_revision": 2,
            "confirmed": True,
        },
    )
    assert duplicate_revision.status_code == 409
    assert duplicate_revision.json()["error"]["code"] == ("essay_revision_already_submitted")

    revised_content = content + " The second revision adds a concrete example."
    revised = request(
        app,
        "PATCH",
        f"/api/v1/english/essay-drafts/{draft_id}",
        json={"body": revised_content, "expected_edit_revision": 2},
    )
    assert revised.status_code == 200, revised.text
    second = request(
        app,
        "POST",
        "/api/v1/english/essay-submissions",
        headers={"Idempotency-Key": "essay-submission-two"},
        json={
            "draft_id": draft_id,
            "expected_edit_revision": 3,
            "confirmed": True,
        },
    )
    assert second.status_code == 201, second.text
    assert second.json()["submission_revision"] == 2
    assert second.json()["body"] == revised_content
    assert app.state.english_essay_repository.submissions[first["submission_id"]]["body"] == content


def test_essay_self_review_covers_the_pinned_rubric_without_creating_a_score():
    app = application()
    created = request(
        app,
        "POST",
        "/api/v1/english/essay-drafts",
        headers={"Idempotency-Key": "self-review-draft"},
        json={
            "prompt_key": "english-essay-prompt-school-learning-transfer-v1",
            "prompt_revision": 2,
        },
    )
    draft_id = created.json()["draft_id"]
    before_submission = request(
        app, "GET", f"/api/v1/english/essay-drafts/{draft_id}/latest-submission"
    )
    assert before_submission.status_code == 200
    assert before_submission.json() == {"submission": None}

    saved = request(
        app,
        "PATCH",
        f"/api/v1/english/essay-drafts/{draft_id}",
        json={
            "body": (
                "Planning a group project taught me to listen before choosing a solution.\n\n"
                "I now use that process when my family makes travel plans."
            ),
            "expected_edit_revision": 1,
        },
    )
    submitted = request(
        app,
        "POST",
        "/api/v1/english/essay-submissions",
        headers={"Idempotency-Key": "self-review-submission"},
        json={
            "draft_id": draft_id,
            "expected_edit_revision": saved.json()["edit_revision"],
            "confirmed": True,
        },
    )
    assert submitted.status_code == 201, submitted.text
    submission_id = submitted.json()["submission_id"]

    latest = request(app, "GET", f"/api/v1/english/essay-drafts/{draft_id}/latest-submission")
    assert latest.status_code == 200, latest.text
    assert latest.json()["submission"]["submission_id"] == submission_id

    workspace = request(
        app,
        "GET",
        f"/api/v1/english/essay-submissions/{submission_id}/self-review",
    )
    assert workspace.status_code == 200, workspace.text
    review_workspace = workspace.json()
    assert review_workspace["rubric_revision"] == 2
    assert len(review_workspace["criteria"]) == 4
    assert review_workspace["self_review"] is None
    assert "not an official ASEAN Scholarship score" in review_workspace["learner_disclaimer"]

    reflections = [
        {
            "criterion_key": criterion["criterion_key"],
            "selected_band_level": 3,
            "evidence_note": f"I can see evidence for {criterion['title']} in my response.",
            "improvement_action": f"I will strengthen {criterion['title'].lower()} next.",
        }
        for criterion in review_workspace["criteria"]
    ]
    incomplete = request(
        app,
        "POST",
        f"/api/v1/english/essay-submissions/{submission_id}/self-review",
        headers={"Idempotency-Key": "self-review-incomplete"},
        json={
            "criterion_reflections": reflections[:-1],
            "overall_reflection": "My next revision needs more precise support.",
            "disclaimer_acknowledged": True,
        },
    )
    assert incomplete.status_code == 422
    assert incomplete.json()["error"]["code"] == "essay_self_review_incomplete"

    not_acknowledged = request(
        app,
        "POST",
        f"/api/v1/english/essay-submissions/{submission_id}/self-review",
        headers={"Idempotency-Key": "self-review-not-acknowledged"},
        json={
            "criterion_reflections": reflections,
            "overall_reflection": "My next revision needs more precise support.",
            "disclaimer_acknowledged": False,
        },
    )
    assert not_acknowledged.status_code == 422

    completed = request(
        app,
        "POST",
        f"/api/v1/english/essay-submissions/{submission_id}/self-review",
        headers={"Idempotency-Key": "self-review-complete"},
        json={
            "criterion_reflections": reflections,
            "overall_reflection": "My next revision needs more precise support.",
            "disclaimer_acknowledged": True,
        },
    )
    assert completed.status_code == 201, completed.text
    review = completed.json()
    assert review["immutable"] is True
    assert review["learner_authored"] is True
    assert review["ai_feedback_available"] is False
    assert review["official_score_available"] is False
    assert "score" not in review
    assert len(review["criterion_reflections"]) == 4
    assert review["criterion_reflections"][0]["selected_band_label"] == "Developing"

    repeated = request(
        app,
        "POST",
        f"/api/v1/english/essay-submissions/{submission_id}/self-review",
        headers={"Idempotency-Key": "self-review-complete"},
        json={
            "criterion_reflections": reflections,
            "overall_reflection": "My next revision needs more precise support.",
            "disclaimer_acknowledged": True,
        },
    )
    assert repeated.status_code == 201
    assert repeated.json()["self_review_id"] == review["self_review_id"]

    duplicate = request(
        app,
        "POST",
        f"/api/v1/english/essay-submissions/{submission_id}/self-review",
        headers={"Idempotency-Key": "self-review-duplicate"},
        json={
            "criterion_reflections": reflections,
            "overall_reflection": "A changed reflection must not replace the first one.",
            "disclaimer_acknowledged": True,
        },
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["error"]["code"] == ("essay_self_review_already_completed")

    restored = request(
        app,
        "GET",
        f"/api/v1/english/essay-submissions/{submission_id}/self-review",
    )
    assert restored.status_code == 200
    assert restored.json()["self_review"]["self_review_id"] == review["self_review_id"]
    assert restored.json()["self_review"]["overall_reflection"] == (
        "My next revision needs more precise support."
    )


def _completed_essay_self_review(app, key: str) -> str:
    created = request(
        app,
        "POST",
        "/api/v1/english/essay-drafts",
        headers={"Idempotency-Key": f"{key}-draft"},
        json={
            "prompt_key": "english-essay-prompt-school-learning-transfer-v1",
            "prompt_revision": 2,
        },
    )
    draft_id = created.json()["draft_id"]
    saved = request(
        app,
        "PATCH",
        f"/api/v1/english/essay-drafts/{draft_id}",
        json={
            "body": (
                "Planning a group project taught me to listen before choosing a solution.\n\n"
                "I now use that process when my family makes travel plans."
            ),
            "expected_edit_revision": 1,
        },
    )
    submitted = request(
        app,
        "POST",
        "/api/v1/english/essay-submissions",
        headers={"Idempotency-Key": f"{key}-submission"},
        json={
            "draft_id": draft_id,
            "expected_edit_revision": saved.json()["edit_revision"],
            "confirmed": True,
        },
    )
    submission_id = submitted.json()["submission_id"]
    workspace = request(
        app,
        "GET",
        f"/api/v1/english/essay-submissions/{submission_id}/self-review",
    ).json()
    completed = request(
        app,
        "POST",
        f"/api/v1/english/essay-submissions/{submission_id}/self-review",
        headers={"Idempotency-Key": f"{key}-self-review"},
        json={
            "criterion_reflections": [
                {
                    "criterion_key": criterion["criterion_key"],
                    "selected_band_level": 3,
                    "evidence_note": f"Evidence for {criterion['title']}.",
                    "improvement_action": f"Improve {criterion['title']}.",
                }
                for criterion in workspace["criteria"]
            ],
            "overall_reflection": "Keep the clear focus and add precise detail.",
            "disclaimer_acknowledged": True,
        },
    )
    assert completed.status_code == 201, completed.text
    return submission_id


def test_essay_fixture_marking_job_is_async_idempotent_and_score_free():
    app = application()
    submission_id = _completed_essay_self_review(app, "fixture-marking")

    allowance_before = request(app, "GET", "/api/v1/english/essay-feedback/allowance")
    assert allowance_before.status_code == 200
    assert allowance_before.json() == {
        "live_feedback_available": False,
        "availability": "provider_not_released",
        "monthly_feedback_limit": 15,
        "monthly_feedback_remaining": 0,
        "resets_at": allowance_before.json()["resets_at"],
        "fixture_feedback_consumes_allowance": False,
        "learner_notice": (
            "Development fixture feedback is free and does not use the future "
            "live-feedback allowance."
        ),
    }

    empty = request(
        app,
        "GET",
        f"/api/v1/english/essay-submissions/{submission_id}/marking",
    )
    assert empty.status_code == 200
    assert empty.json()["job"] is None

    queued = request(
        app,
        "POST",
        f"/api/v1/english/essay-submissions/{submission_id}/marking-jobs",
        headers={"Idempotency-Key": "fixture-marking-job"},
    )
    assert queued.status_code == 202, queued.text
    assert queued.json()["job"]["status"] == "queued"
    assert queued.json()["job"]["external_provider_used"] is False

    restored = request(
        app,
        "GET",
        f"/api/v1/english/essay-submissions/{submission_id}/marking",
    )
    assert restored.status_code == 200, restored.text
    result = restored.json()
    assert result["job"]["status"] == "succeeded"
    assert result["job"]["attempt_count"] == 1
    assert result["feedback"]["fixture_version"] == "english-essay-fixture-v1"
    assert result["feedback"]["fixture_generated"] is True
    assert result["feedback"]["ai_feedback_available"] is False
    assert result["feedback"]["official_score_available"] is False
    assert "score" not in result["feedback"]
    assert len(result["feedback"]["criterion_feedback"]) == 4
    assert "not a live AI marker" in result["feedback"]["learner_disclaimer"]

    repeated = request(
        app,
        "POST",
        f"/api/v1/english/essay-submissions/{submission_id}/marking-jobs",
        headers={"Idempotency-Key": "fixture-marking-job"},
    )
    assert repeated.status_code == 202
    assert repeated.json()["job"]["job_id"] == result["job"]["job_id"]
    assert repeated.json()["feedback"]["feedback_id"] == result["feedback"]["feedback_id"]
    allowance_after = request(app, "GET", "/api/v1/english/essay-feedback/allowance")
    assert allowance_after.json() == allowance_before.json()


def test_essay_fixture_marking_worker_retries_then_stops_permanently():
    app = application()
    submission_id = _completed_essay_self_review(app, "fixture-failure")
    service = EnglishEssayService(
        REPOSITORY_ROOT,
        app.state.english_essay_repository,
        "english-development-learner",
        allow_drafts=True,
    )
    queued = service.enqueue_marking_job(submission_id, idempotency_key="fixture-failure-job")
    job_id = queued.job.job_id

    class FailingMarker:
        def mark(self, job):
            raise RuntimeError(f"fixture failed for {job['job_id']}")

    for expected_attempt in range(1, 4):
        assert (
            process_essay_marking_job(
                service.repository,
                job_id,
                marker=FailingMarker(),
                worker_id="test-worker",
                retry_delay_seconds=0,
            )
            is False
        )
        state = service.marking_workspace(submission_id)
        assert state.job.attempt_count == expected_attempt
        assert state.feedback is None
        assert state.job.status == (
            "permanent_failed" if expected_attempt == 3 else "retryable_failed"
        )
    assert process_essay_marking_job(service.repository, job_id) is False


def test_essay_history_feedback_report_and_usefulness_are_revision_pinned():
    app = application()
    submission_id = _completed_essay_self_review(app, "feedback-report")
    repository = app.state.english_essay_repository
    submission = repository.submissions[submission_id]
    quote = "Planning a group project taught me to listen before choosing a solution."
    feedback_id = "11111111-1111-4111-8111-111111111111"
    repository.provider_feedback[feedback_id] = {
        "feedback_id": feedback_id,
        "learner_id": "english-development-learner",
        "submission_id": submission_id,
        "rubric_key": submission["rubric_key"],
        "rubric_revision": submission["rubric_revision"],
        "schema_version": "english-essay-provider-feedback-v1",
        "validation_version": "english-essay-evidence-validation-v1",
        "preparation_estimate": "developing",
        "criterion_feedback": [
            {
                "criterion_key": criterion_key,
                "criterion_title": criterion_title,
                "preparation_level": 3,
                "evidence_spans": [{"quote": quote, "start": 0, "end": len(quote)}],
                "what_works": "The response uses a relevant personal example.",
                "next_step": "Explain one consequence of the learning experience.",
            }
            for criterion_key, criterion_title in (
                ("task_fulfilment", "Task fulfilment and focus"),
                ("organisation_cohesion", "Organisation and cohesion"),
                ("development_evidence", "Development and evidence"),
                ("language_control", "Language control and precision"),
            )
        ],
        "overall_summary": "The response is relevant and ready for focused development.",
        "strengths": ["A concrete example anchors the response."],
        "priorities": [
            "Explain why the learning mattered.",
            "Connect the example to a broader application.",
        ],
        "revision_task": "Add two sentences explaining the example's consequence.",
        "transfer_goal": "Connect each future example to the central insight.",
        "learner_disclaimer": (
            "This is a NextScholar AI preparation estimate based on an instructional "
            "rubric. It is not an official ASEAN Scholarship score, result or admission "
            "prediction."
        ),
        "created_at": "2026-11-01T08:00:00+00:00",
    }

    report = request(
        app,
        "GET",
        f"/api/v1/english/essay-submissions/{submission_id}/feedback-report",
    )
    assert report.status_code == 200, report.text
    payload = report.json()
    assert payload["submission"]["body"] == submission["body"]
    assert payload["feedback"]["feedback_source"] == "validated_ai"
    assert payload["feedback"]["criterion_feedback"][0]["evidence_spans"] == [
        {"quote": quote, "start": 0, "end": len(quote)}
    ]
    assert payload["feedback"]["official_score_available"] is False
    assert payload["usefulness_response"] is None
    assert "provider_name" not in json.dumps(payload)
    assert "cost" not in json.dumps(payload)
    assert "token" not in json.dumps(payload)

    usefulness = request(
        app,
        "POST",
        f"/api/v1/english/essay-submissions/{submission_id}/feedback-usefulness",
        headers={"Idempotency-Key": f"essay-feedback-usefulness:{feedback_id}"},
        json={
            "feedback_id": feedback_id,
            "feedback_source": "validated_ai",
            "rating": "helpful",
            "note": "The two priorities gave me a clear revision order.",
        },
    )
    assert usefulness.status_code == 201, usefulness.text
    assert usefulness.json()["rating"] == "helpful"
    assert usefulness.json()["immutable"] is True

    repeated = request(
        app,
        "POST",
        f"/api/v1/english/essay-submissions/{submission_id}/feedback-usefulness",
        headers={"Idempotency-Key": f"essay-feedback-usefulness:{feedback_id}"},
        json={
            "feedback_id": feedback_id,
            "feedback_source": "validated_ai",
            "rating": "helpful",
            "note": "The two priorities gave me a clear revision order.",
        },
    )
    assert repeated.status_code == 201
    assert repeated.json()["usefulness_id"] == usefulness.json()["usefulness_id"]

    replacement = request(
        app,
        "POST",
        f"/api/v1/english/essay-submissions/{submission_id}/feedback-usefulness",
        headers={"Idempotency-Key": "essay-feedback-usefulness-replacement"},
        json={
            "feedback_id": feedback_id,
            "feedback_source": "validated_ai",
            "rating": "not_helpful",
            "note": None,
        },
    )
    assert replacement.status_code == 409
    assert replacement.json()["error"]["code"] == ("essay_feedback_usefulness_already_recorded")

    history = request(
        app,
        "GET",
        f"/api/v1/english/essay-drafts/{submission['draft_id']}/history",
    )
    assert history.status_code == 200, history.text
    assert history.json()["submissions"][0] == {
        "submission_id": submission_id,
        "submission_revision": 1,
        "draft_edit_revision": submission["draft_edit_revision"],
        "word_count": submission["word_count"],
        "paragraph_count": submission["paragraph_count"],
        "submitted_at": submission["submitted_at"].replace("+00:00", "Z"),
        "feedback_id": feedback_id,
        "feedback_source": "validated_ai",
        "feedback_created_at": "2026-11-01T08:00:00Z",
        "usefulness_rating": "helpful",
    }

    restored = request(
        app,
        "GET",
        f"/api/v1/english/essay-submissions/{submission_id}/feedback-report",
    )
    assert restored.json()["usefulness_response"]["rating"] == "helpful"
    assert restored.json()["submission"]["body"] == submission["body"]


def test_protected_english_baseline_routes_scores_and_withholds_early_feedback():
    app = application()

    next_action = request(app, "GET", "/api/v1/english/diagnostics/next")
    assert next_action.status_code == 200, next_action.text
    assert next_action.json() == {
        "status": "start",
        "purpose": "baseline",
        "session_id": None,
        "result_session_id": None,
        "title": "English Core baseline form A",
        "message": (
            "Complete 43 objective parts independently. Feedback remains hidden until the "
            "full form is complete."
        ),
        "estimated_minutes": 60,
        "question_count": 5,
        "expected_part_count": 43,
    }

    created = request(
        app,
        "POST",
        "/api/v1/english/diagnostic-sessions",
        headers={"Idempotency-Key": "english-baseline-create"},
        json={"expected_purpose": "baseline"},
    )
    assert created.status_code == 201, created.text
    body = created.json()
    assert body["form_key"] == "english-baseline-sec3-id-v1"
    assert body["expected_part_count"] == 43
    assert body["score"] is None
    assert body["task_scores"] == []

    attempts = complete_diagnostic(app, body["session_id"], "english-baseline-answer")
    assert [question["stable_key"] for question, _ in attempts] == [
        "ev-l5-201",
        "eb-l5-201",
        "eo-l5-201",
        "er-l5-201",
        "er-l5-204",
    ]
    for question, attempt in attempts[:-1]:
        encoded = json.dumps(question)
        assert "correct_key" not in encoded
        assert "correct_keys" not in encoded
        assert "canonical_answer" not in encoded
        assert attempt["diagnostic_completed"] is False
        assert attempt["session"]["score"] is None
        assert attempt["session"]["correct_parts"] == 0
        assert attempt["session"]["total_parts"] == 0
        assert "correct" not in attempt

    final = attempts[-1][1]
    assert final["diagnostic_completed"] is True
    assert final["session"]["correct_parts"] == 43
    assert final["session"]["total_parts"] == 43
    assert final["session"]["percentage"] == 100
    assert final["session"]["band"] == "secure"
    assert len(final["session"]["task_scores"]) == 4
    assert all(score["percentage"] == 100 for score in final["session"]["task_scores"])

    result = request(
        app,
        "GET",
        f"/api/v1/english/diagnostic-sessions/{body['session_id']}/result",
    )
    assert result.status_code == 200, result.text
    assert result.json()["percentage"] == 100
    assert {score["recommended_lesson_key"] for score in result.json()["task_scores"]} == {
        "e1-lesson-01",
        "e3-lesson-01",
        "e4-lesson-01",
        "e5-lesson-01",
    }

    after = request(app, "GET", "/api/v1/english/diagnostics/next")
    assert after.status_code == 200, after.text
    assert after.json()["status"] == "baseline_complete"
    assert after.json()["result_session_id"] == body["session_id"]


def test_english_endline_unlocks_only_after_sprint_mastery_and_uses_disjoint_form():
    app = application()
    created = request(
        app,
        "POST",
        "/api/v1/english/diagnostic-sessions",
        headers={"Idempotency-Key": "english-baseline-before-endline"},
        json={"expected_purpose": "baseline"},
    ).json()
    baseline_questions = {
        question["stable_key"]
        for question, _ in complete_diagnostic(
            app, created["session_id"], "english-baseline-before-endline-answer"
        )
    }

    course = request(app, "GET", "/api/v1/english/course-map").json()
    sprint_lessons = {
        lesson["stable_key"]
        for module in course["modules"]
        for lesson in module["lessons"]
        if "sprint" in lesson["route_tags"]
    }
    seed_checkpoint_prerequisites(app, *sorted(sprint_lessons))
    repository = app.state.english_learning_repository
    for lesson_key in sprint_lessons:
        repository.lesson_progress[("english-development-learner", lesson_key)]["state"] = (
            "mastered"
        )

    next_action = request(app, "GET", "/api/v1/english/diagnostics/next")
    assert next_action.status_code == 200, next_action.text
    assert next_action.json()["status"] == "start"
    assert next_action.json()["purpose"] == "endline"

    endline = request(
        app,
        "POST",
        "/api/v1/english/diagnostic-sessions",
        headers={"Idempotency-Key": "english-endline-create"},
        json={"expected_purpose": "endline"},
    )
    assert endline.status_code == 201, endline.text
    assert endline.json()["form_key"] == "english-endline-sec3-id-v1"
    first = request(
        app,
        "GET",
        f"/api/v1/english/diagnostic-sessions/{endline.json()['session_id']}/next",
    ).json()["question"]
    assert first["stable_key"] == "ev-l5-202"
    assert first["stable_key"] not in baseline_questions


def test_e1_1_course_and_lesson_are_learner_safe_in_development_preview():
    app = application()

    course = request(app, "GET", "/api/v1/english/course-map")
    lesson = request(app, "GET", "/api/v1/english/lessons/e1-lesson-01")

    assert course.status_code == 200, course.text
    assert len(course.json()["modules"]) == 10
    assert course.json()["exam_profile"]["profile_key"] == ("asean-english-sec3-id-reported-v1")
    assert course.json()["exam_profile"]["excluded_task_types"] == [
        "editing_section",
        "own_words_short_answer",
    ]
    first = next(
        lesson
        for module in course.json()["modules"]
        for lesson in module["lessons"]
        if lesson["stable_key"] == "e1-lesson-01"
    )
    assert first == {
        "stable_key": "e1-lesson-01",
        "lesson_code": "E1.1",
        "position": 1,
        "title": "Meaning from local context",
        "outcome_code": "EV1.1",
        "outcome": (
            "Use definitions, examples, contrast, cause and tone around a word to test a "
            "possible meaning."
        ),
        "route_tags": ["full", "core", "sprint"],
        "content_status": "draft",
        "authored": True,
        "available": True,
        "href": "/english/lessons/e1-lesson-01",
        "progress_state": "not_started",
        "retry_question_count": 0,
    }
    assert lesson.status_code == 200, lesson.text
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"] == {
        "lesson_key": "e1-lesson-01",
        "question_count": 6,
        "available": False,
        "development_available": True,
        "retry_question_count": 0,
    }


def test_e1_checkpoint_is_locked_until_every_scoped_lesson_is_proficient():
    app = application()

    locked = create_checkpoint(app, "e1-checkpoint-locked")

    assert locked.status_code == 409, locked.text
    assert locked.json()["error"]["code"] == "english_checkpoint_locked"
    assert "e1-lesson-01" in locked.json()["error"]["message"]
    assert "e1-lesson-06" in locked.json()["error"]["message"]


def test_progress_exposes_checkpoint_readiness_attempts_and_latest_score():
    app = application()

    initial = request(app, "GET", "/api/v1/english/progress")
    assert initial.status_code == 200, initial.text
    checkpoints = initial.json()["checkpoints"]
    assert [item["module_code"] for item in checkpoints] == [
        "E0",
        "E1",
        "E2",
        "E3",
        "E4",
        "E5",
        "E6",
        "E7",
        "E8",
        "E9",
    ]
    e0 = checkpoints[0]
    assert e0 == {
        "module_code": "E0",
        "module_title": "Orientation, baseline and error language",
        "state": "locked",
        "mastery_lesson_keys": ["e0-lesson-01", "e0-lesson-02"],
        "question_count": 2,
        "passing_percentage": 75,
        "attempt_count": 0,
        "last_session_id": None,
        "last_form_key": None,
        "last_percentage": None,
    }

    seed_checkpoint_prerequisites(app, "e0-lesson-01", "e0-lesson-02")
    available = request(app, "GET", "/api/v1/english/progress").json()["checkpoints"][0]
    assert available["state"] == "available"

    created = create_checkpoint(app, "progress-checkpoint", module_code="E0")
    session_id = created.json()["session_id"]
    active = request(app, "GET", "/api/v1/english/progress").json()["checkpoints"][0]
    assert active["state"] == "in_progress"
    assert active["attempt_count"] == 1
    assert active["last_session_id"] == session_id

    for position, key in enumerate(("progress-first", "progress-second"), 1):
        question = request(
            app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next"
        ).json()["question"]
        wrong = {str(part["position"]): "A" for part in question["parts"]}
        submitted = submit_checkpoint(app, session_id, question, wrong, key)
        assert submitted.status_code == 200, submitted.text
        assert submitted.json()["checkpoint_completed"] is (position == 2)

    failed = request(app, "GET", "/api/v1/english/progress").json()["checkpoints"][0]
    assert failed["state"] == "available"
    assert failed["attempt_count"] == 1
    assert failed["last_form_key"] == "english-checkpoint-e0-orientation-a-v1"
    assert failed["last_percentage"] == 20


def test_e0_checkpoint_sequences_both_outcomes_without_early_feedback():
    app = application()
    seed_checkpoint_prerequisites(app, "e0-lesson-01", "e0-lesson-02")

    created = create_checkpoint(app, "e0-checkpoint-pass", module_code="E0")
    assert created.status_code == 201, created.text
    assert created.json()["form_key"] == "english-checkpoint-e0-orientation-a-v1"
    assert created.json()["mastery_lesson_keys"] == ["e0-lesson-01", "e0-lesson-02"]
    session_id = created.json()["session_id"]

    first = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    assert first["stable_key"] == "ex-l1-008"
    first_attempt = submit_checkpoint(
        app,
        session_id,
        first,
        {"1": "B", "2": "C", "3": "A"},
        "e0-checkpoint-first-group",
    )
    assert first_attempt.status_code == 200, first_attempt.text
    assert first_attempt.json()["checkpoint_completed"] is False
    assert first_attempt.json()["session"]["score"] is None
    assert first_attempt.json()["session"]["resolved_count"] == 1
    assert "parts" not in first_attempt.json()

    second = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    assert second["stable_key"] == "ex-l2-007"
    completed = submit_checkpoint(
        app,
        session_id,
        second,
        {"1": "D", "2": "B"},
        "e0-checkpoint-second-group",
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["checkpoint_completed"] is True
    assert completed.json()["session"]["score"] == 1
    assert completed.json()["session"]["passed"] is True

    progress_response = request(app, "GET", "/api/v1/english/progress").json()
    progress = progress_response["lessons"]
    by_key = {item["lesson_key"]: item for item in progress}
    assert by_key["e0-lesson-01"]["state"] == "mastered"
    assert by_key["e0-lesson-02"]["state"] == "mastered"
    e0_checkpoint = next(
        item for item in progress_response["checkpoints"] if item["module_code"] == "E0"
    )
    assert e0_checkpoint["state"] == "passed"
    assert e0_checkpoint["last_percentage"] == 100


def test_failed_e0_checkpoint_retake_uses_disjoint_form_b():
    app = application()
    seed_checkpoint_prerequisites(app, "e0-lesson-01", "e0-lesson-02")

    created = create_checkpoint(app, "e0-checkpoint-fail", module_code="E0")
    session_id = created.json()["session_id"]
    first = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    submit_checkpoint(
        app,
        session_id,
        first,
        {"1": "A", "2": "A", "3": "A"},
        "e0-checkpoint-fail-first",
    )
    second = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    failed = submit_checkpoint(
        app,
        session_id,
        second,
        {"1": "A", "2": "A"},
        "e0-checkpoint-fail-second",
    )
    assert failed.status_code == 200, failed.text
    assert failed.json()["session"]["score"] == 0.2
    assert failed.json()["session"]["passed"] is False

    retake = create_checkpoint(app, "e0-checkpoint-retake", module_code="E0")
    assert retake.status_code == 201, retake.text
    assert retake.json()["form_key"] == "english-checkpoint-e0-orientation-b-v1"
    retry_id = retake.json()["session_id"]
    retry_question = request(
        app, "GET", f"/api/v1/english/checkpoint-sessions/{retry_id}/next"
    ).json()["question"]
    assert retry_question["stable_key"] == "ex-l1-009"
    assert retry_question["stable_key"] not in {first["stable_key"], second["stable_key"]}


def test_e2_checkpoint_passes_and_records_sprint_grammar_mastery():
    app = application()
    seed_checkpoint_prerequisites(app, "e2-lesson-02")

    created = create_checkpoint(app, "e2-checkpoint-pass", module_code="E2")
    assert created.status_code == 201, created.text
    assert created.json()["form_key"] == "english-checkpoint-e2-grammar-a-v1"
    assert created.json()["mastery_lesson_keys"] == ["e2-lesson-02"]
    session_id = created.json()["session_id"]
    question = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    assert question["stable_key"] == "eg-l2-003"
    assert question["difficulty"] == 4
    assert "correct_key" not in json.dumps(question)

    completed = submit_checkpoint(
        app,
        session_id,
        question,
        {"1": "B", "2": "D", "3": "A", "4": "C", "5": "B"},
        "e2-checkpoint-pass-attempt",
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["checkpoint_completed"] is True
    assert completed.json()["session"]["score"] == 1
    assert completed.json()["session"]["passed"] is True
    assert "parts" not in completed.json()

    progress = request(app, "GET", "/api/v1/english/progress").json()["lessons"]
    by_key = {item["lesson_key"]: item for item in progress}
    assert by_key["e2-lesson-02"]["state"] == "mastered"


def test_failed_e2_checkpoint_retake_uses_disjoint_form_b():
    app = application()
    seed_checkpoint_prerequisites(app, "e2-lesson-02")

    created = create_checkpoint(app, "e2-checkpoint-fail", module_code="E2")
    session_id = created.json()["session_id"]
    question = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    failed = submit_checkpoint(
        app,
        session_id,
        question,
        {str(position): "A" for position in range(1, 6)},
        "e2-checkpoint-fail-attempt",
    )
    assert failed.status_code == 200, failed.text
    assert failed.json()["session"]["score"] == 0.2
    assert failed.json()["session"]["passed"] is False

    retake = create_checkpoint(app, "e2-checkpoint-retake", module_code="E2")
    assert retake.status_code == 201, retake.text
    assert retake.json()["form_key"] == "english-checkpoint-e2-grammar-b-v1"
    retry_id = retake.json()["session_id"]
    retry_question = request(
        app, "GET", f"/api/v1/english/checkpoint-sessions/{retry_id}/next"
    ).json()["question"]
    assert retry_question["stable_key"] == "eg-l2-004"
    assert retry_question["stable_key"] != question["stable_key"]


def test_e3_checkpoint_passes_with_a_learner_safe_complete_passage():
    app = application()
    seed_checkpoint_prerequisites(app, "e3-lesson-01")

    created = create_checkpoint(app, "e3-checkpoint-pass", module_code="E3")
    assert created.status_code == 201, created.text
    assert created.json()["form_key"] == "english-checkpoint-e3-banked-cloze-a-v1"
    assert created.json()["mastery_lesson_keys"] == ["e3-lesson-01"]
    session_id = created.json()["session_id"]
    question = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    assert question["stable_key"] == "eb-l1-006"
    assert question["difficulty"] == 4
    assert len(question["passage"]["paragraphs"]) == 3
    assert "{{1}}" in question["passage"]["paragraphs"][0]
    assert "{{5}}" in question["passage"]["paragraphs"][2]
    assert "correct_key" not in json.dumps(question)

    completed = submit_checkpoint(
        app,
        session_id,
        question,
        {"1": "B", "2": "D", "3": "A", "4": "C", "5": "E"},
        "e3-checkpoint-pass-attempt",
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["checkpoint_completed"] is True
    assert completed.json()["session"]["score"] == 1
    assert completed.json()["session"]["passed"] is True
    assert "parts" not in completed.json()

    progress = request(app, "GET", "/api/v1/english/progress").json()["lessons"]
    by_key = {item["lesson_key"]: item for item in progress}
    assert by_key["e3-lesson-01"]["state"] == "mastered"


def test_failed_e3_checkpoint_retake_uses_a_fresh_passage_on_form_b():
    app = application()
    seed_checkpoint_prerequisites(app, "e3-lesson-01")

    created = create_checkpoint(app, "e3-checkpoint-fail", module_code="E3")
    session_id = created.json()["session_id"]
    question = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    failed = submit_checkpoint(
        app,
        session_id,
        question,
        {"1": "A", "2": "B", "3": "C", "4": "D", "5": "E"},
        "e3-checkpoint-fail-attempt",
    )
    assert failed.status_code == 200, failed.text
    assert failed.json()["session"]["score"] == 0.2
    assert failed.json()["session"]["passed"] is False

    retake = create_checkpoint(app, "e3-checkpoint-retake", module_code="E3")
    assert retake.status_code == 201, retake.text
    assert retake.json()["form_key"] == "english-checkpoint-e3-banked-cloze-b-v1"
    retry_id = retake.json()["session_id"]
    retry_question = request(
        app, "GET", f"/api/v1/english/checkpoint-sessions/{retry_id}/next"
    ).json()["question"]
    assert retry_question["stable_key"] == "eb-l1-007"
    assert retry_question["passage"]["stable_key"] == ("english-passage-checkpoint-missing-recipe")
    assert retry_question["stable_key"] != question["stable_key"]
    assert retry_question["passage"]["stable_key"] != question["passage"]["stable_key"]


def test_e4_checkpoint_sequences_two_open_cloze_passages_without_answer_leak():
    app = application()
    seed_checkpoint_prerequisites(app, "e4-lesson-01", "e4-lesson-05")

    created = create_checkpoint(app, "e4-checkpoint-pass", module_code="E4")
    assert created.status_code == 201, created.text
    assert created.json()["form_key"] == "english-checkpoint-e4-open-cloze-a-v1"
    assert created.json()["mastery_lesson_keys"] == [
        "e4-lesson-01",
        "e4-lesson-05",
    ]
    session_id = created.json()["session_id"]

    first = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    assert first["stable_key"] == "eo-l1-003"
    assert first["word_bank"] is None
    assert len(first["parts"]) == 3
    assert "canonical_answer" not in json.dumps(first)
    first_attempt = submit_checkpoint(
        app,
        session_id,
        first,
        {"1": "A", "2": "who", "3": "till"},
        "e4-checkpoint-first-group",
    )
    assert first_attempt.status_code == 200, first_attempt.text
    assert first_attempt.json()["checkpoint_completed"] is False
    assert first_attempt.json()["session"]["score"] is None
    assert "parts" not in first_attempt.json()

    second = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    assert second["stable_key"] == "eo-l5-006"
    assert len(second["parts"]) == 2
    assert "canonical_answer" not in json.dumps(second)
    completed = submit_checkpoint(
        app,
        session_id,
        second,
        {"1": "again", "2": "as"},
        "e4-checkpoint-second-group",
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["checkpoint_completed"] is True
    assert completed.json()["session"]["score"] == 1
    assert completed.json()["session"]["passed"] is True

    progress = request(app, "GET", "/api/v1/english/progress").json()["lessons"]
    by_key = {item["lesson_key"]: item for item in progress}
    assert by_key["e4-lesson-01"]["state"] == "mastered"
    assert by_key["e4-lesson-05"]["state"] == "mastered"


def test_failed_e4_checkpoint_retake_uses_two_disjoint_form_b_passages():
    app = application()
    seed_checkpoint_prerequisites(app, "e4-lesson-01", "e4-lesson-05")

    created = create_checkpoint(app, "e4-checkpoint-fail", module_code="E4")
    session_id = created.json()["session_id"]
    first = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    first_attempt = submit_checkpoint(
        app,
        session_id,
        first,
        {"1": "wrong", "2": "wrong", "3": "wrong"},
        "e4-checkpoint-fail-first",
    )
    assert first_attempt.status_code == 200, first_attempt.text
    assert first_attempt.json()["checkpoint_completed"] is False

    second = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    failed = submit_checkpoint(
        app,
        session_id,
        second,
        {"1": "wrong", "2": "wrong"},
        "e4-checkpoint-fail-second",
    )
    assert failed.status_code == 200, failed.text
    assert failed.json()["session"]["score"] == 0
    assert failed.json()["session"]["passed"] is False

    retake = create_checkpoint(app, "e4-checkpoint-retake", module_code="E4")
    assert retake.status_code == 201, retake.text
    assert retake.json()["form_key"] == "english-checkpoint-e4-open-cloze-b-v1"
    retry_id = retake.json()["session_id"]
    retry_question = request(
        app, "GET", f"/api/v1/english/checkpoint-sessions/{retry_id}/next"
    ).json()["question"]
    assert retry_question["stable_key"] == "eo-l1-004"
    assert retry_question["passage"]["stable_key"] == ("english-passage-checkpoint-museum-parcel")
    assert retry_question["stable_key"] not in {first["stable_key"], second["stable_key"]}
    assert retry_question["passage"]["stable_key"] not in {
        first["passage"]["stable_key"],
        second["passage"]["stable_key"],
    }


def test_e5_checkpoint_delivers_a_safe_paired_passage_and_records_three_masteries():
    app = application()
    seed_checkpoint_prerequisites(app, "e5-lesson-02", "e5-lesson-03", "e5-lesson-07")

    created = create_checkpoint(app, "e5-checkpoint-pass", module_code="E5")
    assert created.status_code == 201, created.text
    assert created.json()["form_key"] == "english-checkpoint-e5-reading-a-v1"
    assert created.json()["mastery_lesson_keys"] == [
        "e5-lesson-02",
        "e5-lesson-03",
        "e5-lesson-07",
    ]
    session_id = created.json()["session_id"]

    question = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    assert question["stable_key"] == "er-l5-008"
    assert question["passage"]["stable_key"] == ("english-passage-checkpoint-rain-routes-pair")
    assert len(question["parts"]) == 5
    assert "PASSAGE A" in question["passage"]["paragraphs"][0]
    assert "PASSAGE B" in question["passage"]["paragraphs"][4]
    assert "correct_key" not in json.dumps(question)
    assert "choice_rationales" not in json.dumps(question)

    completed = submit_checkpoint(
        app,
        session_id,
        question,
        {"1": "A", "2": "C", "3": "B", "4": "C", "5": "A"},
        "e5-checkpoint-pass-attempt",
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["checkpoint_completed"] is True
    assert completed.json()["session"]["score"] == 1
    assert completed.json()["session"]["passed"] is True
    assert "parts" not in completed.json()

    progress = request(app, "GET", "/api/v1/english/progress").json()["lessons"]
    by_key = {item["lesson_key"]: item for item in progress}
    assert by_key["e5-lesson-02"]["state"] == "mastered"
    assert by_key["e5-lesson-03"]["state"] == "mastered"
    assert by_key["e5-lesson-07"]["state"] == "mastered"


def test_failed_e5_checkpoint_retake_uses_a_disjoint_paired_passage():
    app = application()
    seed_checkpoint_prerequisites(app, "e5-lesson-02", "e5-lesson-03", "e5-lesson-07")

    created = create_checkpoint(app, "e5-checkpoint-fail", module_code="E5")
    session_id = created.json()["session_id"]
    question = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    failed = submit_checkpoint(
        app,
        session_id,
        question,
        {"1": "D", "2": "D", "3": "D", "4": "D", "5": "D"},
        "e5-checkpoint-fail-attempt",
    )
    assert failed.status_code == 200, failed.text
    assert failed.json()["session"]["score"] == 0
    assert failed.json()["session"]["passed"] is False

    retake = create_checkpoint(app, "e5-checkpoint-retake", module_code="E5")
    assert retake.status_code == 201, retake.text
    assert retake.json()["form_key"] == "english-checkpoint-e5-reading-b-v1"
    retry_id = retake.json()["session_id"]
    retry_question = request(
        app, "GET", f"/api/v1/english/checkpoint-sessions/{retry_id}/next"
    ).json()["question"]
    assert retry_question["stable_key"] == "er-l5-009"
    assert retry_question["passage"]["stable_key"] == (
        "english-passage-checkpoint-night-journeys-pair"
    )
    assert retry_question["stable_key"] != question["stable_key"]
    assert retry_question["passage"]["stable_key"] != question["passage"]["stable_key"]


def test_e6_checkpoint_sequences_task_decoding_and_planning_without_answer_leak():
    app = application()
    seed_checkpoint_prerequisites(app, "e6-lesson-01", "e6-lesson-05")

    created = create_checkpoint(app, "e6-checkpoint-pass", module_code="E6")
    assert created.status_code == 201, created.text
    assert created.json()["form_key"] == "english-checkpoint-e6-planning-a-v1"
    assert created.json()["mastery_lesson_keys"] == [
        "e6-lesson-01",
        "e6-lesson-05",
    ]
    session_id = created.json()["session_id"]

    first = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    assert first["stable_key"] == "ex-l1-010"
    assert len(first["parts"]) == 3
    encoded = json.dumps(first)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    first_attempt = submit_checkpoint(
        app,
        session_id,
        first,
        {"1": "D", "2": ["A", "C", "D"], "3": "C"},
        "e6-checkpoint-first-group",
    )
    assert first_attempt.status_code == 200, first_attempt.text
    assert first_attempt.json()["checkpoint_completed"] is False
    assert first_attempt.json()["session"]["score"] is None
    assert "parts" not in first_attempt.json()

    second = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    assert second["stable_key"] == "ex-l5-007"
    assert len(second["parts"]) == 2
    completed = submit_checkpoint(
        app,
        session_id,
        second,
        {"1": "A", "2": "A"},
        "e6-checkpoint-second-group",
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["checkpoint_completed"] is True
    assert completed.json()["session"]["score"] == 1
    assert completed.json()["session"]["passed"] is True

    progress = request(app, "GET", "/api/v1/english/progress").json()["lessons"]
    by_key = {item["lesson_key"]: item for item in progress}
    assert by_key["e6-lesson-01"]["state"] == "mastered"
    assert by_key["e6-lesson-05"]["state"] == "mastered"


def test_failed_e6_checkpoint_retake_uses_two_disjoint_form_b_groups():
    app = application()
    seed_checkpoint_prerequisites(app, "e6-lesson-01", "e6-lesson-05")

    created = create_checkpoint(app, "e6-checkpoint-fail", module_code="E6")
    session_id = created.json()["session_id"]
    first = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    first_attempt = submit_checkpoint(
        app,
        session_id,
        first,
        {"1": "B", "2": ["B", "E"], "3": "B"},
        "e6-checkpoint-fail-first",
    )
    assert first_attempt.status_code == 200, first_attempt.text
    assert first_attempt.json()["checkpoint_completed"] is False

    second = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    failed = submit_checkpoint(
        app,
        session_id,
        second,
        {"1": "D", "2": "D"},
        "e6-checkpoint-fail-second",
    )
    assert failed.status_code == 200, failed.text
    assert failed.json()["session"]["score"] == 0
    assert failed.json()["session"]["passed"] is False

    retake = create_checkpoint(app, "e6-checkpoint-retake", module_code="E6")
    assert retake.status_code == 201, retake.text
    assert retake.json()["form_key"] == "english-checkpoint-e6-planning-b-v1"
    retry_id = retake.json()["session_id"]
    retry_first = request(
        app, "GET", f"/api/v1/english/checkpoint-sessions/{retry_id}/next"
    ).json()["question"]
    assert retry_first["stable_key"] == "ex-l1-011"
    assert retry_first["stable_key"] not in {first["stable_key"], second["stable_key"]}
    retry_first_attempt = submit_checkpoint(
        app,
        retry_id,
        retry_first,
        {"1": "D", "2": "A", "3": "A"},
        "e6-checkpoint-retry-first",
    )
    assert retry_first_attempt.status_code == 200, retry_first_attempt.text
    assert retry_first_attempt.json()["checkpoint_completed"] is False

    retry_second = request(
        app, "GET", f"/api/v1/english/checkpoint-sessions/{retry_id}/next"
    ).json()["question"]
    assert retry_second["stable_key"] == "ex-l5-008"
    assert retry_second["stable_key"] not in {first["stable_key"], second["stable_key"]}
    retry_completed = submit_checkpoint(
        app,
        retry_id,
        retry_second,
        {"1": "C", "2": "B"},
        "e6-checkpoint-retry-second",
    )
    assert retry_completed.status_code == 200, retry_completed.text
    assert retry_completed.json()["session"]["passed"] is True


def test_e7_checkpoint_sequences_evidence_and_relevance_without_answer_leak():
    app = application()
    seed_checkpoint_prerequisites(app, "e7-lesson-02")

    created = create_checkpoint(app, "e7-checkpoint-pass", module_code="E7")
    assert created.status_code == 201, created.text
    assert created.json()["form_key"] == "english-checkpoint-e7-development-a-v1"
    assert created.json()["mastery_lesson_keys"] == ["e7-lesson-02"]
    session_id = created.json()["session_id"]

    first = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    assert first["stable_key"] == "ex-l2-009"
    assert len(first["parts"]) == 3
    encoded = json.dumps(first)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    first_attempt = submit_checkpoint(
        app,
        session_id,
        first,
        {"1": "B", "2": ["A", "B"], "3": "A"},
        "e7-checkpoint-first-group",
    )
    assert first_attempt.status_code == 200, first_attempt.text
    assert first_attempt.json()["checkpoint_completed"] is False
    assert first_attempt.json()["session"]["score"] is None

    second = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    assert second["stable_key"] == "ex-l2-010"
    completed = submit_checkpoint(
        app,
        session_id,
        second,
        {"1": "C", "2": "A"},
        "e7-checkpoint-second-group",
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["checkpoint_completed"] is True
    assert completed.json()["session"]["score"] == 1
    assert completed.json()["session"]["passed"] is True

    progress = request(app, "GET", "/api/v1/english/progress").json()["lessons"]
    by_key = {item["lesson_key"]: item for item in progress}
    assert by_key["e7-lesson-02"]["state"] == "mastered"


def test_failed_e7_checkpoint_retake_uses_two_disjoint_form_b_groups():
    app = application()
    seed_checkpoint_prerequisites(app, "e7-lesson-02")

    created = create_checkpoint(app, "e7-checkpoint-fail", module_code="E7")
    session_id = created.json()["session_id"]
    first = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    first_attempt = submit_checkpoint(
        app,
        session_id,
        first,
        {"1": "D", "2": ["C", "E"], "3": "D"},
        "e7-checkpoint-fail-first",
    )
    assert first_attempt.status_code == 200, first_attempt.text
    assert first_attempt.json()["checkpoint_completed"] is False
    second = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    failed = submit_checkpoint(
        app,
        session_id,
        second,
        {"1": "D", "2": "D"},
        "e7-checkpoint-fail-second",
    )
    assert failed.status_code == 200, failed.text
    assert failed.json()["session"]["score"] == 0
    assert failed.json()["session"]["passed"] is False

    retake = create_checkpoint(app, "e7-checkpoint-retake", module_code="E7")
    assert retake.status_code == 201, retake.text
    assert retake.json()["form_key"] == "english-checkpoint-e7-development-b-v1"
    retry_id = retake.json()["session_id"]
    retry_first = request(
        app, "GET", f"/api/v1/english/checkpoint-sessions/{retry_id}/next"
    ).json()["question"]
    assert retry_first["stable_key"] == "ex-l2-011"
    assert retry_first["stable_key"] not in {first["stable_key"], second["stable_key"]}
    retry_first_attempt = submit_checkpoint(
        app,
        retry_id,
        retry_first,
        {"1": "A", "2": "B", "3": "A"},
        "e7-checkpoint-retry-first",
    )
    assert retry_first_attempt.status_code == 200, retry_first_attempt.text
    assert retry_first_attempt.json()["checkpoint_completed"] is False

    retry_second = request(
        app, "GET", f"/api/v1/english/checkpoint-sessions/{retry_id}/next"
    ).json()["question"]
    assert retry_second["stable_key"] == "ex-l2-012"
    assert retry_second["stable_key"] not in {first["stable_key"], second["stable_key"]}
    retry_completed = submit_checkpoint(
        app,
        retry_id,
        retry_second,
        {"1": ["A", "B"], "2": "A"},
        "e7-checkpoint-retry-second",
    )
    assert retry_completed.status_code == 200, retry_completed.text
    assert retry_completed.json()["session"]["passed"] is True


def test_e8_checkpoint_is_learner_safe_and_records_revision_mastery():
    app = application()
    seed_checkpoint_prerequisites(app, "e8-lesson-04")
    created = create_checkpoint(app, "e8-checkpoint-pass", module_code="E8")
    assert created.status_code == 201, created.text
    assert created.json()["form_key"] == "english-checkpoint-e8-revision-a-v1"
    assert created.json()["mastery_lesson_keys"] == ["e8-lesson-04"]
    session_id = created.json()["session_id"]
    question = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    assert question["stable_key"] == "ex-l4-005"
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "choice_rationales" not in encoded
    completed = submit_checkpoint(
        app,
        session_id,
        question,
        {"1": "A", "2": "B", "3": "C", "4": "A", "5": "D"},
        "e8-checkpoint-pass-attempt",
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["checkpoint_completed"] is True
    assert completed.json()["session"]["score"] == 1
    assert completed.json()["session"]["passed"] is True
    progress = request(app, "GET", "/api/v1/english/progress").json()["lessons"]
    by_key = {item["lesson_key"]: item for item in progress}
    assert by_key["e8-lesson-04"]["state"] == "mastered"


def test_failed_e8_checkpoint_retake_uses_disjoint_form_b():
    app = application()
    seed_checkpoint_prerequisites(app, "e8-lesson-04")
    created = create_checkpoint(app, "e8-checkpoint-fail", module_code="E8")
    session_id = created.json()["session_id"]
    question = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    failed = submit_checkpoint(
        app,
        session_id,
        question,
        {"1": "D", "2": "D", "3": "D", "4": "D", "5": "C"},
        "e8-checkpoint-fail-attempt",
    )
    assert failed.status_code == 200, failed.text
    assert failed.json()["session"]["score"] == 0
    assert failed.json()["session"]["passed"] is False
    retake = create_checkpoint(app, "e8-checkpoint-retake", module_code="E8")
    assert retake.status_code == 201, retake.text
    assert retake.json()["form_key"] == "english-checkpoint-e8-revision-b-v1"
    retry_question = request(
        app,
        "GET",
        f"/api/v1/english/checkpoint-sessions/{retake.json()['session_id']}/next",
    ).json()["question"]
    assert retry_question["stable_key"] == "ex-l4-006"
    assert retry_question["stable_key"] != question["stable_key"]


def test_e9_checkpoint_is_readiness_only_and_records_simulation_mastery():
    app = application()
    seed_checkpoint_prerequisites(app, "e9-lesson-05")
    created = create_checkpoint(app, "e9-checkpoint-pass", module_code="E9")
    assert created.status_code == 201, created.text
    assert created.json()["form_key"] == "english-checkpoint-e9-simulation-a-v1"
    assert created.json()["mastery_lesson_keys"] == ["e9-lesson-05"]
    session_id = created.json()["session_id"]
    question = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    assert question["stable_key"] == "ex-l5-009"
    assert question["question_type"] == "exam_strategy"
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "choice_rationales" not in encoded
    completed = submit_checkpoint(
        app,
        session_id,
        question,
        {"1": "B", "2": "A", "3": "C", "4": "B", "5": "C"},
        "e9-checkpoint-pass-attempt",
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["checkpoint_completed"] is True
    assert completed.json()["session"]["score"] == 1
    assert completed.json()["session"]["passed"] is True
    progress = request(app, "GET", "/api/v1/english/progress").json()["lessons"]
    by_key = {item["lesson_key"]: item for item in progress}
    assert by_key["e9-lesson-05"]["state"] == "mastered"


def test_failed_e9_checkpoint_retake_uses_disjoint_form_b():
    app = application()
    seed_checkpoint_prerequisites(app, "e9-lesson-05")
    created = create_checkpoint(app, "e9-checkpoint-fail", module_code="E9")
    session_id = created.json()["session_id"]
    question = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    failed = submit_checkpoint(
        app,
        session_id,
        question,
        {"1": "D", "2": "D", "3": "D", "4": "D", "5": "D"},
        "e9-checkpoint-fail-attempt",
    )
    assert failed.status_code == 200, failed.text
    assert failed.json()["session"]["score"] == 0
    assert failed.json()["session"]["passed"] is False
    retake = create_checkpoint(app, "e9-checkpoint-retake", module_code="E9")
    assert retake.status_code == 201, retake.text
    assert retake.json()["form_key"] == "english-checkpoint-e9-simulation-b-v1"
    retry_question = request(
        app,
        "GET",
        f"/api/v1/english/checkpoint-sessions/{retake.json()['session_id']}/next",
    ).json()["question"]
    assert retry_question["stable_key"] == "ex-l5-010"
    assert retry_question["stable_key"] != question["stable_key"]


def test_e1_checkpoint_passes_without_answer_leak_and_atomically_records_mastery():
    app = application()
    seed_e1_checkpoint_prerequisites(app)

    created = create_checkpoint(app, "e1-checkpoint-pass")
    replay = create_checkpoint(app, "e1-checkpoint-pass")
    assert created.status_code == 201, created.text
    assert replay.json() == created.json()
    assert created.json()["form_key"] == "english-checkpoint-e1-vocabulary-a-v1"
    assert created.json()["mastery_lesson_keys"] == ["e1-lesson-01", "e1-lesson-06"]
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    encoded = json.dumps(question)
    assert question["stable_key"] == "ev-l5-006"
    assert question["exposure_pool"] == "module_checkpoint"
    assert "correct_key" not in encoded
    assert "correct_explanation" not in encoded
    assert "rationale" not in encoded

    hint = request(
        app,
        "POST",
        f"/api/v1/english/practice-sessions/{session_id}/questions/{question['stable_key']}/hint",
    )
    assert hint.status_code == 404

    answered = submit_checkpoint(
        app,
        session_id,
        question,
        {"1": "A", "2": "C", "3": "B", "4": "A", "5": "B"},
        "e1-checkpoint-pass-attempt",
    )
    replayed = submit_checkpoint(
        app,
        session_id,
        question,
        {"1": "A", "2": "C", "3": "B", "4": "A", "5": "B"},
        "e1-checkpoint-pass-attempt",
    )
    assert answered.status_code == 200, answered.text
    assert replayed.json() == answered.json()
    assert answered.json()["checkpoint_completed"] is True
    assert answered.json()["session"]["score"] == 0.8
    assert answered.json()["session"]["passed"] is True
    assert "parts" not in answered.json()

    progress = request(app, "GET", "/api/v1/english/progress").json()["lessons"]
    by_key = {item["lesson_key"]: item for item in progress}
    assert by_key["e1-lesson-01"]["state"] == "mastered"
    assert by_key["e1-lesson-06"]["state"] == "mastered"

    repeated = create_checkpoint(app, "e1-checkpoint-after-pass")
    assert repeated.status_code == 409
    assert repeated.json()["error"]["code"] == "english_checkpoint_already_passed"


def test_failed_e1_checkpoint_preserves_proficiency_and_retake_uses_form_b():
    app = application()
    seed_e1_checkpoint_prerequisites(app)

    first = create_checkpoint(app, "e1-checkpoint-fail")
    session_id = first.json()["session_id"]
    question = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    failed = submit_checkpoint(
        app,
        session_id,
        question,
        {"1": "D", "2": "D", "3": "D", "4": "D", "5": "D"},
        "e1-checkpoint-failed-attempt",
    )
    assert failed.status_code == 200, failed.text
    assert failed.json()["session"]["score"] == 0
    assert failed.json()["session"]["passed"] is False
    progress = request(app, "GET", "/api/v1/english/progress").json()["lessons"]
    assert {item["state"] for item in progress} == {"proficient"}

    retake = create_checkpoint(app, "e1-checkpoint-retake")
    assert retake.status_code == 201, retake.text
    assert retake.json()["form_key"] == "english-checkpoint-e1-vocabulary-b-v1"
    retry_id = retake.json()["session_id"]
    retry_question = request(
        app, "GET", f"/api/v1/english/checkpoint-sessions/{retry_id}/next"
    ).json()["question"]
    assert retry_question["stable_key"] == "ev-l5-007"
    assert retry_question["stable_key"] != question["stable_key"]

    passed = submit_checkpoint(
        app,
        retry_id,
        retry_question,
        {"1": "B", "2": "A", "3": "C", "4": "C", "5": "A"},
        "e1-checkpoint-retake-attempt",
    )
    assert passed.status_code == 200, passed.text
    assert passed.json()["session"]["score"] == 1
    assert passed.json()["session"]["passed"] is True


def test_e1_checkpoint_does_not_partially_complete_if_proficiency_changes():
    app = application()
    seed_e1_checkpoint_prerequisites(app)

    created = create_checkpoint(app, "e1-checkpoint-prerequisite-race")
    session_id = created.json()["session_id"]
    question = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()[
        "question"
    ]
    repository = app.state.english_learning_repository
    repository.lesson_progress[("english-development-learner", "e1-lesson-06")]["state"] = "started"

    rejected = submit_checkpoint(
        app,
        session_id,
        question,
        {"1": "A", "2": "C", "3": "B", "4": "A", "5": "C"},
        "e1-checkpoint-prerequisite-race-attempt",
    )

    assert rejected.status_code == 409, rejected.text
    assert rejected.json()["error"]["code"] == "english_checkpoint_prerequisites_changed"
    session = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}").json()
    assert session["status"] == "active"
    assert session["resolved_count"] == 0
    assert session["score"] is None
    pending = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next").json()
    assert pending["question"]["stable_key"] == question["stable_key"]


def test_full_e1_1_journey_marks_deterministically_and_retries_failed_exit_ticket():
    app = application()
    created = create_session(app, "e1-guided")
    replay = create_session(app, "e1-guided")

    assert created.status_code == 201, created.text
    assert created.json() == replay.json()
    assert created.json()["exam_profile_key"] == "asean-english-sec3-id-reported-v1"
    assert created.json()["question_count"] == 6
    assert created.json()["development_drafts"] is True
    session_id = created.json()["session_id"]
    correct_keys = ["D", "D", "D", "D", "D"]

    for number, answer in enumerate(correct_keys, 1):
        current = request(
            app,
            "GET",
            f"/api/v1/english/practice-sessions/{session_id}/next",
        )
        assert current.status_code == 200, current.text
        question = current.json()["question"]
        encoded = json.dumps(question)
        assert "correct_key" not in encoded
        assert "correct_keys" not in encoded
        assert "canonical_answer" not in encoded
        assert "rationale" not in encoded
        answered = submit(app, session_id, question, answer, f"e1-correct-{number}")
        assert answered.status_code == 200, answered.text
        assert answered.json()["correct"] is True

    exit_ticket = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    ).json()["question"]
    assert exit_ticket["stable_key"] == "ev-l1-006"
    wrong = submit(app, session_id, exit_ticket, "B", "e1-wrong-exit")

    assert wrong.status_code == 200, wrong.text
    assert wrong.json()["correct"] is False
    assert wrong.json()["retry_queued"] is True
    assert wrong.json()["needs_error_classification"] is True
    assert wrong.json()["lesson_state"] == "practice_completed"

    classified = request(
        app,
        "POST",
        f"/api/v1/english/attempts/{wrong.json()['attempt_id']}/error-classification",
        json={"category": "missed_clue"},
    )
    assert classified.status_code == 200, classified.text
    assert classified.json()["category"] == "missed_clue"

    before_retry = request(app, "GET", "/api/v1/english/progress").json()["lessons"][0]
    assert before_retry["state"] == "practice_completed"
    assert before_retry["retry_question_count"] == 1

    retry = create_session(app, "e1-retry", mode="retry_review")
    assert retry.status_code == 201, retry.text
    assert retry.json()["question_count"] == 1
    retry_id = retry.json()["session_id"]
    retry_question = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{retry_id}/next",
    ).json()["question"]
    assert retry_question["stable_key"] == "ev-l1-007"
    assert retry_question["stable_key"] != exit_ticket["stable_key"]

    corrected = submit(app, retry_id, retry_question, "A", "e1-corrected-exit")
    assert corrected.status_code == 200, corrected.text
    assert corrected.json()["correct"] is True
    assert corrected.json()["lesson_state"] == "proficient"

    after_retry = request(app, "GET", "/api/v1/english/progress").json()["lessons"][0]
    assert after_retry["state"] == "proficient"
    assert after_retry["retry_question_count"] == 0


def test_full_e1_2_word_family_journey_is_learner_safe_and_uses_fresh_retry():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e1-lesson-02")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E1.2"
    assert lesson.json()["outcome_code"] == "EV1.2"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 6

    created = create_session(
        app,
        "e1-2-guided",
        lesson_key="e1-lesson-02",
    )
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 6
    session_id = created.json()["session_id"]

    for number, answer in enumerate(["D", "D", "D", "C", "C"], 1):
        current = request(
            app,
            "GET",
            f"/api/v1/english/practice-sessions/{session_id}/next",
        )
        assert current.status_code == 200, current.text
        question = current.json()["question"]
        encoded = json.dumps(question)
        assert "correct_key" not in encoded
        assert "choice_rationales" not in encoded
        assert "correct_explanation" not in encoded
        answered = submit(app, session_id, question, answer, f"e1-2-correct-{number}")
        assert answered.status_code == 200, answered.text
        assert answered.json()["correct"] is True

    exit_ticket = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    ).json()["question"]
    assert exit_ticket["stable_key"] == "ev-l2-006"
    wrong = submit(app, session_id, exit_ticket, "C", "e1-2-wrong-exit")
    assert wrong.status_code == 200, wrong.text
    assert wrong.json()["correct"] is False
    assert wrong.json()["retry_queued"] is True
    assert wrong.json()["lesson_state"] == "practice_completed"

    classified = request(
        app,
        "POST",
        f"/api/v1/english/attempts/{wrong.json()['attempt_id']}/error-classification",
        json={"category": "option_trap"},
    )
    assert classified.status_code == 200, classified.text

    retry = create_session(
        app,
        "e1-2-retry",
        mode="retry_review",
        lesson_key="e1-lesson-02",
    )
    assert retry.status_code == 201, retry.text
    assert retry.json()["question_count"] == 1
    retry_id = retry.json()["session_id"]
    retry_question = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{retry_id}/next",
    ).json()["question"]
    assert retry_question["stable_key"] == "ev-l2-007"
    assert retry_question["stable_key"] != exit_ticket["stable_key"]

    corrected = submit(app, retry_id, retry_question, "C", "e1-2-corrected-exit")
    assert corrected.status_code == 200, corrected.text
    assert corrected.json()["correct"] is True
    assert corrected.json()["lesson_state"] == "proficient"


def test_full_e1_4_synonym_precision_journey_is_learner_safe_and_uses_fresh_retry():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e1-lesson-04")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E1.4"
    assert lesson.json()["outcome_code"] == "EV1.4"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 6

    created = create_session(
        app,
        "e1-4-guided",
        lesson_key="e1-lesson-04",
    )
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 6
    session_id = created.json()["session_id"]

    for number, answer in enumerate(["B", "C", "A", "B", "D"], 1):
        current = request(
            app,
            "GET",
            f"/api/v1/english/practice-sessions/{session_id}/next",
        )
        assert current.status_code == 200, current.text
        question = current.json()["question"]
        encoded = json.dumps(question)
        assert "correct_key" not in encoded
        assert "choice_rationales" not in encoded
        assert "correct_explanation" not in encoded
        answered = submit(app, session_id, question, answer, f"e1-4-correct-{number}")
        assert answered.status_code == 200, answered.text
        assert answered.json()["correct"] is True

    exit_ticket = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    ).json()["question"]
    assert exit_ticket["stable_key"] == "ev-l4-006"
    wrong = submit(app, session_id, exit_ticket, "A", "e1-4-wrong-exit")
    assert wrong.status_code == 200, wrong.text
    assert wrong.json()["correct"] is False
    assert wrong.json()["retry_queued"] is True
    assert wrong.json()["lesson_state"] == "practice_completed"

    classified = request(
        app,
        "POST",
        f"/api/v1/english/attempts/{wrong.json()['attempt_id']}/error-classification",
        json={"category": "option_trap"},
    )
    assert classified.status_code == 200, classified.text

    retry = create_session(
        app,
        "e1-4-retry",
        mode="retry_review",
        lesson_key="e1-lesson-04",
    )
    assert retry.status_code == 201, retry.text
    assert retry.json()["question_count"] == 1
    retry_id = retry.json()["session_id"]
    retry_question = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{retry_id}/next",
    ).json()["question"]
    assert retry_question["stable_key"] == "ev-l4-007"
    assert retry_question["stable_key"] != exit_ticket["stable_key"]

    corrected = submit(app, retry_id, retry_question, "C", "e1-4-corrected-exit")
    assert corrected.status_code == 200, corrected.text
    assert corrected.json()["correct"] is True
    assert corrected.json()["lesson_state"] == "proficient"


def test_full_e1_5_collocation_register_journey_is_learner_safe_and_uses_fresh_retry():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e1-lesson-05")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E1.5"
    assert lesson.json()["outcome_code"] == "EV1.5"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 6

    created = create_session(
        app,
        "e1-5-guided",
        lesson_key="e1-lesson-05",
    )
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 6
    session_id = created.json()["session_id"]

    for number, answer in enumerate(["C", "B", "D", "C", "C"], 1):
        current = request(
            app,
            "GET",
            f"/api/v1/english/practice-sessions/{session_id}/next",
        )
        assert current.status_code == 200, current.text
        question = current.json()["question"]
        encoded = json.dumps(question)
        assert "correct_key" not in encoded
        assert "choice_rationales" not in encoded
        assert "correct_explanation" not in encoded
        answered = submit(app, session_id, question, answer, f"e1-5-correct-{number}")
        assert answered.status_code == 200, answered.text
        assert answered.json()["correct"] is True

    exit_ticket = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    ).json()["question"]
    assert exit_ticket["stable_key"] == "ev-l5-013"
    wrong = submit(app, session_id, exit_ticket, "A", "e1-5-wrong-exit")
    assert wrong.status_code == 200, wrong.text
    assert wrong.json()["correct"] is False
    assert wrong.json()["retry_queued"] is True
    assert wrong.json()["lesson_state"] == "practice_completed"

    classified = request(
        app,
        "POST",
        f"/api/v1/english/attempts/{wrong.json()['attempt_id']}/error-classification",
        json={"category": "option_trap"},
    )
    assert classified.status_code == 200, classified.text

    retry = create_session(
        app,
        "e1-5-retry",
        mode="retry_review",
        lesson_key="e1-lesson-05",
    )
    assert retry.status_code == 201, retry.text
    assert retry.json()["question_count"] == 1
    retry_id = retry.json()["session_id"]
    retry_question = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{retry_id}/next",
    ).json()["question"]
    assert retry_question["stable_key"] == "ev-l5-014"
    assert retry_question["stable_key"] != exit_ticket["stable_key"]

    corrected = submit(app, retry_id, retry_question, "A", "e1-5-corrected-exit")
    assert corrected.status_code == 200, corrected.text
    assert corrected.json()["correct"] is True
    assert corrected.json()["lesson_state"] == "proficient"


def test_full_e2_3_tense_aspect_journey_is_learner_safe_and_uses_fresh_retry():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e2-lesson-03")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E2.3"
    assert lesson.json()["outcome_code"] == "EG2.3"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 6

    created = create_session(
        app,
        "e2-3-guided",
        lesson_key="e2-lesson-03",
    )
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 6
    session_id = created.json()["session_id"]

    for number, answer in enumerate(["B", "D", "A", "C", "B"], 1):
        current = request(
            app,
            "GET",
            f"/api/v1/english/practice-sessions/{session_id}/next",
        )
        assert current.status_code == 200, current.text
        question = current.json()["question"]
        encoded = json.dumps(question)
        assert "correct_key" not in encoded
        assert "choice_rationales" not in encoded
        assert "correct_explanation" not in encoded
        answered = submit(app, session_id, question, answer, f"e2-3-correct-{number}")
        assert answered.status_code == 200, answered.text
        assert answered.json()["correct"] is True

    exit_ticket = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    ).json()["question"]
    assert exit_ticket["stable_key"] == "eg-l3-006"
    wrong = submit(app, session_id, exit_ticket, "A", "e2-3-wrong-exit")
    assert wrong.status_code == 200, wrong.text
    assert wrong.json()["correct"] is False
    assert wrong.json()["retry_queued"] is True
    assert wrong.json()["lesson_state"] == "practice_completed"

    classified = request(
        app,
        "POST",
        f"/api/v1/english/attempts/{wrong.json()['attempt_id']}/error-classification",
        json={"category": "option_trap"},
    )
    assert classified.status_code == 200, classified.text

    retry = create_session(
        app,
        "e2-3-retry",
        mode="retry_review",
        lesson_key="e2-lesson-03",
    )
    assert retry.status_code == 201, retry.text
    assert retry.json()["question_count"] == 1
    retry_id = retry.json()["session_id"]
    retry_question = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{retry_id}/next",
    ).json()["question"]
    assert retry_question["stable_key"] == "eg-l3-007"
    assert retry_question["stable_key"] != exit_ticket["stable_key"]

    corrected = submit(app, retry_id, retry_question, "A", "e2-3-corrected-exit")
    assert corrected.status_code == 200, corrected.text
    assert corrected.json()["correct"] is True
    assert corrected.json()["lesson_state"] == "proficient"


def test_hint_use_is_recorded_and_prevents_exit_ticket_proficiency():
    app = application()
    created = create_session(app, "e1-hint-guided")
    session_id = created.json()["session_id"]
    for number, answer in enumerate(["D", "D", "D", "D", "D"], 1):
        question = request(
            app,
            "GET",
            f"/api/v1/english/practice-sessions/{session_id}/next",
        ).json()["question"]
        answered = submit(app, session_id, question, answer, f"e1-hint-lead-{number}")
        assert answered.status_code == 200, answered.text

    exit_ticket = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    ).json()["question"]
    hint = request(
        app,
        "POST",
        f"/api/v1/english/practice-sessions/{session_id}/questions/{exit_ticket['stable_key']}/hint",
    )
    assert hint.status_code == 200, hint.text
    assert hint.json()["hint_used"] is True

    answered = submit(app, session_id, exit_ticket, "D", "e1-hinted-exit")
    assert answered.status_code == 200, answered.text
    assert answered.json()["correct"] is True
    assert answered.json()["hint_used"] is True
    assert answered.json()["threshold_met"] is False
    assert answered.json()["retry_queued"] is True
    assert answered.json()["lesson_state"] == "practice_completed"


def test_e2_1_grammar_journey_marks_boundaries_and_agreement_deterministically():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e2-lesson-01")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E2.1"
    assert lesson.json()["outcome_code"] == "EG2.1"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"] == {
        "lesson_key": "e2-lesson-01",
        "question_count": 6,
        "available": False,
        "development_available": True,
        "retry_question_count": 0,
    }

    created = create_session(app, "e2-guided", lesson_key="e2-lesson-01")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 6
    session_id = created.json()["session_id"]
    answers: list[str | list[str]] = ["D", "A", "D", "C", ["B", "A"], "A"]
    expected_types = [
        "grammar_usage",
        "grammar_usage",
        "grammar_usage",
        "grammar_usage",
        "grammar_usage",
        "grammar_usage",
    ]

    for number, (answer, expected_type) in enumerate(zip(answers, expected_types, strict=True), 1):
        current = request(
            app,
            "GET",
            f"/api/v1/english/practice-sessions/{session_id}/next",
        )
        assert current.status_code == 200, current.text
        question = current.json()["question"]
        assert question["stable_key"] == f"eg-l1-{number:03d}"
        assert question["question_type"] == expected_type
        assert question["passage"] is None
        encoded = json.dumps(question)
        assert "correct_key" not in encoded
        assert "correct_keys" not in encoded
        assert "choice_rationales" not in encoded

        answered = submit(app, session_id, question, answer, f"e2-correct-{number}")
        assert answered.status_code == 200, answered.text
        assert answered.json()["correct"] is True

    completed = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["status"] == "completed"
    assert completed.json()["session"]["correct_count"] == 6


def test_grammar_error_categories_are_accepted_for_incorrect_e2_attempts():
    app = application()
    created = create_session(app, "e2-error", lesson_key="e2-lesson-01")
    session_id = created.json()["session_id"]
    question = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    ).json()["question"]
    wrong = submit(app, session_id, question, "A", "e2-wrong")

    assert wrong.status_code == 200, wrong.text
    classified = request(
        app,
        "POST",
        f"/api/v1/english/attempts/{wrong.json()['attempt_id']}/error-classification",
        json={"category": "clause_structure"},
    )
    assert classified.status_code == 200, classified.text
    assert classified.json()["category"] == "clause_structure"


def test_e3_1_banked_cloze_exposes_one_bank_and_marks_the_whole_passage():
    app = application()
    created = request(
        app,
        "POST",
        "/api/v1/english/practice-sessions",
        headers={"Idempotency-Key": "e3-guided"},
        json={"lesson_key": "e3-lesson-01", "mode": "guided_practice"},
    )
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]
    current = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    )
    assert current.status_code == 200, current.text
    question = current.json()["question"]

    assert question["stable_key"] == "eb-l1-001"
    assert question["question_type"] == "banked_cloze"
    assert len(question["word_bank"]) == 12
    assert len(question["parts"]) == 8
    assert all(not part["options"] for part in question["parts"])
    assert "{{1}}" in question["passage"]["paragraphs"][0]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "choice_rationales" not in encoded

    incomplete = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e3-incomplete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {"1": "C"},
        },
    )
    assert incomplete.status_code == 400
    assert incomplete.json()["error"]["code"] == "english_answers_incomplete"

    reused = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e3-reused"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {str(index): "C" for index in range(1, 9)},
        },
    )
    assert reused.status_code == 400
    assert reused.json()["error"]["code"] == "english_banked_cloze_word_reused"

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e3-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "C",
                "2": "E",
                "3": "D",
                "4": "L",
                "5": "A",
                "6": "I",
                "7": "G",
                "8": "F",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 8


def test_exit_ticket_uses_part_score_and_accepts_exactly_seventy_five_percent():
    app = application()
    created = create_session(app, "e3-threshold", lesson_key="e3-lesson-01")
    session_id = created.json()["session_id"]
    question = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    ).json()["question"]
    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e3-threshold-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "B",
                "2": "H",
                "3": "D",
                "4": "L",
                "5": "A",
                "6": "I",
                "7": "G",
                "8": "F",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is False
    assert completed.json()["correct_parts"] == 6
    assert completed.json()["total_parts"] == 8
    assert completed.json()["score"] == 0.75
    assert completed.json()["threshold_met"] is True
    assert completed.json()["retry_queued"] is False
    assert completed.json()["lesson_state"] == "proficient"


def test_e4_1_open_cloze_accepts_only_reviewed_words_and_marks_as_one_group():
    app = application()
    created = request(
        app,
        "POST",
        "/api/v1/english/practice-sessions",
        headers={"Idempotency-Key": "e4-guided"},
        json={"lesson_key": "e4-lesson-01", "mode": "guided_practice"},
    )
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]
    current = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    )
    assert current.status_code == 200, current.text
    question = current.json()["question"]

    assert question["stable_key"] == "eo-l1-001"
    assert question["question_type"] == "open_cloze"
    assert question["word_bank"] is None
    assert len(question["parts"]) == 8
    assert [part["response_type"] for part in question["parts"]] == ["short_text"] * 8
    assert "{{1}}" in question["passage"]["paragraphs"][0]
    encoded = json.dumps(question)
    assert "canonical_answer" not in encoded
    assert "accepted_alternatives" not in encoded
    assert "rationale" not in encoded

    incomplete = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e4-incomplete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {"1": "an"},
        },
    )
    assert incomplete.status_code == 400
    assert incomplete.json()["error"]["code"] == "english_answers_incomplete"

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e4-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "AN",
                "2": "it",
                "3": "had",
                "4": "with",
                "5": "though",
                "6": "which",
                "7": "till",
                "8": "they",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 8


def test_e4_2_form_cloze_marks_tense_number_comparison_and_derivation_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e4-lesson-02")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E4.2"
    assert lesson.json()["outcome_code"] == "EO4.2"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e4-2-guided", lesson_key="e4-lesson-02")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]
    current = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    )
    assert current.status_code == 200, current.text
    question = current.json()["question"]

    assert question["stable_key"] == "eo-l2-001"
    assert question["question_type"] == "open_cloze"
    assert question["word_bank"] is None
    assert len(question["parts"]) == 8
    assert "{{8}}" in question["passage"]["paragraphs"][3]
    encoded = json.dumps(question)
    assert "canonical_answer" not in encoded
    assert "accepted_alternatives" not in encoded
    assert "rationale" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e4-2-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "MET",
                "2": "planters",
                "3": "checks",
                "4": "drained",
                "5": "brighter",
                "6": "growth",
                "7": "measurements",
                "8": "themselves",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 8


def test_e4_3_lexical_cloze_marks_collocations_and_reviewed_equivalents_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e4-lesson-03")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E4.3"
    assert lesson.json()["outcome_code"] == "EO4.3"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e4-3-guided", lesson_key="e4-lesson-03")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]
    current = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    )
    assert current.status_code == 200, current.text
    question = current.json()["question"]

    assert question["stable_key"] == "eo-l3-001"
    assert question["question_type"] == "open_cloze"
    assert question["word_bank"] is None
    assert len(question["parts"]) == 8
    assert "{{8}}" in question["passage"]["paragraphs"][2]
    encoded = json.dumps(question)
    assert "canonical_answer" not in encoded
    assert "accepted_alternatives" not in encoded
    assert "rationale" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e4-3-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "NOTICE",
                "2": "charge",
                "3": "eye",
                "4": "stop",
                "5": "brink",
                "6": "minds",
                "7": "part",
                "8": "difference",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 8


def test_e4_4_cohesion_cloze_marks_cross_sentence_links_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e4-lesson-04")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E4.4"
    assert lesson.json()["outcome_code"] == "EO4.4"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e4-4-guided", lesson_key="e4-lesson-04")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]
    current = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    )
    assert current.status_code == 200, current.text
    question = current.json()["question"]

    assert question["stable_key"] == "eo-l4-001"
    assert question["question_type"] == "open_cloze"
    assert question["word_bank"] is None
    assert len(question["parts"]) == 8
    assert "{{8}}" in question["passage"]["paragraphs"][4]
    encoded = json.dumps(question)
    assert "canonical_answer" not in encoded
    assert "accepted_alternatives" not in encoded
    assert "rationale" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e4-4-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "FARID",
                "2": "that",
                "3": "yet",
                "4": "then",
                "5": "them",
                "6": "again",
                "7": "his",
                "8": "it",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 8


def test_e4_5_timed_checkpoint_is_learner_safe_and_marks_all_evidence_types():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e4-lesson-05")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E4.5"
    assert lesson.json()["outcome_code"] == "EO4.5"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e4-5-checkpoint", lesson_key="e4-lesson-05")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]
    current = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    )
    assert current.status_code == 200, current.text
    question = current.json()["question"]

    assert question["stable_key"] == "eo-l5-001"
    assert question["question_type"] == "open_cloze"
    assert question["word_bank"] is None
    assert len(question["parts"]) == 8
    assert "{{8}}" in question["passage"]["paragraphs"][3]
    encoded = json.dumps(question)
    assert "canonical_answer" not in encoded
    assert "accepted_alternatives" not in encoded
    assert "rationale" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e4-5-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "INTO",
                "2": "yet",
                "3": "with",
                "4": "loose",
                "5": "than",
                "6": "again",
                "7": "unless",
                "8": "had",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 8


def test_e5_1_reading_group_is_learner_safe_and_marks_mixed_responses():
    app = application()
    created = request(
        app,
        "POST",
        "/api/v1/english/practice-sessions",
        headers={"Idempotency-Key": "e5-guided"},
        json={"lesson_key": "e5-lesson-01", "mode": "guided_practice"},
    )
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    )
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "er-l1-001"
    assert question["question_type"] == "reading_comprehension"
    assert question["word_bank"] is None
    assert len(question["passage"]["paragraphs"]) == 4
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "single_choice",
        "short_text",
        "single_choice",
        "single_choice",
        "multiple_response",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "canonical_answer" not in encoded
    assert "rationale" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e5-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "B",
                "2": "B",
                "3": "Retain.",
                "4": "B",
                "5": "C",
                "6": ["D", "A"],
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e5_2_reference_chain_group_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e5-lesson-02")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E5.2"
    assert lesson.json()["outcome_code"] == "ER5.2"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e5-2-guided", lesson_key="e5-lesson-02")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    )
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "er-l2-001"
    assert question["question_type"] == "reading_comprehension"
    assert question["word_bank"] is None
    assert len(question["passage"]["paragraphs"]) == 5
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "short_text",
        "single_choice",
        "single_choice",
        "single_choice",
        "multiple_response",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "canonical_answer" not in encoded
    assert "accepted_alternatives" not in encoded
    assert "rationale" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e5-2-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "D",
                "2": "The coastal ecologist.",
                "3": "C",
                "4": "D",
                "5": "C",
                "6": ["D", "A"],
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e5_3_context_synonym_group_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e5-lesson-03")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E5.3"
    assert lesson.json()["outcome_code"] == "ER5.3"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e5-3-guided", lesson_key="e5-lesson-03")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(
        app,
        "GET",
        f"/api/v1/english/practice-sessions/{session_id}/next",
    )
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "er-l3-001"
    assert question["question_type"] == "reading_comprehension"
    assert question["word_bank"] is None
    assert len(question["passage"]["paragraphs"]) == 5
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "short_text",
        "single_choice",
        "single_choice",
        "short_text",
        "multiple_response",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "canonical_answer" not in encoded
    assert "accepted_alternatives" not in encoded
    assert "rationale" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e5-3-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "B",
                "2": "Cryptic.",
                "3": "C",
                "4": "C",
                "5": "CORROBORATED",
                "6": ["D", "A"],
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e5_4_stated_evidence_group_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e5-lesson-04")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E5.4"
    assert lesson.json()["outcome_code"] == "ER5.4"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e5-4-guided", lesson_key="e5-lesson-04")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "er-l4-001"
    assert question["question_type"] == "reading_comprehension"
    assert question["word_bank"] is None
    assert len(question["passage"]["paragraphs"]) == 5
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "short_text",
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "canonical_answer" not in encoded
    assert "accepted_alternatives" not in encoded
    assert "rationale" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e5-4-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "D",
                "2": "1 metre above ground.",
                "3": "C",
                "4": ["D", "A"],
                "5": "A",
                "6": "A",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e5_5_bounded_inference_group_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e5-lesson-05")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E5.5"
    assert lesson.json()["outcome_code"] == "ER5.5"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e5-5-guided", lesson_key="e5-lesson-05")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "er-l5-001"
    assert question["question_type"] == "reading_comprehension"
    assert question["word_bank"] is None
    assert len(question["passage"]["paragraphs"]) == 5
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "single_choice",
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e5-5-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "B",
                "2": "C",
                "3": "A",
                "4": ["D", "A"],
                "5": "C",
                "6": "A",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e5_6_purpose_tone_and_main_idea_group_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e5-lesson-06")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E5.6"
    assert lesson.json()["outcome_code"] == "ER5.6"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e5-6-guided", lesson_key="e5-lesson-06")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "er-l5-002"
    assert question["question_type"] == "reading_comprehension"
    assert question["word_bank"] is None
    assert len(question["passage"]["paragraphs"]) == 5
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
        "multiple_response",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e5-6-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "A",
                "2": "C",
                "3": "B",
                "4": "B",
                "5": ["C", "A"],
                "6": "D",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e5_7_two_passage_group_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e5-lesson-07")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E5.7"
    assert lesson.json()["outcome_code"] == "ER5.7"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e5-7-guided", lesson_key="e5-lesson-07")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "er-l5-003"
    assert question["question_type"] == "reading_comprehension"
    assert question["word_bank"] is None
    assert len(question["passage"]["paragraphs"]) == 7
    assert question["passage"]["paragraphs"][0].startswith("PASSAGE A")
    assert question["passage"]["paragraphs"][4].startswith("PASSAGE B")
    assert [part["response_type"] for part in question["parts"]] == ["single_choice"] * 8
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e5-7-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "A",
                "2": "B",
                "3": "B",
                "4": "A",
                "5": "B",
                "6": "B",
                "7": "A",
                "8": "C",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 8


def test_e6_1_composition_task_analysis_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e6-lesson-01")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E6.1"
    assert lesson.json()["outcome_code"] == "EW6.1"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e6-1-guided", lesson_key="e6-lesson-01")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l1-001"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "single_choice",
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e6-1-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "D",
                "2": "C",
                "3": "D",
                "4": ["D", "A", "C"],
                "5": "D",
                "6": "D",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e6_2_idea_generation_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e6-lesson-02")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E6.2"
    assert lesson.json()["outcome_code"] == "EW6.2"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e6-2-guided", lesson_key="e6-lesson-02")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l2-001"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e6-2-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "D",
                "2": "D",
                "3": ["C", "A", "B"],
                "4": "C",
                "5": "C",
                "6": "D",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e6_3_choose_and_order_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e6-lesson-03")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E6.3"
    assert lesson.json()["outcome_code"] == "EW6.3"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e6-3-guided", lesson_key="e6-lesson-03")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l3-001"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e6-3-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": ["C", "A"],
                "2": "A",
                "3": "C",
                "4": "B",
                "5": "B",
                "6": "A",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e6_4_controlling_focus_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e6-lesson-04")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E6.4"
    assert lesson.json()["outcome_code"] == "EW6.4"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e6-4-guided", lesson_key="e6-lesson-04")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l4-001"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e6-4-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "B",
                "2": ["C", "A", "B"],
                "3": "A",
                "4": "A",
                "5": "C",
                "6": "A",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e6_5_five_minute_plan_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e6-lesson-05")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E6.5"
    assert lesson.json()["outcome_code"] == "EW6.5"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e6-5-guided", lesson_key="e6-lesson-05")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l5-001"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e6-5-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "B",
                "2": ["C", "A", "B"],
                "3": "A",
                "4": "C",
                "5": "A",
                "6": "A",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e7_1_paragraph_purpose_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e7-lesson-01")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E7.1"
    assert lesson.json()["outcome_code"] == "EW7.1"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e7-1-guided", lesson_key="e7-lesson-01")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l1-002"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e7-1-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "D",
                "2": ["C", "A", "B"],
                "3": "C",
                "4": "D",
                "5": "C",
                "6": "A",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e7_2_develop_with_specifics_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e7-lesson-02")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E7.2"
    assert lesson.json()["outcome_code"] == "EW7.2"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e7-2-guided", lesson_key="e7-lesson-02")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l2-002"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e7-2-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "C",
                "2": ["C", "A", "B"],
                "3": "D",
                "4": "A",
                "5": "C",
                "6": "A",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e7_3_cohesion_without_formula_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e7-lesson-03")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E7.3"
    assert lesson.json()["outcome_code"] == "EW7.3"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e7-3-guided", lesson_key="e7-lesson-03")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l3-002"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e7-3-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "B",
                "2": ["C", "A", "B"],
                "3": "C",
                "4": "B",
                "5": "A",
                "6": "A",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e7_4_introductions_and_endings_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e7-lesson-04")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E7.4"
    assert lesson.json()["outcome_code"] == "EW7.4"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e7-4-guided", lesson_key="e7-lesson-04")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l4-002"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e7-4-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "C",
                "2": ["C", "A", "B"],
                "3": "D",
                "4": "B",
                "5": "D",
                "6": "B",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e7_5_read_like_a_writer_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e7-lesson-05")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E7.5"
    assert lesson.json()["outcome_code"] == "EW7.5"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e7-5-guided", lesson_key="e7-lesson-05")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l5-002"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e7-5-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "B",
                "2": ["C", "A", "B"],
                "3": "D",
                "4": "B",
                "5": "A",
                "6": "C",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e8_1_precise_vocabulary_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e8-lesson-01")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E8.1"
    assert lesson.json()["outcome_code"] == "EW8.1"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e8-1-guided", lesson_key="e8-lesson-01")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l1-003"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e8-1-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": ["E", "A", "C"],
                "2": "D",
                "3": "C",
                "4": "A",
                "5": "D",
                "6": "C",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e8_2_sentence_variety_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e8-lesson-02")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E8.2"
    assert lesson.json()["outcome_code"] == "EW8.2"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e8-2-guided", lesson_key="e8-lesson-02")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l2-003"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
        "multiple_response",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e8-2-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "A",
                "2": "C",
                "3": "C",
                "4": "D",
                "5": ["F", "A", "D"],
                "6": "B",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e8_3_show_relationships_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e8-lesson-03")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E8.3"
    assert lesson.json()["outcome_code"] == "EW8.3"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e8-3-guided", lesson_key="e8-lesson-03")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l3-003"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "single_choice",
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e8-3-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "A",
                "2": "B",
                "3": "C",
                "4": ["C", "A", "B"],
                "5": "B",
                "6": "B",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e8_4_edit_by_priority_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e8-lesson-04")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E8.4"
    assert lesson.json()["outcome_code"] == "EW8.4"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e8-4-guided", lesson_key="e8-lesson-04")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l4-003"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
        "multiple_response",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e8-4-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "A",
                "2": "B",
                "3": "B",
                "4": "B",
                "5": ["D", "C"],
                "6": "B",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e8_5_personal_error_log_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e8-lesson-05")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E8.5"
    assert lesson.json()["outcome_code"] == "EW8.5"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e8-5-guided", lesson_key="e8-lesson-05")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l5-003"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e8-5-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": ["E", "A", "C"],
                "2": "B",
                "3": "A",
                "4": "B",
                "5": "B",
                "6": "B",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e9_1_reflective_writing_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e9-lesson-01")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E9.1"
    assert lesson.json()["outcome_code"] == "EW9.1"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e9-1-guided", lesson_key="e9-lesson-01")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l1-004"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e9-1-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "D",
                "2": ["C", "A", "B"],
                "3": "C",
                "4": "D",
                "5": "C",
                "6": "D",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e9_2_narrative_writing_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e9-lesson-02")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E9.2"
    assert lesson.json()["outcome_code"] == "EW9.2"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e9-2-guided", lesson_key="e9-lesson-02")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l2-013"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e9-2-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "B",
                "2": ["C", "A", "B"],
                "3": "B",
                "4": "D",
                "5": "B",
                "6": "A",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e9_3_opinion_writing_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e9-lesson-03")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E9.3"
    assert lesson.json()["outcome_code"] == "EW9.3"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e9-3-guided", lesson_key="e9-lesson-03")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l3-004"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e9-3-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "B",
                "2": ["C", "A", "B"],
                "3": "C",
                "4": "B",
                "5": "C",
                "6": "B",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def test_e9_4_process_compression_is_learner_safe_and_marks_exactly():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e9-lesson-04")

    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E9.4"
    assert lesson.json()["outcome_code"] == "EW9.4"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 1

    created = create_session(app, "e9-4-guided", lesson_key="e9-lesson-04")
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 1
    session_id = created.json()["session_id"]

    current = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next")
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    assert question["stable_key"] == "ex-l4-007"
    assert question["question_type"] == "composition_planning"
    assert question["passage"] is None
    assert question["word_bank"] is None
    assert [part["response_type"] for part in question["parts"]] == [
        "single_choice",
        "multiple_response",
        "single_choice",
        "single_choice",
        "single_choice",
        "single_choice",
    ]
    encoded = json.dumps(question)
    assert "correct_key" not in encoded
    assert "correct_keys" not in encoded
    assert "choice_rationales" not in encoded
    assert "correct_explanation" not in encoded

    completed = request(
        app,
        "POST",
        "/api/v1/english/attempts",
        headers={"Idempotency-Key": "e9-4-complete"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {
                "1": "B",
                "2": ["C", "A", "B"],
                "3": "C",
                "4": "B",
                "5": "C",
                "6": "B",
            },
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["correct"] is True
    assert completed.json()["lesson_state"] == "proficient"
    assert [part["correct"] for part in completed.json()["parts"]] == [True] * 6


def _current_question_and_source(app, session_id: str) -> tuple[dict, dict]:
    question = request(app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next").json()[
        "question"
    ]
    source = json.loads(
        (
            REPOSITORY_ROOT
            / "backend_resources/english/v1/questions"
            / f"{question['stable_key']}.json"
        ).read_text()
    )
    return question, source


def test_answer_lists_are_limited_in_size():
    app = application()
    session_id = create_session(app, "answer-list-size").json()["session_id"]
    question, _ = _current_question_and_source(app, session_id)

    response = submit(app, session_id, question, ["A"] * 21, "answer-list-too-long")

    assert response.status_code == 422


def test_a_list_answer_to_a_single_choice_part_gets_only_the_hint():
    app = application()
    session_id = create_session(app, "answer-list-shape").json()["session_id"]
    question, source = _current_question_and_source(app, session_id)
    part = source["parts"][0]
    assert part["response"]["type"] == "single_choice"
    choices = sorted(part["response"]["choice_rationales"])

    response = submit(app, session_id, question, choices, "answer-list-choices")

    assert response.status_code == 200, response.text
    feedback = response.json()["parts"][0]["feedback"]
    assert feedback == part["hint"]


def test_checkpoint_part_totals_stay_hidden_until_it_ends():
    app = application()
    seed_e1_checkpoint_prerequisites(app)
    created = create_checkpoint(app, "hidden-totals")
    assert created.status_code in (200, 201), created.text
    session_id = created.json()["session_id"]

    attempts = 0
    while True:
        current = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}/next")
        assert current.status_code == 200, current.text
        if current.json()["status"] == "completed":
            break
        assert current.json()["session"]["correct_parts"] == 0
        assert current.json()["session"]["total_parts"] == 0
        question = current.json()["question"]
        attempts += 1
        attempt = submit_checkpoint(
            app,
            session_id,
            question,
            diagnostic_answers(question["stable_key"]),
            f"hidden-totals-{attempts}",
        )
        assert attempt.status_code == 200, attempt.text
        session = attempt.json()["session"]
        if not attempt.json()["checkpoint_completed"]:
            assert session["correct_parts"] == 0
            assert session["total_parts"] == 0

    final = request(app, "GET", f"/api/v1/english/checkpoint-sessions/{session_id}").json()
    assert final["correct_parts"] == final["total_parts"] > 0


def test_e2_6_logical_connections_journey_is_learner_safe_and_uses_fresh_retry():
    app = application()
    lesson = request(app, "GET", "/api/v1/english/lessons/e2-lesson-06")
    assert lesson.status_code == 200, lesson.text
    assert lesson.json()["lesson_code"] == "E2.6"
    assert len(lesson.json()["sections"]) == 7
    assert lesson.json()["practice"]["question_count"] == 6

    created = create_session(app, "e2-6-guided", lesson_key="e2-lesson-06")
    assert created.status_code == 201, created.text
    session_id = created.json()["session_id"]
    for number, answer in enumerate(["C", "A", "D", "B", "C"], 1):
        question = request(
            app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next"
        ).json()["question"]
        assert "correct_key" not in json.dumps(question)
        answered = submit(app, session_id, question, answer, f"e2-6-correct-{number}")
        assert answered.status_code == 200, answered.text
        assert answered.json()["correct"] is True

    exit_ticket = request(
        app, "GET", f"/api/v1/english/practice-sessions/{session_id}/next"
    ).json()["question"]
    assert exit_ticket["stable_key"] == "eg-l5-106"
    wrong = submit(app, session_id, exit_ticket, "B", "e2-6-wrong-exit")
    assert wrong.status_code == 200, wrong.text
    assert wrong.json()["correct"] is False
    assert wrong.json()["retry_queued"] is True


def test_full_mocks_unlock_in_order_and_hide_answers_until_the_end():
    app = application()
    mocks = request(app, "GET", "/api/v1/english/mocks")
    assert mocks.status_code == 200, mocks.text
    # Mocks C and D are pinned before their questions land, so they show as in preparation.
    pending = ["content_pending", "content_pending"]
    assert [item["purpose"] for item in mocks.json()["mocks"]] == [
        "mock_a",
        "mock_b",
        "mock_c",
        "mock_d",
    ]
    assert [item["status"] for item in mocks.json()["mocks"]] == ["locked", "locked", *pending]
    assert mocks.json()["mocks"][3]["title"] == "English full mock D"
    refused = request(
        app,
        "POST",
        "/api/v1/english/mock-sessions",
        headers={"Idempotency-Key": "mock-too-early"},
        json={"purpose": "mock_a"},
    )
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "english_mock_not_available"

    baseline = request(
        app,
        "POST",
        "/api/v1/english/diagnostic-sessions",
        headers={"Idempotency-Key": "mock-baseline"},
        json={"expected_purpose": "baseline"},
    ).json()
    complete_diagnostic(app, baseline["session_id"], "mock-baseline-answer")
    mocks = request(app, "GET", "/api/v1/english/mocks").json()["mocks"]
    assert [item["status"] for item in mocks] == ["start", "locked", *pending]
    assert mocks[1]["message"] == "Complete mock A first."

    created = request(
        app,
        "POST",
        "/api/v1/english/mock-sessions",
        headers={"Idempotency-Key": "mock-a"},
        json={"purpose": "mock_a"},
    )
    assert created.status_code == 201, created.text
    session = created.json()
    assert session["form_key"] == "english-mock-sec3-a-v1"
    assert session["expected_part_count"] == 60

    attempts = complete_diagnostic(app, session["session_id"], "mock-a-answer")
    assert [question["stable_key"] for question, _ in attempts] == [
        "ev-l5-101",
        "eb-l5-001",
        "eo-l5-101",
        "er-l5-101",
        "er-l5-102",
    ]
    for question, attempt in attempts[:-1]:
        encoded = json.dumps(question)
        assert "correct_key" not in encoded
        assert "canonical_answer" not in encoded
        assert attempt["session"]["score"] is None
    assert attempts[-1][1]["session"]["correct_parts"] == 60

    resumed_after_finish = request(
        app,
        "POST",
        "/api/v1/english/mock-sessions",
        headers={"Idempotency-Key": "mock-a-again"},
        json={"purpose": "mock_a"},
    )
    assert resumed_after_finish.status_code == 409
    mocks = request(app, "GET", "/api/v1/english/mocks").json()["mocks"]
    assert [item["status"] for item in mocks] == ["completed", "start", *pending]
    assert mocks[0]["result_session_id"] == session["session_id"]
    refused = request(
        app,
        "POST",
        "/api/v1/english/mock-sessions",
        headers={"Idempotency-Key": "mock-c-pending"},
        json={"purpose": "mock_c"},
    )
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "english_mock_not_available"


def test_each_mock_has_its_own_mock_only_composition_topics():
    from question_bank.english_validation import validate_english_foundation

    from learning_api.english_diagnostic_service import COMPOSITION_TOPICS, MOCK_FORMS

    prompts = {
        prompt.stable_key: prompt
        for prompt in validate_english_foundation(
            REPOSITORY_ROOT / "backend_resources/english/v1"
        ).essay_prompts
    }
    assert list(COMPOSITION_TOPICS) == list(MOCK_FORMS) == ["mock_a", "mock_b", "mock_c", "mock_d"]
    slugs = [slug for pair in COMPOSITION_TOPICS.values() for slug in pair]
    assert len(set(slugs)) == 8
    for narrative, discursive in COMPOSITION_TOPICS.values():
        for slug, family in ((narrative, "narrative"), (discursive, "opinion_discursive")):
            prompt = prompts[f"english-essay-prompt-{slug}-v1"]
            assert prompt.exposure_pool == "full_mock"
            assert prompt.prompt_family == family
            assert prompt.time_limit_minutes == 30 and prompt.word_count_guidance == 300
        assert prompts[f"english-essay-prompt-{discursive}-v1"].prompt_text.startswith("‘")
    practice = [p for p in prompts.values() if p.exposure_pool == "essay_practice"]
    assert len(practice) == 25
    assert not {p.stable_key for p in practice} & {f"english-essay-prompt-{s}-v1" for s in slugs}


def test_mock_expiry_break_and_composition_are_server_timed(monkeypatch):
    from datetime import UTC, datetime, timedelta

    from learning_api import english_diagnostic_repository as repo

    class Clock(datetime):
        instant = datetime(2026, 12, 23, 8, tzinfo=UTC)

        @classmethod
        def now(cls, tz=None):
            return cls.instant

    monkeypatch.setattr(repo, "datetime", Clock)
    app = application()
    base = "/api/v1/english"
    baseline = request(
        app,
        "POST",
        base + "/diagnostic-sessions",
        headers={"Idempotency-Key": "timed-baseline"},
        json={"expected_purpose": "baseline"},
    ).json()
    assert not baseline.get("deadline_at")
    Clock.instant += timedelta(hours=2)
    complete_diagnostic(app, baseline["session_id"], "timed-base")
    for purpose in ("mock_a", "mock_b"):
        session = request(
            app,
            "POST",
            base + "/mock-sessions",
            headers={"Idempotency-Key": purpose},
            json={"purpose": purpose},
        ).json()
        sid = session["session_id"]
        path = f"{base}/diagnostic-sessions/{sid}/next"
        start = Clock.instant
        assert datetime.fromisoformat(session["deadline_at"]) == start + timedelta(minutes=90)
        if purpose == "mock_a":
            q = request(app, "GET", path).json()["question"]
            response = request(
                app,
                "POST",
                base + "/diagnostic-attempts",
                headers={"Idempotency-Key": "timed-first"},
                json={
                    "session_id": sid,
                    "question_key": q["stable_key"],
                    "question_revision": q["revision"],
                    "answers": diagnostic_answers(q["stable_key"]),
                },
            )
            assert response.status_code == 200, response.text
        Clock.instant += timedelta(seconds=5399)
        turn = request(app, "GET", path).json()
        assert turn["session"]["deadline_at"] == session["deadline_at"]
        q = turn["question"]
        Clock.instant += timedelta(seconds=1)
        late = request(
            app,
            "POST",
            base + "/diagnostic-attempts",
            headers={"Idempotency-Key": f"late-{purpose}"},
            json={
                "session_id": sid,
                "question_key": q["stable_key"],
                "question_revision": q["revision"],
                "answers": diagnostic_answers(q["stable_key"]),
            },
        )
        assert late.status_code == 409, late.text
        result = request(app, "GET", path).json()
        assert result["status"] == "completed" and not result.get("question")
        score = result["session"]
        assert score["total_parts"] == 60
        assert score["correct_parts"] == (20 if purpose == "mock_a" else 0)
        assert sum(row["total_parts"] for row in score["task_scores"]) == 60
        assert not score["composition"].get("narrative")
        route = f"{base}/diagnostic-sessions/{sid}/composition"
        data = dict(topic="discursive", text="A new idea", version=0)
        assert request(app, "PUT", route, json=data).status_code == 409
        Clock.instant += timedelta(minutes=10)
        window = request(app, "GET", path).json()["session"]["composition"]
        assert window["narrative"] and window["discursive"]
        if purpose == "mock_a":
            assert window["narrative"].startswith("Write a story about a character who makes a promise")
            assert window["discursive"].startswith("‘It is more important to be kind")
        response = request(app, "PUT", route, json=data)
        assert response.status_code == 200, response.text
        assert response.json()["composition"]["version"] == 1
        assert request(app, "PUT", route, json=data).status_code == 409
        data.update(version=1, submit=True)
        if purpose == "mock_b":
            assert request(app, "PUT", route, json=data).json()["composition"]["submitted_at"]
            data.update(version=2)
            assert request(app, "PUT", route, json=data).status_code == 409
        Clock.instant += timedelta(minutes=30)
        assert request(app, "PUT", route, json=data).status_code == 409
        final = request(app, "GET", path).json()["session"]["composition"]
        assert not final.get("discursive") and final["text"] == data["text"]
        assert final["submitted_at"]
