"""Optional grammar and spelling hints from a self-hosted LanguageTool server.

Off unless ``ASEAN_ACADEMY_ESSAY_LANGUAGETOOL_URL`` is set. Never point it at the public
languagetool.org server: essays are children's writing and must stay on our own machines.

LanguageTool has no Indonesian rules (its language list has no ``id``), so this is used for
English essays only. The hints go to the AI marker as a short, clearly labelled list it may
use or ignore; the marker still writes all feedback. If the server is slow or down, the
essay is marked without hints.

The checker runs on the already redacted essay, so it never sees a child's details either.
"""

from __future__ import annotations

import json
from collections.abc import Callable
from dataclasses import dataclass
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from .essay_privacy import TAG_PATTERN

MAX_HINTS = 12


@dataclass(frozen=True, slots=True)
class GrammarHint:
    quote: str
    message: str
    suggestion: str | None
    rule_id: str


GrammarChecker = Callable[[str], list[GrammarHint]]


def _keep(text: str, offset: int, length: int, rule_id: str, tags: list[tuple[int, int]]) -> bool:
    end = offset + length
    if length <= 0 or offset < 0 or end > len(text):
        return False
    if any(offset < tag_end and tag_start < end for tag_start, tag_end in tags):
        return False
    word = text[offset:end]
    # Spelling rules flag every Indonesian name and place ("Wayan", "Ubud") as an error.
    if "MORFOLOGIK" in rule_id or "SPELL" in rule_id:
        if word[:1].isupper() or word.isupper():
            return False
    return True


def parse_matches(text: str, payload: dict) -> list[GrammarHint]:
    tags = [(m.start(), m.end()) for m in TAG_PATTERN.finditer(text)]
    hints: list[GrammarHint] = []
    for match in payload.get("matches") or []:
        try:
            offset, length = int(match["offset"]), int(match["length"])
            rule_id = str(match.get("rule", {}).get("id", ""))
            message = str(match.get("message", "")).strip()
        except (KeyError, TypeError, ValueError):
            continue
        if not message or not _keep(text, offset, length, rule_id, tags):
            continue
        replacements = match.get("replacements") or []
        suggestion = (
            str(replacements[0].get("value"))
            if replacements and isinstance(replacements[0], dict)
            else None
        )
        hints.append(
            GrammarHint(text[offset : offset + length], message[:200], suggestion, rule_id)
        )
        if len(hints) >= MAX_HINTS:
            break
    return hints


def languagetool_client(
    url: str, *, language: str = "en-GB", timeout: float = 5.0
) -> GrammarChecker:
    """Client for a self-hosted LanguageTool server (``POST /v2/check``)."""

    endpoint = url.rstrip("/") + "/v2/check"

    def check(text: str) -> list[GrammarHint]:
        body = urlencode({"text": text, "language": language}).encode()
        request = Request(
            endpoint,
            data=body,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        with urlopen(request, timeout=timeout) as response:  # noqa: S310 - operator-set URL
            payload = json.loads(response.read())
        return parse_matches(text, payload if isinstance(payload, dict) else {})

    return check


def hints_data(hints: list[GrammarHint]) -> list[dict[str, str]]:
    """Hints as plain data. They quote the essay, so they travel with the untrusted essay."""

    return [
        {
            "quote": h.quote,
            "message": h.message,
            **({"suggestion": h.suggestion} if h.suggestion else {}),
        }
        for h in hints
    ]
