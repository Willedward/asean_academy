"""Server-side rules for a learner's own presentation preferences.

Nothing here is trusted from the browser. The hornbill name is the only free text and
stays private to the learner. League nicknames and avatars are keys into the safe lists
below, never free text.
"""

from __future__ import annotations

import re
from datetime import date

HORNBILL_NAME_MAX_LENGTH = 24
_HORNBILL_NAME = re.compile(r"^[A-Za-z]+(?: [A-Za-z]+)*$")
LOOKS = ("explorer", "focus")
TEST_MONTH_UNSURE = "unsure"
_TEST_MONTH = re.compile(r"^(\d{4})-(0[1-9]|1[0-2])$")
# A selection test more than three years away is a typing mistake, not a plan.
TEST_MONTH_HORIZON_MONTHS = 36

# Starter screen for a name a child types. It is deliberately short and literal: the
# name is never shown to another learner, so the aim is to stop obvious abuse, not to
# moderate a public space. PENDING REVIEW: the safeguarding owner should approve and
# extend this list (human checklist step 4) before external learners are invited.
# Matched anywhere in the name once spaces are removed.
_BLOCKED_ANYWHERE = (
    "fuck",
    "shit",
    "bitch",
    "cunt",
    "nigger",
    "nigga",
    "faggot",
    "whore",
    "slut",
    "rape",
    "porn",
    "penis",
    "vagina",
    "bangsat",
    "bajingan",
    "kontol",
    "memek",
    "ngentot",
    "pepek",
    "jancok",
    "jancuk",
    "goblok",
    "pelacur",
    "lonte",
)
# Matched as whole words only: these are harmless inside longer words and names.
_BLOCKED_WORDS = (
    "ass",
    "sex",
    "sexy",
    "dick",
    "cock",
    "cum",
    "tit",
    "tits",
    "fag",
    "hell",
    "damn",
    "kill",
    "die",
    "nazi",
    "hitler",
    "anjing",
    "babi",
    "tolol",
    "bego",
    "tai",
    "asu",
    "bodoh",
    "idiot",
    "stupid",
)

# League nicknames and avatars. Copied from the Living Islands prototype
# (apps/web/src/living-islands/screens/league/league-rules.ts: ADJ, ANIMAL, AVATARS,
# AVATAR_COLOUR). PENDING APPROVAL: William has not approved these lists (decision P4 and
# human checklist step 6). Until then the stored choice is not shown to anyone else: the
# public league alias stays "Hornbill <hex>".
NICKNAME_ADJECTIVES = (
    "Swift",
    "Brave",
    "Calm",
    "Bright",
    "Kind",
    "Clever",
    "Steady",
    "Happy",
    "Lucky",
    "Sunny",
    "Quiet",
    "Bold",
    "Gentle",
    "Keen",
)
NICKNAME_ANIMALS = (
    "Hornbill",
    "Turtle",
    "Dolphin",
    "Kingfisher",
    "Gecko",
    "Otter",
    "Heron",
    "Manta",
    "Tarsier",
    "Pangolin",
    "Egret",
    "Seahorse",
)
NICKNAME_NUMBER_MIN = 10
NICKNAME_NUMBER_MAX = 99
_NICKNAME_KEY = re.compile(r"^([a-z]+)-([a-z]+)-(\d{2})$")
# (key, picture name, colour name)
AVATARS = (
    ("bird", "Bird", "Orange"),
    ("fish", "Fish", "Sea green"),
    ("turtle", "Turtle", "Mint"),
    ("rabbit", "Rabbit", "Peach"),
    ("squirrel", "Squirrel", "Sand"),
    ("cat", "Cat", "Sky blue"),
    ("snail", "Snail", "Lilac"),
    ("shell", "Shell", "Cream"),
)
_AVATAR_KEYS = frozenset(key for key, _, _ in AVATARS)
_ADJECTIVES_BY_KEY = {word.lower(): word for word in NICKNAME_ADJECTIVES}
_ANIMALS_BY_KEY = {word.lower(): word for word in NICKNAME_ANIMALS}

PREFERENCE_FIELDS = (
    "hornbill_name",
    "look",
    "focus_outfits",
    "test_month",
    "league_nickname_key",
    "avatar_key",
    "study_days",
    "study_mix",
)


class PreferenceError(ValueError):
    """A preference value the server refuses, safe to show to the learner."""

    def __init__(self, code: str, message: str, status: int = 422):
        super().__init__(message)
        self.code = code
        self.status = status


def normalise_hornbill_name(value: str) -> str:
    """Trim the name, collapse inner spaces and check it against the rules."""

    if not isinstance(value, str):
        raise PreferenceError("hornbill_name_invalid", "Use letters and spaces only.")
    name = " ".join(value.split())
    if (
        not name
        or len(name) > HORNBILL_NAME_MAX_LENGTH
        or not _HORNBILL_NAME.fullmatch(name)
    ):
        raise PreferenceError(
            "hornbill_name_invalid",
            f"Use 1 to {HORNBILL_NAME_MAX_LENGTH} letters and spaces only.",
        )
    lowered = name.lower()
    joined = lowered.replace(" ", "")
    if any(term in joined for term in _BLOCKED_ANYWHERE) or any(
        word in _BLOCKED_WORDS for word in lowered.split(" ")
    ):
        raise PreferenceError(
            "hornbill_name_not_allowed", "Choose a different name for your hornbill."
        )
    return name


def validate_look(value: str) -> str:
    if value not in LOOKS:
        raise PreferenceError("look_invalid", "Choose the Explorer or the Focus look.")
    return value


def validate_test_month(value: str, today: date) -> str:
    """Accept "unsure" or a YYYY-MM month from this month to three years ahead.

    `today` is the server's local date for the learner, never a browser date.
    """

    if value == TEST_MONTH_UNSURE:
        return value
    match = _TEST_MONTH.fullmatch(value) if isinstance(value, str) else None
    if match is None:
        raise PreferenceError("test_month_invalid", 'Use a month as YYYY-MM, or "unsure".')
    months_ahead = (int(match.group(1)) - today.year) * 12 + int(match.group(2)) - today.month
    if not 0 <= months_ahead <= TEST_MONTH_HORIZON_MONTHS:
        raise PreferenceError(
            "test_month_out_of_range",
            "Choose a test month from this month to three years ahead.",
        )
    return value


def nickname_for_key(key: str | None) -> str | None:
    """The display text for a safe nickname key ("swift-hornbill-27"), or None if it is not one."""

    match = _NICKNAME_KEY.fullmatch(key) if isinstance(key, str) else None
    if match is None:
        return None
    adjective = _ADJECTIVES_BY_KEY.get(match.group(1))
    animal = _ANIMALS_BY_KEY.get(match.group(2))
    number = int(match.group(3))
    if adjective is None or animal is None or not (
        NICKNAME_NUMBER_MIN <= number <= NICKNAME_NUMBER_MAX
    ):
        return None
    return f"{adjective} {animal} {number}"


def validate_nickname_key(value: str) -> str:
    if nickname_for_key(value) is None:
        raise PreferenceError(
            "league_nickname_not_allowed", "Choose a nickname from the list."
        )
    return value


def validate_avatar_key(value: str) -> str:
    if value not in _AVATAR_KEYS:
        raise PreferenceError("avatar_not_allowed", "Choose an avatar from the list.")
    return value


STUDY_MIXES = ("balanced", "maths", "english")
MIN_STUDY_DAYS = 3


def validate_study_days(value) -> str:
    """Seven true/false values, Monday first, stored as "1111100". The plan needs 3 days or more."""
    if not isinstance(value, list) or len(value) != 7 or any(type(day) is not bool for day in value):
        raise PreferenceError("study_days_invalid", "Send seven true or false values, Monday first.")
    if sum(value) < MIN_STUDY_DAYS:
        raise PreferenceError("study_days_too_few", f"Choose at least {MIN_STUDY_DAYS} study days.")
    return "".join("1" if day else "0" for day in value)


def validate_changes(changes: dict, today: date) -> dict:
    """Validate a partial update. A value of None clears the field back to its default."""

    unknown = set(changes) - set(PREFERENCE_FIELDS)
    if unknown:
        raise PreferenceError("preferences_invalid", "Unknown preference field.")
    if not changes:
        raise PreferenceError("preferences_empty", "Send at least one preference to change.")
    cleaned: dict = {}
    for field, value in changes.items():
        if value is None:
            cleaned[field] = None
        elif field == "hornbill_name":
            cleaned[field] = normalise_hornbill_name(value)
        elif field == "look":
            cleaned[field] = validate_look(value)
        elif field == "focus_outfits":
            if type(value) is not bool:
                raise PreferenceError("focus_outfits_invalid", "Use true or false.")
            cleaned[field] = value
        elif field == "test_month":
            cleaned[field] = validate_test_month(value, today)
        elif field == "league_nickname_key":
            cleaned[field] = validate_nickname_key(value)
        elif field == "study_days":
            cleaned[field] = validate_study_days(value)
        elif field == "study_mix":
            if value not in STUDY_MIXES:
                raise PreferenceError("study_mix_invalid", "Choose balanced, maths or english.")
            cleaned[field] = value
        else:
            cleaned[field] = validate_avatar_key(value)
    return cleaned


def preferences_payload(row: dict | None) -> dict:
    """The API shape for a stored row, or the defaults when the learner has saved nothing."""

    row = row or {}
    nickname_key = row.get("league_nickname_key")
    return {
        "hornbill_name": row.get("hornbill_name"),
        "look": row.get("look"),
        "focus_outfits": row.get("focus_outfits"),
        "test_month": row.get("test_month"),
        "league_nickname_key": nickname_key,
        "league_nickname": nickname_for_key(nickname_key),
        "avatar_key": row.get("avatar_key"),
        "study_days": [day == "1" for day in row["study_days"]] if row.get("study_days") else None,
        "study_mix": row.get("study_mix"),
        "updated_at": row.get("updated_at"),
    }


def safe_names_payload() -> dict:
    """The safe lists the pickers are built from."""

    return {
        "approval_status": "pending_review",
        "nickname": {
            "key_format": "{adjective}-{animal}-{number}",
            "adjectives": [
                {"key": word.lower(), "label": word} for word in NICKNAME_ADJECTIVES
            ],
            "animals": [{"key": word.lower(), "label": word} for word in NICKNAME_ANIMALS],
            "number_min": NICKNAME_NUMBER_MIN,
            "number_max": NICKNAME_NUMBER_MAX,
        },
        "avatars": [
            {"key": key, "label": label, "colour_name": colour}
            for key, label, colour in AVATARS
        ],
    }
