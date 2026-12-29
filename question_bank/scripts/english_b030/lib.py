"""Shared builders for the English b030 practice extension.

Content lives in the content_*.py modules as compact Python data. These helpers turn it into
the repository's JSON source records (questions, passages, batches) so the records can be
regenerated exactly from the scripts.
"""

from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENGLISH = ROOT / "backend_resources/english/v1"
CREATED_AT = "2026-12-18T09:00:00+08:00"
AUTHORED_BY = "Claude English b030 practice extension"
SOURCE_REFS = [
    "candidate-report-2026-english-format",
    "ies-adolescent-literacy-guide",
    "nextscholar-english-curriculum-design-v1",
]
LETTERS = "ABCDEFGHIJKLMNOPQRST"
GAP = re.compile(r"\[\[([^\]]+)\]\]")


def write_json(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")


def provenance() -> dict:
    return {
        "authoring_method": "original_authored",
        "source_refs": list(SOURCE_REFS),
        "created_at": CREATED_AT,
        "authored_by": AUTHORED_BY,
        "reviewed_at": None,
        "reviewed_by": None,
        "review_notes": None,
    }


def passage_hash(payload: dict) -> str:
    # Matches english_models.passage_content_hash; further_reading is deliberately excluded.
    source = {
        key: payload[key]
        for key in ("stable_key", "revision", "title", "text_type", "paragraphs", "attribution")
    }
    canonical = json.dumps(source, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode()).hexdigest()


def make_passage(
    slug: str, title: str, text_type: str, paragraphs: list[str], reading: dict | None
) -> dict:
    payload = {
        "schema_version": "1.0.0",
        "revision": 1,
        "stable_key": f"english-passage-{slug}",
        "title": title,
        "text_type": text_type,
        "paragraphs": paragraphs,
        "attribution": "Original NextScholar passage.",
        "content_sha256": "",
        "status": "draft",
        "provenance": provenance(),
    }
    if reading:
        payload["further_reading"] = {
            "title": reading["title"],
            "source": reading["source"],
            **({"url": reading["url"]} if reading.get("url") else {}),
            "note": reading["note"],
        }
    payload["content_sha256"] = passage_hash(payload)
    return payload


def passage_ref(passage: dict) -> dict:
    return {
        "stable_key": passage["stable_key"],
        "revision": passage["revision"],
        "content_sha256": passage["content_sha256"],
    }


def base_question(
    key: str,
    bank: str,
    outcome: str,
    title: str,
    difficulty: int,
    question_type: str,
    pool: str,
    feedback: str,
    instructions: str,
    parts: list[dict],
    passage: dict | None = None,
) -> dict:
    return {
        "schema_version": "1.0.0",
        "revision": 1,
        "stable_key": key,
        "bank_key": bank,
        "curriculum_version": "asean_scholarship_english_v1_draft",
        "audience_band": "secondary_school",
        "outcome_code": outcome,
        "title": title,
        "difficulty": difficulty,
        "question_type": question_type,
        "exposure_pool": pool,
        "feedback_timing": feedback,
        "status": "draft",
        "passage_ref": passage_ref(passage) if passage else None,
        "instructions": instructions,
        "parts": parts,
        "provenance": provenance(),
    }


def article(label: str) -> str:
    return "an" if label[0] in "aeio-" else "a"


def number_gaps(paragraphs: list[str]) -> tuple[list[str], list[str]]:
    """Replace [[answer]] markers with {{n}} and return the answers in passage order."""

    answers: list[str] = []

    def replace(match: re.Match) -> str:
        answers.append(match.group(1))
        return "{{" + str(len(answers)) + "}}"

    return [GAP.sub(replace, paragraph) for paragraph in paragraphs], answers


def filled_text(paragraphs: list[str]) -> str:
    """The passage with every gap filled by its first answer, for word counts and checks."""

    return " ".join(GAP.sub(lambda m: m.group(1).split("|")[0], p) for p in paragraphs)


# --- Banked cloze -------------------------------------------------------------------------

PAST_LABELS = {"past-tense verb", "past participle"}


def verb_label(word: str, pos: str, need: str = "") -> str:
    """Split the authored label "verb" into base or present-tense forms."""

    if pos != "verb":
        return pos
    if need:
        return "present-tense verb" if "present-tense" in need else "base verb"
    third_person = word.endswith("s") and not word.endswith("ss")
    return "present-tense verb" if third_person else "base verb"


def form_group(word: str, label: str) -> str:
    """Words in one group look alike, so their rationale compares meaning, not word class."""

    if label in PAST_LABELS or (label == "adjective" and word.endswith("ed")):
        return "past"
    if label in {"base verb", "present-tense verb"}:
        third_person = label == "present-tense verb" and word.endswith("s")
        return "third-person" if third_person and not word.endswith("ss") else "plain"
    return label


def build_banked(spec: dict) -> tuple[dict, dict]:
    paragraphs, answers = number_gaps(spec["paragraphs"])
    gaps = spec["gaps"]
    if sorted(answers) != sorted(gaps) or len(set(answers)) != len(answers):
        raise ValueError(f"{spec['key']}: gap markers and gap data differ")
    words = {word: (verb_label(word, data[0], data[2]), data[1]) for word, data in gaps.items()}
    words.update(
        {word: (verb_label(word, pos), gloss) for word, (pos, gloss) in spec["extras"].items()}
    )
    bank = sorted(words, key=str.casefold)
    options = [{"key": LETTERS[i], "text": word} for i, word in enumerate(bank)]
    key_of = {word: LETTERS[i] for i, word in enumerate(bank)}
    passage = make_passage(
        spec["slug"], spec["title"], spec["text_type"], paragraphs, spec.get("reading")
    )
    parts = []
    for number, answer in enumerate(answers, 1):
        _pos, _gloss, need, why, hint, *extra = gaps[answer]
        overrides = extra[0] if extra else {}
        pos = words[answer][0]
        rationales = {}
        for word in bank:
            other_pos, other_gloss = words[word]
            if word == answer:
                text = why
            elif word in overrides:
                text = overrides[word]
            elif other_pos == pos or form_group(word, other_pos) == form_group(answer, pos):
                text = f"“{word}” means {other_gloss}, but gap {number} needs {need}."
            else:
                text = (
                    f"“{word}” is {article(other_pos)} {other_pos}, but gap {number} needs "
                    f"{article(pos)} {pos}."
                )
            rationales[key_of[word]] = text
        parts.append(
            {
                "position": number,
                "prompt": f"Gap {number}: choose the word that best completes the text.",
                "response": {
                    "type": "single_choice",
                    "options": options,
                    "correct_key": key_of[answer],
                    "choice_rationales": rationales,
                },
                "hint": hint,
                "correct_explanation": why,
            }
        )
    unused = len(bank) - len(answers)
    question = base_question(
        spec["key"],
        "english-eb-v1",
        spec["outcome"],
        spec["title"],
        spec["difficulty"],
        "banked_cloze",
        "independent_practice",
        "after_group",
        "Read the whole text first. Choose one word for each gap. Each word can be used once, "
        f"and {unused} words will not be used.",
        parts,
        passage,
    )
    return question, passage


# --- Open cloze ---------------------------------------------------------------------------

OPEN_INSTRUCTIONS = {
    "EO4.1": "Read the complete passage first. Enter exactly one word in each gap. Complete all "
    "eight gaps before checking the passage.",
    "EO4.2": "Read the complete passage first. Change the word in capitals so that it fits the "
    "gap. Enter exactly one word in each gap, then check the passage as one group.",
    "EO4.3": "Read the complete passage first. Enter exactly one word in each gap to complete a "
    "natural word partnership or fixed expression. Check all eight gaps before submitting.",
    "EO4.4": "Read the complete passage first. Enter exactly one word in each gap. Use the "
    "sentences before and after each gap to follow who, what and when.",
    "EO4.5": "Set eight minutes. Read the complete passage, fill the gaps you are sure of on the "
    "first pass, return to the others on the second pass, then read the whole passage again. "
    "Enter exactly one word in each gap.",
}


def build_open(spec: dict) -> tuple[dict, dict]:
    paragraphs, markers = number_gaps(spec["paragraphs"])
    if len(markers) != len(spec["gaps"]):
        raise ValueError(f"{spec['key']}: {len(markers)} markers, {len(spec['gaps'])} gap notes")
    passage = make_passage(
        spec["slug"], spec["title"], spec["text_type"], paragraphs, spec.get("reading")
    )
    parts = []
    for number, (marker, (hint, why)) in enumerate(zip(markers, spec["gaps"], strict=True), 1):
        answer_text, _, base = marker.partition("::")
        answers = answer_text.split("|")
        prompt = (
            f"Gap {number} ({base}): write the correct form of the word."
            if base
            else f"Gap {number}: write one word."
        )
        parts.append(
            {
                "position": number,
                "prompt": prompt,
                "response": {
                    "type": "short_text",
                    "canonical_answer": answers[0],
                    "accepted_alternatives": answers[1:],
                    "normalisation": {
                        "unicode_form": "NFKC",
                        "collapse_whitespace": True,
                        "case_sensitive": False,
                        "strip_terminal_punctuation": True,
                    },
                    "rationale": why,
                },
                "hint": hint,
                "correct_explanation": why,
            }
        )
    question = base_question(
        spec["key"],
        "english-eo-v1",
        spec["outcome"],
        spec["title"],
        spec["difficulty"],
        "open_cloze",
        "independent_practice",
        "after_group",
        OPEN_INSTRUCTIONS[spec["outcome"]],
        parts,
        passage,
    )
    return question, passage


def open_filled_text(paragraphs: list[str]) -> str:
    return " ".join(
        GAP.sub(lambda m: m.group(1).partition("::")[0].split("|")[0], p) for p in paragraphs
    )


# --- Single-sentence choice items (eg, ev) ------------------------------------------------


def build_choice(
    key: str,
    bank: str,
    outcome: str,
    item: dict,
    *,
    position: int,
    pool: str,
    difficulty: int,
    instructions: str,
    question_type: str,
) -> dict:
    """item: title, prompt, answer (text, why), wrong [(text, why)...], hint, explain.

    The correct option goes to letter `position` (0-3) so keys stay balanced across a bank.
    """

    wrong = list(item["wrong"])
    entries = wrong[:position] + [item["answer"]] + wrong[position:]
    options = [{"key": LETTERS[i], "text": text} for i, (text, _) in enumerate(entries)]
    rationales = {LETTERS[i]: why for i, (_, why) in enumerate(entries)}
    part = {
        "position": 1,
        "prompt": item["prompt"],
        "response": {
            "type": "single_choice",
            "options": options,
            "correct_key": LETTERS[position],
            "choice_rationales": rationales,
        },
        "hint": item["hint"],
        "correct_explanation": item["explain"],
    }
    return base_question(
        key,
        bank,
        outcome,
        item["title"],
        difficulty,
        question_type,
        pool,
        "after_item",
        item.get("instructions", instructions),
        [part],
    )


def batch(batch_id: str, bank: str, module: str, keys: list[str]) -> dict:
    return {
        "schema_version": "1.0.0",
        "batch_id": batch_id,
        "bank_key": bank,
        "module_code": module,
        "status": "ready_for_review",
        "expected_question_count": len(keys),
        "question_keys": keys,
        "review": {"english": "pending", "editorial": "pending"},
    }
