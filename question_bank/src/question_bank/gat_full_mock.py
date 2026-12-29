"""Regroup the 150 GAT test questions: one full test (100 in 60 minutes) and two short tests.

Each question belongs to exactly one test. The full test comes first in the rotation, then the two
short tests (25 questions in 15 minutes each), all at 36 seconds a question. Every test gets a fair
share of each puzzle type and of each difficulty level, and runs from easiest to hardest.
"""

from __future__ import annotations

import json
import sys
from collections import defaultdict
from pathlib import Path

from question_bank.gat_bank import load_gat_bank

SECONDS_PER_QUESTION = 36
INSTRUCTIONS = (
    "{count} questions in {minutes} minutes. Choose one answer for each question. "
    "A question with no answer scores 0."
)
# (key, title, size) in rotation order.
TESTS = (
    ("gat-b001-full-1", "GAT full practice test", 100),
    ("gat-b001-short-1", "GAT short test 1", 25),
    ("gat-b001-short-2", "GAT short test 2", 25),
)


def _by_difficulty(group: list[dict]) -> list[dict]:
    return sorted(group, key=lambda q: (q["difficulty"], q["stable_key"]))


def _spread(items: list, count: int) -> tuple[list, list]:
    """`count` items evenly spaced through `items`, and the rest, both in their original order."""

    step = len(items) / count
    picked = {int(i * step + step / 2) for i in range(count)}
    return [x for i, x in enumerate(items) if i in picked], [
        x for i, x in enumerate(items) if i not in picked
    ]


def _shares(by_type: dict[str, list], size: int) -> dict[str, int]:
    """Each type's fair share of `size`, rounded by largest remainder so the shares add up."""

    total = sum(len(group) for group in by_type.values())
    exact = {key: len(group) * size / total for key, group in by_type.items()}
    counts = {key: int(value) for key, value in exact.items()}
    for key in sorted(exact, key=lambda k: (counts[k] - exact[k], k))[: size - sum(counts.values())]:
        counts[key] += 1
    return counts


def _ordered(questions: list[dict]) -> list[dict]:
    """Easiest first; within a level, types take turns so one kind rarely comes twice in a row."""

    seen: dict[tuple[int, str], int] = defaultdict(int)
    ranked = []
    for question in _by_difficulty(questions):
        slot = (question["difficulty"], question["type_key"])
        ranked.append((question["difficulty"], seen[slot], question["type_key"], question))
        seen[slot] += 1
    return [entry[-1] for entry in sorted(ranked, key=lambda e: e[:3])]


def regroup(questions: list[dict]) -> list[list[dict]]:
    """The test questions split into the TESTS, in order."""

    if len(questions) != sum(size for _, _, size in TESTS):
        raise SystemExit(f"Expected 150 test questions, found {len(questions)}.")
    by_type: dict[str, list[dict]] = defaultdict(list)
    for question in questions:
        by_type[question["type_key"]].append(question)
    full, rest = [], []
    for key, count in _shares(by_type, TESTS[0][2]).items():
        picked, left = _spread(_by_difficulty(by_type[key]), count)
        full += picked
        rest += left
    # Deal what is left in turn, so both short tests get the same mix of types and levels.
    rest.sort(key=lambda q: (q["type_key"], q["difficulty"], q["stable_key"]))
    shorts = [rest[0::2], rest[1::2]]
    groups = [_ordered(full), *(_ordered(group) for group in shorts)]
    assert [len(g) for g in groups] == [size for _, _, size in TESTS], [len(g) for g in groups]
    return groups


def regroup_catalogue(catalogue: dict, questions: dict[str, dict]) -> dict:
    """The catalogue with the old test sets replaced by the TESTS, where the first one stood."""

    old = [s for s in catalogue["sets"] if s["pool"] == "test"]
    if {s["stable_key"] for s in old} == {key for key, _, _ in TESTS}:
        raise SystemExit("The tests are already regrouped.")
    for item_set in old:
        if item_set["status"] != "draft":
            raise SystemExit(f"{item_set['stable_key']} is no longer a draft; make a new one.")
    pool = [questions[i["question_key"]] for s in old for i in s["items"]]
    new_sets = []
    for rotation, ((key, title, size), group) in enumerate(zip(TESTS, regroup(pool), strict=True), 1):
        seconds = size * SECONDS_PER_QUESTION
        new_sets.append(
            {
                "stable_key": key,
                "revision": 1,
                "status": "draft",
                "pool": "test",
                "title": title,
                "instructions": INSTRUCTIONS.format(count=size, minutes=seconds // 60),
                "items": [
                    {"question_key": q["stable_key"], "question_revision": q["revision"]}
                    for q in group
                ],
                "rotation": rotation,
                "duration_seconds": seconds,
            }
        )
    first = catalogue["sets"].index(old[0])
    kept = [s for s in catalogue["sets"] if s["pool"] != "test"]
    catalogue["sets"] = kept[:first] + new_sets + kept[first:]
    return catalogue


def write(root: Path) -> None:
    source = load_gat_bank(root)
    if source is None:
        raise SystemExit(f"There is no bank in {root}.")
    path = root / "catalogue.json"
    catalogue = json.loads(path.read_text(encoding="utf-8"))
    questions = {q.stable_key: q.model_dump(mode="json") for q in source.bank.questions}
    regroup_catalogue(catalogue, questions)
    path.write_text(json.dumps(catalogue, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    if load_gat_bank(root) is None:
        raise SystemExit("The bank no longer loads.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Give the bank directory.")
    write(Path(sys.argv[1]))
