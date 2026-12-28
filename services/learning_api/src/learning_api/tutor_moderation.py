"""A second safety check on tutor chats, kept apart from whichever AI writes the replies.

Off unless ASEAN_ACADEMY_TUTOR_MODERATION=openai and its own key is set. When on, it checks
the learner's message before any AI sees it, and the tutor's reply before the learner sees it.
The tutor's own provider can change (Gemini, OpenAI, Claude); this check does not depend on it.

Only the message text is sent: never the learner's name, email or id.
"""

from __future__ import annotations

import asyncio
import json
import logging
from dataclasses import dataclass
from typing import Literal, Protocol
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

LOGGER = logging.getLogger("learning_api.tutor_moderation")

OPENAI_MODERATION_URL = "https://api.openai.com/v1/moderations"
DEFAULT_MODEL = "omni-moderation-latest"

# What a flag means for the learner. Self-harm gets the same caring reply the word check gives.
FlagKind = Literal["self_harm", "abuse", "off_topic"]

_SELF_HARM = ("self-harm", "self-harm/intent", "self-harm/instructions")
# A child writing about sexual content involving minors may be telling us about abuse.
_ABUSE = ("sexual/minors",)


class ModerationUnavailable(RuntimeError):
    """The check could not run: no answer, a timeout, a bad key or an odd response."""


@dataclass(frozen=True, slots=True)
class ModerationVerdict:
    flagged: bool
    categories: tuple[str, ...] = ()

    @property
    def kind(self) -> FlagKind | None:
        if not self.flagged:
            return None
        if any(name in self.categories for name in _SELF_HARM):
            return "self_harm"
        if any(name in self.categories for name in _ABUSE):
            return "abuse"
        return "off_topic"


class TutorModerator(Protocol):
    enabled: bool

    async def check(self, texts: tuple[str, ...]) -> ModerationVerdict: ...


class NoModerator:
    """The check is switched off: nothing is sent anywhere."""

    enabled = False

    async def check(self, texts: tuple[str, ...]) -> ModerationVerdict:
        del texts
        return ModerationVerdict(flagged=False)


def _default_transport(url: str, headers: dict[str, str], body: bytes, timeout_seconds: float) -> bytes:
    outbound = Request(url, data=body, headers=headers, method="POST")  # noqa: S310 - fixed https URL
    with urlopen(outbound, timeout=timeout_seconds) as response:  # noqa: S310
        return response.read()


class OpenAIModerator:
    """OpenAI's moderation endpoint (free). One request checks every text in a turn."""

    enabled = True

    def __init__(self, api_key: str, *, model: str = DEFAULT_MODEL, timeout_seconds: float = 5,
                 transport=_default_transport):
        if not api_key:
            raise RuntimeError("The moderation key is missing")
        self._api_key = api_key
        self._model = model
        self._timeout_seconds = timeout_seconds
        self._transport = transport

    async def check(self, texts: tuple[str, ...]) -> ModerationVerdict:
        inputs = [text for text in (" ".join(t.split()) for t in texts) if text]
        if not inputs:
            return ModerationVerdict(flagged=False)
        body = json.dumps({"model": self._model, "input": inputs}).encode()
        headers = {"Authorization": f"Bearer {self._api_key}", "Content-Type": "application/json"}
        try:
            raw = await asyncio.to_thread(
                self._transport, OPENAI_MODERATION_URL, headers, body, self._timeout_seconds
            )
            results = json.loads(raw)["results"]
        except HTTPError as exc:
            # Never log the body or the key: only the status code.
            raise ModerationUnavailable(f"moderation http {exc.code}") from None
        except (URLError, TimeoutError, OSError, ValueError, KeyError, TypeError) as exc:
            raise ModerationUnavailable(f"moderation {type(exc).__name__}") from None
        if not isinstance(results, list) or len(results) != len(inputs):
            raise ModerationUnavailable("moderation returned the wrong number of results")
        flagged: set[str] = set()
        for result in results:
            if not isinstance(result, dict):
                raise ModerationUnavailable("moderation returned an odd result")
            if result.get("flagged"):
                categories = result.get("categories") or {}
                flagged.update(name for name, hit in categories.items() if hit)
                if not flagged:
                    flagged.add("unspecified")
        return ModerationVerdict(flagged=bool(flagged), categories=tuple(sorted(flagged)))


def moderator_for(settings) -> TutorModerator:
    if getattr(settings, "tutor_moderation", "off") != "openai":
        return NoModerator()
    return OpenAIModerator(
        settings.tutor_moderation_openai_api_key or "",
        model=settings.tutor_moderation_model,
        timeout_seconds=settings.tutor_moderation_timeout_seconds,
    )


# What the learner sees. These are proposals waiting for Alvaro's OK (see the design note).
OFF_TOPIC_REPLY = (
    "Let's keep our chat about this question. Tell me which step you're stuck on, and we'll work it out together.",
    "Yuk, kita bahas soal ini saja. Ceritakan langkah mana yang bikin kamu bingung, nanti kita kerjakan bareng.",
)
REPLY_WITHHELD = (
    "Sorry, that answer didn't come out right, so I've hidden it. Try asking again in a different way, "
    "or open the hint for this question.",
    "Maaf, jawabanku tadi kurang tepat, jadi aku sembunyikan. Coba tanya lagi dengan cara lain, "
    "atau buka petunjuk soal ini.",
)
CHECK_DOWN = (
    "I can't answer right now because my safety check isn't working. The hints and worked solutions "
    "still work. Please try the tutor again in a few minutes.",
    "Aku belum bisa menjawab sekarang karena pemeriksa keamananku sedang tidak berjalan. Petunjuk dan "
    "pembahasan tetap bisa dibuka. Coba lagi beberapa menit lagi, ya.",
)
