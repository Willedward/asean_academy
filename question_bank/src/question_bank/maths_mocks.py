"""Revision-pinned Sec 3-entry papers. Publication never follows draft-preview settings."""

from collections import Counter
from pathlib import Path
from typing import Literal

from pydantic import Field, model_validator

from .mixed_islands import mixed_role
from .models import Model
from .repository import content_hash

MOCK_DIR = "backend_resources/courses/g3_math/mocks"
# William, 9 December 2026: mocks may borrow a few set-aside hard topic questions.
BORROWABLE_POOL_TYPES = {"unit_checkpoint", "adaptive_reserve"}
MAX_BORROWED_PER_POOL = 2


class MockItem(Model):
    key: str
    revision: int = Field(ge=1)
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    # A borrowed hard question stays in its pool; this records which one ("<course>/<pool>").
    borrowed_from: str | None = Field(default=None, pattern=r"^[a-z0-9-]+/[a-z0-9-]+$")


def is_borrowable_pool(pool) -> bool:
    """Checkpoint or adaptive-reserve topic pools only: never readiness, diagnostics or mixed."""
    return pool.type in BORROWABLE_POOL_TYPES and "-mixed" not in pool.stable_key


def is_borrowable_question(question) -> bool:
    """Difficulty 4-5 topic questions. Keys 701-799 are mock reserve, 801-899 mixed and 900+
    readiness/diagnostic; none of those is pooled, so none can be borrowed."""
    number = int(question.stable_key.rsplit("-", 1)[1])
    return question.difficulty >= 4 and number < 800 and not question.calculator_allowed


class MathsMockForm(Model):
    stable_key: str
    revision: int = Field(ge=1)
    title: str
    status: Literal["draft", "reviewed", "published", "retired"] = "draft"
    duration_seconds: int = Field(ge=60, le=14400)
    instructions: str
    items: list[MockItem] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def unique_questions(self):
        if len({item.key for item in self.items}) != len(self.items):
            raise ValueError("A mock cannot repeat a question")
        return self


def load_forms(repository_root: Path) -> list[MathsMockForm]:
    """Every paper, in key order. Papers are separate attempts, so they never share a question."""
    forms = [
        MathsMockForm.model_validate_json(path.read_bytes())
        for path in sorted((Path(repository_root) / MOCK_DIR).glob("*.json"))
    ]
    seen_keys, seen_questions = set(), set()
    for form in forms:
        if form.stable_key in seen_keys:
            raise ValueError(f"Duplicate maths mock: {form.stable_key}")
        seen_keys.add(form.stable_key)
        questions = {item.key for item in form.items}
        if questions & seen_questions:
            raise ValueError(f"Mock papers repeat questions: {sorted(questions & seen_questions)}")
        seen_questions |= questions
    # Keep borrowing small, so no single checkpoint or reserve loses many unseen questions.
    borrowed = Counter(i.borrowed_from for form in forms for i in form.items if i.borrowed_from)
    over = sorted(pool for pool, count in borrowed.items() if count > MAX_BORROWED_PER_POOL)
    if over:
        raise ValueError(f"Mock papers borrow too many questions from: {over}")
    return forms


def resolve_form(form, catalogue, *, published=True):
    """Allow ordinary practice, reserved mixed items, mock-reserve items and a few borrowed hard
    questions.

    Other protected-pool questions are refused. A borrowed question must name the checkpoint or
    adaptive-reserve pool it belongs to, and it stays in that pool. A mock-reserve question
    (a ``-mock-b`` batch) is in no pool, so it names none.
    """
    reports = catalogue.reports.values()
    questions = {
        q.stable_key: q for r in reports for b in r.bank_reports.values() for q in b.questions
    }
    protected, practice, mixed, reserve, pools = set(), set(), set(), set(), {}
    for course_key, report in catalogue.reports.items():
        reserve.update(getattr(report, "mock_reserve_keys", set()))
        mixed.update(report.review_only_keys - reserve)
        mixed.update(getattr(report, "mixed_placements", {}))
        for pool in report.pools.pools:
            keys = {item.question_key for item in pool.items}
            (practice if pool.type == "lesson_practice" else protected).update(keys)
            pools[f"{course_key}/{pool.stable_key}"] = (pool, keys)
    selected = []
    for item in form.items:
        question = questions.get(item.key)
        if (
            question is None
            or question.revision != item.revision
            or content_hash(question) != item.sha256
        ):
            raise ValueError(f"Mock pin changed: {item.key}")
        if item.key in reserve:
            if (
                item.borrowed_from is not None
                or question.difficulty < 3
                or question.calculator_allowed
            ):
                raise ValueError(f"Mock-reserve question cannot be used like this: {item.key}")
        elif item.borrowed_from is not None:
            pool, keys = pools.get(item.borrowed_from, (None, set()))
            if (
                pool is None
                or item.key not in keys
                or not is_borrowable_pool(pool)
                or not is_borrowable_question(question)
                or item.key in mixed
            ):
                raise ValueError(f"Question cannot be borrowed for mocks: {item.key}")
        elif question.calculator_allowed or item.key in protected:
            raise ValueError(f"Question is not eligible for mocks: {item.key}")
        elif item.key in mixed:
            if mixed_role(item.key, question.difficulty) != "mock":
                raise ValueError(f"Mixed question is reserved for another flow: {item.key}")
        elif item.key not in practice:
            raise ValueError(f"Question is outside ordinary practice: {item.key}")
        selected.append(question)
    if published and (form.status != "published" or any(q.status != "published" for q in selected)):
        return []
    return selected
