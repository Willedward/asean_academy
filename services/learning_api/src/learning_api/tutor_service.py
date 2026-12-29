"""Grounded tutor orchestration with server-owned locks and cost boundaries."""

from __future__ import annotations

import re
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from time import perf_counter

from .ai_call_receipts import CallEvidence, CallRecorder
from .tutor_contracts import AnswerLockState, TutorBlock, TutorMode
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
    TutorGrounding,
    TutorLimits,
    TutorRepository,
    TutorScopeState,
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
from .tutor_scope import (
    FIXED_SCOPE_MODEL_NAME,
    OFF_TOPIC_SCOPES,
    Language,
    PrecheckResult,
    closing_reply,
    detect_language,
    learner_lesson_sections,
    off_topic_state,
    precheck,
    scope_reply,
    strike_error_message,
    suggested_lesson_title,
)

MODERATION_REPLY_MODEL = "nextscholar-moderation-reply-v1"

LEAK_RETRY_REMINDER = (
    "Your previous reply gave away the final answer, so the learner did not see it. "
    "The answer is still locked. Do not state the final answer, the full result or the last step. "
    "Explain only the next small step, and end with a question the learner can try."
)
LEAK_BLOCKED_REPLY = {
    "en": "Let's take it one small step at a time. Try the first step yourself and tell me what you get, "
          "and I will check it with you.",
    "id": "Kita kerjakan selangkah demi selangkah. Coba langkah pertama sendiri, lalu beri tahu aku "
          "hasilnya, nanti kita cek bersama.",
}
LEAK_BLOCKED_SUGGESTIONS = {
    "en": ("What is the first step?", "Show me a similar example."),
    "id": ("Apa langkah pertamanya?", "Tunjukkan contoh yang mirip."),
}
LEAK_BLOCKED_NEXT = {
    "en": "Try the first step and share your working.",
    "id": "Coba langkah pertama dan tunjukkan caramu.",
}

LESSON_STARTERS = {
    "en": ["Explain this part another way", "Give me another example", "Why does this step work?"],
    "id": ["Jelaskan bagian ini dengan cara lain", "Beri aku contoh lain", "Kenapa langkah ini benar?"],
}
QUESTION_STARTERS = {
    "en": ["Give me one hint.", "What is the question asking?"],
    "id": ["Beri aku satu petunjuk.", "Soal ini menanyakan apa?"],
}


def select_tutor_mode(
    message: str, solution_locked: bool, incorrect_attempts: int, *, lesson_chat: bool = False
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
    if not lesson_chat and any(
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
        lesson_max_input_tokens: int | None = None,
        min_seconds_between_messages: int = 5,
        moderator: TutorModerator | None = None,
        moderation_when_down: str = "block",
    ):
        self.moderator = moderator or NoModerator()
        self.moderation_when_down = moderation_when_down
        self.lesson_max_input_tokens = lesson_max_input_tokens
        self.min_seconds_between_messages = min_seconds_between_messages
        self.repository = repository
        self.economy_provider = provider
        self.premium_provider = premium_provider or provider
        self.router = router
        self.routing_mode = routing_mode
        self.learner_id = learner_id
        self.limits = limits
        self.model_policy_version = model_policy_version
        self.prompt_version = prompt_version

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

    def create_lesson_session(self, *, lesson_key: str) -> dict:
        return self.repository.create_lesson_session(
            self.learner_id, lesson_key=lesson_key, model_policy_version=self.model_policy_version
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

    def _limits_for(self, grounding: TutorGrounding) -> TutorLimits:
        """Lesson chats may read more (a whole lesson); everything else about the allowance is shared."""
        if grounding.anchor == "lesson" and self.lesson_max_input_tokens:
            return replace(self.limits, max_input_tokens=self.lesson_max_input_tokens)
        return self.limits

    def _check_strikes_and_spacing(self, state: TutorScopeState, anchor: str) -> None:
        now = datetime.now(UTC)
        resets_at = datetime.combine(now.date() + timedelta(days=1), datetime.min.time(), tzinfo=UTC)
        current = off_topic_state(state.chat_off_topic_today, state.learner_off_topic_today)
        if current == "paused_off_topic":
            raise TutorError(
                "tutor_paused_off_topic", strike_error_message(anchor, paused=True), 429,
                {"resets_at": resets_at.isoformat()},
            )
        if current == "chat_closed_off_topic":
            raise TutorError(
                "tutor_chat_closed_off_topic", strike_error_message(anchor, paused=False), 409,
                {"resets_at": resets_at.isoformat()},
            )
        if state.last_learner_message_at is not None and self.min_seconds_between_messages > 0:
            waited = (now - state.last_learner_message_at).total_seconds()
            if waited < self.min_seconds_between_messages:
                raise TutorError(
                    "tutor_message_too_soon",
                    "That was quick! Wait a few seconds before sending another message.",
                    429,
                    {"retry_after_seconds": max(1, round(self.min_seconds_between_messages - waited))},
                )

    @staticmethod
    def _after_strike(state: TutorScopeState, anchor: str, language: Language) -> tuple[str, str | None]:
        """The chat's state once this off-topic reply counts, and the closing line if it was the last strike."""
        after = off_topic_state(state.chat_off_topic_today + 1, state.learner_off_topic_today + 1)
        if after == "open":
            return after, None
        return after, closing_reply(anchor, language, paused=after == "paused_off_topic")

    def _precheck_turn(
        self,
        session_id: str,
        message: str,
        checked: PrecheckResult,
        *,
        grounding: TutorGrounding,
        state: TutorScopeState,
        mode: TutorMode,
        limits: TutorLimits,
        language: Language,
    ) -> dict:
        """Layer 1: a fixed reply with no AI call. It uses no daily message (it costs nothing), but an
        off-topic one is a strike, so the strikes cap how often this can happen."""
        self.repository.append_message(
            session_id, role="student", mode=None,
            content={"blocks": [{"type": "text", "content": message}]},
        )
        texts = [scope_reply(checked.kind, anchor=grounding.anchor, title=grounding.question_title, language=language)]
        state_after = "open"
        if checked.scope in OFF_TOPIC_SCOPES:
            state_after, closing = self._after_strike(state, grounding.anchor, language)
            if closing:
                texts.append(closing)
        starters = (LESSON_STARTERS if grounding.anchor == "lesson" else QUESTION_STARTERS)[language]
        stored = self.repository.append_message(
            session_id,
            role="assistant",
            mode=mode,
            content={
                "blocks": [{"type": "text", "content": text} for text in texts],
                "suggested_replies": starters,
                "recommended_next_action": None,
                "precheck": checked.kind,
            },
            grounding_revision_ids=grounding.grounding_revision_ids,
            model_name=FIXED_SCOPE_MODEL_NAME,
            prompt_version=self.prompt_version,
            safety_outcome="precheck_redirected",
            latency_ms=0,
            token_usage={"input_tokens": 0, "output_tokens": 0, "total_tokens": 0, "cost_micros_sgd": 0},
            scope=checked.scope,
        )
        return {
            "session_id": session_id,
            "message": stored,
            "suggested_replies": [] if state_after != "open" else starters,
            "recommended_next_action": None,
            "answer_lock_state": grounding.answer_lock_state.model_dump(),
            "quota": self._quota_dict(self.repository.quota(self.learner_id, limits)),
            "off_topic_state": state_after,
        }

    async def send_message(
        self,
        session_id: str,
        message: str,
        *,
        request_id: str,
        current_section_key: str | None = None,
        revealed_recall_section_keys: tuple[str, ...] | list[str] = (),
    ) -> dict:
        grounding = self.repository.grounding(self.learner_id, session_id)
        lesson_chat = grounding.anchor == "lesson"
        limits = self._limits_for(grounding)
        # The word check is instant and free; the outside check only runs when it found nothing.
        # Both run before anything is saved or sent, for lesson chats and question chats alike.
        safe_reply = fixed_reply(message)
        safe_model = None
        if not safe_reply:
            safe_reply = await self._check_learner_message(message)
            safe_model = MODERATION_REPLY_MODEL if safe_reply else None
        language = detect_language(message)
        state = self.repository.scope_state(self.learner_id, session_id)
        # A child-safety message is always answered: no strike, spam or pre-check rule stands in its way.
        if not safe_reply:
            self._check_strikes_and_spacing(state, grounding.anchor)
        if lesson_chat:
            lesson_sections, leakage_answers = learner_lesson_sections(
                grounding.lesson_sections, frozenset(revealed_recall_section_keys)
            )
            locked = bool(leakage_answers)
            grounding = replace(
                grounding,
                lesson_sections=lesson_sections,
                leakage_answers=leakage_answers,
                answer_lock_state=AnswerLockState(answer_locked=locked, solution_locked=locked),
            )
            if not any(item["section_key"] == current_section_key for item in lesson_sections):
                current_section_key = None
        else:
            current_section_key = None
        mode = select_tutor_mode(
            message,
            grounding.answer_lock_state.solution_locked,
            grounding.incorrect_attempts,
            lesson_chat=lesson_chat,
        )
        if not safe_reply:
            checked = precheck(message, state.previous_learner_message)
            if checked is not None:
                return self._precheck_turn(
                    session_id, message, checked, grounding=grounding, state=state, mode=mode,
                    limits=limits, language=language,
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
            execution.max_output_tokens, limits.max_output_tokens
        )
        quote = UsageReservationQuote(
            max_input_tokens=limits.max_input_tokens,
            max_output_tokens=route_max_output_tokens,
            max_cost_micros_sgd=execution.maximum_cost_micros_sgd(
                limits.max_input_tokens
            ),
        )
        reservation = self.repository.reserve(
            self.learner_id,
            session_id,
            limits,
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
            anchor=grounding.anchor,
            topic_card=grounding.topic_card,
            current_section_key=current_section_key,
            lesson_catalogue=grounding.lesson_catalogue,
        )
        request = fit_request_to_input_budget(request, limits.max_input_tokens)
        provider = (
            self.premium_provider
            if execution.tier == "premium"
            else self.economy_provider
        )
        if safe_reply:
            provider = (FixedReplyProvider(safe_reply, safe_model) if safe_model
                        else FixedReplyProvider(safe_reply))
        generated, actual, quota, latency_ms = await self._generate_turn(
            provider, request, execution, reservation, limits, request_id=request_id
        )
        if (
            not safe_reply
            and grounding.answer_lock_state.answer_locked
            and generated.scope not in OFF_TOPIC_SCOPES
            and self._likely_leakage(self._visible_blocks(generated), grounding.leakage_answers)
        ):
            retried = await self._retry_after_leak(
                provider, request, execution, route_plan, quote, limits,
                session_id=session_id, request_id=request_id,
            )
            if retried is not None:
                generated, retry_actual, quota, retry_latency = retried
                actual = UsageActual(
                    input_tokens=actual.input_tokens + retry_actual.input_tokens,
                    output_tokens=actual.output_tokens + retry_actual.output_tokens,
                    cost_micros_sgd=actual.cost_micros_sgd + retry_actual.cost_micros_sgd,
                )
                latency_ms += retry_latency
        blocks = resolve_diagrams(generated.blocks, grounding.diagrams)
        safety_outcome = "accepted"
        suggested_replies = list(generated.suggested_replies[:4])
        next_action = generated.recommended_next_action
        scope = "unsafe" if safe_reply else generated.scope
        state_after = "open"
        if scope in OFF_TOPIC_SCOPES:
            # The model's own words are never shown for an off-topic message, whatever it was talked into.
            pointed = (
                suggested_lesson_title(
                    generated.suggested_lesson_key, grounding.lesson_catalogue, grounding.lesson_key
                )
                if scope == "other_lesson"
                else None
            )
            texts = [scope_reply(scope, anchor=grounding.anchor, title=grounding.question_title,
                                 language=language, suggested_lesson_title=pointed)]
            state_after, closing = self._after_strike(state, grounding.anchor, language)
            if closing:
                texts.append(closing)
            blocks = tuple(TutorBlock(type="text", content=text) for text in texts)
            safety_outcome = "off_topic_redirected"
            suggested_replies = (
                [] if state_after != "open"
                else (LESSON_STARTERS if lesson_chat else QUESTION_STARTERS)[language]
            )
            next_action = None
        visible_blocks = blocks + tuple(
            TutorBlock(type="text", content=text)
            for text in [*suggested_replies, next_action] if text
        )
        # Off-topic replies are fixed text, so only the AI's own words need the outside check.
        withheld = None if safe_reply or scope in OFF_TOPIC_SCOPES else await self._reply_withheld(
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
            blocks = (TutorBlock(type="text", content=LEAK_BLOCKED_REPLY[language]),)
            safety_outcome = "answer_leakage_blocked"
            suggested_replies = list(LEAK_BLOCKED_SUGGESTIONS[language])
            next_action = LEAK_BLOCKED_NEXT[language]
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
            scope=scope,
        )
        return {
            "session_id": session_id,
            "message": stored,
            "suggested_replies": suggested_replies,
            "recommended_next_action": next_action,
            "answer_lock_state": grounding.answer_lock_state.model_dump(),
            "quota": self._quota_dict(quota),
            "off_topic_state": state_after,
        }

    async def _generate_turn(self, provider, request, execution, reservation, limits, *, request_id):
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
                limits=limits,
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
            limits,
            request_id=request_id,
        )
        return generated, actual, quota, latency_ms

    async def _retry_after_leak(
        self, provider, request, execution, route_plan, quote, limits, *, session_id, request_id,
    ):
        """Ask once more, with a firm reminder, after the first reply gave away the final answer.

        The retry has its own reservation, so every spending cap still applies. If it cannot be
        reserved or the provider fails, the caller keeps the first reply and the guard below hides it.
        """
        try:
            reservation = self.repository.reserve(
                self.learner_id, session_id, limits,
                request_id=f"{request_id}:leak-retry", quote=quote, routing=route_plan,
            )
        except TutorError:
            return None
        retry_request = replace(request, retry_reminder=LEAK_RETRY_REMINDER, call_recorder=None)
        try:
            return await self._generate_turn(
                provider, retry_request, execution, reservation, limits,
                request_id=f"{request_id}:leak-retry",
            )
        except TutorError:
            return None

    @staticmethod
    def _visible_blocks(generated) -> tuple[TutorBlock, ...]:
        return tuple(generated.blocks) + tuple(
            TutorBlock(type="text", content=text)
            for text in [*generated.suggested_replies[:4], generated.recommended_next_action] if text
        )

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
