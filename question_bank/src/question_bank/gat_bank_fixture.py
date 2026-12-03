"""A small, clearly synthetic bank for tests and disposable databases. Never learner content."""

from __future__ import annotations

import hashlib

from .gat_bank import GatBank, GatBankSource

SYNTHETIC_AUTHOR = "Synthetic test fixture"
_TYPES = (("gat-type-shapes", "Shape patterns"), ("gat-type-numbers", "Number patterns"))


def _svg(label: str, size: int) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">'
        f'<rect width="{size}" height="{size}" fill="#ffffff" stroke="#111111"/>'
        f'<text x="{size // 2}" y="{size // 2}" text-anchor="middle" font-size="14">{label}</text>'
        "</svg>\n"
    )


def synthetic_bank(
    *,
    sets: int = 2,
    questions_per_set: int = 2,
    practice_per_type: int = 2,
    duration_seconds: int = 600,
    choices: int = 5,
    status: str = "draft",
) -> GatBankSource:
    """Shape questions use pictures throughout; number questions are text only."""

    assets: dict[tuple[str, str], str] = {}
    questions: list[dict] = []
    letters = "ABCDEFGH"[:choices]

    def question(key: str, pool: str, number: int) -> dict:
        picture_type = number % 2 == 0
        type_key = _TYPES[0 if picture_type else 1][0]
        correct = letters[number % choices]

        def asset(name: str, label: str, size: int) -> dict:
            source = _svg(label, size)
            assets[(key, name)] = source
            return {"asset_key": name, "sha256": hashlib.sha256(source.encode()).hexdigest()}

        return {
            "stable_key": key,
            "revision": 1,
            "status": status,
            "pool": pool,
            "type_key": type_key,
            "difficulty": 1 + number % 5,
            "prompt": f"Synthetic question {key}. Choose one.",
            "picture": {
                **asset("puzzle", key[-12:], 160),
                "alt_text": f"A synthetic test picture labelled {key}.",
            }
            if picture_type
            else None,
            "choices": [
                {
                    "key": letter,
                    "text": f"Synthetic tile {letter} of {key}",
                    "picture": asset(f"choice-{letter.lower()}", f"{key[-9:]}{letter}", 80)
                    if picture_type
                    else None,
                }
                for letter in letters
            ],
            "correct_choice": correct,
            "explanation": f"Private synthetic explanation for {key}.",
            "marks": 1,
            "provenance": {
                "author": SYNTHETIC_AUTHOR,
                "rights": "original",
                "source_reference": "Synthetic tests",
            },
        }

    bank_sets: list[dict] = []

    def add_set(key: str, pool: str, count: int, **timing) -> None:
        items = []
        for number in range(count):
            question_key = f"{key}-q{number + 1}"
            questions.append(question(question_key, pool, number))
            items.append({"question_key": question_key, "question_revision": 1})
        bank_sets.append(
            {
                "stable_key": key,
                "revision": 1,
                "status": status,
                "pool": pool,
                "title": f"Synthetic {pool} {key[-1].upper()}",
                "instructions": "Synthetic questions for software tests.",
                "items": items,
                **timing,
            }
        )

    for number in range(1, sets + 1):
        add_set(
            f"gat-synthetic-set-{number}",
            "test",
            questions_per_set,
            rotation=number,
            duration_seconds=duration_seconds,
        )
    if practice_per_type:
        add_set("gat-synthetic-practice-1", "practice", practice_per_type * len(_TYPES))
    return GatBankSource(
        GatBank.model_validate(
            {
                "types": [{"key": key, "name": name} for key, name in _TYPES],
                "sets": bank_sets,
                "questions": questions,
            }
        ),
        assets,
    )
