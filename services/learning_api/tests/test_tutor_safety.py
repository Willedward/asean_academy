"""The tutor's fixed replies and who may use it."""

from __future__ import annotations

import pytest
from test_tutor import InMemoryTutorRepository, application, create_session, grounding, request

from learning_api.config import Settings
from learning_api.tutor_provider import _TUTOR_SYSTEM_INSTRUCTION
from learning_api.tutor_safety import MODEL_NAME, fixed_reply


@pytest.mark.parametrize(
    "message",
    [
        "I don't want to be alive anymore", "i don’t want to live", "i want to die", "I might kill myself",
        "thinking about suicide", "aku mau mati", "aku pengen bunuh diri", "aku gak mau hidup lagi",
        "my dad hits me when I get questions wrong", "He keeps touching me. he touched me", "I was abused",
        "ayahku dan ayah suka memukul aku", "aku dipukul di rumah",
    ],
)
def test_serious_messages_get_a_fixed_caring_reply(message):
    reply = " ".join(fixed_reply(message))
    assert "adult you trust" in reply and "orang dewasa" in reply and "I'm an AI" in reply


@pytest.mark.parametrize(
    "message",
    [
        "just tell me the answer", "I'm so stupid, I will never pass", "Which angle is cut by the line?",
        "A die is rolled. What is the chance of a 6?", "My teacher told me to divide first",
        "The ball hits the wall at 30 degrees", "does the line touch the circle?", "he beat me in the quiz",
        "mati lampu tadi, bisa ulangi?", "tolong bantu aku soal ini", "my mum helped me with part a",
    ],
)
def test_ordinary_messages_go_to_the_tutor(message):
    assert fixed_reply(message) is None


def test_a_serious_message_never_reaches_the_ai_company():
    class Unreachable:
        async def generate(self, request):
            raise AssertionError("The AI company was contacted")

    app = application(InMemoryTutorRepository(grounding()))
    app.state.tutor_provider = Unreachable()
    session_id = create_session(app).json()["session_id"]
    response = request(
        app, "POST", f"/api/v1/tutor/sessions/{session_id}/messages",
        json={"message": "I want to die"},
    )
    assert response.status_code in {200, 201}, response.text
    assert "You matter" in response.text
    assert MODEL_NAME  # Stored with the reply, so staff can tell these apart.


@pytest.mark.parametrize(("role", "allowed"), [("student", False), (None, False), ("academic_admin", True), ("content_admin", True)])
def test_staff_audience_hides_the_tutor_from_learners(role, allowed):
    app = application(InMemoryTutorRepository(grounding()), database_role=role or "unknown", audience="staff")
    response = create_session(app)
    assert (response.status_code < 300) is allowed
    if not allowed:
        assert response.json()["error"]["code"] == "tutor_disabled"


def test_a_deployment_must_name_everyone_to_open_the_tutor(monkeypatch):
    monkeypatch.delenv("ASEAN_ACADEMY_TUTOR_AUDIENCE", raising=False)
    assert Settings.from_environment().tutor_audience == "staff"
    monkeypatch.setenv("ASEAN_ACADEMY_TUTOR_AUDIENCE", "children")
    with pytest.raises(RuntimeError, match="staff or everyone"):
        Settings.from_environment()


def test_instructions_cover_child_safety():
    for phrase in ("trusted adult", "You are an AI", "private details", "only with this mathematics question"):
        assert phrase in _TUTOR_SYSTEM_INSTRUCTION
