import asyncio
import json
from pathlib import Path

import httpx
from question_bank.course_models import ActiveRecallSection

from learning_api.config import Settings
from learning_api.course_catalogue import CourseCatalogue, public_lesson_section
from learning_api.main import create_app

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]


def _authored_lesson(course_dir: str, lesson_key: str) -> dict:
    path = REPOSITORY_ROOT / "backend_resources/courses/g3_math" / course_dir / "lessons" / f"{lesson_key}.json"
    return json.loads(path.read_text())


def get(path: str, *, allow_drafts: bool = True, repository_root: Path = REPOSITORY_ROOT):
    application = create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=repository_root,
            allow_draft_content=allow_drafts,
            development_learner_id="development-learner",
        )
    )

    async def request():
        transport = httpx.ASGITransport(app=application, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.get(path)

    return asyncio.run(request())


def test_course_map_returns_complete_secondary_1_content_units():
    response = get("/api/v1/courses/g3-sec1-math/map")

    assert response.status_code == 200
    course = response.json()
    assert course["development_preview"] is False
    assert course["content_status"] == "published"
    assert len(course["units"]) == 10
    assert len(course["units"][0]["lessons"]) == 7
    assert len(course["units"][1]["lessons"]) == 3
    assert len(course["units"][2]["lessons"]) == 6
    assert len(course["units"][3]["lessons"]) == 3
    assert len(course["units"][4]["lessons"]) == 8
    assert len(course["units"][5]["lessons"]) == 5
    assert len(course["units"][6]["lessons"]) == 4
    assert len(course["units"][7]["lessons"]) == 7
    assert len(course["units"][8]["lessons"]) == 5
    assert len(course["units"][9]["lessons"]) == 4
    assert [lesson["position"] for lesson in course["units"][0]["lessons"]] == list(range(1, 8))
    assert {lesson["learning_material_state"] for lesson in course["units"][0]["lessons"]} == {
        "ready"
    }
    assert {lesson["availability"] for lesson in course["units"][0]["lessons"]} == {"available"}


def test_draft_course_map_marks_lessons_pending_in_the_development_preview(draft_content):
    course = get("/api/v1/courses/g3-sec1-math/map", repository_root=draft_content).json()

    assert course["development_preview"] is True
    assert course["content_status"] == "draft"
    assert {lesson["learning_material_state"] for lesson in course["units"][0]["lessons"]} == {
        "pending"
    }
    assert {lesson["availability"] for lesson in course["units"][0]["lessons"]} == {
        "content_pending"
    }


def test_draft_lesson_returns_authored_sections_without_private_recall_answer(draft_content):
    response = get("/api/v1/lessons/n1-lesson-01", repository_root=draft_content)

    assert response.status_code == 200
    lesson = response.json()
    authored = _authored_lesson("secondary_1/n1/v1", "n1-lesson-01")
    assert lesson["revision"] == authored["revision"]
    assert lesson["title"] == "Primes and prime factorisation"
    assert lesson["objectives"]
    assert [section["type"] for section in lesson["sections"]] == [
        section["type"] for section in authored["sections"]
    ]
    factorise = next(
        section for section in lesson["sections"] if section["stable_key"] == "n1-01-check-factorise"
    )
    assert factorise["response_type"] == "algebraic_expression"
    assert lesson["learning_material_state"] == "pending"
    assert lesson["practice"] == {
        "lesson_key": "n1-lesson-01",
        "mode": "guided_practice",
            "question_count": 10,
        "available": False,
        "development_available": True,
        "unavailable_reason": "content_not_reviewed",
    }
    encoded = json.dumps(lesson)
    assert "canonical_answer" not in encoded
    assert "canonical_expression" not in encoded
    assert "Correct. Repeated division" not in encoded


def test_n2_lesson_is_available_as_a_complete_reviewed_preview():
    response = get("/api/v1/lessons/n2-lesson-01")

    assert response.status_code == 200
    lesson = response.json()
    assert lesson["title"] == "Ratios involving rational numbers"
    authored = _authored_lesson("secondary_1/n1/v1", "n2-lesson-01")
    assert [section["type"] for section in lesson["sections"]] == [
        section["type"] for section in authored["sections"]
    ]
    assert lesson["sections"][-1]["type"] == "summary"
    assert lesson["practice"]["question_count"] == 20
    # Reviewed lessons open for practice; drafts open only in the development preview.
    assert lesson["practice"]["available"] or lesson["practice"]["development_available"]
    encoded = json.dumps(lesson)
    assert "canonical_expression" not in encoded
    assert "Convert 1.5 kg to 1500 g" not in encoded


def test_published_course_is_shown_when_preview_is_disabled():
    response = get("/api/v1/courses/g3-sec1-math/map", allow_drafts=False)

    assert response.status_code == 200
    assert response.json()["content_status"] == "published"


def test_unpublished_course_is_hidden_when_preview_is_disabled(draft_content):
    response = get(
        "/api/v1/courses/g3-sec1-math/map", allow_drafts=False, repository_root=draft_content
    )

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "course_not_found"


def test_unknown_lesson_uses_safe_not_found_error():
    response = get("/api/v1/lessons/n1-lesson-99")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "lesson_not_found"


def test_active_recall_section_does_not_leak_answer_or_locked_feedback():
    section = ActiveRecallSection.model_validate(
        {
            "stable_key": "prime-recall",
            "position": 1,
            "type": "active_recall",
            "title": "Check your understanding",
            "prompt": [{"type": "text", "text": "Is 17 a prime number?"}],
            "response": {
                "type": "numeric",
                "comparison_mode": "exact_numeric",
                "canonical_answer": "1",
                "canonical_latex": "1",
            },
            "feedback": [{"type": "text", "text": "17 has exactly two positive factors."}],
        }
    )

    encoded = json.dumps(public_lesson_section(section))
    assert "Is 17 a prime number?" in encoded
    assert "canonical_answer" not in encoded
    assert "canonical_latex" not in encoded
    assert "exactly two positive factors" not in encoded


def test_course_registry_exposes_complete_planned_scope():
    response = get("/api/v1/courses")

    assert response.status_code == 200
    registry = response.json()
    assert registry["course_count"] == 2
    assert registry["topic_group_count"] == 19
    assert registry["lesson_count"] == registry["outcome_count"] == 87
    secondary_one, secondary_two = registry["courses"]
    assert secondary_one["stable_key"] == "g3-sec1-math"
    assert len(secondary_one["units"]) == 10
    assert secondary_one["available"] is True
    assert secondary_one["units"][0]["topic_code"] == "N1"
    assert secondary_one["units"][0]["available"] is True
    assert secondary_one["units"][1]["available"] is True
    assert secondary_two["stable_key"] == "g3-sec2-math"
    assert len(secondary_two["units"]) == 9
    assert secondary_two["available"] is True
    assert secondary_two["units"][0]["topic_code"] == "N2"
    assert secondary_two["units"][0]["available"] is True
    assert all(lesson["available"] is True for lesson in secondary_two["units"][0]["lessons"])
    assert secondary_two["units"][1]["topic_code"] == "N5"
    assert secondary_two["units"][1]["available"] is True
    assert all(lesson["available"] is True for lesson in secondary_two["units"][1]["lessons"])
    assert secondary_two["units"][2]["topic_code"] == "N6"
    assert secondary_two["units"][2]["available"] is True
    assert all(lesson["available"] is True for lesson in secondary_two["units"][2]["lessons"])
    assert secondary_two["units"][4]["topic_code"] == "G2"
    assert secondary_two["units"][4]["available"] is True
    assert all(lesson["available"] is True for lesson in secondary_two["units"][4]["lessons"])
    assert secondary_two["units"][5]["topic_code"] == "G4"
    assert secondary_two["units"][5]["available"] is True
    assert all(lesson["available"] is True for lesson in secondary_two["units"][5]["lessons"])
    assert secondary_two["units"][6]["topic_code"] == "G5"
    assert secondary_two["units"][6]["available"] is True
    assert all(lesson["available"] is True for lesson in secondary_two["units"][6]["lessons"])
    assert secondary_two["units"][8]["topic_code"] == "S2"
    assert secondary_two["units"][8]["available"] is True
    assert all(lesson["available"] is True for lesson in secondary_two["units"][8]["lessons"])
    assert secondary_two["units"][7]["topic_code"] == "S1"
    assert secondary_two["units"][7]["available"] is True
    assert all(lesson["available"] is True for lesson in secondary_two["units"][7]["lessons"])


def test_secondary_2_authored_units_and_lessons_are_available():
    course_response = get("/api/v1/courses/g3-sec2-math/map")

    assert course_response.status_code == 200
    course = course_response.json()
    assert course["school_level"] == "secondary_2"
    assert course["content_status"] == "published"
    assert len(course["units"]) == 9
    assert course["units"][0]["stable_key"] == "g3-sec2-g2"
    assert len(course["units"][0]["lessons"]) == 5
    assert course["units"][1]["stable_key"] == "g3-sec2-s2"
    assert len(course["units"][1]["lessons"]) == 2
    assert course["units"][2]["stable_key"] == "g3-sec2-n2"
    assert [lesson["stable_key"] for lesson in course["units"][2]["lessons"]] == [
        "n2-lesson-04",
        "n2-lesson-05",
    ]
    assert course["units"][3]["stable_key"] == "g3-sec2-g4"
    assert [lesson["stable_key"] for lesson in course["units"][3]["lessons"]] == [
        "g4-lesson-01",
        "g4-lesson-02",
        "g4-lesson-03",
    ]
    assert course["units"][4]["stable_key"] == "g3-sec2-g5"
    assert [lesson["stable_key"] for lesson in course["units"][4]["lessons"]] == [
        "g5-lesson-06",
    ]
    assert course["units"][5]["stable_key"] == "g3-sec2-n5"
    assert [lesson["stable_key"] for lesson in course["units"][5]["lessons"]] == [
        *(f"n5-lesson-{number:02}" for number in range(9, 17)),
    ]
    assert course["units"][6]["stable_key"] == "g3-sec2-n6"
    assert [lesson["stable_key"] for lesson in course["units"][6]["lessons"]] == [
        "n6-lesson-06",
        "n6-lesson-07",
    ]
    assert course["units"][7]["stable_key"] == "g3-sec2-n7"
    assert [lesson["stable_key"] for lesson in course["units"][7]["lessons"]] == [
        *(f"n7-lesson-{number:02}" for number in range(5, 11)),
    ]
    assert course["units"][8]["stable_key"] == "g3-sec2-s1"
    assert [lesson["stable_key"] for lesson in course["units"][8]["lessons"]] == [
        *(f"s1-lesson-{number:02}" for number in range(5, 11)),
    ]

    lesson_response = get("/api/v1/lessons/g2-lesson-01")
    assert lesson_response.status_code == 200
    lesson = lesson_response.json()
    assert lesson["course_key"] == "g3-sec2-math"
    assert lesson["unit_key"] == "g3-sec2-g2"
    assert lesson["practice"]["question_count"] == 16 + 1  # + one Sec 2 hard-extension challenge
    # Reviewed lessons open for practice; drafts open only in the development preview.
    assert lesson["practice"]["available"] or lesson["practice"]["development_available"]

    s2_response = get("/api/v1/lessons/s2-lesson-01")
    assert s2_response.status_code == 200
    s2_lesson = s2_response.json()
    assert s2_lesson["course_key"] == "g3-sec2-math"
    assert s2_lesson["unit_key"] == "g3-sec2-s2"
    assert s2_lesson["practice"]["question_count"] == 20
    assert s2_lesson["practice"]["available"] is True

    n2_response = get("/api/v1/lessons/n2-lesson-04")
    assert n2_response.status_code == 200
    n2_lesson = n2_response.json()
    assert n2_lesson["course_key"] == "g3-sec2-math"
    assert n2_lesson["unit_key"] == "g3-sec2-n2"
    assert n2_lesson["practice"]["question_count"] == 20
    assert n2_lesson["practice"]["available"] is True

    g4_response = get("/api/v1/lessons/g4-lesson-01")
    assert g4_response.status_code == 200
    g4_lesson = g4_response.json()
    assert g4_lesson["course_key"] == "g3-sec2-math"
    assert g4_lesson["unit_key"] == "g3-sec2-g4"
    assert g4_lesson["practice"]["question_count"] == 20
    assert g4_lesson["practice"]["available"] is True

    g5_response = get("/api/v1/lessons/g5-lesson-06")
    assert g5_response.status_code == 200
    g5_lesson = g5_response.json()
    assert g5_lesson["course_key"] == "g3-sec2-math"
    assert g5_lesson["unit_key"] == "g3-sec2-g5"
    assert g5_lesson["practice"]["question_count"] == 20
    assert g5_lesson["practice"]["available"] is True

    n5_response = get("/api/v1/lessons/n5-lesson-09")
    assert n5_response.status_code == 200
    n5_lesson = n5_response.json()
    assert n5_lesson["course_key"] == "g3-sec2-math"
    assert n5_lesson["unit_key"] == "g3-sec2-n5"
    assert n5_lesson["practice"]["question_count"] == 8
    assert n5_lesson["practice"]["available"] is True

    n6_response = get("/api/v1/lessons/n6-lesson-06")
    assert n6_response.status_code == 200
    n6_lesson = n6_response.json()
    assert n6_lesson["course_key"] == "g3-sec2-math"
    assert n6_lesson["unit_key"] == "g3-sec2-n6"
    assert n6_lesson["practice"]["question_count"] == 20
    assert n6_lesson["practice"]["available"] is True

    n7_response = get("/api/v1/lessons/n7-lesson-05")
    assert n7_response.status_code == 200
    n7_lesson = n7_response.json()
    assert n7_lesson["course_key"] == "g3-sec2-math"
    assert n7_lesson["unit_key"] == "g3-sec2-n7"
    assert n7_lesson["practice"]["question_count"] == 10
    assert n7_lesson["practice"]["available"] is True

    s1_response = get("/api/v1/lessons/s1-lesson-05")
    assert s1_response.status_code == 200
    s1_lesson = s1_response.json()
    assert s1_lesson["course_key"] == "g3-sec2-math"
    assert s1_lesson["unit_key"] == "g3-sec2-s1"
    assert s1_lesson["practice"]["question_count"] == 11
    assert s1_lesson["practice"]["available"] is True


def test_validated_geometry_assets_are_served_for_lessons_and_questions():
    lesson_response = get("/api/v1/content-assets/lesson/g2-lesson-01/g2-lesson-01-diagram")
    assert lesson_response.status_code == 200
    assert lesson_response.headers["content-type"].startswith("image/svg+xml")
    assert b"Congruent triangles" in lesson_response.content

    s2_lesson_response = get(
        "/api/v1/content-assets/lesson/s2-lesson-01/s2-lesson-01-probability-scale"
    )
    assert s2_lesson_response.status_code == 200
    assert s2_lesson_response.headers["content-type"].startswith("image/svg+xml")
    assert b"P(ferry arrives within five minutes) = 0.68" in s2_lesson_response.content

    n2_lesson_response = get(
        "/api/v1/content-assets/lesson/n2-lesson-04/n2-lesson-04-map-scales"
    )
    assert n2_lesson_response.status_code == 200
    assert n2_lesson_response.headers["content-type"].startswith("image/svg+xml")
    assert b"A map square and the real square" in n2_lesson_response.content

    g4_lesson_response = get(
        "/api/v1/content-assets/lesson/g4-lesson-01/g4-lesson-01-pythagoras"
    )
    assert g4_lesson_response.status_code == 200
    assert g4_lesson_response.headers["content-type"].startswith("image/svg+xml")
    assert b"Pythagoras" in g4_lesson_response.content

    g5_lesson_response = get(
        "/api/v1/content-assets/lesson/g5-lesson-06/g5-lesson-06-cone"
    )
    assert g5_lesson_response.status_code == 200
    assert g5_lesson_response.headers["content-type"].startswith("image/svg+xml")
    assert b"Right circular cone" in g5_lesson_response.content

    n6_lesson_response = get(
        "/api/v1/content-assets/lesson/n6-lesson-06/n6-lesson-06-graph"
    )
    assert n6_lesson_response.status_code == 200
    assert n6_lesson_response.headers["content-type"].startswith("image/svg+xml")
    assert b"From a rule to a table and graph" in n6_lesson_response.content

    n7_lesson_response = get(
        "/api/v1/content-assets/lesson/n7-lesson-06/n7-lesson-06-diagram"
    )
    assert n7_lesson_response.status_code == 200
    assert n7_lesson_response.headers["content-type"].startswith("image/svg+xml")
    assert "The solution x ≤ 3".encode() in n7_lesson_response.content

    s1_lesson_response = get(
        "/api/v1/content-assets/lesson/s1-lesson-05/s1-lesson-05-diagram"
    )
    assert s1_lesson_response.status_code == 200
    assert s1_lesson_response.headers["content-type"].startswith("image/svg+xml")
    assert b"Books read in June by 20 students" in s1_lesson_response.content

    question_response = get("/api/v1/content-assets/question/g2-l1-501/g2-l1-501-diagram")
    assert question_response.status_code == 200
    assert question_response.headers["content-type"].startswith("image/svg+xml")
    assert b"6 cm" in question_response.content

    missing_response = get("/api/v1/content-assets/question/g2-l1-501/not-a-real-diagram")
    assert missing_response.status_code == 404


def test_draft_assets_are_not_available_without_explicit_preview():
    for path in (
        "/api/v1/content-assets/lesson/g2-lesson-01/g2-lesson-01-diagram",
        "/api/v1/content-assets/question/g2-l1-501/g2-l1-501-diagram",
    ):
        assert get(path, allow_drafts=False).status_code == 404


def test_draft_registry_entries_are_not_available_without_preview():
    response = get("/api/v1/courses", allow_drafts=False)

    assert response.status_code == 200
    assert all(course["available"] is False for course in response.json()["courses"])


def test_review_catalogue_exposes_all_authored_questions_and_batch_membership():
    catalogue = CourseCatalogue(REPOSITORY_ROOT, allow_drafts=True)
    authored_paths = list(
        (REPOSITORY_ROOT / "backend_resources/question_bank/g3_math").glob("**/questions/*.json")
    )

    assert len(catalogue.questions) == 1120
    assert len(catalogue.review_questions) == len(authored_paths)
    assert catalogue.review_question_batches["n2-l1-001"] == "g3-sec1-n2-b001"
    assert catalogue.review_question_batches["n2-l1-007"] == "g3-sec1-n2-b002"
    assert catalogue.review_question_batches["n3-l1-001"] == "g3-sec1-n3-b001"
    assert catalogue.review_question_batches["n6-l1-001"] == "g3-sec1-n6-b001"
    assert catalogue.review_question_batches["n7-l1-001"] == "g3-sec1-n7-b001"
    assert catalogue.review_question_batches["g1-l1-001"] == "g3-sec1-g1-b001"
    assert catalogue.review_question_batches["s1-l1-001"] == "g3-sec1-s1-b001"
    assert catalogue.review_question_batches["g2-l1-501"] == "g3-sec2-g2-b001"
    assert catalogue.review_question_batches["n5-l1-501"] == "g3-sec2-n5-b001"
    assert catalogue.review_question_batches["n6-l1-501"] == "g3-sec2-n6-b001"
    assert catalogue.review_question_batches["n7-l1-501"] == "g3-sec2-n7-b001"
    assert catalogue.review_question_batches["s1-l1-501"] == "g3-sec2-s1-b001"
    assert catalogue.review_question_batches["n1-l1-01"] == "g3-sec1-n1-b004"
