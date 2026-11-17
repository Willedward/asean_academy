"""Contract and isolation tests use synthetic draft items, never production content."""

import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from question_bank.gat_models import GatCatalogue, GatQuestion, form_hash, question_hash


def test_generated_gat_schema_matches_the_runtime_contract():
    root = Path(__file__).resolve().parents[2]
    path = root / "backend_resources/gat/schema/catalogue-v1.schema.json"
    assert json.loads(path.read_text()) == GatCatalogue.model_json_schema()


def synthetic_catalogue():
    questions, forms = [], []
    for purpose in ("practice", "baseline", "endline"):
        key = f"gat-synthetic-{purpose}"
        questions.append(
            {
                "stable_key": key,
                "revision": 1,
                "role": purpose,
                "family": "gat-test-family",
                "prompt": f"Synthetic {purpose} item.",
                "choices": [{"key": "A", "text": "First"}, {"key": "B", "text": "Second"}],
                "correct_choice": "B",
                "explanation": "Synthetic checker explanation.",
                "marks": 2,
                "provenance": {
                    "author": "Test fixture",
                    "rights": "original",
                    "source_reference": "Synthetic test only",
                },
            }
        )
        forms.append(
            {
                "stable_key": f"gat-form-{purpose}",
                "revision": 1,
                "purpose": purpose,
                "title": f"Synthetic {purpose}",
                "instructions": "Choose one answer.",
                "duration_seconds": 60,
                "items": [{"question_key": key, "question_revision": 1}],
            }
        )
    return {"questions": questions, "forms": forms}


def test_gat_has_its_own_draft_identity_and_pinned_form_hash():
    catalogue = GatCatalogue.model_validate(synthetic_catalogue())
    assert catalogue.subject == "GAT"
    assert all(q.status == "draft" for q in catalogue.questions)
    form = catalogue.forms[0]
    by_key = {q.stable_key: q for q in catalogue.questions}
    before = form_hash(form, by_key)
    changed = catalogue.questions[0].model_copy(update={"correct_choice": "A"})
    by_key[changed.stable_key] = changed
    assert form_hash(form, by_key) != before
    assert question_hash(changed) != question_hash(catalogue.questions[0])


@pytest.mark.parametrize(
    "change",
    [
        lambda c: c["questions"][0].update(correct_choice="Z"),
        lambda c: c["questions"][0]["choices"][1].update(key="A"),
        lambda c: c["questions"][0]["choices"][1].update(text="  FIRST  "),
        lambda c: c["questions"][0].update(status="published"),
        lambda c: c["questions"][0]["provenance"].update(rights="licensed"),
        lambda c: c["forms"][0]["items"][0].update(question_revision=2),
        lambda c: c["forms"][0]["items"][0].update(question_key="gat-synthetic-baseline"),
        lambda c: c["forms"][0].update(duration_seconds=0),
        lambda c: c["questions"][1].update(prompt="  Synthetic   PRACTICE item. "),
        lambda c: c["forms"].pop(),
        lambda c: c["questions"][0].update(answer_leaking_extra="B"),
    ],
)
def test_invalid_or_unsafe_catalogue_is_rejected(change):
    source = synthetic_catalogue()
    change(source)
    with pytest.raises(ValidationError):
        GatCatalogue.model_validate(source)


def test_exact_clone_detection_ignores_choice_keys_and_order():
    source = synthetic_catalogue()
    source["questions"][1]["prompt"] = source["questions"][0]["prompt"]
    source["questions"][1]["choices"].reverse()
    with pytest.raises(ValidationError, match="Duplicate question content"):
        GatCatalogue.model_validate(source)


def test_plain_question_contract_has_one_defensible_checker_not_a_human_quality_claim():
    question = GatQuestion.model_validate(synthetic_catalogue()["questions"][0])
    assert question.correct_choice in {c.key for c in question.choices}
