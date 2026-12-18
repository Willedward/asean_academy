"""Content checks for the b030 extension: lengths, word-bank overlap, vocabulary reuse and rules.

The repository validators still run afterwards (english-authoring-validate); these checks add
the founder's extra requirements and print the numbers for the pull request.
"""

from __future__ import annotations

import json
import re
from collections import Counter
from itertools import combinations

from lib import ENGLISH, filled_text, open_filled_text
from question_bank.english_authoring import detect_english_duplicates
from question_bank.english_models import EnglishObjectiveQuestion, EnglishPassage
from question_bank.english_quality import (
    PROTECTED_POOLS,
    TARGET_WORD,
    english_quality_findings,
)

EB_WORDS = (200, 250)
EB_GAPS = (10, 12)
EB_MIN_DISTRACTORS = 3
EB_MAX_SHARED = 2
EO_WORDS = (140, 260)
UNQUOTED_TARGET = re.compile(r"What does ([A-Za-z’'-]+) mean")


def _strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for item in value.values():
            yield from _strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from _strings(item)


def _existing_questions():
    return {
        path.stem: json.loads(path.read_text())
        for path in sorted((ENGLISH / "questions").glob("*.json"))
    }


def _bank(question) -> set[str]:
    return {option["text"].casefold() for option in question["parts"][0]["response"]["options"]}


def _stem(word: str) -> str:
    for suffix in ("ingly", "ation", "ingly", "ness", "ment", "ing", "ies", "ied", "ed", "ly", "es", "s", "er", "est", "ful"):
        if word.endswith(suffix) and len(word) - len(suffix) >= 4:
            return word[: -len(suffix)]
    return word


def _targets(question) -> set[str]:
    """Words an ev item teaches: the quoted target word, or the key for gap-fill items."""

    found = set()
    for part in question["parts"]:
        response = part["response"]
        match = TARGET_WORD.search(part["prompt"]) or UNQUOTED_TARGET.search(part["prompt"])
        if match:
            found.add(match.group(1).casefold())
        else:
            key = next(o["text"] for o in response["options"] if o["key"] == response["correct_key"])
            found.add(key.casefold())
    return found


def run(questions: dict, passages: dict) -> tuple[list[str], str]:
    problems: list[str] = []
    lines: list[str] = []
    existing = _existing_questions()
    old = {key: q for key, q in existing.items() if key not in questions}

    # Model validation and the repository's own quality rules, applied to the new records.
    models = []
    for key, question in questions.items():
        models.append(EnglishObjectiveQuestion.model_validate(question))
    passage_models = [EnglishPassage.model_validate(p) for p in passages.values()]
    for finding in english_quality_findings(models, [], [], passage_models):
        problems.append(f"quality {finding.key}: {finding.message}")
    old_models = [EnglishObjectiveQuestion.model_validate(q) for q in old.values()]
    for match in detect_english_duplicates(old_models + models):
        if match.first_key in questions or match.second_key in questions:
            problems.append(f"duplicate {match.first_key} ~ {match.second_key} {match.similarity}")

    # Protected target words must not be taught anywhere in open practice.
    protected = set()
    for question in old.values():
        if question["exposure_pool"] in PROTECTED_POOLS:
            for part in question["parts"]:
                match = TARGET_WORD.search(part["prompt"])
                if match:
                    protected.add(match.group(1).casefold())
    for key, question in questions.items():
        text = " ".join(_strings(question)).casefold()
        for word in protected:
            if re.search(rf"\b{re.escape(word)}\b", text):
                problems.append(f"{key} uses the protected target word “{word}”")

    # Banked cloze: length, gap count, bank size and word-bank overlap.
    eb_new = {k: q for k, q in questions.items() if q["bank_key"] == "english-eb-v1"}
    lengths, gap_counts, bank_sizes = [], [], []
    for key, question in eb_new.items():
        passage = passages[question["passage_ref"]["stable_key"]]
        words = sum(len(p.split()) for p in passage["paragraphs"])
        gaps = len(question["parts"])
        bank = len(_bank(question))
        lengths.append(words)
        gap_counts.append(gaps)
        bank_sizes.append(bank)
        if not EB_WORDS[0] <= words <= EB_WORDS[1]:
            problems.append(f"{key} passage has {words} words; target {EB_WORDS}")
        if not EB_GAPS[0] <= gaps <= EB_GAPS[1]:
            problems.append(f"{key} has {gaps} gaps; target {EB_GAPS}")
        if bank - gaps < EB_MIN_DISTRACTORS:
            problems.append(f"{key} bank has only {bank - gaps} unused words")
    banks = {k: _bank(q) for k, q in old.items() if q["bank_key"] == "english-eb-v1"}
    banks.update({k: _bank(q) for k, q in eb_new.items()})
    worst_exact = Counter()
    worst_stem = Counter()
    pair_exact = []
    for first, second in combinations(sorted(banks), 2):
        if first not in eb_new and second not in eb_new:
            continue
        shared = banks[first] & banks[second]
        shared_stems = {_stem(w) for w in banks[first]} & {_stem(w) for w in banks[second]}
        pair_exact.append(len(shared))
        for key in (first, second):
            if key in eb_new:
                worst_exact[key] = max(worst_exact[key], len(shared))
                worst_stem[key] = max(worst_stem[key], len(shared_stems))
        if len(shared) > EB_MAX_SHARED:
            problems.append(f"word banks {first} and {second} share {sorted(shared)}")
    new_words = [w for k in eb_new for w in banks[k]]
    lines += [
        f"eb: {len(eb_new)} passages, {min(lengths)}-{max(lengths)} words, "
        f"{min(gap_counts)}-{max(gap_counts)} gaps, banks of {min(bank_sizes)}-{max(bank_sizes)} words",
        f"eb word-bank overlap (new bank vs any other bank, old or new): max shared words "
        f"{max(worst_exact.values())}, banks with 0 shared with every other bank "
        f"{sum(1 for v in worst_exact.values() if v == 0)}/{len(eb_new)}, "
        f"mean shared per pair {sum(pair_exact) / len(pair_exact):.3f} over {len(pair_exact)} pairs; "
        f"max shared word stems {max(worst_stem.values())}",
        f"eb new bank words: {len(new_words)} total, {len(set(new_words))} distinct",
    ]

    # Open cloze: length and gap count.
    eo_new = {k: q for k, q in questions.items() if q["bank_key"] == "english-eo-v1"}
    eo_lengths = []
    for key, question in eo_new.items():
        passage = passages[question["passage_ref"]["stable_key"]]
        words = sum(len(p.split()) for p in passage["paragraphs"])
        eo_lengths.append(words)
        if not EO_WORDS[0] <= words <= EO_WORDS[1]:
            problems.append(f"{key} open-cloze passage has {words} words")
        if len(question["parts"]) != 8:
            problems.append(f"{key} has {len(question['parts'])} gaps, not 8")
    alternatives = sum(
        len(p["response"]["accepted_alternatives"]) > 0 for q in eo_new.values() for p in q["parts"]
    )
    lines.append(
        f"eo: {len(eo_new)} passages, {min(eo_lengths)}-{max(eo_lengths)} words, 8 gaps each; "
        f"{alternatives} of {8 * len(eo_new)} gaps accept alternatives"
    )

    # Vocabulary: new ev target words against every existing ev item.
    ev_old = {k: q for k, q in old.items() if q["bank_key"] == "english-ev-v1"}
    ev_new = {k: q for k, q in questions.items() if q["bank_key"] == "english-ev-v1"}
    old_targets = set().union(*(_targets(q) for q in ev_old.values()))
    old_text = " ".join(" ".join(_strings(q["parts"])) for q in ev_old.values()).casefold()
    new_targets = [t for q in ev_new.values() for t in _targets(q)]
    reused = sorted(set(new_targets) & old_targets)
    mentioned = sorted(
        t for t in set(new_targets) if re.search(rf"\b{re.escape(t)}\b", old_text)
    )
    repeats = sorted(t for t, n in Counter(new_targets).items() if n > 1)
    if reused:
        problems.append(f"ev targets already taught: {reused}")
    if repeats:
        problems.append(f"ev targets repeated within the new items: {repeats}")
    lines.append(
        f"ev: {len(ev_new)} new items, {len(set(new_targets))} distinct target words; "
        f"{len(reused)} already tested by the {len(ev_old)} existing ev items; "
        f"{len(mentioned)} appear anywhere in existing ev text {mentioned}"
    )

    # Key balance for the single-choice banks.
    for bank in ("english-eg-v1", "english-ev-v1"):
        keys = Counter(
            q["parts"][0]["response"]["correct_key"]
            for q in questions.values()
            if q["bank_key"] == bank
        )
        lines.append(f"{bank} new key positions: {dict(sorted(keys.items()))}")

    readings = [p.get("further_reading") for p in passages.values()]
    lines.append(
        f"further reading: {sum(r is not None for r in readings)}/{len(readings)} passages, "
        f"{sum(bool(r and r.get('url')) for r in readings)} with links"
    )
    return problems, "\n".join(lines)


def passage_words(spec, open_cloze=False) -> int:
    text = open_filled_text(spec["paragraphs"]) if open_cloze else filled_text(spec["paragraphs"])
    return len(text.split())
