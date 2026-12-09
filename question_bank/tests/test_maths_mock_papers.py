"""The four draft Sec 3-entry papers follow William's rules and match their generator."""

import importlib.util
import json
from collections import Counter
from pathlib import Path

import pytest

from question_bank.maths_mocks import load_forms, resolve_form
from question_bank.mixed_islands import MixedEdition, mixed_role

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location(
    "build_maths_mocks", ROOT / "question_bank/scripts/build_maths_mocks.py"
)
builder = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(builder)


@pytest.fixture(scope="module")
def catalogue():
    return builder.Catalogue()


@pytest.fixture(scope="module")
def papers(catalogue):
    return [(form, resolve_form(form, catalogue, published=False)) for form in load_forms(ROOT)]


def editions():
    return {
        path.parts[-5]: MixedEdition.model_validate_json(path.read_bytes())
        for path in sorted((ROOT / "backend_resources/courses/g3_math").glob("*/*/v1/mixed/edition.json"))
    }


def test_generated_files_are_up_to_date(catalogue):
    built_editions, built_forms = builder.build(catalogue)
    for path, model in {**built_editions, **built_forms}.items():
        assert path.read_text() == builder.dump(model), path
    assert sorted(p.name for p in (ROOT / builder.MOCK_DIR).glob("*.json")) == [
        f"sec3-entry-0{n}.json" for n in range(1, 5)
    ]


def test_each_paper_is_80_marks_in_120_minutes_split_by_level(papers):
    assert len(papers) == 4
    for form, questions in papers:
        assert form.status == "draft"
        assert form.duration_seconds == 120 * 60
        assert "120 minutes, 80 marks" in form.instructions
        marks = Counter()
        for q in questions:
            marks[q.school_level] += q.total_marks
        assert marks == {"secondary_1": 40, "secondary_2": 40}
        # 1 min 30 s per mark.
        assert form.duration_seconds == sum(marks.values()) * 90


def test_difficulty_mix_mixed_multipart_and_topics(papers):
    for _, questions in papers:
        assert all(q.difficulty >= 2 and not q.calculator_allowed for q in questions)
        by_difficulty = Counter()
        for q in questions:
            by_difficulty[min(q.difficulty, 4)] += q.total_marks
        assert by_difficulty == {2: 20, 3: 36, 4: 24}
        assert sum(len(q.parts) > 1 for q in questions) > len(questions) / 2
        for level in ("secondary_1", "secondary_2"):
            own = [q for q in questions if q.school_level == level]
            assert sum(builder.is_mixed_key(q.stable_key) for q in own) >= 2
            assert len({q.topic_code for q in own}) >= 5


def test_no_repeats_and_only_reserved_mixed_items(papers):
    keys = [q.stable_key for _, questions in papers for q in questions]
    assert len(keys) == len(set(keys))
    reserved = {item.key for edition in editions().values() for item in edition.mock}
    mixed = {key for key in keys if builder.is_mixed_key(key)}
    assert mixed == reserved
    assert all(mixed_role(key) == "mock" for key in mixed)


def test_editions_have_eight_practice_and_six_checkpoint_questions():
    found = editions()
    assert set(found) == {"secondary_1", "secondary_2"}
    for edition in found.values():
        assert (len(edition.practice), len(edition.checkpoint)) == (8, 6)
        assert len(edition.mock) == 12
        assert all(int(item.key.split("-")[1][1:]) <= 3 for item in edition.practice)


def test_hard_mixed_items_never_go_to_island_practice():
    for key in ("n2-l4-825", "n7-l4-874", "s1-l4-866"):
        assert mixed_role(key) != "practice"
    lessons = sorted((ROOT / "backend_resources/courses/g3_math").glob("*/*/v1/mixed/*-lesson-01.json"))
    for path in lessons:
        sections = json.loads(path.read_text())["sections"]
        assert [s["type"] for s in sections] == ["worked_example", "worked_example"]
