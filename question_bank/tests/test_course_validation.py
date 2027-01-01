import hashlib
import json
import shutil

import pytest
from conftest import unpublish
from jsonschema import Draft202012Validator
from pydantic import ValidationError

from question_bank.content_lint import structural_warnings
from question_bank.course_models import Course, Lesson, QuestionPools
from question_bank.course_validation import (
    lesson_note_depth_shortfalls,
    schema_documents,
    validate_course,
)
from question_bank.geometry_validation import non_legacy_diagram_warnings
from question_bank.validation import SYMBOLIC_FORM_MISSING


def test_complete_secondary_1_course_source_is_valid(repository_root, course_bank_root):
    course_root = repository_root / "backend_resources/courses/g3_math/secondary_1/n1/v1"
    report = validate_course(course_root, course_bank_root)

    assert report.valid
    assert report.course.stable_key == "g3-sec1-math"
    assert len(report.lessons) == 52
    assert len(report.pools.pools) == 72
    assert report.as_dict()["allocated_question_count"] == 1120
    assert not [
        issue
        for issue in non_legacy_diagram_warnings(structural_warnings(report))
        if issue.code != SYMBOLIC_FORM_MISSING
    ]


def test_integrated_secondary_1_n5_lessons_meet_the_depth_gate(repository_root):
    lesson_root = (
        repository_root
        / "backend_resources/courses/g3_math/secondary_1/n1/v1/lessons"
    )
    lesson_paths = sorted(lesson_root.glob("n5-*.json"))

    assert [path.stem for path in lesson_paths] == [
        *(f"n5-lesson-{number:02}" for number in range(1, 9)),
    ]
    for position, path in enumerate(lesson_paths, 1):
        lesson = Lesson.model_validate_json(path.read_text())
        assert lesson.status == "published"
        assert lesson.position == position
        assert lesson.outcomes == [f"5.{position}"]
        assert lesson_note_depth_shortfalls(lesson) == []
        # N5 lessons may carry only checked data-chart diagrams (n5-lesson-05: a growing pattern).
        assert all(
            asset.kind == "chart"
            and (asset.generation_spec or {}).get("renderer") == "nextscholar-data-chart-svg-v1"
            for asset in lesson.assets
        )


def test_unit_may_have_several_reserve_pools_but_one_checkpoint_pool():
    def pool(key, pool_type, question_key, stage):
        return {
            "stable_key": key,
            "type": pool_type,
            "expected_question_count": 1,
            "items": [
                {"position": 1, "question_key": question_key, "stage": stage, "weight": 1}
            ],
        }

    def manifest(*pools):
        return {
            "schema_version": "1.0.0",
            "course_key": "g3-sec2-math",
            "unit_key": "g3-sec2-g5",
            "bank_key": "g3-sec2-g5-v1",
            "pools": list(pools),
        }

    QuestionPools.model_validate(
        manifest(
            pool("reserve-a", "adaptive_reserve", "g5-l1-501", "adaptive"),
            pool("reserve-b", "adaptive_reserve", "g5-l1-502", "adaptive"),
        )
    )
    with pytest.raises(ValidationError, match="only one unit_checkpoint pool"):
        QuestionPools.model_validate(
            manifest(
                pool("checkpoint-a", "unit_checkpoint", "g5-l1-501", "checkpoint"),
                pool("checkpoint-b", "unit_checkpoint", "g5-l1-502", "checkpoint"),
            )
        )


def test_secondary_2_authored_course_source_is_valid(repository_root, course_bank_root):
    course_root = repository_root / "backend_resources/courses/g3_math/secondary_2/g2/v1"
    report = validate_course(course_root, course_bank_root)

    assert report.valid
    assert report.course.stable_key == "g3-sec2-math"
    assert [unit.topic_code for unit in report.course.units] == [
        "G2", "S2", "N2", "G4", "G5", "N5", "N6", "N7", "S1",
    ]
    assert len(report.lessons) == 35
    assert len(report.pools.pools) == 57
    assert report.as_dict()["allocated_question_count"] == 978 + 32  # + Sec 2 hard-extension challenges (n2, g5, s1, n6, g2, n5, n7, g4)
    assert not [
        issue
        for issue in non_legacy_diagram_warnings(structural_warnings(report))
        if issue.code != SYMBOLIC_FORM_MISSING
    ]


def test_integrated_secondary_2_s2_lessons_meet_the_depth_and_asset_gates(repository_root):
    course_root = repository_root / "backend_resources/courses/g3_math/secondary_2/g2/v1"
    lesson_paths = sorted((course_root / "lessons").glob("s2-*.json"))

    assert [path.stem for path in lesson_paths] == ["s2-lesson-01", "s2-lesson-02"]
    for path in lesson_paths:
        lesson = Lesson.model_validate_json(path.read_text())
        assert lesson.status == "published"
        assert lesson_note_depth_shortfalls(lesson) == []
        for asset in lesson.assets:
            asset_path = course_root / asset.path
            assert asset_path.is_file()
            assert hashlib.sha256(asset_path.read_bytes()).hexdigest() == asset.sha256


def test_integrated_secondary_2_n2_lessons_meet_the_depth_and_asset_gates(repository_root):
    course_root = repository_root / "backend_resources/courses/g3_math/secondary_2/g2/v1"
    lesson_paths = sorted((course_root / "lessons").glob("n2-*.json"))

    assert [path.stem for path in lesson_paths] == ["n2-lesson-04", "n2-lesson-05"]
    for path in lesson_paths:
        lesson = Lesson.model_validate_json(path.read_text())
        assert lesson.status == "published"
        assert lesson_note_depth_shortfalls(lesson) == []
        for asset in lesson.assets:
            asset_path = course_root / asset.path
            assert asset_path.is_file()
            assert hashlib.sha256(asset_path.read_bytes()).hexdigest() == asset.sha256


def test_integrated_secondary_2_g4_lessons_meet_the_depth_and_asset_gates(repository_root):
    course_root = repository_root / "backend_resources/courses/g3_math/secondary_2/g2/v1"
    lesson_paths = sorted((course_root / "lessons").glob("g4-*.json"))

    assert [path.stem for path in lesson_paths] == [
        "g4-lesson-01",
        "g4-lesson-02",
        "g4-lesson-03",
    ]
    for path in lesson_paths:
        lesson = Lesson.model_validate_json(path.read_text())
        assert lesson.status == "published"
        assert lesson_note_depth_shortfalls(lesson) == []
        for asset in lesson.assets:
            asset_path = course_root / asset.path
            assert asset_path.is_file()
            assert hashlib.sha256(asset_path.read_bytes()).hexdigest() == asset.sha256


def test_integrated_secondary_2_g5_lesson_meets_the_depth_and_asset_gates(repository_root):
    course_root = repository_root / "backend_resources/courses/g3_math/secondary_2/g2/v1"
    lesson_path = course_root / "lessons/g5-lesson-06.json"

    lesson = Lesson.model_validate_json(lesson_path.read_text())
    assert lesson.status == "published"
    assert lesson.stable_key == "g5-lesson-06"
    assert lesson.outcomes == ["5.6"]
    assert lesson_note_depth_shortfalls(lesson) == []
    # Three teaching diagrams and three worked-example diagrams (rewritten notes, revision 5).
    assert len(lesson.assets) == 6
    for asset in lesson.assets:
        asset_path = course_root / asset.path
        assert asset_path.is_file()
        assert hashlib.sha256(asset_path.read_bytes()).hexdigest() == asset.sha256


def test_integrated_secondary_2_n5_lessons_meet_the_depth_gate(repository_root):
    course_root = repository_root / "backend_resources/courses/g3_math/secondary_2/g2/v1"
    lesson_root = course_root / "lessons"
    lesson_paths = sorted(lesson_root.glob("n5-*.json"))

    assert [path.stem for path in lesson_paths] == [
        *(f"n5-lesson-{number:02}" for number in range(9, 17)),
    ]
    for position, path in enumerate(lesson_paths, 1):
        lesson = Lesson.model_validate_json(path.read_text())
        assert lesson.status == "published"
        assert lesson.position == position
        assert lesson.outcomes == [f"5.{position + 8}"]
        assert lesson_note_depth_shortfalls(lesson) == []
        # Only the expansion, identities and quadratic lessons have a teaching diagram: the grid.
        expected_assets = {
            "n5-lesson-09": ["n5-lesson-09-grid"],
            "n5-lesson-12": ["n5-lesson-12-square-grid"],
            "n5-lesson-14": ["n5-lesson-14-split-grid"],
        }.get(lesson.stable_key, [])
        assert [asset.asset_key for asset in lesson.assets] == expected_assets
        for asset in lesson.assets:
            asset_path = course_root / asset.path
            assert asset_path.is_file()
            assert hashlib.sha256(asset_path.read_bytes()).hexdigest() == asset.sha256


def test_integrated_secondary_2_n6_lessons_meet_the_depth_and_asset_gates(repository_root):
    course_root = (
        repository_root
        / "backend_resources/courses/g3_math/secondary_2/g2/v1"
    )
    lesson_root = course_root / "lessons"
    lesson_paths = sorted(lesson_root.glob("n6-*.json"))

    assert [path.stem for path in lesson_paths] == ["n6-lesson-06", "n6-lesson-07"]
    for position, path in enumerate(lesson_paths, 1):
        lesson = Lesson.model_validate_json(path.read_text())
        assert lesson.status == "published"
        assert lesson.position == position
        assert lesson.outcomes == [f"6.{position + 5}"]
        assert lesson_note_depth_shortfalls(lesson) == []
        assert lesson.assets  # lesson 06 adds a table and lesson 07 a second graph
        for asset in lesson.assets:
            asset_path = course_root / asset.path
            assert asset_path.is_file()
            assert hashlib.sha256(asset_path.read_bytes()).hexdigest() == asset.sha256


def test_integrated_secondary_2_n7_lessons_meet_the_depth_and_asset_gates(repository_root):
    course_root = (
        repository_root
        / "backend_resources/courses/g3_math/secondary_2/g2/v1"
    )
    lesson_paths = sorted((course_root / "lessons").glob("n7-*.json"))

    assert [path.stem for path in lesson_paths] == [
        *(f"n7-lesson-{number:02}" for number in range(5, 11)),
    ]
    for position, path in enumerate(lesson_paths, 1):
        lesson = Lesson.model_validate_json(path.read_text())
        assert lesson.status == "published"
        assert lesson.position == position
        assert lesson.outcomes == [f"7.{position + 4}"]
        assert lesson_note_depth_shortfalls(lesson) == []
        for asset in lesson.assets:
            asset_path = course_root / asset.path
            assert asset_path.is_file()
            assert hashlib.sha256(asset_path.read_bytes()).hexdigest() == asset.sha256


def test_integrated_secondary_2_s1_lessons_meet_the_depth_and_asset_gates(repository_root):
    course_root = (
        repository_root
        / "backend_resources/courses/g3_math/secondary_2/g2/v1"
    )
    lesson_paths = sorted((course_root / "lessons").glob("s1-*.json"))

    assert [path.stem for path in lesson_paths] == [
        *(f"s1-lesson-{number:02}" for number in range(5, 11)),
    ]
    for position, path in enumerate(lesson_paths, 1):
        lesson = Lesson.model_validate_json(path.read_text())
        assert lesson.status == "published"
        assert lesson.position == position
        assert lesson.outcomes == [f"1.{position + 4}"]
        assert lesson_note_depth_shortfalls(lesson) == []
        # The rewritten s1 notes draw a chart for most worked examples.
        expected = {"s1-lesson-05": 5, "s1-lesson-06": 4, "s1-lesson-07": 4, "s1-lesson-08": 2, "s1-lesson-09": 3, "s1-lesson-10": 3}.get(lesson.stable_key, 1)
        assert len(lesson.assets) == expected
        for asset in lesson.assets:
            asset_path = course_root / asset.path
            assert asset_path.is_file()
            assert hashlib.sha256(asset_path.read_bytes()).hexdigest() == asset.sha256


def test_thin_lesson_notes_block_publication(repository_root, course_bank_root, tmp_path):
    source = repository_root / "backend_resources/courses/g3_math/secondary_1/n1/v1"
    course_root = tmp_path / "course"
    shutil.copytree(source, course_root)

    thin_path = course_root / "lessons/n5-lesson-01.json"
    thin_lesson = json.loads(thin_path.read_text())
    thin_lesson["sections"] = thin_lesson["sections"][:4]
    # The gate warns on drafts and blocks reviewed lessons, so start from an unreviewed draft.
    thin_lesson["status"] = "draft"
    thin_path.write_text(json.dumps(thin_lesson))

    draft_report = validate_course(course_root, course_bank_root)
    assert "lesson_notes_thin" in {issue.code for issue in draft_report.warnings}

    publish_report = validate_course(course_root, course_bank_root, publish=True)
    assert "lesson_notes_thin" in {issue.code for issue in publish_report.errors}

    thin_lesson["status"] = "reviewed"
    thin_lesson["provenance"].update(
        {
            "reviewed_at": "2026-10-13T12:00:00+08:00",
            "reviewed_by": "Test reviewer",
            "review_notes": "Structural gate test.",
        }
    )
    thin_path.write_text(json.dumps(thin_lesson))
    reviewed_report = validate_course(course_root, course_bank_root)
    assert "lesson_notes_thin" in {issue.code for issue in reviewed_report.errors}


def test_secondary_1_course_passes_the_publish_check(repository_root, course_bank_root):
    course_root = repository_root / "backend_resources/courses/g3_math/secondary_1/n1/v1"
    report = validate_course(course_root, course_bank_root, publish=True)

    assert report.valid, report.errors


def test_secondary_1_course_cannot_publish_while_course_lessons_and_questions_are_drafts(
    repository_root, tmp_path
):
    source = repository_root / "backend_resources"
    target = tmp_path / "backend_resources"
    bank_root = unpublish(
        shutil.copytree(source / "question_bank/g3_math", target / "question_bank/g3_math")
    )
    shutil.copytree(source / "question_bank/schema", target / "question_bank/schema")
    shutil.copytree(source / "syllabi", target / "syllabi")
    course_root = unpublish(
        shutil.copytree(
            repository_root / "backend_resources/courses/g3_math/secondary_1/n1/v1",
            tmp_path / "course",
        )
    )
    report = validate_course(course_root, bank_root, publish=True)

    assert not report.valid
    codes = {issue.code for issue in report.errors}
    assert "course_review_required" in codes
    assert "lesson_review_required" in codes
    assert "question_bank_review_required" in codes


def test_generated_course_schemas_match_models(repository_root):
    schemas = schema_documents()

    assert schemas["course-v1.schema.json"] == Course.model_json_schema()
    assert schemas["lesson-v1.schema.json"] == Lesson.model_json_schema()
    assert schemas["question-pools-v1.schema.json"] == QuestionPools.model_json_schema()
    schema_root = repository_root / "backend_resources/courses/schema"
    for filename, schema in schemas.items():
        Draft202012Validator.check_schema(schema)
        assert json.loads((schema_root / filename).read_text()) == schema


def test_worked_example_steps_are_explicit_and_ordered(repository_root):
    lesson_path = (
        repository_root
        / "backend_resources/courses/g3_math/secondary_1/n1/v1/lessons/n1-lesson-01.json"
    )
    payload = json.loads(lesson_path.read_text())
    payload["sections"] = [
        {
            "stable_key": "prime-example",
            "position": 1,
            "type": "worked_example",
            "title": "Factorise 12",
            "prompt": [
                {"type": "text", "text": "Write 12 as a product of prime factors."}
            ],
            "steps": [
                {
                    "position": 1,
                    "content": [{"type": "display_math", "latex": "12=2\\times6"}],
                },
                {
                    "position": 2,
                    "content": [{"type": "display_math", "latex": "12=2^2\\times3"}],
                },
            ],
            "verification_note": "Both bases are prime and their product is 12.",
        }
    ]

    lesson = Lesson.model_validate(payload)
    assert lesson.sections[0].steps[1].position == 2

    payload["sections"][0]["steps"][1]["position"] = 3
    with pytest.raises(ValidationError, match="consecutive from 1"):
        Lesson.model_validate(payload)


def test_all_questions_are_allocated_once(repository_root, course_bank_root):
    course_root = repository_root / "backend_resources/courses/g3_math/secondary_1/n1/v1"
    report = validate_course(course_root, course_bank_root)
    allocated = [
        item.question_key for pool in report.pools.pools for item in pool.items
    ]

    assert len(allocated) == 1120
    assert len(set(allocated)) == 1120


def test_mixed_topic_pilot_questions_stay_out_of_learner_pools(
    repository_root, course_bank_root, tmp_path
):
    """Questions in a -mixed-b batch are review-only: unpooled is fine, pooled is an error."""
    source = repository_root / "backend_resources/courses/g3_math/secondary_1/n1/v1"
    assert validate_course(source, course_bank_root).valid
    course_root = tmp_path / "course"
    shutil.copytree(source, course_root)
    pool_path = course_root / "question_pools/n2.json"
    payload = json.loads(pool_path.read_text())
    payload["pools"][0]["items"][-1]["question_key"] = "n2-l3-801"
    pool_path.write_text(json.dumps(payload))

    report = validate_course(course_root, course_bank_root)

    assert "pool_contains_review_only_question" in {issue.code for issue in report.errors}


def test_lesson_required_practice_must_match_its_pool(
    repository_root, course_bank_root, tmp_path
):
    source = repository_root / "backend_resources/courses/g3_math/secondary_1/n1/v1"
    course_root = tmp_path / "course"
    shutil.copytree(source, course_root)
    course_path = course_root / "course.json"
    payload = json.loads(course_path.read_text())
    payload["units"][0]["lessons"][0]["required_practice_count"] = 4
    course_path.write_text(json.dumps(payload))

    report = validate_course(course_root, course_bank_root)

    assert not report.valid
    assert "required_practice_count" in {issue.code for issue in report.errors}


def test_angle_type_diagram_rays_must_match_the_declared_classification(
    repository_root, course_bank_root, tmp_path
):
    source = repository_root / "backend_resources/courses/g3_math/secondary_1/n1/v1"
    course_root = tmp_path / "course"
    shutil.copytree(source, course_root)
    lesson_path = course_root / "lessons/g1-lesson-01.json"
    lesson = json.loads(lesson_path.read_text())
    asset = lesson["assets"][0]
    svg_path = course_root / asset["path"]
    svg = svg_path.read_text()
    # Swing the obtuse angle's second ray from 120° to 60° without changing its labels.
    tampered = svg.replace(
        '<line data-segment="VobtuseRobtuse" x1="205" y1="455" x2="130" y2="325.1"',
        '<line data-segment="VobtuseRobtuse" x1="205" y1="455" x2="280" y2="325.1"',
        1,
    )
    assert tampered != svg
    svg = tampered
    svg_path.write_text(svg)
    asset["sha256"] = hashlib.sha256(svg_path.read_bytes()).hexdigest()
    lesson_path.write_text(json.dumps(lesson))

    report = validate_course(course_root, course_bank_root)

    assert not report.valid
    assert "geometry_angle_measure" in {issue.code for issue in report.errors}
