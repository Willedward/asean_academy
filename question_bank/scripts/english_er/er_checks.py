"""Checks for the er-b016 to er-b025 reading batches.

The repository validators still run afterwards (english-authoring-validate); these checks add
the founder's targets (length, part count, text-type mix, further reading) and make sure the
new records add no quality finding or duplicate to the bank as a whole.
"""

from __future__ import annotations

import json
import re
from collections import Counter

from lib import ENGLISH

from question_bank.english_authoring import detect_english_duplicates
from question_bank.english_models import EnglishObjectiveQuestion, EnglishPassage
from question_bank.english_quality import english_quality_findings, passage_word_count

WORDS = (600, 700)
PARTS = (7, 9)
MIN_SHORT_ANSWERS = 1
NARRATIVE = {"narrative"}
MAX_LONGEST_KEY_SHARE = 0.4


def _load(folder: str) -> dict[str, dict]:
    return {
        path.stem: json.loads(path.read_text())
        for path in sorted((ENGLISH / folder).glob("*.json"))
    }


def _finding_keys(questions, passages) -> set[str]:
    return {finding.key for finding in english_quality_findings(questions, [], [], passages)}


def _longest(response) -> bool:
    lengths = {o["key"]: len(o["text"]) for o in response["options"]}
    key = lengths[response["correct_key"]]
    return all(n < key for k, n in lengths.items() if k != response["correct_key"])


def run(questions: dict, passages: dict, specs: list[dict]) -> tuple[list[str], str]:
    problems: list[str] = []
    lines: list[str] = []
    old_questions = {k: q for k, q in _load("questions").items() if k not in questions}
    old_passages = {k: p for k, p in _load("passages").items() if k not in passages}

    for slug in passages:
        if slug in old_passages:
            problems.append(f"{slug} already exists")

    # Model validation, then the repository quality rules over the whole bank: the new records
    # must not add a finding anywhere (for example by reusing a protected target word).
    new_models = [EnglishObjectiveQuestion.model_validate(q) for q in questions.values()]
    new_passages = [EnglishPassage.model_validate(p) for p in passages.values()]
    old_models = [EnglishObjectiveQuestion.model_validate(q) for q in old_questions.values()]
    old_passage_models = [EnglishPassage.model_validate(p) for p in old_passages.values()]
    before = _finding_keys(old_models, old_passage_models)
    after = _finding_keys(old_models + new_models, old_passage_models + new_passages)
    problems += [f"new quality finding {key}" for key in sorted(after - before)]
    # Only pairs that include a new question matter; old pairs were checked when they landed.
    for index, new in enumerate(new_models):
        for other in old_models + new_models[index + 1 :]:
            for match in detect_english_duplicates([new, other]):
                problems.append(
                    f"duplicate {match.first_key} ~ {match.second_key} {match.similarity}"
                )

    kinds: Counter[str] = Counter()
    types: Counter[str] = Counter()
    keys: Counter[str] = Counter()
    longest = choice_total = short_total = 0
    for spec, passage in zip(specs, new_passages, strict=True):
        question = questions[spec["key"]]
        words = passage_word_count(passage)
        parts = question["parts"]
        shorts = sum(p["response"]["type"] == "short_text" for p in parts)
        kinds["narrative" if passage.text_type in NARRATIVE else "factual"] += 1
        lines.append(
            f"{spec['key']} {passage.stable_key.removeprefix('english-passage-')}: "
            f"{spec['kind']}, {passage.text_type}, {words} words, {len(parts)} parts "
            f"({shorts} short answer)"
        )
        if not WORDS[0] <= words <= WORDS[1]:
            problems.append(f"{spec['key']} passage has {words} words; target {WORDS}")
        if not PARTS[0] <= len(parts) <= PARTS[1]:
            problems.append(f"{spec['key']} has {len(parts)} parts; target about 8")
        if shorts < MIN_SHORT_ANSWERS:
            problems.append(f"{spec['key']} has no short exact answer")
        if passage.further_reading is None:
            problems.append(f"{spec['key']} has no further reading")
        if question["passage_ref"]["content_sha256"] != passage.content_sha256:
            problems.append(f"{spec['key']} pins a stale passage hash")
        text = " ".join(passage.paragraphs)
        if '"' in text or "'" in text:
            problems.append(f"{spec['key']} passage still has straight quotes")
        for part in parts:
            response = part["response"]
            types[response["type"]] += 1
            if response["type"] == "short_text":
                short_total += 1
                for answer in [response["canonical_answer"], *response["accepted_alternatives"]]:
                    # Short answers are copied from the passage, so each must appear word for word.
                    if not re.search(rf"(?<!\w){re.escape(answer)}(?!\w)", text, re.I):
                        problems.append(
                            f"{spec['key']}#{part['position']}: “{answer}” not in passage"
                        )
                continue
            choice_total += 1
            keys[response["correct_key"]] += 1
            longest += _longest(response)
    if kinds != Counter({"narrative": 5, "factual": 5}):
        problems.append(f"text mix is {dict(kinds)}, not five narrative and five factual")
    if longest > MAX_LONGEST_KEY_SHARE * choice_total:
        problems.append(f"the key is the longest option in {longest} of {choice_total} parts")
    lines.append(
        f"parts: {dict(types)}; single-choice keys {dict(sorted(keys.items()))}; "
        f"key is the strictly longest option in {longest}/{choice_total}"
    )
    readings = [p.further_reading for p in new_passages]
    lines.append(
        f"further reading: {sum(r is not None for r in readings)}/{len(readings)} passages, "
        f"{sum(bool(r and r.url) for r in readings)} with links"
    )
    return problems, "\n".join(lines)
