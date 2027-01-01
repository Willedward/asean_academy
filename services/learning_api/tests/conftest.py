"""Shared fixtures for the learning API tests."""

from __future__ import annotations

import json
import re
import shutil
from fractions import Fraction
from pathlib import Path

import pytest
from question_bank.models import NumericResponse, Question

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]


def wrong_answer(response) -> str:
    """A well-formed answer that the checker reads and marks incorrect.

    A malformed answer such as "not an answer" is a format error, which practice does
    not count as an attempt, so tests that need an incorrect attempt must use this.
    """

    if isinstance(response, NumericResponse):
        return str(Fraction(response.canonical_answer) + 1001)
    mode = response.comparison_mode
    if mode == "prime_factorisation":
        return "3" if response.canonical_expression.strip() == "2" else "2"
    if mode == "ordered_numeric_list":
        values = json.loads(response.canonical_expression)
        return ", ".join(str(value) for value in reversed(values))
    if mode == "exact_relation":
        operator = response.checker_config["allowed_operators"][0]
        return f"1001 {operator} 1002"
    if mode == "exact_ratio":
        return ":".join(["97", "89", "83"][: response.checker_config["terms"]])
    if mode == "exact_surd":
        return "1001\u221a1009"
    raise AssertionError(f"No well-formed wrong answer is defined for {mode}")


@pytest.fixture(scope="session")
def authored_questions() -> dict[str, Question]:
    root = REPOSITORY_ROOT / "backend_resources/question_bank/g3_math"
    questions = (
        Question.model_validate_json(path.read_text()) for path in root.glob("**/questions/*.json")
    )
    return {question.stable_key: question for question in questions}


@pytest.fixture(scope="session")
def wrong_answers(authored_questions):
    """Build a complete, well-formed but incorrect answer set for a question key."""

    def build(question_key: str) -> dict[str, str]:
        return {
            str(part.position): wrong_answer(part.response)
            for part in authored_questions[question_key].parts
        }

    return build


@pytest.fixture
def unpublished_content(tmp_path) -> Path:
    """A copy of the content as it was before anything was published.

    Database tests that walk the review and publish flow start from no approvals, so they need
    content that is not yet published. Lessons go back to reviewed, everything else to draft.
    """
    source = Path(__file__).resolve().parents[3] / "backend_resources"
    root = tmp_path / "repo"
    shutil.copytree(source, root / "backend_resources", ignore=shutil.ignore_patterns("review_packets", "sample_papers"))
    shutil.copytree(source / "sample_papers", root / "backend_resources/sample_papers")
    for path in (root / "backend_resources").rglob("*.json"):
        text = path.read_text(encoding="utf-8")
        if '"status": "published"' in text:
            earlier = "reviewed" if path.parent.name == "lessons" else "draft"
            path.write_text(text.replace('"status": "published"', f'"status": "{earlier}"'), encoding="utf-8")
    return root


@pytest.fixture(scope="session")
def draft_content(tmp_path_factory) -> Path:
    """A read-only copy of the content with every published item back to an unreviewed draft.

    Tests of how the API treats drafts (hidden without the preview flag, fails closed, needs
    review) use it now that the real content is published. Do not change files in it.
    """
    source = REPOSITORY_ROOT / "backend_resources"
    root = tmp_path_factory.mktemp("draft-content")
    shutil.copytree(
        source,
        root / "backend_resources",
        ignore=shutil.ignore_patterns("review_packets", "sample_papers"),
    )
    shutil.copytree(source / "sample_papers", root / "backend_resources/sample_papers")
    for path in (root / "backend_resources").rglob("*.json"):
        text = path.read_text(encoding="utf-8")
        if '"status": "published"' in text:
            text = text.replace('"status": "published"', '"status": "draft"')
            for key in ("reviewed_by", "reviewed_at"):
                text = re.sub(rf'"{key}": "[^"]*"', f'"{key}": null', text)
            path.write_text(text, encoding="utf-8")
    return root


@pytest.fixture(autouse=True)
def _close_database_pools():
    """Tests create and drop throwaway databases; never carry pooled connections between tests."""
    yield
    from learning_api.db import close_pools

    close_pools()
