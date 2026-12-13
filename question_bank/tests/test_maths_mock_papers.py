"""The four draft Sec 3-entry papers follow William's rules and match their generator."""

import importlib.util
import json
from collections import Counter
from pathlib import Path

import pytest

from question_bank.maths_mocks import MOCK_DIR, MockItem, load_forms, resolve_form
from question_bank.mixed_islands import ROLE_OVERRIDES, MixedEdition, mixed_role
from question_bank.repository import content_hash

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
        for rule in ("No calculator", "timer keeps running", "Only final answers are marked"):
            assert rule.lower() in form.instructions.lower()
        # William, 9 December 2026: no warning that questions may appear again.
        assert "appear again" not in form.instructions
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


def test_islands_prefer_the_approved_pilot_questions():
    pilots = set(
        json.loads(
            (
                ROOT / "backend_resources/question_bank_pilots/g3_math_multipart_2026_12/pilot_meta.json"
            ).read_text()
        )["bank_keys"].values()
    )
    for edition in editions().values():
        # About half of each set, as the partition allows (William, 9 December 2026).
        assert sum(item.key in pilots for item in edition.practice) == 4
        assert sum(item.key in pilots for item in edition.checkpoint) == 3
        hard = [item for item in edition.checkpoint if int(item.key.split("-")[1][1:]) >= 4]
        assert len(hard) == 1 and hard[0].key in pilots


def test_role_overrides_only_move_unexposed_pilots_out_of_the_mock_bucket():
    assert ROLE_OVERRIDES == {"g4-l3-851": "practice"}
    assert mixed_role("g4-l3-851") == "practice"
    reserved = {item.key for edition in editions().values() for item in edition.mock}
    assert not set(ROLE_OVERRIDES) & reserved


def test_hard_mixed_items_never_go_to_island_practice():
    for key in ("n2-l4-825", "n7-l4-874", "s1-l4-866"):
        assert mixed_role(key) != "practice"
    lessons = sorted((ROOT / "backend_resources/courses/g3_math").glob("*/*/v1/mixed/*-lesson-01.json"))
    for path in lessons:
        sections = json.loads(path.read_text())["sections"]
        assert [s["type"] for s in sections] == ["worked_example", "worked_example"]


def test_hard_marks_mix_hard_mixed_and_a_few_borrowed_questions(papers, catalogue):
    pools = {
        f"{course}/{pool.stable_key}": pool
        for course, report in catalogue.reports.items()
        for pool in report.pools.pools
    }
    lent = Counter()
    for form, questions in papers:
        by_key = {q.stable_key: q for q in questions}
        hard = [q for q in questions if q.difficulty >= 4]
        borrowed = [i for i in form.items if i.borrowed_from]
        assert sum(by_key[i.key].total_marks for i in borrowed) == 12
        assert sum(q.total_marks for q in hard if builder.is_mixed_key(q.stable_key)) == 12
        for level in ("secondary_1", "secondary_2"):
            assert any(by_key[i.key].school_level == level for i in borrowed)
        for i in borrowed:
            pool = pools[i.borrowed_from]
            assert pool.type in {"unit_checkpoint", "adaptive_reserve"}
            assert "-mixed" not in pool.stable_key
            assert i.key in {p.question_key for p in pool.items}
            assert by_key[i.key].difficulty >= 4
            assert int(i.key.rsplit("-", 1)[1]) < 800
            lent[i.borrowed_from] += 1
    assert lent and max(lent.values()) <= 2


def test_borrowing_rules_are_enforced(papers, catalogue, tmp_path):
    form, _ = papers[0]
    borrowed = next(i for i in form.items if i.borrowed_from)
    one = form.model_copy(update={"items": [borrowed]})
    assert resolve_form(one, catalogue, published=False)
    # Without its pool, a set-aside question is refused as before.
    unnamed = borrowed.model_copy(update={"borrowed_from": None})
    with pytest.raises(ValueError, match="not eligible"):
        resolve_form(form.model_copy(update={"items": [unnamed]}), catalogue, published=False)
    report = catalogue.reports["g3-sec1-math"]
    questions = {q.stable_key: q for b in report.bank_reports.values() for q in b.questions}

    def pin(pool_type, accept, pool_filter=lambda p: True):
        pool, key = next(
            (p, i.question_key)
            for p in report.pools.pools
            if p.type == pool_type and pool_filter(p)
            for i in p.items
            if accept(questions[i.question_key])
        )
        q = questions[key]
        return MockItem(
            key=key,
            revision=q.revision,
            sha256=content_hash(q),
            borrowed_from=f"g3-sec1-math/{pool.stable_key}",
        )

    refused = [
        pin("unit_checkpoint", lambda q: q.difficulty <= 3),  # not hard
        pin("lesson_practice", lambda q: q.difficulty >= 2),  # not a set-aside pool
    ]
    wrong_pool = pin("adaptive_reserve", lambda q: q.difficulty >= 4)
    refused.append(wrong_pool.model_copy(update={"borrowed_from": "g3-sec1-math/n2-unit-checkpoint"}))
    for item in refused:
        with pytest.raises(ValueError, match="cannot be borrowed"):
            resolve_form(form.model_copy(update={"items": [item]}), catalogue, published=False)
    # At most two borrowed questions per pool across all papers.
    hard = [
        i.question_key
        for p in report.pools.pools
        if p.stable_key == "g1-adaptive-reserve"
        for i in p.items
    ][:3]
    mocks = tmp_path / MOCK_DIR
    mocks.mkdir(parents=True)
    for n, key in enumerate(hard, 1):
        q = questions[key]
        item = MockItem(key=key, revision=q.revision, sha256=content_hash(q),
                        borrowed_from="g3-sec1-math/g1-adaptive-reserve")
        paper = form.model_copy(update={"stable_key": f"paper-{n}", "items": [item]})
        (mocks / f"paper-{n}.json").write_text(paper.model_dump_json())
    with pytest.raises(ValueError, match="borrow too many"):
        load_forms(tmp_path)
