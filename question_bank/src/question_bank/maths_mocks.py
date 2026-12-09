"""Revision-pinned Sec 3-entry papers. Publication never follows draft-preview settings."""

from pathlib import Path
from typing import Literal

from pydantic import Field, model_validator

from .mixed_islands import mixed_role
from .models import Model
from .repository import content_hash

MOCK_DIR = "backend_resources/courses/g3_math/mocks"


class MockItem(Model):
    key: str
    revision: int = Field(ge=1)
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")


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
    return forms


def resolve_form(form, catalogue, *, published=True):
    """Allow ordinary practice and reserved mixed items, never protected assessment pools."""
    reports = catalogue.reports.values()
    questions = {
        q.stable_key: q for r in reports for b in r.bank_reports.values() for q in b.questions
    }
    protected, practice, mixed = set(), set(), set()
    for report in catalogue.reports.values():
        mixed.update(report.review_only_keys)
        mixed.update(getattr(report, "mixed_placements", {}))
        for pool in report.pools.pools:
            keys = {item.question_key for item in pool.items}
            (practice if pool.type == "lesson_practice" else protected).update(keys)
    selected = []
    for item in form.items:
        question = questions.get(item.key)
        if (
            question is None
            or question.revision != item.revision
            or content_hash(question) != item.sha256
        ):
            raise ValueError(f"Mock pin changed: {item.key}")
        if question.calculator_allowed or item.key in protected:
            raise ValueError(f"Question is not eligible for mocks: {item.key}")
        if item.key in mixed:
            if mixed_role(item.key) != "mock":
                raise ValueError(f"Mixed question is reserved for another flow: {item.key}")
        elif item.key not in practice:
            raise ValueError(f"Question is outside ordinary practice: {item.key}")
        selected.append(question)
    if published and (form.status != "published" or any(q.status != "published" for q in selected)):
        return []
    return selected
