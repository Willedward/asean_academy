"""The tutor may point to a diagram the learner already sees, one at a time, and nothing else."""

from __future__ import annotations

from dataclasses import replace

from test_tutor import InMemoryTutorRepository, application, create_session, grounding, request

from learning_api.tutor_contracts import TutorBlock
from learning_api.tutor_provider import TutorProviderRequest, _grounding_payload
from learning_api.tutor_service import resolve_diagrams

ALLOWED = (
    {"kind": "question", "owner": "g1-l2-002", "asset_key": "angles", "description": "Two angles on a straight line."},
    {"kind": "lesson", "owner": "g1-lesson-02", "asset_key": "straight-line", "description": "A straight line, 180 degrees."},
)


def test_only_one_known_diagram_survives():
    blocks = (
        TutorBlock(type="text", content="Look at the two angles."),
        TutorBlock(type="diagram", content="made-up"),
        TutorBlock(type="diagram", content=" angles "),
        TutorBlock(type="diagram", content="straight-line"),
    )
    kept = resolve_diagrams(blocks, ALLOWED)
    assert [block.type for block in kept] == ["text", "diagram"]
    assert kept[1].content == "question/g1-l2-002/angles"
    assert kept[1].alt == "Two angles on a straight line."


def test_a_reply_is_never_only_a_picture_or_empty():
    kept = resolve_diagrams((TutorBlock(type="diagram", content="straight-line"),), ALLOWED)
    assert [block.type for block in kept] == ["text", "diagram"]
    kept = resolve_diagrams((TutorBlock(type="diagram", content="unknown"),), ALLOWED)
    assert [block.type for block in kept] == ["text"]
    assert resolve_diagrams((TutorBlock(type="diagram", content="angles"),), ()) [0].type == "text"


def test_the_model_is_told_which_diagrams_exist_and_to_prefer_words():
    from learning_api.tutor_provider import _TUTOR_SYSTEM_INSTRUCTION

    payload = _grounding_payload(TutorProviderRequest(
        mode="socratic_prompt", learner_message="Help", question_title="Angles", question_blocks=(),
        unlocked_hint_blocks=(), lesson_sections=(), unlocked_solution_blocks=(), latest_attempt=None,
        recent_messages=(), answer_locked=True, solution_locked=True, prompt_version="test", max_output_tokens=100,
        diagrams=ALLOWED,
    ))
    assert payload["diagrams_you_may_show"] == [
        {"asset_key": "angles", "description": "Two angles on a straight line."},
        {"asset_key": "straight-line", "description": "A straight line, 180 degrees."},
    ]
    assert "Explain in words first" in _TUTOR_SYSTEM_INSTRUCTION


def test_a_diagram_reply_reaches_the_learner_with_its_description():
    app = application(InMemoryTutorRepository(replace(grounding(), diagrams=ALLOWED)))
    session_id = create_session(app).json()["session_id"]
    response = request(app, "POST", f"/api/v1/tutor/sessions/{session_id}/messages",
                       json={"message": "Can you show me the diagram?"})
    assert response.status_code in {200, 201}, response.text
    blocks = response.json()["message"]["blocks"]
    assert blocks[-1] == {"type": "diagram", "content": "question/g1-l2-002/angles",
                          "alt": "Two angles on a straight line."}
