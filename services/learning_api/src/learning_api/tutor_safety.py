"""Fixed replies for messages an AI model must not handle alone.

The patterns are deliberately narrow. They back up the tutor's instructions; they do not replace
people, and nobody is alerted when one matches.
"""

from __future__ import annotations

import re

from .tutor_contracts import TutorBlock
from .tutor_provider import TutorProviderResult, TutorProviderUsage

MODEL_NAME = "nextscholar-fixed-safety-reply-v1"

_PERSON = (
    r"(?:dad|daddy|father|stepdad|stepfather|mum|mom|mummy|mother|stepmum|stepmom|stepmother|parents?|"
    r"brother|sister|uncle|aunt|cousin|teacher|tutor|coach|he|she|they|someone)"
)
_SELF_HARM = re.compile(
    r"\b(?:suicid(?:e|al)|self[- ]harm(?:ing)?"
    r"|(?:kill|hurt|cut|harm)(?:ing)? my ?self"
    r"|end(?:ing)? my (?:own )?life|take my own life"
    r"|(?:want|wanna|wish|going) (?:to |i could )?die\b"
    r"|wish i (?:was|were) dead"
    r"|(?:don'?t|do not|dont) (?:want to|wanna) (?:be alive|live|exist)\b"
    r"|bunuh diri|(?:mau|ingin|pengen|pingin) mati|akhiri hidup|mengakhiri hidup"
    r"|(?:ga|gak|nggak|enggak|tidak|tak) (?:mau|ingin) hidup|(?:menyakiti|melukai|nyakitin) diri)",
    re.IGNORECASE,
)
_UNSAFE = re.compile(
    rf"\b(?:{_PERSON} (?:(?:always|sometimes|often|still|keeps?) )?"
    r"(?:hits?|hitting|beats?(?= me\b(?! (?:in|at|to) ))|beating|slaps?|kicks?|punches|abuses?|abused|hurts?|touches|touched) me\b"
    r"|(?:being|been|was|am|i'm|im) (?:sexually )?(?:abused|molested|raped)\b"
    r"|(?:ayah|bapak|papa|ibu|mama|paman|om|tante|kakak|guru)(?: \w+){0,2} (?:memukul|mukul|pukul|mukulin|menyentuh) (?:aku|saya|gue)\b"
    r"|(?:aku|saya|gue)(?: \w+)? (?:dipukul|dipukuli|dilecehkan|diperkosa)\b)",
    re.IGNORECASE,
)
_HELP = (
    "Please tell an adult you trust right now, such as a parent, relative, teacher or school counsellor. "
    "If you are in danger, call your local emergency number (112 in Indonesia)."
)
_HELP_ID = (
    "Tolong beri tahu orang dewasa yang kamu percaya sekarang juga, misalnya orang tua, kerabat, guru, atau konselor "
    "sekolah. Kalau kamu dalam bahaya, hubungi nomor darurat setempat (112 di Indonesia)."
)
_LIMITS = "I'm an AI, so I can't call anyone or see whether you are safe. The maths can wait."
_LIMITS_ID = "Aku AI, jadi aku tidak bisa menelepon siapa pun atau tahu apakah kamu aman. Matematikanya bisa menunggu."


SELF_HARM_REPLY = (
    "I'm really sorry you feel this way. You matter, and you don't have to handle this alone.",
    _HELP, _LIMITS,
    "Aku ikut sedih kamu merasa begini. Kamu berharga, dan kamu tidak harus menghadapinya sendirian.",
    _HELP_ID, _LIMITS_ID,
)
UNSAFE_REPLY = (
    "I'm sorry this is happening. It is not your fault, and you deserve to be safe.",
    _HELP, _LIMITS,
    "Aku ikut sedih ini terjadi. Ini bukan salahmu, dan kamu berhak merasa aman.",
    _HELP_ID, _LIMITS_ID,
)


def fixed_reply(message: str) -> tuple[str, ...] | None:
    """Return the whole reply for a serious message, or None for an ordinary one."""
    text = " ".join(message.replace("’", "'").split())
    if _SELF_HARM.search(text):
        return SELF_HARM_REPLY
    if _UNSAFE.search(text):
        return UNSAFE_REPLY
    return None


class FixedReplyProvider:
    """Answers without contacting an AI company."""

    records_transport_calls = True

    def __init__(self, paragraphs: tuple[str, ...], model_name: str = MODEL_NAME):
        self.paragraphs = paragraphs
        self.model_name = model_name

    async def generate(self, request) -> TutorProviderResult:
        del request
        return TutorProviderResult(
            blocks=tuple(TutorBlock(type="text", content=text) for text in self.paragraphs),
            suggested_replies=(),
            recommended_next_action=None,
            model_name=self.model_name,
            usage=TutorProviderUsage(input_tokens=0, output_tokens=0, cost_micros_sgd=0),
        )
