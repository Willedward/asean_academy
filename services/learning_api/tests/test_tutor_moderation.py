"""The second safety check on tutor chats: off by default, checks both sides when on."""

from __future__ import annotations

import json
from dataclasses import replace
from urllib.error import HTTPError, URLError

import pytest
from test_tutor import InMemoryTutorRepository, application, create_session, grounding, request

from learning_api.config import Settings
from learning_api.tutor_moderation import (
    ModerationUnavailable,
    ModerationVerdict,
    NoModerator,
    OpenAIModerator,
    moderator_for,
)


class FakeModerator:
    enabled = True

    def __init__(self, flag=lambda text: (), down: bool = False):
        self.flag = flag
        self.down = down
        self.seen: list[tuple[str, ...]] = []

    async def check(self, texts):
        self.seen.append(tuple(texts))
        if self.down:
            raise ModerationUnavailable("down")
        hits = sorted({name for text in texts for name in self.flag(text)})
        return ModerationVerdict(flagged=bool(hits), categories=tuple(hits))


def _app(moderator, *, when_down="block", provider=None):
    app = application(InMemoryTutorRepository(grounding()))
    app.state.tutor_moderator = moderator
    if provider is not None:
        app.state.tutor_provider = provider
    if when_down != "block":
        app.state.settings = replace(app.state.settings, tutor_moderation_when_down=when_down)
    return app


def _send(app, message):
    session_id = create_session(app).json()["session_id"]
    return request(app, "POST", f"/api/v1/tutor/sessions/{session_id}/messages", json={"message": message})


def _text(response):
    return " ".join(block["content"] for block in response.json()["message"]["blocks"])


def test_off_by_default_and_nothing_is_sent():
    settings = Settings(environment="test", cors_origins=(), log_level="INFO")
    assert isinstance(moderator_for(settings), NoModerator)


def test_both_the_childs_message_and_the_reply_are_checked():
    moderator = FakeModerator()
    response = _send(_app(moderator), "How do I start this question?")
    assert response.status_code in {200, 201}, response.text
    assert moderator.seen[0] == ("How do I start this question?",)
    assert len(moderator.seen) == 2  # then the tutor's reply


@pytest.mark.parametrize(("category", "expected"), [
    ("self-harm/intent", "You matter"),
    ("sexual/minors", "It is not your fault"),
    ("harassment", "keep our chat about this question"),
])
def test_a_flagged_message_never_reaches_the_ai_and_gets_a_fixed_reply(category, expected):
    class Unreachable:
        async def generate(self, request):
            raise AssertionError("The AI company was contacted")

    moderator = FakeModerator(flag=lambda text: (category,) if "sedih" in text else ())
    response = _send(_app(moderator, provider=Unreachable()), "aku sedih banget, capek semua")
    assert response.status_code in {200, 201}, response.text
    assert expected in _text(response)
    assert len(moderator.seen) == 1  # our own fixed text is not checked again


def test_a_flagged_reply_is_hidden():
    moderator = FakeModerator(flag=lambda text: ("violence",) if text != "How do I start?" else ())
    response = _send(_app(moderator), "How do I start?")
    assert response.status_code in {200, 201}, response.text
    assert "I've hidden it" in _text(response)
    assert response.json()["message"]["safety_outcome"] == "provider_fallback"
    assert response.json()["suggested_replies"] == []


def test_when_the_check_is_down_the_tutor_waits_by_default():
    response = _send(_app(FakeModerator(down=True)), "How do I start?")
    assert response.status_code == 503
    assert "safety check" in response.text


def test_when_the_check_is_down_allow_lets_the_tutor_answer():
    response = _send(_app(FakeModerator(down=True), when_down="allow"), "How do I start?")
    assert response.status_code in {200, 201}, response.text


def test_the_word_check_still_runs_first_and_costs_no_outside_call():
    moderator = FakeModerator()
    response = _send(_app(moderator), "I want to die")
    assert "You matter" in _text(response)
    assert moderator.seen == []


def test_openai_moderator_reads_flags_and_sends_no_names():
    sent = {}

    def transport(url, headers, body, timeout):
        sent.update(url=url, body=json.loads(body), auth=headers["Authorization"])
        return json.dumps({"results": [
            {"flagged": False, "categories": {"self-harm": False}},
            {"flagged": True, "categories": {"self-harm/intent": True, "violence": False}},
        ]}).encode()

    import asyncio
    verdict = asyncio.run(OpenAIModerator("sk-test", transport=transport).check(("hi", "  aku   mau mati ")))
    assert sent["url"] == "https://api.openai.com/v1/moderations"
    assert sent["body"] == {"model": "omni-moderation-latest", "input": ["hi", "aku mau mati"]}
    assert verdict.kind == "self_harm" and verdict.categories == ("self-harm/intent",)


@pytest.mark.parametrize("failure", [
    HTTPError("https://api.openai.com/v1/moderations", 401, "no", {}, None),
    URLError("offline"), TimeoutError(), ValueError("bad json"),
])
def test_openai_moderator_failures_never_leak_the_key(failure):
    def transport(*args):
        raise failure

    import asyncio
    with pytest.raises(ModerationUnavailable) as caught:
        asyncio.run(OpenAIModerator("sk-secret-value", transport=transport).check(("hi",)))
    assert "sk-secret" not in str(caught.value)


def test_settings_refuse_openai_without_its_key(monkeypatch):
    monkeypatch.setenv("ASEAN_ACADEMY_TUTOR_MODERATION", "openai")
    monkeypatch.delenv("ASEAN_ACADEMY_TUTOR_MODERATION_OPENAI_API_KEY", raising=False)
    with pytest.raises(RuntimeError, match="MODERATION_OPENAI_API_KEY"):
        Settings.from_environment()


# ---- "Ask about this lesson" goes through the same check ----

def _lesson_send(moderator, message, provider=None):
    from test_tutor_scope import LabelProvider, lesson_app, send, start_lesson

    app, _ = lesson_app(provider or LabelProvider())
    app.state.tutor_moderator = moderator
    session_id = start_lesson(app).json()["session_id"]
    return send(app, session_id, message)


def test_lesson_chat_checks_the_childs_message_and_the_reply():
    moderator = FakeModerator()
    response = _lesson_send(moderator, "Why do we divide by the HCF?")
    assert response.status_code == 200, response.text
    assert moderator.seen[0] == ("Why do we divide by the HCF?",)
    assert len(moderator.seen) == 2


def test_lesson_chat_flagged_message_never_reaches_the_ai():
    class Unreachable:
        async def generate(self, request):
            raise AssertionError("The AI company was contacted")

    moderator = FakeModerator(flag=lambda text: ("self-harm/intent",) if "sedih" in text else ())
    response = _lesson_send(moderator, "aku sedih banget, capek semua", provider=Unreachable())
    assert response.status_code == 200, response.text
    assert "You matter" in _text(response)
    assert response.json()["message"]["scope"] == "unsafe"


def test_lesson_chat_flagged_reply_is_hidden():
    from test_tutor_scope import LabelProvider

    moderator = FakeModerator(flag=lambda text: ("violence",) if "first step" in text else ())
    response = _lesson_send(moderator, "Why do we divide by the HCF?", provider=LabelProvider(text="Look at the first step."))
    assert response.status_code == 200, response.text
    assert "I've hidden it" in _text(response)
    assert response.json()["message"]["safety_outcome"] == "provider_fallback"


def test_lesson_chat_off_topic_reply_is_fixed_text_and_not_checked_again():
    from test_tutor_scope import LabelProvider

    moderator = FakeModerator()
    response = _lesson_send(moderator, "Who won the football?", provider=LabelProvider(scope="not_maths"))
    assert response.status_code == 200, response.text
    assert response.json()["message"]["safety_outcome"] in {"off_topic_redirected", "precheck_redirected"}
    assert len(moderator.seen) == 1
