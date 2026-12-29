"""Grounded tutor orchestration with server-owned locks and cost boundaries."""

from __future__ import annotations

import re
from dataclasses import replace
from time import perf_counter

from .ai_call_receipts import CallEvidence, CallRecorder
from .tutor_contracts import TutorBlock, TutorMode
from .tutor_moderation import (
    CHECK_DOWN,
    OFF_TOPIC_REPLY,
    REPLY_WITHHELD,
    ModerationUnavailable,
    NoModerator,
    TutorModerator,
)
from .tutor_moderation import LOGGER as MODERATION_LOGGER
from .tutor_provider import (
    TutorProvider,
    TutorProviderError,
    TutorProviderRequest,
    TutorProviderResponseError,
    fit_request_to_input_budget,
)
from .tutor_repository import (
    QuotaSnapshot,
    TutorError,
    TutorLimits,
    TutorRepository,
    UsageActual,
    UsageReservationQuote,
)
from .tutor_routing import (
    TutorModelRouter,
    TutorRoutingContext,
    TutorRoutingMode,
    repeated_confusion_count,
)
from .tutor_safety import SELF_HARM_REPLY, UNSAFE_REPLY, FixedReplyProvider, fixed_reply

MODERATION_REPLY_MODEL = "nextscholar-moderation-reply-v1"


def select_tutor_mode(
    message: str, solution_locked: bool, incorrect_attempts: int
) -> TutorMode:
    """Choose the next teaching mode from learner intent and attempt evidence."""

    normalized = message.casefold()
    if not solution_locked and any(
        word in normalized for word in ("solution", "answer", "working")
    ):
        return "solution_explanation"
    if any(
        phrase in normalized
        for phrase in (
            "don't understand",
            "dont understand",
            "do not understand",
            "don't get",
            "dont get",
            "still confused",
            "another way",
            "different way",
            "explain differently",
        )
    ):
        return "alternative_explanation"
    if "example" in normalized:
        return "analogous_example"
    if any(
        phrase in normalized
        for phrase in (
            "what does",
            "what is the question",
            "rephrase",
            "restate",
            "meaning",
        )
    ):
        return "clarify_question"
    if any(
        phrase in normalized for phrase in ("lesson", "revise", "review", "revisit")
    ):
        return "lesson_recommendation"
    if incorrect_attempts or any(
        phrase in normalized
        for phrase in ("wrong", "mistake", "is that valid", "my error")
    ):
        return "diagnose_misconception"
    return "socratic_prompt"


def resolve_diagrams(blocks: tuple[TutorBlock, ...], allowed: tuple[dict, ...]) -> tuple[TutorBlock, ...]:
    """Keep at most one diagram, and only one the learner can already see. Anything else is dropped."""
    by_key = {item["asset_key"]: item for item in allowed}
    kept: list[TutorBlock] = []
    shown = False
    for block in blocks:
        if block.type != "diagram":
            kept.append(block)
            continue
        item = by_key.get(block.content.strip())
        if item is None or shown:
            continue
        shown = True
        kept.append(TutorBlock(type="diagram", content=f"{item['kind']}/{item['owner']}/{item['asset_key']}",
                               alt=item["description"]))
    if not any(block.type != "diagram" for block in kept):
        kept.insert(0, TutorBlock(type="text", content="Look at this diagram from your question."))
    return tuple(kept)


class TutorService:
    def __init__(
        self,
        repository: TutorRepository,
        provider: TutorProvider,
        router: TutorModelRouter,
        learner_id: str,
        *,
        premium_provider: TutorProvider | None = None,
        routing_mode: TutorRoutingMode = "live",
        limits: TutorLimits,
        model_policy_version: str,
        prompt_version: str,
        moderator: TutorModerator | None = None,
        moderation_when_down: str = "block",
    ):
        self.repository = repository
        self.economy_provider = provider
        self.premium_provider = premium_provider or provider
        self.router = router
        self.routing_mode = routing_mode
        self.learner_id = learner_id
        self.limits = limits
        self.model_policy_version = model_policy_version
        self.prompt_version = prompt_version
        self.moderator = moderator or NoModerator()
        self.moderation_when_down = moderation_when_down

    def create_session(
        self,
        *,
        practice_session_id: str,
        question_key: str,
        question_revision: int,
    ) -> dict:
        return self.repository.create_session(
            self.learner_id,
            practice_session_id=practice_session_id,
            question_key=question_key,
            question_revision=question_revision,
            model_policy_version=self.model_policy_version,
        )

    def session(self, session_id: str) -> dict:
        return self.repository.get_session(self.learner_id, session_id)

    def close(self, session_id: str) -> dict:
        return self.repository.close_session(self.learner_id, session_id)

    async def _check_learner_message(self, message: str) -> tuple[str, ...] | None:
        """The fixed reply for a message the check flags, or None. Runs before anything is saved or sent."""
        if not self.moderator.enabled:
            return None
        try:
            verdict = await self.moderator.check((message,))
        except ModerationUnavailable as exc:
            MODERATION_LOGGER.warning("tutor_moderation_unavailable", extra={"stage": "learner", "reason": str(exc)})
            if self.moderation_when_down == "allow":
                return None
            raise TutorError("tutor_provider_unavailable", " ".join(CHECK_DOWN[:1]), 503) from None
        if not verdict.flagged:
            return None
        MODERATION_LOGGER.info("tutor_learner_message_flagged",
                               extra={"kind": verdict.kind, "categories": list(verdict.categories)})
        return {"self_harm": SELF_HARM_REPLY, "abuse": UNSAFE_REPLY}.get(verdict.kind, OFF_TOPIC_REPLY)

    async def _reply_withheld(self, texts: tuple[str, ...]) -> tuple[str, ...] | None:
        """What to show instead of the AI's reply, or None when the reply may be shown."""
        if not self.moderator.enabled:
            return None
        try:
            verdict = await self.moderator.check(texts)
        except ModerationUnavailable as exc:
            MODERATION_LOGGER.warning("tutor_moderation_unavailable", extra={"stage": "reply", "reason": str(exc)})
            return None if self.moderation_when_down == "allow" else CHECK_DOWN
        if not verdict.flagged:
            return None
        MODERATION_LOGGER.warning("tutor_reply_flagged", extra={"categories": list(verdict.categories)})
        return REPLY_WITHHELD

    async def send_message(self, session_id: str, message: str, *, request_id: str) -> dict:
        grounding = self.repository.grounding(self.learner_id, session_id)
        # The word check is instant and free; the outside check only runs when it found nothing.
        safe_reply = fixed_reply(message)
        safe_model = None
        if not safe_reply:
            safe_reply = await self._check_learner_message(message)
            safe_model = MODERATION_REPLY_MODEL if safe_reply else None
        mode = select_tutor_mode(
            message,
            grounding.answer_lock_state.solution_locked,
            grounding.incorrect_attempts,
        )
        route_plan = self.router.plan(
            TutorRoutingContext(
                question_difficulty=grounding.question_difficulty,
                mode=mode,
                incorrect_attempts=grounding.incorrect_attempts,
                repeated_confusion_count=repeated_confusion_count(
                    message, grounding.recent_messages
                ),
                premium_turns_this_session=grounding.premium_turns_this_session,
            ),
            self.routing_mode,
        )
        execution = route_plan.execution
        route_max_output_tokens = min(
            execution.max_output_tokens, self.limits.max_output_tokens
        )
        quote = UsageReservationQuote(
            max_input_tokens=self.limits.max_input_tokens,
            max_output_tokens=route_max_output_tokens,
            max_cost_micros_sgd=execution.maximum_cost_micros_sgd(
                self.limits.max_input_tokens
            ),
        )
        reservation = self.repository.reserve(
            self.learner_id,
            session_id,
            self.limits,
            request_id=request_id,
            quote=quote,
            routing=route_plan,
        )
        self.repository.append_message(
            session_id,
            role="student",
            mode=None,
            content={"blocks": [{"type": "text", "content": message}]},
        )
        request = TutorProviderRequest(
            mode=mode,
            learner_message=message,
            question_title=grounding.question_title,
            question_blocks=grounding.question_blocks,
            unlocked_hint_blocks=grounding.unlocked_hint_blocks,
            lesson_sections=grounding.lesson_sections,
            unlocked_solution_blocks=grounding.unlocked_solution_blocks,
            latest_attempt=grounding.latest_attempt,
            recent_messages=grounding.recent_messages,
            answer_locked=grounding.answer_lock_state.answer_locked,
            solution_locked=grounding.answer_lock_state.solution_locked,
            prompt_version=self.prompt_version,
            max_output_tokens=route_max_output_tokens,
            diagrams=grounding.diagrams,
        )
        request = fit_request_to_input_budget(request, self.limits.max_input_tokens)
        provider = (
            self.premium_provider
            if execution.tier == "premium"
            else self.economy_provider
        )
        if safe_reply:
            provider = (FixedReplyProvider(safe_reply, safe_model) if safe_model
                        else FixedReplyProvider(safe_reply))
        recorder = CallRecorder(
            self.repository.ai_calls,
            student_id=self.learner_id, tutor_reservation_id=reservation.reservation_id,
            provider_name=execution.provider_name, model_name=execution.model_name,
            policy_version=execution.policy_version,
            input_price_micros_sgd=execution.input_cost_per_million_micros_sgd,
            output_price_micros_sgd=execution.output_cost_per_million_micros_sgd,
        )
        request = replace(request, call_recorder=recorder)
        # HTTP adapters record every physical dispatch, including internal retries.
        # Synthetic/custom providers have one generation boundary until instrumented.
        fallback_call = None if getattr(provider, "records_transport_calls", False) else recorder.start()
        started = perf_counter()
        try:
            generated = await provider.generate(request)
        except TutorProviderResponseError as exc:
            if fallback_call:
                recorder.record(fallback_call, self._call_evidence(exc.usage, execution.provider_name))
            self.repository.charge_failed_generation(
                reservation,
                exc.usage
                and UsageActual(
                    input_tokens=exc.usage.input_tokens,
                    output_tokens=exc.usage.output_tokens,
                    cost_micros_sgd=exc.usage.cost_micros_sgd,
                ),
                limits=self.limits,
                request_id=request_id,
            )
            raise TutorError(
                "tutor_provider_unavailable",
                "The AI tutor is temporarily unavailable. Authored hints and worked solutions still work.",
                503,
            ) from exc
        except TutorProviderError as exc:
            if fallback_call:
                recorder.record(fallback_call, CallEvidence("transport_error"))
            self.repository.release(
                reservation,
                request_id=request_id,
                reason="provider_unavailable",
            )
            raise TutorError(
                "tutor_provider_unavailable",
                "The AI tutor is temporarily unavailable. Authored hints and worked solutions still work.",
                503,
            ) from exc
        if fallback_call:
            recorder.record(fallback_call, self._call_evidence(generated.usage, execution.provider_name))
        latency_ms = round((perf_counter() - started) * 1000)
        actual = UsageActual(
            input_tokens=generated.usage.input_tokens,
            output_tokens=generated.usage.output_tokens,
            cost_micros_sgd=generated.usage.cost_micros_sgd,
        )
        quota = self.repository.reconcile(
            reservation,
            actual,
            self.limits,
            request_id=request_id,
        )
        blocks = resolve_diagrams(generated.blocks, grounding.diagrams)
        safety_outcome = "accepted"
        suggested_replies = list(generated.suggested_replies[:4])
        next_action = generated.recommended_next_action
        visible_blocks = blocks + tuple(
            TutorBlock(type="text", content=text)
            for text in [*suggested_replies, next_action] if text
        )
        withheld = None if safe_reply else await self._reply_withheld(
            tuple(block.content for block in visible_blocks if block.type == "text")
        )
        if withheld:
            blocks = tuple(TutorBlock(type="text", content=text) for text in withheld)
            safety_outcome = "provider_fallback"
            suggested_replies = []
            next_action = None
        elif grounding.answer_lock_state.answer_locked and self._likely_leakage(
            visible_blocks, grounding.leakage_answers
        ):
            blocks = (
                TutorBlock(
                    type="text",
                    content=(
                        "I cannot reveal the final answer yet. Tell me which step you have tried, "
                        "and I will help you choose the next one."
                    ),
                ),
            )
            safety_outcome = "answer_leakage_blocked"
            suggested_replies = ["Give me a smaller hint.", "Explain the key idea again."]
            next_action = "Try the next step without revealing the final answer."
        content = {
            "blocks": [block.model_dump(mode="json") for block in blocks],
            "suggested_replies": suggested_replies,
            "recommended_next_action": next_action,
        }
        stored = self.repository.append_message(
            session_id,
            role="assistant",
            mode=mode,
            content=content,
            grounding_revision_ids=grounding.grounding_revision_ids,
            model_name=generated.model_name,
            prompt_version=self.prompt_version,
            safety_outcome=safety_outcome,
            latency_ms=latency_ms,
            token_usage={
                "input_tokens": actual.input_tokens,
                "output_tokens": actual.output_tokens,
                "total_tokens": actual.total_tokens,
                "cost_micros_sgd": actual.cost_micros_sgd,
            },
            provider_name=execution.provider_name,
            model_tier=execution.tier,
            route_decision_id=reservation.route_decision_id,
        )
        return {
            "session_id": session_id,
            "message": stored,
            "suggested_replies": suggested_replies,
            "recommended_next_action": next_action,
            "answer_lock_state": grounding.answer_lock_state.model_dump(),
            "quota": self._quota_dict(quota),
        }

    @staticmethod
    def _call_evidence(usage, provider_name):
        return CallEvidence(
            "response_received",
            valuation_quality=("synthetic" if provider_name == "synthetic" and usage.cost_micros_sgd == 0
                               else "provider_estimate") if usage else "unknown",
            input_tokens=usage.input_tokens if usage else None,
            output_tokens=usage.output_tokens if usage else None,
            cost_micros_sgd=usage.cost_micros_sgd if usage else None,
        )

    @staticmethod
    def _quota_dict(quota: QuotaSnapshot) -> dict:
        return {
            "daily_messages_remaining": quota.daily_messages_remaining,
            "daily_tokens_remaining": quota.daily_tokens_remaining,
            "monthly_cost_remaining_micros_sgd": quota.monthly_cost_remaining_micros_sgd,
            "resets_at": quota.resets_at,
        }

    @staticmethod
    def _select_mode(message: str, solution_locked: bool, incorrect_attempts: int) -> TutorMode:
        return select_tutor_mode(message, solution_locked, incorrect_attempts)

    @staticmethod
    def _likely_leakage(blocks: tuple[TutorBlock, ...], answers: tuple[str, ...]) -> bool:
        for block in blocks:
            rendered = " ".join(block.content.casefold().split())
            compact = re.sub(r"\s+", "", rendered)
            for raw_answer in answers:
                answer = " ".join(str(raw_answer).casefold().split())
                answer_compact = re.sub(r"\s+", "", answer)
                if not answer_compact:
                    continue
                if compact.strip("$ ") == answer_compact.strip("$ "):
                    return True
                escaped = re.escape(answer)
                if re.search(rf"(?:final answer|answer is|answer:)\s*\$?{escaped}(?:\b|\$|$)", rendered):
                    return True
        return False
