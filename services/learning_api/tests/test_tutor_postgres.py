"""Opt-in PostgreSQL proof for tutor grounding, locks and atomic accounting."""

from __future__ import annotations

import os
from dataclasses import replace
from uuid import uuid4

import psycopg
import pytest

from learning_api.tutor_repository import (
    PostgresTutorRepository,
    TutorError,
    TutorLimits,
    UsageActual,
    UsageReservationQuote,
)
from learning_api.tutor_routing import TutorRouteDecision, TutorRoutePlan


def _database_url() -> str:
    value = os.environ.get("TEST_DATABASE_URL")
    if not value:
        pytest.skip("Set TEST_DATABASE_URL to a migrated, imported disposable database")
    return value


@pytest.mark.postgres
def test_postgres_tutor_pins_grounding_and_reconciles_reserved_usage():
    database_url = _database_url()
    learner_id = str(uuid4())
    practice_session_id = str(uuid4())
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s)",
            (learner_id, f"{learner_id}@example.test"),
        )
        source = connection.execute(
            """
            select banks.id as bank_id, versions.id as question_version_id,
                   questions.status::text as question_status,
                   lesson_versions.status::text as lesson_status,
                   versions.revision as question_revision
            from math_questions questions
            join math_question_banks banks on banks.id=questions.bank_id
            join math_question_versions versions
              on versions.question_id=questions.id and versions.is_current
            cross join course_lessons lessons
            join lesson_versions
              on lesson_versions.lesson_id=lessons.id and lesson_versions.is_current
            where questions.stable_key='n1-l1-01'
              and lessons.lesson_key='n1-lesson-01'
            """
        ).fetchone()
        assert source is not None, "Import questions and course content before this test"
        connection.execute(
            "update math_questions set status='published' where stable_key='n1-l1-01'"
        )
        connection.execute(
            """
            update lesson_versions set status='published'
            where lesson_id=(select id from course_lessons where lesson_key='n1-lesson-01')
              and is_current
            """
        )
        connection.execute(
            """
            insert into practice_sessions (
                id, student_id, bank_id, requested_question_count, scope
            ) values (%s, %s, %s, 1, '{"lesson_key":"n1-lesson-01"}'::jsonb)
            """,
            (practice_session_id, learner_id, source[0]),
        )
        connection.execute(
            """
            insert into session_questions (
                practice_session_id, question_version_id, position, selection_reason
            ) values (%s, %s, 1, 'unseen')
            """,
            (practice_session_id, source[1]),
        )

    repository = PostgresTutorRepository(database_url)
    limits = TutorLimits(
        daily_messages=10,
        daily_tokens=20_000,
        monthly_cost_micros_sgd=7_000_000,
        academy_monthly_cost_micros_sgd=7_000_000_000,
        max_input_tokens=5_000,
        max_output_tokens=1_000,
        max_turn_cost_micros_sgd=250_000,
    )
    try:
        session = repository.create_session(
            learner_id,
            practice_session_id=practice_session_id,
            question_key="n1-l1-01",
            question_revision=source[4],
            model_policy_version="test-policy-v1",
        )
        assert session["answer_lock_state"] == {
            "answer_locked": True,
            "solution_locked": True,
        }
        other = str(uuid4())
        for operation in (repository.get_session, repository.grounding, repository.close_session):
            with pytest.raises(TutorError) as denied:
                operation(other, session["session_id"])
            assert denied.value.code == "tutor_session_not_found"
        with pytest.raises(TutorError) as denied:
            repository.reserve(other, session["session_id"], limits, request_id="not-owner")
        assert denied.value.code == "tutor_session_not_found"
        with pytest.raises(TutorError) as denied:
            repository.create_session(
                other, practice_session_id=practice_session_id, question_key="n1-l1-01",
                question_revision=source[4], model_policy_version="test-policy-v1",
            )
        assert denied.value.code == "tutor_grounding_unavailable"
        grounding = repository.grounding(learner_id, session["session_id"])
        assert 1 <= grounding.question_difficulty <= 5
        assert grounding.answer_lock_state.answer_locked is True
        assert grounding.premium_turns_this_session == 0
        assert grounding.unlocked_solution_blocks == ()
        assert grounding.latest_attempt is None
        assert grounding.leakage_answers

        with psycopg.connect(database_url) as connection:
            assignment = connection.execute(
                """
                select id, question_version_id from session_questions
                where practice_session_id=%s
                """,
                (practice_session_id,),
            ).fetchone()
            connection.execute(
                """
                insert into attempts (
                    student_id, session_question_id, question_version_id, attempt_number,
                    idempotency_key, answers, result, is_correct, marks_awarded
                ) values (
                    %s, %s, %s, 1, %s, '{"1":"learner response"}'::jsonb,
                    '{"parts":[{"position":1,"correct":false,"error":null,"marks_awarded":0,"marks_available":1,"canonical_answer":"must not escape"}],"marks_available":1,"canonical_answer":"must not escape"}'::jsonb,
                    false, 0
                )
                """,
                (learner_id, assignment[0], assignment[1], str(uuid4())),
            )
        attempt_grounding = repository.grounding(learner_id, session["session_id"])
        assert attempt_grounding.latest_attempt == {
            "attempt_number": 1,
            "submitted_answers": {"1": "learner response"},
            "correct": False,
            "parts": [
                {
                    "position": 1,
                    "correct": False,
                    "error": None,
                    "marks_awarded": 0,
                    "marks_available": 1,
                }
            ],
            "marks_awarded": 0,
            "marks_available": 1,
        }

        route_decision = TutorRouteDecision(
            policy_version="test-policy-v1",
            tier="economy",
            provider_name="synthetic",
            model_name="synthetic-tutor-v1",
            mode="socratic_prompt",
            question_difficulty=grounding.question_difficulty,
            score=grounding.question_difficulty - 1,
            reason_codes=("economy_sufficient",),
            max_output_tokens=500,
            input_cost_per_million_micros_sgd=1_000_000,
            output_cost_per_million_micros_sgd=10_000_000,
        )
        reserved = repository.reserve(
            learner_id,
            session["session_id"],
            limits,
            request_id="reserve-test",
            quote=UsageReservationQuote(
                max_input_tokens=5_000,
                max_output_tokens=500,
                max_cost_micros_sgd=10_000,
            ),
            routing=TutorRoutePlan("live", route_decision, route_decision),
        )
        assert reserved.route_decision_id is not None
        with psycopg.connect(database_url) as connection:
            route = connection.execute(
                """
                select routing_mode, selected_tier, provider_name, model_name,
                       recommended_tier, recommended_provider_name,
                       recommended_model_name, max_output_tokens
                from tutor_route_decisions where id=%s
                """,
                (reserved.route_decision_id,),
            ).fetchone()
        assert route == (
            "live",
            "economy",
            "synthetic",
            "synthetic-tutor-v1",
            "economy",
            "synthetic",
            "synthetic-tutor-v1",
            500,
        )
        with pytest.raises(TutorError, match="current tutor response") as concurrent:
            repository.reserve(
                learner_id, session["session_id"], limits, request_id="concurrent-test"
            )
        assert concurrent.value.code == "tutor_generation_in_progress"
        quota = repository.reconcile(
            reserved,
            UsageActual(input_tokens=100, output_tokens=50, cost_micros_sgd=1_000),
            limits,
            request_id="reconcile-test",
        )
        assert quota.daily_messages_remaining == 9
        assert quota.daily_tokens_remaining == 19_850
        admin_usage = repository.admin_usage(reserved.usage_month)
        assert admin_usage["learners"] >= 1
        assert admin_usage["actual_requests"] >= 1
        assert admin_usage["actual_cost_micros_sgd"] >= 1_000
        assert admin_usage["route_decisions"] >= 1
        assert admin_usage["shadow_premium_executions"] == 0
        assert admin_usage["recommended_premium_routes"] == 0
        assert admin_usage["executed_premium_routes"] == 0
        assert admin_usage["projected_recommended_cost_micros_sgd"] >= 600
        evidence = repository.admin_route_decisions(
            reserved.usage_month,
            routing_mode="live",
            recommended_tier="economy",
            executed_tier="economy",
            reservation_status="reconciled",
        )
        assert evidence["usage_month"] == reserved.usage_month.strftime("%Y-%m")
        assert evidence["next_cursor"] is None
        decision = next(
            item
            for item in evidence["items"]
            if str(item["decision_id"]) == reserved.route_decision_id
        )
        assert decision["actual_input_tokens"] == 100
        assert decision["actual_output_tokens"] == 50
        assert decision["actual_cost_micros_sgd"] == 1_000
        assert decision["projected_recommended_cost_micros_sgd"] == 600
        assert "learner_id" not in decision

        free_decision = TutorRouteDecision(
            policy_version="test-policy-v1",
            tier="economy",
            provider_name="synthetic",
            model_name="synthetic-tutor-v1",
            mode="socratic_prompt",
            question_difficulty=grounding.question_difficulty,
            score=grounding.question_difficulty - 1,
            reason_codes=("economy_sufficient",),
            max_output_tokens=500,
            input_cost_per_million_micros_sgd=0,
            output_cost_per_million_micros_sgd=0,
        )
        free_reservation = repository.reserve(
            learner_id,
            session["session_id"],
            limits,
            request_id="free-provider-reserve-test",
            quote=UsageReservationQuote(
                max_input_tokens=5_000,
                max_output_tokens=500,
                max_cost_micros_sgd=0,
            ),
            routing=TutorRoutePlan("live", free_decision, free_decision),
        )
        repository.reconcile(
            free_reservation,
            UsageActual(input_tokens=20, output_tokens=10, cost_micros_sgd=0),
            limits,
            request_id="free-provider-reconcile-test",
        )

        over_limits = replace(limits, daily_messages=4, daily_tokens=1_000_000)

        def monthly_cost():
            return repository.admin_usage(reserved.usage_month)["actual_cost_micros_sgd"]

        cost_before = monthly_cost()
        over_reported = repository.reserve(
            learner_id, session["session_id"], over_limits, request_id="over-reserve-test"
        )
        with pytest.raises(TutorError) as exceeded:
            repository.reconcile(
                over_reported,
                UsageActual(input_tokens=90_000, output_tokens=10, cost_micros_sgd=400_000),
                over_limits,
                request_id="over-reconcile-test",
            )
        assert exceeded.value.code == "tutor_provider_usage_invalid"
        assert monthly_cost() == cost_before + 400_000
        unusable = repository.reserve(
            learner_id, session["session_id"], over_limits, request_id="unusable-reserve-test"
        )
        repository.charge_failed_generation(
            unusable, None, limits=over_limits, request_id="unusable-charge-test"
        )
        assert monthly_cost() > cost_before + 400_000
        with pytest.raises(TutorError) as refused:
            repository.reserve(
                learner_id, session["session_id"], over_limits, request_id="refused-reserve-test"
            )
        assert refused.value.code == "tutor_quota_exceeded"

        repository.append_message(
            session["session_id"],
            role="student",
            mode=None,
            content={"blocks": [{"type": "text", "content": "Help me begin."}]},
        )
        assistant = repository.append_message(
            session["session_id"],
            role="assistant",
            mode="socratic_prompt",
            content={"blocks": [{"type": "text", "content": "What fact applies first?"}]},
            grounding_revision_ids=grounding.grounding_revision_ids,
            model_name="test-provider",
            prompt_version="test-prompt-v1",
            token_usage={"input_tokens": 100, "output_tokens": 50},
            provider_name="synthetic",
            model_tier="economy",
            route_decision_id=reserved.route_decision_id,
        )
        assert assistant["role"] == "assistant"
        assert len(repository.get_session(learner_id, session["session_id"])["messages"]) == 2

        with psycopg.connect(database_url) as connection:
            with pytest.raises(psycopg.errors.RaiseException, match="append-only"):
                connection.execute(
                    "update tutor_messages set safety_outcome='provider_fallback' where id=%s",
                    (assistant["id"],),
                )
        with psycopg.connect(database_url) as connection:
            connection.execute(
                """
                update session_questions set status='gave_up', resolved_at=now()
                where practice_session_id=%s
                """,
                (practice_session_id,),
            )
        unlocked = repository.grounding(learner_id, session["session_id"])
        assert unlocked.answer_lock_state.solution_locked is False
        assert unlocked.unlocked_solution_blocks
        repository.close_session(learner_id, session["session_id"])
        with pytest.raises(TutorError) as closed:
            repository.reserve(learner_id, session["session_id"], limits, request_id="closed")
        assert closed.value.code == "tutor_session_closed"
    finally:
        with psycopg.connect(database_url) as connection:
            connection.execute(
                "update math_questions set status=%s where stable_key='n1-l1-01'",
                (source[2],),
            )
            connection.execute(
                """
                update lesson_versions set status=%s
                where lesson_id=(select id from course_lessons where lesson_key='n1-lesson-01')
                  and is_current
                """,
                (source[3],),
            )
            connection.execute(
                "select set_config('app.account_deletion_target', %s, true)",
                (learner_id,),
            )
            connection.execute("delete from auth.users where id=%s", (learner_id,))
            remaining = connection.execute(
                "select count(*) from tutor_sessions where student_id=%s",
                (learner_id,),
            ).fetchone()[0]
            assert remaining == 0
