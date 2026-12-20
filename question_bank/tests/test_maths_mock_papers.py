"""The four draft Sec 3-entry papers follow William's rules and match their generator."""

import importlib.util
import json
from collections import Counter
from pathlib import Path

import pytest

from question_bank.maths_mocks import (
    MOCK_DIR,
    MockItem,
    is_borrowable_question,
    load_forms,
    resolve_form,
)
from question_bank.mixed_islands import ROLE_OVERRIDES, MixedEdition, mixed_bucket, mixed_role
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


def test_difficulty_marks_are_10_30_60_with_mixed_multipart_and_topics(papers):
    links = builder.mixed_topics()
    verified = set(json.loads(builder.VERIFIED_HARD.read_text())["keys"])
    for _, questions in papers:
        assert all(q.difficulty >= 2 and not q.calculator_allowed for q in questions)
        by_difficulty = Counter()
        for q in questions:
            by_difficulty[min(q.difficulty, 4)] += q.total_marks
        # William, 20 December 2026: d2/d3/hard (d4-5) = 10% / 30% / 60% of the 80 marks.
        assert by_difficulty == {2: 8, 3: 24, 4: 48}
        # Hard marks come only from questions an independent audit confirmed.
        assert all(q.stable_key in verified for q in questions if q.difficulty >= 4)
        assert sum(len(q.parts) > 1 for q in questions) >= len(questions) * 3 / 4
        assert sum(builder.is_mixed_key(q.stable_key) for q in questions) >= 1
        for level in ("secondary_1", "secondary_2"):
            own = [q for q in questions if q.school_level == level]
            assert any(q.difficulty >= 4 for q in own)
            # A topic appears at most once per level and paper, mixed questions counting each link.
            topics = [t for q in own for t in links.get(q.stable_key, {q.topic_code: None})]
            assert len(topics) == len(set(topics))
            assert len({q.topic_code for q in own}) >= 5


def test_no_repeats_and_only_reserved_mixed_items(papers):
    keys = [q.stable_key for _, questions in papers for q in questions]
    assert len(keys) == len(set(keys))
    reserved = {item.key for edition in editions().values() for item in edition.mock}
    mixed = {key for key in keys if builder.is_mixed_key(key)}
    assert mixed == reserved
    questions = {q.stable_key: q for _, qs in papers for q in qs}
    assert all(mixed_role(key, questions[key].difficulty) == "mock" for key in mixed)


def test_editions_have_eight_practice_and_six_checkpoint_questions(catalogue):
    found = editions()
    difficulty = {
        q.stable_key: q.difficulty
        for r in catalogue.reports.values()
        for b in r.bank_reports.values()
        for q in b.questions
    }
    assert set(found) == {"secondary_1", "secondary_2"}
    for edition in found.values():
        assert (len(edition.practice), len(edition.checkpoint)) == (8, 6)
        # One difficulty-3 mixed question per level and paper where the marks allow it.
        assert 3 <= len(edition.mock) <= 4
        # Difficulty is the question's field, not the key's level digit.
        assert all(
            difficulty[item.key] <= 3 or item.key in ROLE_OVERRIDES for item in edition.practice
        )


def test_islands_prefer_the_approved_pilot_questions(catalogue):
    difficulty = {
        q.stable_key: q.difficulty
        for r in catalogue.reports.values()
        for b in r.bank_reports.values()
        for q in b.questions
    }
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
        hard = [item for item in edition.checkpoint if difficulty[item.key] >= 4]
        # At most one hard question; since the December 2026 re-rating Sec 1 has none.
        assert len(hard) <= 1 and all(item.key in pilots for item in hard)


def test_role_overrides_only_move_unexposed_pilots_out_of_the_mock_bucket():
    assert ROLE_OVERRIDES == {"g4-l3-851": "practice"}
    assert mixed_role("g4-l3-851", 3) == mixed_role("g4-l3-851", 4) == "practice"
    reserved = {item.key for edition in editions().values() for item in edition.mock}
    assert not set(ROLE_OVERRIDES) & reserved


def test_hard_mixed_items_never_go_to_island_practice():
    for key in ("n2-l4-825", "n7-l4-874", "s1-l4-866"):
        assert mixed_role(key, 4) != "practice"
    lessons = sorted((ROOT / "backend_resources/courses/g3_math").glob("*/*/v1/mixed/*-lesson-01.json"))
    for path in lessons:
        sections = json.loads(path.read_text())["sections"]
        assert [s["type"] for s in sections] == ["worked_example", "worked_example"]


def test_mixed_role_uses_the_difficulty_field_not_the_key_level():
    # A practice-bucket key is held for mocks only when its difficulty field is 4 or 5.
    practice = next(
        f"n2-l{level}-{n}"
        for n in range(801, 900)
        for level in (3, 4)
        if mixed_bucket(f"n2-l{level}-{n}") == "practice"
    )
    assert mixed_role(practice, 3) == "practice"
    assert mixed_role(practice, 4) == mixed_role(practice, 5) == "mock"
    mock = next(f"n2-l4-{n}" for n in range(801, 900) if mixed_bucket(f"n2-l4-{n}") == "mock")
    assert mixed_role(mock, 2) == "mock"


def test_borrowing_uses_the_difficulty_field_not_the_key_level(catalogue):
    question = next(
        q
        for r in catalogue.reports.values()
        for b in r.bank_reports.values()
        for q in b.questions
        if int(q.stable_key.rsplit("-", 1)[1]) < 800 and not q.calculator_allowed
    )
    hard_key = question.model_copy(update={"stable_key": "n2-l5-099", "difficulty": 2})
    easy_key = question.model_copy(update={"stable_key": "n2-l2-099", "difficulty": 4})
    assert not is_borrowable_question(hard_key)
    assert is_borrowable_question(easy_key)


def test_papers_use_mock_only_questions_first(papers, catalogue):
    pools = {
        f"{course}/{pool.stable_key}": pool
        for course, report in catalogue.reports.items()
        for pool in report.pools.pools
    }
    reserve = {k for r in catalogue.reports.values() for k in r.mock_reserve_keys}
    practice = {
        i.question_key
        for r in catalogue.reports.values()
        for pool in r.pools.pools
        if pool.type == "lesson_practice"
        for i in pool.items
    }
    lent = Counter()
    for form, questions in papers:
        by_key = {q.stable_key: q for q in questions}
        others = [
            i for i in form.items if i.key not in reserve and not builder.is_mixed_key(i.key)
        ]
        # Mock-only questions first. 20 December 2026: the 8 difficulty 2 marks may need one short
        # lesson-practice question, because few mock-only questions are difficulty 2.
        assert len(others) <= 1
        assert all(by_key[i.key].difficulty == 2 and i.key in practice for i in others)
        for i in form.items:
            if i.key in reserve:
                assert i.borrowed_from is None and i.key not in practice
        for i in (i for i in form.items if i.borrowed_from):
            pool = pools[i.borrowed_from]
            assert pool.type in {"unit_checkpoint", "adaptive_reserve"}
            assert "-mixed" not in pool.stable_key
            assert i.key in {p.question_key for p in pool.items}
            assert by_key[i.key].difficulty >= 4
            assert int(i.key.rsplit("-", 1)[1]) < 800
            lent[i.borrowed_from] += 1
    assert max(lent.values(), default=0) <= 2


def test_mock_reserve_questions_need_difficulty_2(papers, catalogue):
    # William, 20 December 2026: mocks include difficulty 2 (10% of the marks), so a difficulty 2
    # mock-reserve question resolves; difficulty 1 is still refused.
    form, _ = papers[0]
    reserve = {k for r in catalogue.reports.values() for k in r.mock_reserve_keys}
    bank = [q for r in catalogue.reports.values() for b in r.bank_reports.values() for q in b.questions]
    for q in bank:
        if q.stable_key in reserve and q.difficulty <= 2 and not q.calculator_allowed:
            item = MockItem(key=q.stable_key, revision=q.revision, sha256=content_hash(q))
            one = form.model_copy(update={"items": [item]})
            if q.difficulty == 2:
                assert resolve_form(one, catalogue, published=False)
            else:
                with pytest.raises(ValueError, match="Mock-reserve question"):
                    resolve_form(one, catalogue, published=False)
    assert all(q.difficulty >= 2 for _, qs in papers for q in qs)


def test_borrowing_rules_are_enforced(papers, catalogue, tmp_path):
    form, _ = papers[0]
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

    # The papers borrow nothing today, so pin a borrowable question by hand.
    borrowed = pin(
        "adaptive_reserve",
        lambda q: is_borrowable_question(q) and q.stable_key not in report.review_only_keys,
    )
    one = form.model_copy(update={"items": [borrowed]})
    assert resolve_form(one, catalogue, published=False)
    # Without its pool, a set-aside question is refused as before.
    unnamed = borrowed.model_copy(update={"borrowed_from": None})
    with pytest.raises(ValueError, match="not eligible"):
        resolve_form(form.model_copy(update={"items": [unnamed]}), catalogue, published=False)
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
