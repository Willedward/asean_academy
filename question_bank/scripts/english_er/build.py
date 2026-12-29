"""Write the English reading comprehension batches er-b016 to er-b025 and check them.

Ten original passages (five narrative, five factual) of 600-700 words, each with about eight
harder comprehension parts: single choice with a rationale for every option, or a short
exact answer. Questions, passages and ready-for-review batches are written as drafts and the
english-er-v1 bank manifest is recounted. Shared builders come from ../english_b030/lib.py.
Run from the repository root:

    PYTHONPATH=question_bank/src python question_bank/scripts/english_er/build.py
    PYTHONPATH=question_bank/src python question_bank/scripts/english_er/build.py --check

--check builds everything in memory, runs the checks, reports the numbers and compares the
result with the files on disk without writing. All records need English and editorial review.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent / "english_b030"))

import content_factual  # noqa: E402
import content_narrative  # noqa: E402
import er_checks  # noqa: E402
from lib import ENGLISH, LETTERS, base_question, batch, make_passage, write_json  # noqa: E402

BANK = "english-er-v1"
MODULE = "E5"
FIRST_BATCH = 16
LAST_BATCH = 25
DIFFICULTY = 5
POOL = "independent_practice"
AUTHORED_BY = "Claude English er reading extension"
NUMBER_WORDS = {6: "six", 7: "seven", 8: "eight", 9: "nine"}
OPENING_QUOTE = re.compile(r'(^|[\s(\[—-])"')


def smart(text: str) -> str:
    """Typographic quotes: content is written with straight quotes for ease of editing."""

    text = OPENING_QUOTE.sub(lambda m: m.group(1) + "“", text)
    return text.replace('"', "”").replace("'", "’")


def _positions(specs) -> list[list[int]]:
    """Place each key so letters stay balanced and never repeat or step to the next letter."""

    counts: Counter[int] = Counter()
    previous = None
    result = []
    serial = 0
    for spec in specs:
        chosen = []
        for part in spec["parts"]:
            if part["kind"] != "choice":
                chosen.append(None)
                continue
            banned = set() if previous is None else {previous, (previous + 1) % 4}
            options = [i for i in range(4) if i not in banned]
            pick = min(options, key=lambda i: (counts[i], (i - serial) % 4))
            counts[pick] += 1
            previous = pick
            serial += 1
            chosen.append(pick)
        result.append(chosen)
    return result


def _choice_part(number: int, part: dict, position: int) -> dict:
    entries = list(part["wrong"])
    entries.insert(position, part["key"])
    options = [{"key": LETTERS[i], "text": smart(text)} for i, (text, _) in enumerate(entries)]
    rationales = {LETTERS[i]: smart(why) for i, (_, why) in enumerate(entries)}
    return {
        "position": number,
        "prompt": smart(part["prompt"]),
        "response": {
            "type": "single_choice",
            "options": options,
            "correct_key": LETTERS[position],
            "choice_rationales": rationales,
        },
        "hint": smart(part["hint"]),
        "correct_explanation": smart(part["key"][1]),
    }


def _short_part(number: int, part: dict) -> dict:
    why = smart(part["why"])
    return {
        "position": number,
        "prompt": smart(part["prompt"]),
        "response": {
            "type": "short_text",
            "canonical_answer": part["answers"][0],
            "accepted_alternatives": part["answers"][1:],
            "normalisation": {
                "unicode_form": "NFKC",
                "collapse_whitespace": True,
                "case_sensitive": False,
                "strip_terminal_punctuation": True,
            },
            "rationale": why,
        },
        "hint": smart(part["hint"]),
        "correct_explanation": why,
    }


def build_reading(spec: dict, positions: list[int | None]) -> tuple[dict, dict]:
    passage = make_passage(
        spec["slug"],
        smart(spec["title"]),
        spec["text_type"],
        [smart(paragraph) for paragraph in spec["paragraphs"]],
        {key: smart(value) for key, value in spec["reading"].items() if key != "url"}
        | ({"url": spec["reading"]["url"]} if spec["reading"].get("url") else {}),
    )
    passage["provenance"]["authored_by"] = AUTHORED_BY
    parts = [
        _choice_part(number, part, position)
        if part["kind"] == "choice"
        else _short_part(number, part)
        for number, (part, position) in enumerate(zip(spec["parts"], positions, strict=True), 1)
    ]
    count = NUMBER_WORDS[len(parts)]
    question = base_question(
        spec["key"],
        BANK,
        spec["outcome"],
        smart(spec["title"]),
        DIFFICULTY,
        "reading_comprehension",
        POOL,
        "after_group",
        f"Read the whole passage first. Answer all {count} questions, going back to the "
        "paragraph each one names and checking your answer against the evidence there. "
        "Feedback appears after the whole group is submitted.",
        parts,
        passage,
    )
    question["provenance"]["authored_by"] = AUTHORED_BY
    return question, passage


def specs() -> list[dict]:
    return content_narrative.PASSAGES + content_factual.PASSAGES


def build_all():
    all_specs = specs()
    if FIRST_BATCH + len(all_specs) - 1 != LAST_BATCH:
        raise ValueError(f"{len(all_specs)} passages do not reach b{LAST_BATCH:03d}")
    questions, passages, batches = {}, {}, {}
    for offset, (spec, positions) in enumerate(zip(all_specs, _positions(all_specs), strict=True)):
        question, passage = build_reading(spec, positions)
        questions[question["stable_key"]] = question
        passages[passage["stable_key"]] = passage
        batch_id = f"english-er-b{FIRST_BATCH + offset:03d}"
        batches[batch_id] = batch(batch_id, BANK, MODULE, [question["stable_key"]])
    return questions, passages, batches


def updated_manifest(questions) -> tuple[Path, dict]:
    path = ENGLISH / "banks" / f"{BANK}.json"
    manifest = json.loads(path.read_text())
    records = {
        data["stable_key"]: data
        for data in (json.loads(p.read_text()) for p in (ENGLISH / "questions").glob("er-*.json"))
        if data["bank_key"] == BANK
    }
    records.update(questions)
    pools = Counter(record["exposure_pool"] for record in records.values())
    manifest["expected_question_count"] = len(records)
    manifest["pool_distribution"] = {
        **{pool: pools[pool] for pool in manifest["pool_distribution"] if pool in pools},
        **{pool: n for pool, n in pools.items() if pool not in manifest["pool_distribution"]},
    }
    return path, manifest


def planned_files(questions, passages, batches) -> dict[Path, dict]:
    files = {ENGLISH / "questions" / f"{key}.json": q for key, q in questions.items()}
    files |= {ENGLISH / "passages" / f"{key}.json": p for key, p in passages.items()}
    files |= {ENGLISH / "authoring/batches" / f"{key}.json": b for key, b in batches.items()}
    path, manifest = updated_manifest(questions)
    files[path] = manifest
    return files


def _serialised(payload: dict) -> str:
    return json.dumps(payload, indent=2, ensure_ascii=False) + "\n"


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--check", action="store_true", help="check and report without writing")
    args = parser.parse_args(argv)
    questions, passages, batches = build_all()
    problems, report = er_checks.run(questions, passages, specs())
    print(report)
    files = planned_files(questions, passages, batches)
    status = Counter(
        "missing"
        if not path.exists()
        else "current"
        if path.read_text() == _serialised(payload)
        else "different"
        for path, payload in files.items()
    )
    print(f"files on disk: {dict(sorted(status.items()))} of {len(files)}")
    if args.check and status["different"]:
        problems.append("files on disk differ from the generator; run build.py without --check")
    if problems:
        print("\n".join(f"PROBLEM: {problem}" for problem in problems))
        raise SystemExit(1)
    if args.check:
        return
    for path, payload in files.items():
        write_json(path, payload)
    print(f"Wrote {len(questions)} questions, {len(passages)} passages and {len(batches)} batches.")


if __name__ == "__main__":
    main()
