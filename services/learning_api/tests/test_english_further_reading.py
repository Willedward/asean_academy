"""The "Liked this? Read more" suggestion travels with a passage, and nothing else does."""

from pathlib import Path

from learning_api.course_catalogue import CourseCatalogue
from learning_api.english_contracts import EnglishPublicQuestionResponse
from learning_api.english_learning_service import EnglishLearningService

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]


def _service() -> EnglishLearningService:
    catalogue = CourseCatalogue(REPOSITORY_ROOT, allow_drafts=True)
    return EnglishLearningService(
        catalogue, repository=None, learner_id="reader", allow_drafts=True
    )


def _passage_questions(service: EnglishLearningService):
    for question in service.questions.values():
        if question.passage_ref is None:
            continue
        passage = service.passages[(question.passage_ref.stable_key, question.passage_ref.revision)]
        yield question, passage


def test_passage_payload_carries_only_the_further_reading_fields():
    service = _service()
    question, passage = next(
        (q, p) for q, p in _passage_questions(service) if p.further_reading is not None
    )
    payload = service._public_question(question)
    reading = payload["passage"]["further_reading"]
    assert reading == {
        "title": passage.further_reading.title,
        "source": passage.further_reading.source,
        "url": passage.further_reading.url,
        "note": passage.further_reading.note,
    }
    assert set(reading) == {"title", "source", "url", "note"}
    validated = EnglishPublicQuestionResponse.model_validate(payload)
    assert validated.passage is not None
    assert validated.passage.further_reading is not None
    assert validated.passage.further_reading.title == passage.further_reading.title


def test_passage_without_further_reading_sends_none():
    service = _service()
    question, _ = next((q, p) for q, p in _passage_questions(service) if p.further_reading is None)
    payload = service._public_question(question)
    assert payload["passage"]["further_reading"] is None
    assert EnglishPublicQuestionResponse.model_validate(payload).passage.further_reading is None
