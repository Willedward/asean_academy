"""Keeping tutor chats on their lesson: the free pre-check, the server's fixed replies, and strikes.

Plans: docs/plan/platform/LESSON_CHATBOT_PLAN_2026_12.md (sections 3 and 4) and
docs/plan/platform/TUTOR_SCOPE_AND_LIMITS_PLAN_2026_12.md (sections 3 and 4).

- Layer 1, ``precheck``: obvious cases answered without calling an AI. Narrow on purpose: words such as
  speed, rate, area, volume, distance, time, money, percent and probability are maths in our syllabus, so a
  message that has any maths in it always goes on to the model.
- Layer 2: the model labels every message with a ``TutorScope``. For other_lesson, other_maths and not_maths
  the server throws the model's words away and shows ``scope_reply`` instead.
- Layer 3: strikes. ``CHAT_OFF_TOPIC_LIMIT`` off-topic messages in one chat close it for the day;
  ``DAILY_OFF_TOPIC_LIMIT`` in a day pause the tutor for that learner. A day is a UTC day, like the
  tutor's daily allowance.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Literal

from .tutor_contracts import TutorOffTopicState, TutorScope

OFF_TOPIC_SCOPES: frozenset[str] = frozenset({"other_lesson", "other_maths", "not_maths"})
CHAT_OFF_TOPIC_LIMIT = 3
DAILY_OFF_TOPIC_LIMIT = 10
FIXED_SCOPE_MODEL_NAME = "nextscholar-fixed-scope-reply-v1"

Language = Literal["en", "id"]
PrecheckKind = Literal["other_subject", "worksheet", "duplicate", "nonsense"]


@dataclass(frozen=True, slots=True)
class PrecheckResult:
    kind: PrecheckKind
    # The label stored with the reply. None for duplicates and nonsense: they are refused, but they are
    # not off topic, so they are no strike (a confused learner may type "?" or send the same words twice).
    scope: TutorScope | None


# Another school subject, a game or coding, in English and Indonesian.
_OTHER_SUBJECT = re.compile(
    r"\b(?:chemistry|chemical|chemicals|biology|physics|history|geography|economics|sociology"
    r"|literature|essay|essays|poem|poems|poetry|novel|photosynthesis|periodic table|atoms?|molecules?"
    r"|coding|programming|python|javascript|html|minecraft|roblox|fortnite|video ?games?|games?"
    r"|fisika|kimia|biologi|sejarah|geografi|ekonomi|sosiologi|esai|karangan|puisi|cerpen|novel"
    r"|fotosintesis|tabel periodik|pemrograman|koding|ngoding|gim|mabar)\b",
    re.IGNORECASE,
)
# Anything that may be maths. Present => the model decides, never the pre-check.
_MATHS_SIGNAL = re.compile(
    r"[0-9=+×÷^%√π]"
    r"|\b(?:math|maths|mathematics|matematika|mtk|ratio|ratios|rasio|perbandingan|fraction|fractions|pecahan"
    r"|percent|percentage|persen|equation|equations|persamaan|algebra|aljabar|angle|angles|sudut|area|luas"
    r"|volume|perimeter|keliling|speed|kecepatan|rate|rates|laju|distance|jarak|time|waktu|money|uang"
    r"|harga|price|cost|profit|untung|probability|peluang|chance|number|numbers|bilangan|angka|graph|grafik"
    r"|triangle|segitiga|circle|lingkaran|average|rata-rata|mean|median|mode|factor|factors|faktor"
    r"|multiple|multiples|kelipatan|prime|prima|solve|hitung|calculate|formula|rumus|simplify|sederhanakan"
    r"|decimal|desimal|integer|bulat|square|kuadrat|root|akar|gradient|gradien|scale|skala|unit|satuan"
    r"|statistics|statistika|data|chart|diagram|measure|ukur)\b",
    re.IGNORECASE,
)
# "1) ...", "2. ...", "Question 3", "Soal 4": numbered items at the start of a line or after a space.
_NUMBERED_ITEM = re.compile(
    r"(?:^|\s)(?:\(?(\d{1,2})[.)](?=\s)|(?:question|soal|no\.?|nomor)\s*(\d{1,2})\b)", re.IGNORECASE
)
_QUESTION_CUE = re.compile(
    r"\?|\b(?:find|solve|calculate|work out|show that|express|simplify|evaluate|explain|write|what|how"
    r"|tentukan|hitunglah|hitung|carilah|cari|selesaikan|sederhanakan|jelaskan|berapa|apa|bagaimana)\b",
    re.IGNORECASE,
)
_ID_WORDS = frozenset(
    "aku saya gue gw bisa tolong apa bagaimana gimana kenapa mengapa jelaskan jelasin dong nggak ngga gak "
    "tidak enggak yang ini itu dan untuk dengan soal pelajaran tugas pr kak tentang cara contoh lagi belum "
    "paham ngerti mau ingin bantu kerjain kerjakan buat bikin sama lain".split()
)


def detect_language(message: str) -> Language:
    """Indonesian when the message reads like Indonesian; English otherwise. Simple on purpose."""
    words = re.findall(r"[a-z]+", message.casefold())
    hits = {word for word in words if word in _ID_WORDS}
    return "id" if len(hits) >= 2 or (hits and len(words) <= 4) else "en"


def _normalized(message: str) -> str:
    return " ".join(message.casefold().split())


def _is_nonsense(text: str) -> bool:
    if not re.search(r"\w", text):
        return True  # only punctuation, symbols or emoji
    letters = re.sub(r"[^a-z]", "", text.casefold())
    if re.fullmatch(r"(.)\1{5,}", re.sub(r"\s", "", text.casefold())):
        return True  # "aaaaaaa"
    # one long keyboard mash with no vowels, such as "sdfghjkl"
    return " " not in text.strip() and len(letters) >= 6 and not re.search(r"[aeiouy0-9]", text.casefold())


def _is_worksheet(text: str) -> bool:
    markers = list(_NUMBERED_ITEM.finditer(text))
    numbers = [int(match.group(1) or match.group(2)) for match in markers]
    if len(set(numbers)) < 3:
        return False
    # Several numbered questions, not one question's numbered working: most items ask something.
    ends = [match.start() for match in markers[1:]] + [len(text)]
    pieces = [text[match.end():end] for match, end in zip(markers, ends, strict=True)]
    return sum(bool(_QUESTION_CUE.search(piece)) for piece in pieces) >= 3


def precheck(message: str, previous_learner_message: str | None) -> PrecheckResult | None:
    """Layer 1: an obvious off-topic or spam message, or None to let the model decide."""
    text = message.strip()
    if not text or _is_nonsense(text):
        return PrecheckResult("nonsense", None)
    if previous_learner_message is not None and _normalized(text) == _normalized(previous_learner_message):
        return PrecheckResult("duplicate", None)
    if _is_worksheet(text):
        return PrecheckResult("worksheet", "other_maths")
    if _OTHER_SUBJECT.search(text) and not _MATHS_SIGNAL.search(text):
        return PrecheckResult("other_subject", "not_maths")
    return None


def _subject(anchor: str, title: str, language: Language) -> str:
    if anchor == "lesson":
        return f'the lesson "{title}"' if language == "en" else f'pelajaran "{title}"'
    return "this question" if language == "en" else "soal ini"


def scope_reply(
    reason: PrecheckKind | TutorScope,
    *,
    anchor: str,
    title: str,
    language: Language,
    suggested_lesson_title: str | None = None,
) -> str:
    """The server's own reply for an off-topic or refused message. The model's words are never shown."""
    place = _subject(anchor, title, language)
    if language == "id":
        ask = f"Bagian mana dari {place} yang ingin kamu pelajari?"
        if reason == "other_lesson" and suggested_lesson_title:
            return f'Itu ada di pelajaran "{suggested_lesson_title}". Buka dari peta kalau sudah siap. {ask}'
        if reason == "duplicate":
            return "Pesan ini sama dengan sebelumnya. Bagian mana yang masih belum jelas? Aku akan coba cara lain."
        if reason == "nonsense":
            return f"Aku belum menangkap maksudmu. {ask}"
        if reason == "worksheet":
            return f"Kirim satu pertanyaan saja, tentang {place}. {ask}"
        if reason in {"not_maths", "other_subject"}:
            return f"Aku hanya bisa membantu {place}. {ask}"
        return f"Itu di luar {place}, jadi aku tidak bisa membantu di sini. {ask}"
    ask = f"Which part of {place} would you like me to explain?"
    if reason == "other_lesson" and suggested_lesson_title:
        return f'That\'s in the lesson "{suggested_lesson_title}". Open it from the map when you\'re ready. {ask}'
    if reason == "duplicate":
        return "That's the same message as before. Tell me which part is still unclear, and I'll try another way."
    if reason == "nonsense":
        return f"I didn't catch that. {ask}"
    if reason == "worksheet":
        return f"Please send one question at a time, about {place}. {ask}"
    if reason in {"not_maths", "other_subject"}:
        return f"I can only help with {place}. {ask}"
    return f"That's outside {place}, so I can't help with it here. {ask}"


def closing_reply(anchor: str, language: Language, *, paused: bool) -> str:
    """Added to the reply that used the last strike."""
    if paused:
        if language == "id":
            return "Tutor AI istirahat dulu sampai besok. Petunjuk, pembahasan, dan pelajaran tetap bisa dipakai."
        return "The AI tutor is taking a break until tomorrow. Hints, worked solutions and lessons still work."
    if language == "id":
        back = "pelajaran" if anchor == "lesson" else "soal ini"
        return f"Yuk kembali ke {back}. Kamu bisa bertanya lagi besok."
    back = "the lesson" if anchor == "lesson" else "this question"
    return f"Let's get back to {back}. You can ask me again tomorrow."


def off_topic_state(chat_off_topic_today: int, learner_off_topic_today: int) -> TutorOffTopicState:
    if learner_off_topic_today >= DAILY_OFF_TOPIC_LIMIT:
        return "paused_off_topic"
    if chat_off_topic_today >= CHAT_OFF_TOPIC_LIMIT:
        return "chat_closed_off_topic"
    return "open"


def strike_error_message(anchor: str, *, paused: bool) -> str:
    if paused:
        return ("The AI tutor is paused until tomorrow after too many messages that weren't about maths "
                "lessons. Hints, worked solutions, lessons and practice still work.")
    if anchor == "lesson":
        return "Let's get back to the lesson. You can ask me again tomorrow. The lesson and practice still work."
    return "Let's get back to this question. You can ask me again tomorrow. Hints and solutions still work."


def suggested_lesson_title(
    suggested_key: str | None, catalogue: tuple[dict, ...], current_lesson_key: str | None
) -> str | None:
    """The title of a real lesson the learner can open, or None. Never trust the model's key."""
    if not suggested_key or suggested_key == current_lesson_key:
        return None
    for item in catalogue:
        if item.get("lesson_key") == suggested_key:
            return item.get("title")
    return None


_SECTION_META = ("stable_key", "position", "type", "title")


def learner_lesson_sections(
    sections: tuple[dict, ...], revealed_recall_keys: frozenset[str] | set[str]
) -> tuple[tuple[dict, ...], tuple[str, ...]]:
    """The lesson as the tutor may read it, and the "Check yourself" answers it must not give away.

    A "Check yourself" part keeps its question; its answer and feedback are sent only once the learner
    has revealed that answer on the page. Repeated metadata is dropped to save tokens.
    """
    visible: list[dict] = []
    locked: list[str] = []
    for section in sections:
        content = section.get("content") if isinstance(section.get("content"), dict) else {}
        body = {key: value for key, value in content.items() if key not in _SECTION_META}
        if section.get("section_type") == "active_recall" and section.get("section_key") not in revealed_recall_keys:
            response = body.pop("response", None) or {}
            body.pop("feedback", None)
            body["answer_hidden"] = True
            for key in ("canonical_answer", "canonical_latex", "canonical_expression"):
                if isinstance(response, dict) and response.get(key):
                    locked.append(str(response[key]))
        visible.append(
            {
                "section_key": section.get("section_key"),
                "section_type": section.get("section_type"),
                "title": section.get("title"),
                "content": body,
            }
        )
    return tuple(visible), tuple(dict.fromkeys(locked))
