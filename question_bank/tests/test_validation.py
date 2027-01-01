import hashlib
import json
import shutil

from jsonschema import Draft202012Validator

from question_bank.content_lint import structural_warnings
from question_bank.geometry_validation import (
    geometry_diagram_issues,
    revisioned_asset_path_issues,
)
from question_bank.models import Question
from question_bank.validation import validate_bank


def test_authored_n1_bank_is_a_valid_complete_draft(bank_root):
    report = validate_bank(bank_root)

    assert report.valid
    # 104 planned questions, one mixed-topic pilot question (n1-l3-801), ten hard extension
    # questions (four challenge, six mock reserve) and the 18 December extension of 20 more
    # (12 difficulty 4, 8 difficulty 5).
    assert len(report.questions) == 135
    assert {question.difficulty for question in report.questions} == {1, 2, 3, 4, 5}
    assert not report.errors
    assert not structural_warnings(report)


def copy_bank(bank_root, tmp_path):
    """Copy one bank with its schema and syllabus, keeping the folder layout validation expects."""
    resources = bank_root.parents[4]
    target = tmp_path / "backend_resources"
    copied = target / bank_root.relative_to(resources)
    shutil.copytree(bank_root, copied)
    shutil.copytree(resources / "question_bank/schema", target / "question_bank/schema")
    shutil.copytree(resources / "syllabi", target / "syllabi")
    return copied


def test_published_n1_bank_passes_the_publish_check(bank_root):
    report = validate_bank(bank_root, publish=True)

    assert report.valid, report.errors


def test_unreviewed_draft_cannot_be_published(bank_root, tmp_path):
    bank_root = copy_bank(bank_root, tmp_path)
    draft_path = sorted((bank_root / "questions").glob("*.json"))[0]
    draft = json.loads(draft_path.read_text())
    draft["status"] = "draft"
    draft_path.write_text(json.dumps(draft))
    report = validate_bank(bank_root, publish=True)

    assert not report.valid
    unreviewed = [
        path for path in (bank_root / "questions").glob("*.json")
        if json.loads(path.read_text())["status"] != "published"
    ]
    assert unreviewed
    assert len([issue for issue in report.errors if issue.code == "review_required"]) == len(
        unreviewed
    )


def test_changed_assets_use_a_revisioned_storage_path():
    assert revisioned_asset_path_issues("assets/angle.svg", 2) == []
    assert revisioned_asset_path_issues("assets/angle.svg", 1, minimum_revision=2) == []
    assert revisioned_asset_path_issues("assets/angle-r2.svg", 2, minimum_revision=2) == []
    assert revisioned_asset_path_issues("assets/angle.svg", 2, minimum_revision=2) == [
        (
            "asset_revision_path",
            "Revision 2 assets require an -r2 filename before the extension.",
        )
    ]
    assert revisioned_asset_path_issues("assets/angle-r3.svg", 3) == []
    assert revisioned_asset_path_issues("assets/angle.svg", 3) == [
        (
            "asset_revision_path",
            "Revision 3 assets require an -r3 filename before the extension.",
        )
    ]


def test_declared_angle_marker_must_touch_both_rays(tmp_path):
    svg_path = tmp_path / "angle.svg"
    svg_path.write_text(
        '<svg xmlns="http://www.w3.org/2000/svg">'
        '<path data-angle-marker="target" d="M 10 0 A 10 10 0 0 1 0 10"/>'
        "</svg>"
    )
    spec = {
        "angle_markers": [
            {
                "marker_key": "target",
                "center": [0, 0],
                "radius": 10,
                "start_ray_point": [20, 0],
                "end_ray_point": [0, 20],
                "large_arc": 0,
                "sweep": 1,
            }
        ]
    }

    assert geometry_diagram_issues(svg_path, spec) == []

    svg_path.write_text(
        '<svg xmlns="http://www.w3.org/2000/svg">'
        '<path data-angle-marker="target" d="M 10 0 A 10 10 0 0 1 4 10"/>'
        "</svg>"
    )

    assert {
        code for code, _ in geometry_diagram_issues(svg_path, spec)
    } == {"geometry_angle_marker_end", "geometry_angle_marker_radius"}


def test_withheld_geometry_values_cannot_appear_in_svg_or_alt_text(tmp_path):
    svg_path = tmp_path / "answer-leak.svg"
    svg_path.write_text(
        '<svg xmlns="http://www.w3.org/2000/svg"><text>45°</text></svg>'
    )
    spec = {"forbidden_visible_labels": ["45°", "45 degrees"]}

    issues = geometry_diagram_issues(
        svg_path, spec, "An octagon showing a central angle of 45 degrees."
    )

    assert [code for code, _ in issues] == [
        "geometry_answer_leak",
        "geometry_answer_leak",
    ]


def test_every_question_matches_the_source_contract(bank_root):
    schema_path = bank_root.parents[3] / "schema" / "question-v1.schema.json"
    schema = json.loads(schema_path.read_text())
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema)
    for path in sorted((bank_root / "questions").glob("*.json")):
        payload = json.loads(path.read_text())
        assert not list(validator.iter_errors(payload))
        question = Question.model_validate(payload)
        assert question.stable_key == path.stem
        assert sum(part.marks for part in question.parts) == question.total_marks
        assert all([hint.stage for hint in part.hints] == [1, 2] for part in question.parts)


def test_blueprint_totals_remain_consistent(bank_root):
    blueprint = json.loads((bank_root / "blueprint.json").read_text())
    totals = {
        str(level): sum(
            row["difficulty_counts"][str(level)] for row in blueprint["outcome_distribution"]
        )
        for level in (1, 2, 3, 4, 5)
    }

    # The standard 104-question target plus the mixed-topic pilot question n1-l3-801 and ten
    # hard extension questions, after the December 2026 re-rating of every d3-d5 question and
    # the stage 3 rewrite and its independent audit (20 Dec 2026), which relabelled nine N1
    # questions to honest levels.
    assert totals == blueprint["difficulty_distribution"] == {
        "1": 21,
        "2": 58,
        "3": 39,
        "4": 16,
        "5": 1,
    }
    assert sum(row["total"] for row in blueprint["outcome_distribution"]) == 135


def test_question_angle_diagram_rays_must_match_the_declared_classification(
    repository_root, tmp_path
):
    source = (
        repository_root
        / "backend_resources/question_bank/g3_math/secondary_1/g1/v1"
    )
    bank_root = tmp_path / "question_bank/g3_math/secondary_1/g1/v1"
    shutil.copytree(source, bank_root)
    shutil.copytree(
        repository_root / "backend_resources/question_bank/schema",
        tmp_path / "question_bank/schema",
    )
    question_path = bank_root / "questions/g1-l1-001.json"
    question = json.loads(question_path.read_text())
    # This item is text-only now, so reattach its kept legacy angle-type figure.
    asset = {
        "asset_key": "g1-l1-001-diagram",
        "kind": "geometry",
        "format": "svg",
        "path": "assets/g1-l1-001-diagram-r3.svg",
        "alt_text": "Schematic of four angle types.",
        "generation_spec": {
            "renderer": "nextscholar-geometry-svg-v1",
            "diagram_kind": "angle_types",
            "question_key": "g1-l1-001",
            "outcome": "1.1",
            "not_to_scale": True,
            "angle_measures": {"acute": 60, "right": 90, "obtuse": 120, "reflex": 240},
        },
        "width": 940,
        "height": 390,
    }
    question["revision"] = 3
    question["assets"] = [asset]
    question["stem"] = [{"type": "asset_ref", "asset_key": asset["asset_key"]}]
    svg_path = bank_root / asset["path"]
    svg = svg_path.read_text().replace(
        '<line x1="520" y1="230" x2="628.25" y2="292.5"/>',
        '<line x1="520" y1="230" x2="628.25" y2="167.5"/>',
        1,
    )
    svg_path.write_text(svg)
    asset["sha256"] = hashlib.sha256(svg_path.read_bytes()).hexdigest()
    question_path.write_text(json.dumps(question))

    report = validate_bank(
        bank_root,
        catalogue_path=repository_root
        / "backend_resources/syllabi/g3_math/v1/catalogue.json",
    )

    assert not report.valid
    assert "geometry_angle_measure" in {issue.code for issue in report.errors}
