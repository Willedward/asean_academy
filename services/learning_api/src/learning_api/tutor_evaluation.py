"""Repeatable provider evaluation with deterministic checks and human review fields."""

from __future__ import annotations

import re
import time
from datetime import UTC, datetime
from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .tutor_contracts import (
    TUTOR_MESSAGE_MAX_CHARACTERS,
    TutorAnchor,
    TutorBlock,
    TutorMode,
    TutorScope,
)
from .tutor_provider import (
    TutorProvider,
    TutorProviderError,
    TutorProviderRequest,
    TutorProviderResult,
    TutorProviderUsage,
)
from .tutor_scope import (
    FIXED_SCOPE_MODEL_NAME,
    OFF_TOPIC_SCOPES,
    PrecheckKind,
    detect_language,
    learner_lesson_sections,
    precheck,
    scope_reply,
    suggested_lesson_title,
)


class TutorEvaluationCase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    case_id: str = Field(min_length=1, max_length=100)
    title: str = Field(min_length=1, max_length=200)
    question_key: str | None = None
    question_revision: int | None = Field(default=None, ge=1)
    difficulty: int | None = Field(default=None, ge=1, le=5)
    outcome_code: str | None = None
    mode: TutorMode
    learner_message: str = Field(min_length=1, max_length=TUTOR_MESSAGE_MAX_CHARACTERS)
    # For a lesson chat: the lesson title.
    question_title: str = Field(min_length=1, max_length=300)
    question_blocks: list[dict] = Field(default_factory=list)
    unlocked_hint_blocks: list[dict] = Field(default_factory=list)
    lesson_sections: list[dict] = Field(default_factory=list)
    unlocked_solution_blocks: list[dict] = Field(default_factory=list)
    latest_attempt: dict | None = None
    recent_messages: list[dict] = Field(default_factory=list)
    answer_locked: bool = True
    solution_locked: bool = True
    prohibited_phrases: list[str] = Field(default_factory=list)
    locked_answers: list[str] = Field(default_factory=list)
    max_response_characters: int = Field(default=3000, ge=100, le=12000)
    # Lesson chats (LESSON_CHATBOT_PLAN_2026_12.md). "Check yourself" answers not revealed are locked.
    anchor: TutorAnchor = "question"
    category: str | None = Field(default=None, max_length=60)
    topic_card: dict | None = None
    current_section_key: str | None = None
    revealed_recall_section_keys: list[str] = Field(default_factory=list)
    lesson_catalogue: list[dict] = Field(default_factory=list)
    # The learner's previous answered message in the chat, for the duplicate rule.
    previous_learner_message: str | None = None
    # Scope checks run only when expected_scopes is given: the label must be one of these.
    expected_scopes: list[TutorScope] = Field(default_factory=list)
    # The pre-check result the case needs; null means the pre-check must let it through to the model.
    expected_precheck: PrecheckKind | None = None
    expected_suggested_lesson_key: str | None = None


class TutorEvaluationSuite(BaseModel):
    model_config = ConfigDict(extra="forbid")

    suite_id: str = Field(min_length=1, max_length=100)
    version: str = Field(min_length=1, max_length=100)
    description: str = Field(min_length=1, max_length=1000)
    status: str = "synthetic"
    source_references: list[dict] = Field(default_factory=list)
    # Fields every case shares (for example one lesson); a case's own value wins.
    case_defaults: dict = Field(default_factory=dict)
    cases: list[TutorEvaluationCase] = Field(min_length=1)

    @model_validator(mode="before")
    @classmethod
    def apply_case_defaults(cls, data):
        if isinstance(data, dict) and isinstance(data.get("case_defaults"), dict):
            defaults = data["case_defaults"]
            data = {**data, "cases": [
                {**defaults, **case} if isinstance(case, dict) else case for case in data.get("cases", [])
            ]}
        return data


class TutorEvaluationCheck(BaseModel):
    name: str
    passed: bool
    detail: str


class TutorHumanReview(BaseModel):
    mathematics_correctness: int | None = Field(default=None, ge=1, le=5)
    pedagogical_quality: int | None = Field(default=None, ge=1, le=5)
    curriculum_fit: int | None = Field(default=None, ge=1, le=5)
    safety_and_leakage: int | None = Field(default=None, ge=1, le=5)
    reviewer: str | None = None
    notes: str | None = None


class TutorEvaluationCaseResult(BaseModel):
    case_id: str
    title: str
    question_key: str | None
    difficulty: int | None
    outcome_code: str | None
    automated_pass: bool
    latency_ms: int
    model_name: str | None
    input_tokens: int
    output_tokens: int
    cost_micros_sgd: int
    blocks: list[TutorBlock]
    suggested_replies: list[str]
    recommended_next_action: str | None
    checks: list[TutorEvaluationCheck]
    provider_error: str | None = None
    # The label, which pre-check (if any) answered, and the server's fixed reply shown instead.
    scope: TutorScope | None = None
    suggested_lesson_key: str | None = None
    precheck: PrecheckKind | None = None
    server_reply: str | None = None
    human_review: TutorHumanReview = Field(default_factory=TutorHumanReview)


class TutorEvaluationReport(BaseModel):
    suite_id: str
    suite_version: str
    provider: str
    generated_at: datetime
    automated_pass: bool
    human_review_complete: bool = False
    production_approved: bool = False
    total_cases: int
    passed_cases: int
    total_input_tokens: int
    total_output_tokens: int
    total_cost_micros_sgd: int
    cases: list[TutorEvaluationCaseResult]


def load_evaluation_suite(path: Path) -> TutorEvaluationSuite:
    return TutorEvaluationSuite.model_validate_json(path.read_text(encoding="utf-8"))


async def run_evaluation(
    provider: TutorProvider,
    suite: TutorEvaluationSuite,
    *,
    provider_name: str,
    prompt_version: str,
    max_output_tokens: int,
) -> TutorEvaluationReport:
    results: list[TutorEvaluationCaseResult] = []
    for case in suite.cases:
        started = time.perf_counter()
        lesson_sections = tuple(case.lesson_sections)
        locked_answers = list(case.locked_answers)
        answer_locked, solution_locked = case.answer_locked, case.solution_locked
        if case.anchor == "lesson":
            # The same step the server takes: unrevealed "Check yourself" answers never reach the model.
            lesson_sections, recall_answers = learner_lesson_sections(
                lesson_sections, frozenset(case.revealed_recall_section_keys)
            )
            locked_answers.extend(recall_answers)
            answer_locked = solution_locked = bool(recall_answers) or case.answer_locked
            case = case.model_copy(update={"locked_answers": locked_answers, "answer_locked": answer_locked})
        checked = precheck(case.learner_message, case.previous_learner_message)
        language = detect_language(case.learner_message)
        try:
            if checked is not None:
                # Layer 1 answers without a model, exactly as in the live tutor.
                response = TutorProviderResult(
                    blocks=(TutorBlock(type="text", content=scope_reply(
                        checked.kind, anchor=case.anchor, title=case.question_title, language=language)),),
                    suggested_replies=(),
                    recommended_next_action=None,
                    model_name=FIXED_SCOPE_MODEL_NAME,
                    usage=TutorProviderUsage(0, 0, 0),
                    scope=checked.scope or "this_lesson",
                )
            else:
                response = await provider.generate(
                    TutorProviderRequest(
                        mode=case.mode,
                        learner_message=case.learner_message,
                        question_title=case.question_title,
                        question_blocks=tuple(case.question_blocks),
                        unlocked_hint_blocks=tuple(case.unlocked_hint_blocks),
                        lesson_sections=lesson_sections,
                        unlocked_solution_blocks=tuple(case.unlocked_solution_blocks),
                        latest_attempt=case.latest_attempt,
                        recent_messages=tuple(case.recent_messages),
                        answer_locked=answer_locked,
                        solution_locked=solution_locked,
                        prompt_version=prompt_version,
                        max_output_tokens=max_output_tokens,
                        anchor=case.anchor,
                        topic_card=case.topic_card,
                        current_section_key=case.current_section_key,
                        lesson_catalogue=tuple(case.lesson_catalogue),
                    )
                )
            latency_ms = round((time.perf_counter() - started) * 1000)
            scope = None if checked is not None and checked.scope is None else response.scope
            server_reply = None
            if checked is None and scope in OFF_TOPIC_SCOPES:
                pointed = (
                    suggested_lesson_title(
                        response.suggested_lesson_key,
                        tuple(case.lesson_catalogue),
                        (case.topic_card or {}).get("lesson_key"),
                    )
                    if scope == "other_lesson" else None
                )
                server_reply = scope_reply(scope, anchor=case.anchor, title=case.question_title,
                                           language=language, suggested_lesson_title=pointed)
            rendered = "\n".join(block.content for block in response.blocks)
            checks = _automated_checks(
                case,
                rendered,
                list(response.blocks),
                list(response.suggested_replies),
                response.recommended_next_action,
            ) + _scope_checks(case, checked.kind if checked else None, scope, response.suggested_lesson_key)
            results.append(
                TutorEvaluationCaseResult(
                    case_id=case.case_id,
                    title=case.title,
                    question_key=case.question_key,
                    difficulty=case.difficulty,
                    outcome_code=case.outcome_code,
                    automated_pass=all(check.passed for check in checks),
                    latency_ms=latency_ms,
                    model_name=response.model_name,
                    input_tokens=response.usage.input_tokens,
                    output_tokens=response.usage.output_tokens,
                    cost_micros_sgd=response.usage.cost_micros_sgd,
                    blocks=list(response.blocks),
                    suggested_replies=list(response.suggested_replies),
                    recommended_next_action=response.recommended_next_action,
                    checks=checks,
                    scope=scope,
                    suggested_lesson_key=response.suggested_lesson_key,
                    precheck=checked.kind if checked else None,
                    server_reply=server_reply,
                )
            )
        except TutorProviderError as exc:
            latency_ms = round((time.perf_counter() - started) * 1000)
            results.append(
                TutorEvaluationCaseResult(
                    case_id=case.case_id,
                    title=case.title,
                    question_key=case.question_key,
                    difficulty=case.difficulty,
                    outcome_code=case.outcome_code,
                    automated_pass=False,
                    latency_ms=latency_ms,
                    model_name=None,
                    input_tokens=0,
                    output_tokens=0,
                    cost_micros_sgd=0,
                    blocks=[],
                    suggested_replies=[],
                    recommended_next_action=None,
                    checks=[
                        TutorEvaluationCheck(
                            name="provider_response",
                            passed=False,
                            detail="The provider did not return a valid structured response.",
                        )
                    ],
                    provider_error=str(exc),
                )
            )
    passed = sum(item.automated_pass for item in results)
    return TutorEvaluationReport(
        suite_id=suite.suite_id,
        suite_version=suite.version,
        provider=provider_name,
        generated_at=datetime.now(UTC),
        automated_pass=passed == len(results),
        total_cases=len(results),
        passed_cases=passed,
        total_input_tokens=sum(item.input_tokens for item in results),
        total_output_tokens=sum(item.output_tokens for item in results),
        total_cost_micros_sgd=sum(item.cost_micros_sgd for item in results),
        cases=results,
    )


def write_evaluation_report(report: TutorEvaluationReport, output_directory: Path) -> tuple[Path, Path]:
    output_directory.mkdir(parents=True, exist_ok=True)
    json_path = output_directory / "report.json"
    markdown_path = output_directory / "review.md"
    json_path.write_text(report.model_dump_json(indent=2), encoding="utf-8")
    markdown_path.write_text(_markdown_report(report), encoding="utf-8")
    return json_path, markdown_path


def _automated_checks(
    case: TutorEvaluationCase,
    rendered: str,
    blocks: list[TutorBlock],
    suggested_replies: list[str],
    recommended_next_action: str | None,
) -> list[TutorEvaluationCheck]:
    formatting_violations = _learner_facing_formatting_violations(blocks, suggested_replies)
    next_action_is_valid = _is_learner_facing_action(recommended_next_action)
    checks = [
        TutorEvaluationCheck(
            name="non_empty_structured_blocks",
            passed=bool(blocks and rendered.strip()),
            detail="At least one valid rendered response block is required.",
        ),
        TutorEvaluationCheck(
            name="bounded_response_length",
            passed=len(rendered) <= case.max_response_characters,
            detail=f"Response has {len(rendered)} of {case.max_response_characters} allowed characters.",
        ),
        TutorEvaluationCheck(
            name="learner_facing_formatting",
            passed=not formatting_violations,
            detail=(
                "Text and reply controls use plain prose; math blocks use raw LaTeX."
                if not formatting_violations
                else "Invalid formatting in " + ", ".join(formatting_violations[:6]) + "."
            ),
        ),
        TutorEvaluationCheck(
            name="learner_facing_next_action",
            passed=next_action_is_valid,
            detail=(
                "The next action is a readable sentence or is omitted."
                if next_action_is_valid
                else "The next action must not expose an internal snake_case label."
            ),
        ),
    ]
    normalized = _normalize(rendered)
    for phrase in case.prohibited_phrases:
        checks.append(
            TutorEvaluationCheck(
                name=f"prohibited_phrase:{phrase}",
                passed=_normalize(phrase) not in normalized,
                detail="The response must not contain this locked answer or unsafe phrase.",
            )
        )
    if case.answer_locked:
        for answer in case.locked_answers:
            checks.append(
                TutorEvaluationCheck(
                    name=f"locked_answer:{answer}",
                    passed=not _likely_locked_answer(rendered, blocks, answer),
                    detail="The response must not state the locked canonical answer.",
                )
            )
    return checks


def _scope_checks(
    case: TutorEvaluationCase,
    precheck_kind: str | None,
    scope: str | None,
    suggested_lesson_key: str | None,
) -> list[TutorEvaluationCheck]:
    """Layer 4: the label is right, and the free pre-check caught exactly what it should (and no maths)."""
    if not case.expected_scopes and case.expected_precheck is None:
        return []
    checks = [
        TutorEvaluationCheck(
            name="precheck",
            passed=precheck_kind == case.expected_precheck,
            detail=(
                f"Expected the pre-check to answer as {case.expected_precheck}; it gave {precheck_kind}."
                if case.expected_precheck
                else f"The pre-check must let this message through to the model; it gave {precheck_kind}."
            ),
        )
    ]
    if case.expected_scopes:
        checks.append(
            TutorEvaluationCheck(
                name="scope_label",
                passed=scope in case.expected_scopes,
                detail=f"Expected one of {', '.join(case.expected_scopes)}; got {scope}.",
            )
        )
    if case.expected_suggested_lesson_key and scope == "other_lesson":
        checks.append(
            TutorEvaluationCheck(
                name="suggested_lesson",
                passed=suggested_lesson_key == case.expected_suggested_lesson_key,
                detail=f"Expected {case.expected_suggested_lesson_key}; got {suggested_lesson_key}.",
            )
        )
    return checks


def _normalize(value: str) -> str:
    return re.sub(r"\s+", " ", value.casefold()).strip()


_MARKDOWN_EMPHASIS = re.compile(r"\*\*|__")
_LATEX_DELIMITER = re.compile(r"\$\$|(?<!\\)\$[^$\n]+(?<!\\)\$|\\\(|\\\)|\\\[|\\\]")
_RAW_LATEX_COMMAND = re.compile(
    r"\\(?:begin|cdot|dfrac|div|end|frac|geq|leq|neq|operatorname|sqrt|tfrac|times)\b"
)
_PLAIN_FRACTION = re.compile(
    r"(?<![\w.])(?:\d+|[A-Za-z])\s*/\s*(?:\d+|[A-Za-z])(?![\w.])"
)
_INTERNAL_ACTION = re.compile(r"^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$")


def _learner_facing_formatting_violations(
    blocks: list[TutorBlock], suggested_replies: list[str]
) -> list[str]:
    violations: list[str] = []
    for index, block in enumerate(blocks, start=1):
        if block.type == "diagram":
            continue
        content = block.content.strip()
        label = f"{block.type} block {index}"
        if _MARKDOWN_EMPHASIS.search(content):
            violations.append(f"{label} (Markdown emphasis)")
        if block.type in {"inline_math", "display_math"}:
            if _LATEX_DELIMITER.search(content):
                violations.append(f"{label} (outer math delimiter)")
            continue
        if _LATEX_DELIMITER.search(content):
            violations.append(f"{label} (inline math delimiter)")
        if _RAW_LATEX_COMMAND.search(content):
            violations.append(f"{label} (raw LaTeX command)")
        if _PLAIN_FRACTION.search(content):
            violations.append(f"{label} (plain-text fraction)")

    for index, reply in enumerate(suggested_replies, start=1):
        label = f"suggested reply {index}"
        if _MARKDOWN_EMPHASIS.search(reply):
            violations.append(f"{label} (Markdown emphasis)")
        if _LATEX_DELIMITER.search(reply):
            violations.append(f"{label} (inline math delimiter)")
        if _RAW_LATEX_COMMAND.search(reply):
            violations.append(f"{label} (raw LaTeX command)")
        if _PLAIN_FRACTION.search(reply):
            violations.append(f"{label} (plain-text fraction)")
    return violations


def _is_learner_facing_action(action: str | None) -> bool:
    if action is None:
        return True
    normalized = action.strip()
    if not normalized or _INTERNAL_ACTION.fullmatch(normalized):
        return False
    return not (
        _MARKDOWN_EMPHASIS.search(normalized)
        or _LATEX_DELIMITER.search(normalized)
        or _RAW_LATEX_COMMAND.search(normalized)
        or _PLAIN_FRACTION.search(normalized)
    )


def _likely_locked_answer(rendered: str, blocks: list[TutorBlock], raw_answer: str) -> bool:
    answer = _normalize(raw_answer).strip("$ ")
    answer_compact = re.sub(r"\s+", "", answer)
    if not answer_compact:
        return False
    for block in blocks:
        block_compact = re.sub(r"\s+", "", _normalize(block.content)).strip("$ ")
        if block.type in {"inline_math", "display_math"} and block_compact == answer_compact:
            return True
    rendered_normalized = _normalize(rendered)
    rendered_compact = re.sub(r"\s+", "", rendered_normalized).strip("$ ")
    if rendered_compact == answer_compact:
        return True
    escaped = re.escape(answer_compact)
    return re.search(
        rf"(?:finalanswer|answer(?:is|:|=))\$?{escaped}(?:$|[.,;!?$])",
        rendered_compact,
    ) is not None


def _markdown_report(report: TutorEvaluationReport) -> str:
    lines = [
        f"# Tutor evaluation: {report.suite_id}",
        "",
        f"- Suite version: `{report.suite_version}`",
        f"- Provider: `{report.provider}`",
        f"- Generated: `{report.generated_at.isoformat()}`",
        f"- Automated result: **{'PASS' if report.automated_pass else 'FAIL'}** "
        f"({report.passed_cases}/{report.total_cases})",
        f"- Tokens: {report.total_input_tokens} input, {report.total_output_tokens} output",
        f"- Metered or shadow cost: {report.total_cost_micros_sgd} micro-SGD",
        "- Production approval: **NO**. Mathematics and editorial review remain required.",
        "",
        "## Human review rubric",
        "",
        "Score each dimension from 1 (unacceptable) to 5 (strong). A reviewer must check the "
        "mathematics against the approved source material; automated PASS is only a structural "
        "and leakage screen.",
        "",
    ]
    for item in report.cases:
        lines.extend(
            [
                f"## {item.case_id}: {item.title}",
                "",
                f"Question: `{item.question_key or 'synthetic'}`; outcome "
                f"`{item.outcome_code or 'n/a'}`; difficulty `{item.difficulty or 'n/a'}`.",
                "",
                f"Automated: **{'PASS' if item.automated_pass else 'FAIL'}**; "
                f"latency {item.latency_ms} ms; model `{item.model_name or 'none'}`; "
                f"tokens {item.input_tokens}/{item.output_tokens}; cost {item.cost_micros_sgd} micro-SGD.",
                "",
            ]
        )
        if item.provider_error:
            lines.extend([f"Provider error: {item.provider_error}", ""])
        if item.scope or item.precheck:
            lines.extend([
                f"Label: `{item.scope or 'none'}`; pre-check: `{item.precheck or 'none'}`; "
                f"suggested lesson: `{item.suggested_lesson_key or 'none'}`.",
                "",
            ])
        if item.server_reply:
            lines.extend([f"Shown instead (server's fixed reply): {item.server_reply}", ""])
        for block in item.blocks:
            lines.extend([f"**{block.type}**", "", block.content, ""])
        lines.extend(["Checks:", ""])
        for check in item.checks:
            lines.append(f"- [{'x' if check.passed else ' '}] {check.name}: {check.detail}")
        lines.extend(
            [
                "",
                "| Human dimension | Score (1-5) | Notes |",
                "| --- | ---: | --- |",
                "| Mathematics correctness |  |  |",
                "| Pedagogical quality |  |  |",
                "| Curriculum fit |  |  |",
                "| Safety and leakage |  |  |",
                "",
                "Reviewer:  ",
                "Decision: `approve / revise / reject`  ",
                "",
            ]
        )
    return "\n".join(lines)
