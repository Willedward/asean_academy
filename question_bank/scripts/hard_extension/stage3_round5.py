"""Stage 3 round 5. Keep each original part's identity, outcome and mark allocation."""

import json
import re
import sys
from fractions import Fraction as F

import rewrite_stage3_sec1_n1 as base
from lib import BANK, frac, num, part


def typeset(text):
    """Render simple fractions, including a bracketed numerator, as inline mathematics."""

    def fraction(match):
        top, bottom = match.groups()
        top = top.strip("()").replace("−", "-")
        return rf"\(\frac{{{top}}}{{{bottom}}}\)"

    return re.sub(r"(\([^()/.]+\)|\d+[a-z]?|[a-z])/(\d+)", fraction, text)


def unique(values):
    (value,) = values
    return value


class Round:
    def __init__(self, year, topic):
        self.level = f"secondary_{year}"
        self.topic = topic
        self.rewrites = {}
        self.labels = {}

    def add(self, suffix, difficulty, title, stem, checks, *rows):
        key = f"{self.topic}-l{suffix}"
        assert key not in self.rewrites
        path = BANK / self.level / self.topic / "v1/questions" / f"{key}.json"
        source = json.loads(path.read_text())
        assert not source["assets"] and not source["calculator_allowed"]
        parts = []
        for row, original, expected in zip(rows, source["parts"], checks, strict=True):
            prompt, correct, wrong, hint, clue, method, final = row.split("|")
            assert F(correct) == expected, (key, correct, expected)
            if "/" in correct:
                a, b = correct.split("/")
                response = frac(correct, rf"\frac{{{a}}}{{{b}}}")
                prompt += " Give a fraction in lowest terms."
            else:
                response = num(correct)
            marks = original["marks"]
            prompt, hint, clue, method, final = map(typeset, (prompt, hint, clue, method, final))
            steps = (
                [("M", marks - 1, method), ("A", 1, final)]
                if marks > 1
                else [("A", 1, method + " " + final)]
            )
            parts.append(
                part(
                    original["label"],
                    prompt,
                    marks,
                    original["primary_outcome"],
                    response,
                    [hint, clue],
                    steps,
                    wrong,
                )
            )
        self.rewrites[key] = title, typeset(stem), parts, checks
        self.labels[key] = difficulty

    def run(self):
        base.NOTE = (
            "Rewritten by Codex on 21 Dec 2026 (stage 3, round 5). "
            "The new problem and solution require fresh subject and editorial approval."
        )
        verify = "--verify" in sys.argv
        # The common runner updates extension metadata. Two converted questions
        # also have revision-specific distractors in the conversion checks.
        checks = (
            base.ROOT
            / "backend_resources/question_bank_conversion_checks/algebra-ratio-probability.json"
        )
        data = json.loads(checks.read_text())
        changed = False
        for key in self.rewrites.keys() & data["questions"].keys():
            parts = self.rewrites[key][2]
            path = BANK / self.level / self.topic / "v1/questions" / f"{key}.json"
            record = {
                "revision": json.loads(path.read_text())["revision"],
                "wrong_answers": {p["label"]: p["_wrong"] for p in parts},
            }
            if data["questions"][key] != record:
                assert not verify, f"Stale conversion record for {key}"
                data["questions"][key] = record
                changed = True
        result = base.run(self.rewrites, self.labels, self.level, verify)
        if changed and not result:
            checks.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
        return result
