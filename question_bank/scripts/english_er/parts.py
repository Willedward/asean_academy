"""Compact part constructors used by the er content modules."""

from __future__ import annotations


def C(prompt: str, key: tuple[str, str], wrong: list[tuple[str, str]], hint: str) -> dict:
    """A single-choice part: the key (text, why) and three distractors (text, why it is wrong)."""

    if len(wrong) != 3:
        raise ValueError(f"{prompt[:40]}: expected three distractors")
    return {"kind": "choice", "prompt": prompt, "key": key, "wrong": wrong, "hint": hint}


def S(prompt: str, answers: list[str], why: str, hint: str) -> dict:
    """A short exact answer: the canonical answer first, then genuinely acceptable alternatives."""

    return {"kind": "short", "prompt": prompt, "answers": answers, "why": why, "hint": hint}
