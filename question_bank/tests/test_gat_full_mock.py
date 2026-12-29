"""The 150 GAT test questions regrouped into one full test and two short tests."""

from collections import Counter
from pathlib import Path

from question_bank.gat_bank import load_gat_bank
from question_bank.gat_full_mock import TESTS, regroup

BANK = Path(__file__).resolve().parents[2] / "backend_resources" / "gat" / "bank"


def _bank():
    source = load_gat_bank(BANK)
    assert source is not None
    return source.bank


def test_the_bank_has_one_full_test_and_two_short_tests_at_36_seconds_a_question():
    tests = sorted((s for s in _bank().sets if s.pool == "test"), key=lambda s: s.rotation)
    assert [(s.stable_key, len(s.items), s.duration_seconds) for s in tests] == [
        (key, size, size * 36) for key, _, size in TESTS
    ]
    keys = [item.question_key for s in tests for item in s.items]
    assert len(keys) == len(set(keys)) == 150


def test_every_test_runs_easiest_first_and_mixes_the_puzzle_types():
    bank = _bank()
    for item_set in (s for s in bank.sets if s.pool == "test"):
        questions = [bank.by_key[i.question_key] for i in item_set.items]
        levels = [q.difficulty for q in questions]
        assert levels == sorted(levels)
        types = Counter(q.type_key for q in questions)
        assert len(types) == 19 and max(types.values()) <= 7


def test_regroup_shares_types_fairly():
    questions = [
        {"stable_key": f"q{i}", "type_key": f"t{i % 15}", "difficulty": 1 + i % 5}
        for i in range(150)
    ]
    full, *shorts = regroup(questions)
    assert [len(full), *map(len, shorts)] == [100, 25, 25]
    assert all(6 <= n <= 7 for n in Counter(q["type_key"] for q in full).values())
    assert {q["stable_key"] for q in full}.isdisjoint(q["stable_key"] for s in shorts for q in s)
