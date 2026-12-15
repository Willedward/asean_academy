"""Regression checks for the reviewed-pilot-based multipart expansion."""
import json
import re
from collections import Counter
from pathlib import Path

import pytest

from question_bank.catalogue import load_catalogue
from question_bank.checking import check_answer
from question_bank.content_lint import lint_question
from question_bank.models import Question

ROOT = Path(__file__).resolve().parents[2]
RESOURCES = ROOT / "backend_resources"
BANK = RESOURCES / "question_bank/g3_math"


def _records():
    for folder in (
        "question_bank_conversion_checks",
        "question_bank_mixed_metadata",
        "question_bank_extension_metadata",
    ):
        for path in sorted((RESOURCES / folder).glob("*.json")):
            yield from json.loads(path.read_text())["questions"].items()


RECORDS = list(_records())


@pytest.mark.parametrize("key,record", RECORDS, ids=[key for key, _ in RECORDS])
def test_multipart_answers_and_review_metadata(key, record):
    paths = list(BANK.glob(f"*/*/v1/questions/{key}.json"))
    assert len(paths) == 1, f"Ambiguous or missing question {key}"
    question = Question.model_validate_json(paths[0].read_text())
    assert len(question.parts) >= 2
    assert not question.calculator_allowed
    assert not lint_question(question)
    assert set(record["wrong_answers"]) == {part.label for part in question.parts}
    for part in question.parts:
        answer = getattr(part.response, "canonical_answer", None)
        answer = answer or getattr(part.response, "canonical_expression", None)
        if getattr(part.response, "comparison_mode", None) == "prime_factorisation":
            # The canonical expression is the plain number; learners type the factorisation.
            answer = re.sub(r"\s+", "", part.response.canonical_latex.replace("\\times", "*"))
            answer = answer.replace("{", "").replace("}", "")
        assert check_answer(part.response, answer)["correct"]
        assert not check_answer(part.response, record["wrong_answers"][part.label])["correct"]
    if "topics" in record:
        topics = record["topics"]
        outcomes = record["outcomes"]
        assert 2 <= len(topics) <= 3
        assert len(set(topics)) == len(topics)
        assert len(topics) == len(outcomes)
        assert topics[0] == question.topic_code
        assert outcomes[0] == question.primary_outcome
        catalogue = load_catalogue(RESOURCES / "syllabi/g3_math/v1/catalogue.json")
        levels = ["secondary_1"]
        if question.school_level == "secondary_2":
            levels.append("secondary_2")
        for topic_code, outcome in zip(topics, outcomes, strict=True):
            topic = catalogue.topic(topic_code)
            assert topic is not None
            assert any(outcome in topic.outcome_codes(level) for level in levels)


def test_multipart_target_includes_both_years_and_diagnostics():
    questions = [Question.model_validate_json(path.read_text()) for path in BANK.glob("*/*/v*/questions/*.json")]
    mixed_keys = {
        key
        for path in BANK.glob("*/*/v1/batches/*-mixed-b*.json")
        for key in json.loads(path.read_text())["question_keys"]
    }
    mixed_by_year = Counter(q.school_level for q in questions if q.stable_key in mixed_keys)
    assert mixed_by_year == {"secondary_1": 100, "secondary_2": 100}
    assert len(mixed_keys) == sum(mixed_by_year.values())
    # Mock-reserve questions are never practised, so the practice target leaves them out.
    reserve_keys = {
        key
        for path in BANK.glob("*/*/v1/batches/*-mock-b*.json")
        for key in json.loads(path.read_text())["question_keys"]
    }
    practised = [q for q in questions if q.stable_key not in reserve_keys]
    multipart_count = sum(len(q.parts) > 1 for q in practised)
    assert 0.25 <= multipart_count / len(practised) <= 0.30
