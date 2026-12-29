"""Harder number series for the GAT bank, with a check that only one simple rule fits.

Each series needs two ideas (for example "double, then add 1"), small numbers and no calculator.
``predictions`` tries the rules a student could reasonably find. A series is accepted only when
every rule that fits the numbers shown gives the same next number.
"""

from __future__ import annotations

import json
import sys
from copy import deepcopy
from fractions import Fraction
from pathlib import Path
from typing import NamedTuple

from question_bank.gat_bank import load_gat_bank

VERSION = "v1 (13 Dec 2026)"
SOURCE = "question_bank/src/question_bank/gat_series.py"


class Series(NamedTuple):
    rule: str
    shown: tuple[int, ...]
    answer: int
    traps: tuple[int, int, int, int]
    explanation: str
    difficulty: int


# Bank question -> its new series. The first two are practice questions, the rest are in tests.
SERIES: dict[str, Series] = {
    "gat-b001-bd07b6f40c": Series(
        "double-plus-one",
        (5, 11, 23, 47, 95),
        191,
        (143, 190, 189, 181),
        "The gaps double: +6, +12, +24, +48. Another way to see it: double the number and add 1.\n"
        "So the next number is 95 x 2 + 1 = 191.",
        3,
    ),
    "gat-b001-bc3ca18f0d": Series(
        "two-before-plus-one",
        (2, 3, 6, 10, 17, 28),
        46,
        (45, 39, 44, 47),
        "Add the two numbers before, then add 1 more: 2 + 3 + 1 = 6, 3 + 6 + 1 = 10, and so on.\n"
        "So the next number is 17 + 28 + 1 = 46.",
        4,
    ),
    "gat-b001-e6261688b5": Series(
        "triple-minus-two",
        (2, 4, 10, 28, 82),
        244,
        (136, 246, 242, 164),
        "Each number is 3 times the one before, minus 2: 2 x 3 - 2 = 4, 4 x 3 - 2 = 10, and so on."
        "\nSo the next number is 82 x 3 - 2 = 244.",
        4,
    ),
    "gat-b001-461c2077de": Series(
        "double-then-add",
        (4, 8, 11, 22, 25, 50),
        53,
        (100, 75, 78, 51),
        "Two steps take turns: x 2, then + 3. So 4, 8, 11, 22, 25, 50.\n"
        "The last step was x 2, so now add 3: 50 + 3 = 53.",
        3,
    ),
    "gat-b001-368252d713": Series(
        "triple-then-subtract",
        (3, 9, 5, 15, 11, 33),
        29,
        (99, 37, 27, 31),
        "Two steps take turns: x 3, then - 4. So 3, 9, 5, 15, 11, 33.\n"
        "The last step was x 3, so now subtract 4: 33 - 4 = 29.",
        4,
    ),
    "gat-b001-2511584ac3": Series(
        "square-gaps",
        (3, 4, 8, 17, 33),
        58,
        (49, 56, 57, 65),
        "Look at the gaps: +1, +4, +9, +16. These are square numbers: 1 x 1, 2 x 2, 3 x 3, 4 x 4.\n"
        "The next gap is 5 x 5 = 25, so the next number is 33 + 25 = 58.",
        4,
    ),
    "gat-b001-1bea216d8f": Series(
        "two-series-mixed",
        (3, 40, 6, 35, 12, 30, 24),
        25,
        (48, 18, 20, 36),
        "Two series take turns. One doubles: 3, 6, 12, 24. The other goes down by 5: 40, 35, 30.\n"
        "The next number belongs to the second series: 30 - 5 = 25.",
        4,
    ),
    "gat-b001-b5ff9dbc18": Series(
        "cubes-plus-one",
        (2, 9, 28, 65, 126),
        217,
        (187, 216, 215, 197),
        "Each number is 1 more than a cube: 1 + 1, 8 + 1, 27 + 1, 64 + 1, 125 + 1.\n"
        "The next cube is 6 x 6 x 6 = 216, so the next number is 217.",
        5,
    ),
    "gat-b001-69a25b93b6": Series(
        "growing-times",
        (3, 3, 6, 18, 72),
        360,
        (288, 216, 126, 432),
        "Multiply by one more each time: x 1, x 2, x 3, x 4.\nNext multiply by 5: 72 x 5 = 360.",
        4,
    ),
    "gat-b001-f66624da16": Series(
        "growing-drops",
        (100, 97, 91, 82, 70),
        55,
        (58, 57, 56, 52),
        "The numbers fall by 3, 6, 9 and 12, so each drop is 3 more than the last.\n"
        "The next drop is 15, so the next number is 70 - 15 = 55.",
        3,
    ),
    "gat-b001-d406d21092": Series(
        "halve-then-add",
        (88, 44, 48, 24, 28, 14),
        18,
        (7, 10, 16, 20),
        "Two steps take turns: halve, then + 4. So 88, 44, 48, 24, 28, 14.\n"
        "The last step was to halve, so now add 4: 14 + 4 = 18.",
        3,
    ),
    "gat-b001-3b72c38c17": Series(
        "doubling-swings",
        (30, 31, 29, 33, 25, 41),
        9,
        (57, 25, 17, 73),
        "The gaps go up, then down, and double each time: +1, -2, +4, -8, +16.\n"
        "The next gap is -32, so the next number is 41 - 32 = 9.",
        5,
    ),
}


def predictions(shown: tuple[int, ...]) -> dict[str, Fraction]:
    """Every simple rule that fits all the numbers shown, with what it says comes next.

    A rule must explain at least one number beyond those needed to set it up.
    """

    s = [Fraction(x) for x in shown]
    n, out = len(s), {}
    gaps = [b - a for a, b in zip(s, s[1:], strict=False)]

    def steady(values) -> bool:
        return len(values) > 1 and len(set(values)) == 1

    def ratios(values) -> list[Fraction]:
        if 0 in values[:-1]:
            return []
        return [b / a for a, b in zip(values, values[1:], strict=False)]

    row, ends = s, [s[-1]]
    for depth in range(1, 4):  # equal gaps, gaps of gaps, and once more
        row = [b - a for a, b in zip(row, row[1:], strict=False)]
        if steady(row):
            out[f"equal differences, level {depth}"] = sum(ends) + row[-1]
            break
        if not row:
            break
        ends.append(row[-1])
    if steady(ratios(s)):
        out["multiply"] = s[-1] * ratios(s)[0]
    if steady(ratios(gaps)):
        out["gaps multiply"] = s[-1] + gaps[-1] * ratios(gaps)[0]
    grow = ratios(s)
    if len(grow) > 2 and steady([b - a for a, b in zip(grow, grow[1:], strict=False)]):
        out["multiplier grows"] = s[-1] * (grow[-1] + grow[1] - grow[0])
    extra = [s[i] - s[i - 1] - s[i - 2] for i in range(2, n)]
    if steady(extra):
        out["two before, plus a number"] = s[-1] + s[-2] + extra[0]
    swings = [abs(g) for g in gaps]
    if all(a * b < 0 for a, b in zip(gaps, gaps[1:], strict=False)):
        sign = -1 if gaps[-1] > 0 else 1
        steps = [b - a for a, b in zip(swings, swings[1:], strict=False)]
        if steady(steps):
            out["swings grow"] = s[-1] + sign * (swings[-1] + steps[0])
    for power in (2, 3):
        for start in range(1, 12):
            rest = {x - (start + i) ** power for i, x in enumerate(s)}
            if len(rest) == 1:
                out[f"power {power}"] = (start + n) ** power + rest.pop()
            rest = {g - (start + i) ** power for i, g in enumerate(gaps)}
            if rest == {0}:
                out[f"gaps are powers {power}"] = s[-1] + (start + n - 1) ** power
    # Two steps in turn, each "add a number" or "multiply by a number".
    turns = []
    for part in (0, 1):
        pairs = [(s[i], s[i + 1]) for i in range(part, n - 1, 2)]
        rules = []
        if len({b - a for a, b in pairs}) == 1:
            rules.append(("add", pairs[0][1] - pairs[0][0]))
        if all(a for a, _ in pairs) and len({b / a for a, b in pairs}) == 1:
            rules.append(("times", pairs[0][1] / pairs[0][0]))
        turns.append((pairs, rules))
    if all(len(p) > 1 for p, _ in turns):
        for kind, value in turns[(n - 1) % 2][1] if turns[n % 2][1] else []:
            out[f"take turns, {kind}"] = s[-1] + value if kind == "add" else s[-1] * value
    # Two separate series in turn.
    mine, other = s[n % 2 :: 2], s[(n + 1) % 2 :: 2]

    def simple(values) -> list[Fraction]:
        steps = [b - a for a, b in zip(values, values[1:], strict=False)]
        found = [values[-1] + steps[-1]] if steady(steps) else []
        return found + ([values[-1] * ratios(values)[0]] if steady(ratios(values)) else [])

    if simple(mine) and simple(other):
        for i, value in enumerate(simple(mine)):
            out[f"two series {i}"] = value
    return out


def series_question(question: dict) -> dict:
    """The same bank question at revision 2, with its harder series."""

    item = SERIES[question["stable_key"]]
    result = deepcopy(question)
    place = sorted([item.answer, *item.traps]).index(item.answer)
    result.update(
        revision=2,
        difficulty=item.difficulty,
        prompt=f"Which number comes next? {', '.join(map(str, item.shown))}, ?",
        picture=None,
        choices=[
            {"key": "ABCDE"[i], "text": str(value), "picture": None}
            for i, value in enumerate(sorted([item.answer, *item.traps]))
        ],
        correct_choice="ABCDE"[place],
        explanation=item.explanation,
        provenance={
            "author": f"gat_series {VERSION}",
            "rights": "original",
            "source_reference": SOURCE,
            "generator": {
                "name": "gat_series",
                "version": VERSION,
                "kind": item.rule,
                "seed": 0,
                "settings": {},
            },
        },
    )
    return result


def apply_series(data: dict) -> dict:
    """The bank with each number question replaced by its harder series (revision 2)."""

    result = deepcopy(data)
    found = {q["stable_key"] for q in result["questions"]} & set(SERIES)
    if found != set(SERIES):
        raise SystemExit(f"Missing from the bank: {sorted(set(SERIES) - found)}")
    for i, question in enumerate(result["questions"]):
        if question["stable_key"] in SERIES:
            if question["revision"] != 1:
                raise SystemExit(f"{question['stable_key']} was already changed.")
            if question["status"] != "draft":
                raise SystemExit(f"{question['stable_key']} is no longer a draft; make a new one.")
            result["questions"][i] = series_question(question)
    for item_set in result["sets"]:
        changed = [i for i in item_set["items"] if i["question_key"] in SERIES]
        for item in changed:
            item["question_revision"] = 2
        if changed:
            item_set["revision"] = item_set["revision"] + 1
    return result


def write(root: Path) -> None:
    """Change only the 12 question files and the catalogue, keeping their layout."""

    source = load_gat_bank(root)
    if source is None:
        raise SystemExit(f"There is no bank in {root}.")
    catalogue_path = root / "catalogue.json"
    catalogue = json.loads(catalogue_path.read_text(encoding="utf-8"))
    paths = {key: root / "questions" / f"{key}.json" for key in SERIES}
    questions = [json.loads(path.read_text(encoding="utf-8")) for path in paths.values()]
    result = apply_series({"questions": questions, "sets": catalogue["sets"]})
    catalogue["sets"] = result["sets"]
    for question in result["questions"]:
        text = json.dumps(question, indent=2, ensure_ascii=False) + "\n"
        paths[question["stable_key"]].write_text(text, encoding="utf-8")
    catalogue_path.write_text(
        json.dumps(catalogue, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    if load_gat_bank(root) is None:
        raise SystemExit("The bank no longer loads.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Give the bank directory.")
    write(Path(sys.argv[1]))
