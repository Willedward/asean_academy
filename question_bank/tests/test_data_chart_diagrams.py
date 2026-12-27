import json
import shutil
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path

import pytest

from question_bank.diagram_checks import text_layout_issues
from question_bank.diagrams import DATA_CHART_RENDERER, charts
from question_bank.diagrams.questions import render_question_asset
from question_bank.diagrams.regenerate import DATA_DISPLAY_STEM, regenerate_batch
from question_bank.geometry_validation import geometry_diagram_findings
from question_bank.validation import validate_bank

SAMPLES = {
    "balance_scale": {"left": "2x + 3", "right": "11", "balanced": True},
    "coordinate_points": {
        "x_min": -6,
        "x_max": 6,
        "y_min": -4,
        "y_max": 4,
        "points": [
            {"x": -4, "y": 3, "label": "A(−4, 3)", "dx": -14, "dy": -16, "anchor": "end"},
            {"x": 4, "y": 3, "label": "A′(4, 3)", "dx": 14, "dy": -16},
        ],
        "alt_text": "Coordinate grid with A at (−4, 3) and A′ at (4, 3).",
    },
    "bar_chart": {
        "categories": ["Mon", "Tue", "Wed"],
        "values": [6, 9, 7],
        "y_max": 10,
        "tick_step": 2,
    },
    "line_chart": {
        "categories": ["10:00", "12:00", "14:00"],
        "values": [24, 27, 25],
        "y_min": 20,
        "y_max": 30,
        "tick_step": 2,
    },
    "pictogram": {"rows": [{"label": "Votes", "count": 3}], "key": 4, "symbol": "★"},
    "vertical_scale": {
        "ticks": [0, 5, 10, 15, 20, 25, 30, 35, 40],
        "points": [{"tick_index": 3, "label": "A"}, {"tick_index": 8, "label": "B"}],
    },
    "dot_plot": {"values": [3, 5, 6, 5, 7, 5, 4]},
    "scaled_icons": {
        "shape": "circle",
        "items": [
            {"label": "Value 25", "caption": "diameter 1 unit", "width": 1},
            {"label": "Value 100", "caption": "diameter 4 units", "width": 4},
        ],
    },
    "stem_leaf": {
        "rows": [{"stem": 4, "leaves": [1, 3, 4, 7, 8]}],
        "key": "4 | 1 means 41",
    },
    "histogram": {
        "bins": [
            {"start": 0, "end": 10, "height": 4},
            {"start": 10, "end": 20, "height": 6},
            {"start": 20, "end": 30, "height": 5},
        ],
        "y_max": 6,
        "tick_step": 1,
    },
    "probability_scale": {"value": 0.35},
    "spinner": {"labels": ["R", "R", "B", "G"]},
    "pie_chart": {"labels": ["Sector", "Rest"], "values": [1, 3]},
    "data_table": {
        "columns": ["Chess", "Coding"],
        "rows": ["Group 1", "Group 2"],
        "cells": [[17, 11], [14, None]],
    },
    "number_line": {"boundary": 4, "relation": "<="},
    "coordinate_line": {
        "a": 2,
        "b": 3,
        "c": 18,
        "point_x": 3,
        "x_min": -1,
        "x_max": 8,
        "y_min": -1,
        "y_max": 8,
    },
    "quadratic_graph": {"roots": [-5, 3], "a": 1, "x_min": -7, "x_max": 5},
    "line_graph": {
        "lines": [
            {"a": 1, "b": 1, "c": 8, "label": "x + y = 8", "label_x": 6.3, "label_y": 2.6},
            {"a": 4, "b": 3, "c": 29, "label": "4x + 3y = 29", "label_x": 1.6, "label_y": 9.4},
        ],
        "x_min": -1,
        "x_max": 9,
        "y_min": -1,
        "y_max": 10,
        "points": [{"x": 5, "y": 3, "label": "(5, 3)", "dx": -16, "dy": -12, "anchor": "end"}],
        "alt_text": "Lines x + y = 8 and 4x + 3y = 29 crossing at (5, 3).",
    },
    "proportion_graph": {
        "kind": "inverse",
        "k": 12,
        "x_max": 12,
        "y_max": 12,
        "tick_step": 2,
        "points": [{"x": 2}, {"x": 4}],
        "alt_text": "Curve y = 12/x through (2, 6) and (4, 3).",
    },
    "scale_squares": {
        "map_side": "2 cm",
        "map_area": "4 cm²",
        "map_caption": "on the map",
        "real_side": "1 km",
        "real_area": "1 km²",
        "real_caption": "in reality",
        "scale_label": "1 : 50 000",
        "alt_text": "A 2 cm map square, area 4 cm², represents a 1 km square, area 1 km².",
    },
    "parabola_graph": {
        "a": 1,
        "b": -6,
        "c": 5,
        "x_min": -1,
        "x_max": 7,
        "y_min": -5,
        "y_max": 6,
        "axis_label": "x = 3",
        "points": [{"x": 1, "label": 1, "dx": 12, "dy": -14}],
        "alt_text": "Parabola y = x² − 6x + 5 with axis x = 3 through (1, 0).",
    },
}


def findings(diagram, svg=None, spec=None, alt_text=None):
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / "chart.svg"
        path.write_text(svg or diagram.svg)
        return geometry_diagram_findings(
            path,
            spec or diagram.generation_spec,
            diagram.alt_text if alt_text is None else alt_text,
            strict=True,
        )


@pytest.mark.parametrize(("template", "inputs"), SAMPLES.items())
def test_checked_chart_templates_are_deterministic_and_validate(template, inputs):
    first = charts.TEMPLATES[template](inputs)
    second = charts.TEMPLATES[template](inputs)

    assert first.svg == second.svg
    assert first.generation_spec == second.generation_spec
    assert first.generation_spec["renderer"] == DATA_CHART_RENDERER
    assert first.generation_spec["min_phone_font_px"] >= 12
    assert findings(first) == []


def test_line_graph_can_colour_each_label_like_its_line():
    plain = charts.line_graph(SAMPLES["line_graph"])
    matched = charts.line_graph({**SAMPLES["line_graph"], "matched_label_colours": True})

    assert f'fill="{charts.INK}">4x + 3y = 29<' in plain.svg
    assert f'fill="{charts.SECONDARY_DARK}">4x + 3y = 29<' in matched.svg
    assert f'stroke="{charts.SECONDARY_DARK}"' in matched.svg
    assert findings(matched) == []


def test_parabola_graph_can_leave_out_chosen_y_numbers():
    inputs = {"a": 1, "b": -2, "c": -3, "x_min": -3, "x_max": 5, "y_min": -5, "y_max": 6,
              "alt_text": "Graph of y = x² − 2x − 3."}
    plain = charts.parabola_graph(inputs)
    skipped = charts.parabola_graph({**inputs, "skip_y_ticks": [-1, -2]})

    assert ">-1<" in plain.svg or ">−1<" in plain.svg
    assert skipped.svg.count(">-2<") + skipped.svg.count(">−2<") == plain.svg.count(">-2<") + plain.svg.count(">−2<") - 1
    assert findings(skipped) == []


def test_chart_validator_detects_a_changed_bar_height():
    diagram = charts.bar_chart(SAMPLES["bar_chart"])
    svg = diagram.svg.replace('data-chart-mark="bar-1"', 'data-chart-mark="bar-1"')
    expected = diagram.generation_spec["chart_marks"][1]["geometry"]["height"]
    svg = svg.replace(f'height="{expected}"', 'height="1"', 1)

    assert "chart_mark_geometry" in {finding.code for finding in findings(diagram, svg=svg)}


def test_chart_validator_recomputes_metadata_from_inputs():
    diagram = charts.dot_plot(SAMPLES["dot_plot"])
    spec = json.loads(json.dumps(diagram.generation_spec))
    spec["chart_marks"][0]["value"] = "99"

    assert "chart_metadata_mismatch" in {finding.code for finding in findings(diagram, spec=spec)}


def test_chart_validator_detects_changed_visible_text():
    diagram = charts.bar_chart(SAMPLES["bar_chart"])
    svg = diagram.svg.replace(">Tue</text>", ">Thu</text>")

    assert "chart_visible_text_mismatch" in {finding.code for finding in findings(diagram, svg=svg)}


def test_chart_validator_does_not_allow_forbidden_labels_to_be_removed():
    diagram = charts.bar_chart({**SAMPLES["bar_chart"], "forbidden_visible_labels": ["9"]})
    spec = json.loads(json.dumps(diagram.generation_spec))
    spec["forbidden_visible_labels"] = []

    assert "chart_metadata_mismatch" in {finding.code for finding in findings(diagram, spec=spec)}


def test_stored_chart_request_renders_through_question_pipeline():
    inputs = SAMPLES["probability_scale"]
    question = {
        "stable_key": "s2-l1-513",
        "school_level": "secondary_2",
        "topic_code": "S2",
        "primary_outcome": "2.1",
        "stem": [],
        "parts": [
            {
                "prompt": [{"type": "text", "text": "Read the marked probability."}],
                "response": {"canonical_answer": "35", "accepted_answers": []},
            }
        ],
    }
    asset = {
        "generation_spec": {
            "renderer": DATA_CHART_RENDERER,
            "template": "probability_scale",
            "inputs": inputs,
        }
    }

    diagram = render_question_asset(question, asset)

    assert diagram.generation_spec["question_key"] == "s2-l1-513"
    assert diagram.generation_spec["template"] == "probability_scale"
    assert findings(diagram) == []


def test_number_line_distinguishes_open_and_closed_boundaries():
    closed = charts.number_line({"boundary": 4, "relation": "<="})
    opened = charts.number_line({"boundary": 4, "relation": "<"})

    assert 'data-chart-kind="closed-boundary"' in closed.svg
    assert 'data-chart-kind="open-boundary"' in opened.svg
    assert 'data-direction="left"' in closed.svg


def test_number_line_can_show_a_bounded_interval():
    diagram = charts.number_line(
        {
            "boundary": -3,
            "relation": ">",
            "upper_boundary": 5,
            "upper_relation": "<=",
            "x_min": -5,
            "x_max": 7,
        }
    )
    kinds = {
        mark["key"]: mark["kind"] for mark in diagram.generation_spec["chart_marks"]
    }

    assert kinds == {"boundary": "open-boundary", "upper-boundary": "closed-boundary"}
    assert 'data-role="solution-segment"' in diagram.svg
    assert "solution-ray" not in diagram.svg
    assert "greater than -3 and less than or equal to 5" in diagram.alt_text

    single = charts.number_line({"boundary": 6, "relation": "<"})
    assert 'data-role="solution-ray"' in single.svg
    assert "solution-segment" not in single.svg


def test_number_line_interval_rejects_impossible_bounds():
    with pytest.raises(ValueError, match="upper_boundary"):
        charts.number_line(
            {"boundary": 5, "relation": ">", "upper_boundary": 1, "upper_relation": "<"}
        )
def test_bar_chart_can_leave_a_bar_unknown_and_label_the_others():
    diagram = charts.bar_chart(
        {
            "categories": ["A", "B", "C"],
            "values": [18, 25, None],
            "show_values": True,
            "y_max": 35,
            "tick_step": 5,
        }
    )
    marks = {mark["key"]: mark for mark in diagram.generation_spec["chart_marks"]}

    assert marks["bar-2"]["kind"] == "unknown-bar"
    assert marks["bar-2"]["value"] == "?"
    assert "C: unknown" in diagram.alt_text
    assert ">25</text>" in diagram.svg
    assert findings(diagram) == []


def test_bar_chart_can_title_its_horizontal_axis():
    bar = {"categories": ["Mon", "Tue"], "values": [4, 5], "y_max": 6, "tick_step": 1}
    titled = charts.bar_chart({**bar, "x_label": "Day of the week"})

    assert ">Day of the week</text>" in titled.svg
    assert charts.bar_chart(bar).svg == charts.bar_chart({**bar, "x_label": ""}).svg
    assert findings(titled) == []
    assert text_layout_issues(ET.fromstring(titled.svg), check_strokes=True) == []


def test_pictogram_key_can_name_its_unit():
    rows = {"rows": [{"label": "May", "count": 2.5}], "key": 8}
    with_unit = charts.pictogram({**rows, "unit": "bicycles"})

    assert "Key: ★ represents 8 bicycles</text>" in with_unit.svg
    assert charts.pictogram(rows).svg == charts.pictogram({**rows, "unit": ""}).svg
    assert findings(with_unit) == []


def test_chart_options_default_to_the_existing_rendering():
    bar = {"categories": ["A"], "values": [4], "y_max": 5, "tick_step": 1}
    assert charts.bar_chart(bar).svg == charts.bar_chart({**bar, "show_values": False}).svg

    line = {"categories": ["A", "B"], "values": [4, 5], "y_max": 5, "tick_step": 1}
    assert charts.line_chart(line).svg == charts.line_chart({**line, "axis_break": False}).svg
    assert "axis-break" in charts.line_chart({**line, "axis_break": True}).svg

    rows = {"rows": [{"label": "A", "count": 2}], "key": 7}
    assert charts.pictogram(rows).svg == charts.pictogram({**rows, "show_key": True}).svg
    assert "Key:" not in charts.pictogram({**rows, "show_key": False}).svg

    scale = {"ticks": [0, 5, 10]}
    assert (
        charts.vertical_scale(scale).svg
        == charts.vertical_scale({**scale, "orientation": "vertical"}).svg
    )


def test_dot_plot_can_name_its_axis_without_moving_the_dots():
    plain = charts.dot_plot(SAMPLES["dot_plot"])
    named = charts.dot_plot({**SAMPLES["dot_plot"], "x_label": "Number of books read"})
    assert "Number of books read" in named.svg
    assert "Number of books read" not in plain.svg
    assert named.generation_spec["chart_marks"] == plain.generation_spec["chart_marks"]
    assert named.generation_spec["chart_ticks"] == plain.generation_spec["chart_ticks"]


def test_bar_and_line_charts_can_name_the_category_axis_without_moving_marks():
    for name in ("bar_chart", "line_chart"):
        render = getattr(charts, name)
        plain = render(SAMPLES[name])
        named = render({**SAMPLES[name], "x_label": "Month"})
        assert ">Month<" in named.svg
        assert ">Month<" not in plain.svg
        assert named.generation_spec["chart_marks"] == plain.generation_spec["chart_marks"]
        assert named.generation_spec["chart_ticks"] == plain.generation_spec["chart_ticks"]


def test_dot_plot_can_number_every_fifth_tick_on_a_long_scale():
    inputs = {"values": [12, 15, 37], "x_min": 10, "x_max": 40}
    plain = charts.dot_plot(inputs)
    sparse = charts.dot_plot({**inputs, "label_step": 5})
    assert ">11<" in plain.svg and ">11<" not in sparse.svg
    assert ">15<" in sparse.svg and ">40<" in sparse.svg
    assert sparse.generation_spec["chart_marks"] == plain.generation_spec["chart_marks"]
    assert sparse.generation_spec["chart_ticks"] == plain.generation_spec["chart_ticks"]


def test_pie_chart_can_fill_each_sector_with_its_named_colour():
    inputs = {"labels": ["Red", "Blue"], "values": [1, 3]}
    plain = charts.pie_chart(inputs)
    filled = charts.pie_chart({**inputs, "fills": ["#f4b6b0", "#bcd7f2"]})
    assert "#f4b6b0" in filled.svg and "#f4b6b0" not in plain.svg
    assert [mark["key"] for mark in filled.generation_spec["chart_marks"]] == [
        mark["key"] for mark in plain.generation_spec["chart_marks"]
    ]
    with pytest.raises(ValueError):
        charts.pie_chart({**inputs, "fills": ["#f4b6b0"]})


def test_histogram_can_show_an_unknown_bin_as_a_question_mark_only():
    bins = [{"start": 0, "end": 5, "height": 2}, {"start": 5, "end": 15, "height": None}]
    base = {"bins": bins, "y_max": 6, "tick_step": 1, "y_label": "Frequency density"}
    outlined = charts.histogram(base)
    plain = charts.histogram({**base, "unknown_style": "question_mark"})
    assert "stroke-dasharray" in outlined.svg
    assert "stroke-dasharray" not in plain.svg
    missing = plain.generation_spec["chart_marks"][-1]
    assert missing["kind"] == "missing-histogram-bin"
    assert float(missing["geometry"]["height"]) == 0
    assert findings(plain) == []


def test_horizontal_scale_declares_x_ticks():
    diagram = charts.vertical_scale({"ticks": [2019, 2020, 2023], "orientation": "horizontal"})

    assert {tick["axis"] for tick in diagram.generation_spec["chart_ticks"]} == {"x"}
    assert findings(diagram) == []


def test_histogram_can_mark_a_bin_as_unknown_without_inventing_its_height():
    diagram = charts.histogram(
        {
            "bins": [
                {"start": 0, "end": 5, "height": 2.6},
                {"start": 5, "end": 10, "height": 3.8},
                {"start": 10, "end": 15, "height": 2.2},
                {"start": 15, "end": 23, "height": None},
            ],
            "y_max": 4,
            "tick_step": 1,
            "y_label": "Frequency density",
            "forbidden_visible_labels": ["2.5"],
        }
    )

    missing = diagram.generation_spec["chart_marks"][-1]
    assert missing["kind"] == "missing-histogram-bin"
    assert missing["value"] == "unknown"
    assert 'stroke-dasharray="10 8"' in diagram.svg
    assert ">?</text>" in diagram.svg
    assert "unknown" in diagram.alt_text
    assert findings(diagram) == []


def test_pictogram_marks_record_the_value_represented_by_each_symbol():
    diagram = charts.pictogram(
        {"rows": [{"label": "Votes", "count": 2.5}], "key": 4, "symbol": "★"}
    )

    assert [mark["value"] for mark in diagram.generation_spec["chart_marks"]] == [
        "4",
        "4",
        "2",
    ]
    assert "Votes has 2.5 symbols" in diagram.alt_text


def test_explicit_forbidden_labels_are_checked_for_answer_leaks():
    diagram = charts.bar_chart(
        {
            **SAMPLES["bar_chart"],
            "forbidden_visible_labels": ["9"],
        }
    )

    assert "geometry_answer_leak" in {finding.code for finding in findings(diagram)}


def test_explicit_chart_request_applies_revisioned_asset(repository_root, tmp_path):
    source = repository_root / "backend_resources/question_bank/g3_math/secondary_1/s1/v1"
    bank = tmp_path / "backend_resources/question_bank/g3_math/secondary_1/s1/v1"
    shutil.copytree(source, bank)
    shutil.copytree(
        repository_root / "backend_resources/question_bank/schema",
        tmp_path / "backend_resources/question_bank/schema",
    )
    request = {
        "s1-l3-001": {
            "template": "data_table",
            "inputs": {
                "columns": ["Choice A", "Choice B"],
                "rows": ["Row 1", "Row 2"],
                "cells": [[17, 11], [14, None]],
                "forbidden_visible_labels": ["18"],
            },
        }
    }

    before = json.loads((bank / "questions/s1-l3-001.json").read_text())
    report = regenerate_batch(
        bank,
        "B001",
        apply=True,
        add=["s1-l3-001"],
        renderer=DATA_CHART_RENDERER,
        requests=request,
    )

    assert report.ok, report.as_dict()
    question = json.loads((bank / "questions/s1-l3-001.json").read_text())
    [asset] = question["assets"]
    # The question already has its table, so the stored figure is kept unchanged.
    assert question["revision"] == before["revision"]
    assert question["stem"][:2] == [
        {"type": "text", "text": DATA_DISPLAY_STEM},
        {"type": "asset_ref", "asset_key": "s1-l3-001-diagram"},
    ]
    assert asset["kind"] == "chart"
    assert asset["path"] == f"assets/s1-l3-001-diagram-r{before['revision']}.svg"
    assert asset["generation_spec"]["template"] == "data_table"
    validation = validate_bank(
        bank,
        catalogue_path=repository_root / "backend_resources/syllabi/g3_math/v1/catalogue.json",
        strict_geometry=True,
    )
    assert validation.valid, validation.errors


def test_quadratic_graph_can_hide_the_axis_of_symmetry():
    inputs = {"roots": [-7, 1], "a": 1, "x_min": -9, "x_max": 3}

    shown = charts.quadratic_graph(inputs)
    hidden = charts.quadratic_graph({**inputs, "show_symmetry": False})

    assert 'data-role="axis-of-symmetry"' in shown.svg
    assert 'data-role="axis-of-symmetry"' not in hidden.svg
    assert not [mark for mark in hidden.generation_spec["chart_marks"] if mark["key"] == "vertex"]
    assert findings(hidden) == []


def test_balance_scale_keeps_labels_clear_of_every_string_and_has_no_caption():
    diagram = charts.balance_scale(SAMPLES["balance_scale"])
    root = ET.fromstring(diagram.svg)

    assert text_layout_issues(root, check_strokes=True) == []
    texts = [node.text for node in root.iter() if node.tag.endswith("text")]
    assert texts == ["2x + 3", "11"]
    assert diagram.generation_spec["balanced"] is True
    assert [mark["value"] for mark in diagram.generation_spec["chart_marks"]] == [
        "level",
        "2x + 3",
        "11",
    ]
    # Two strings per pan, each ending on its pan's rim.
    assert diagram.svg.count('data-role="string"') == 4


def test_balance_scale_refuses_an_unbalanced_beam_or_a_label_too_wide_for_its_pan():
    with pytest.raises(ValueError, match="level"):
        charts.balance_scale({"left": "x", "right": "5", "balanced": False})
    with pytest.raises(ValueError, match="too wide"):
        charts.balance_scale({"left": "3x + 14 + 2x", "right": "11"})


def test_sec1_s1_diagram_audit_records_one_decision_per_question(repository_root):
    bank = repository_root / "backend_resources/question_bank/g3_math/secondary_1/s1/v1"
    audit = json.loads((bank / "diagram_audit.json").read_text())
    questions = {
        path.stem: json.loads(path.read_text()) for path in (bank / "questions").glob("*.json")
    }
    decisions = {item["question_key"]: item for item in audit["decisions"]}

    assert audit["bank_key"] == "g3-sec1-s1-v1"
    assert set(decisions) == set(questions)
    assert audit["audited_question_count"] == len(questions)
    drawn = {key for key, question in questions.items() if question["assets"]}
    assert audit["diagram_question_count"] == len(drawn)
    for key, item in decisions.items():
        if key in drawn:
            assert item["decision"] == "diagram_added"
            assert item["asset_key"] == questions[key]["assets"][0]["asset_key"]
        else:
            assert item["decision"] == "text_sufficient"
        assert item["reason"]


def test_coordinate_points_numbers_both_axes_and_keeps_points_off_the_edge():
    inputs = SAMPLES["coordinate_points"]
    diagram = charts.coordinate_points(inputs)
    texts = [node.text for node in ET.fromstring(diagram.svg).iter() if node.tag.endswith("text")]

    for value in ("−6", "−1", "1", "6", "−4", "4"):
        assert value in texts
    ticks = {(tick["axis"], tick["value"]) for tick in diagram.generation_spec["chart_ticks"]}
    assert ("x", "-6") in ticks and ("y", "4") in ticks
    assert [mark["value"] for mark in diagram.generation_spec["chart_marks"]] == ["-4,3", "4,3"]
    with pytest.raises(ValueError, match="edge"):
        charts.coordinate_points({**inputs, "points": [{"x": 6, "y": 3}]})


def test_coordinate_points_draws_optional_shapes_and_notes_in_grid_units():
    inputs = {
        **SAMPLES["coordinate_points"],
        "polygons": [
            {"points": [[-4, -2], [3, -2], [3, 4], [-4, 4]], "dashed": True},
            {"points": [[-4, 1], [3, -2], [1, 4]], "shaded": True},
        ],
        "segments": [{"from": [-6, -3], "to": [6, 3], "accent": True}],
        "notes": [{"x": 0, "y": -3, "text": "4 across"}],
    }
    plain = charts.coordinate_points(SAMPLES["coordinate_points"])
    diagram = charts.coordinate_points(inputs)
    root = ET.fromstring(diagram.svg)
    roles = {node.attrib.get("data-role") for node in root.iter()}
    texts = [node.text for node in root.iter() if node.tag.endswith("text")]

    assert {"polygon-0", "polygon-1", "segment-0"} <= roles
    assert "4 across" in texts
    assert "polygon-0" not in plain.svg and "segment-0" not in plain.svg
    with pytest.raises(ValueError, match="corner"):
        charts.coordinate_points({**inputs, "segments": [{"from": [-7, 0], "to": [0, 0]}]})


def test_line_graph_fixed_axis_numbers_keep_negatives_in_place():
    inputs = {
        "lines": [{"a": -2, "b": 1, "c": 1}],
        "x_min": -3,
        "x_max": 3,
        "y_min": -3,
        "y_max": 5,
        "points": [{"x": 0, "y": 1, "label": "(0, 1)"}],
        "alt_text": "The line y = 2x + 1.",
    }
    plain = charts.line_graph(inputs)
    fixed = charts.line_graph({**inputs, "fixed_axis_numbers": True})
    plain_texts = [n.text for n in ET.fromstring(plain.svg).iter() if n.tag.endswith("text")]
    fixed_texts = [n.text for n in ET.fromstring(fixed.svg).iter() if n.tag.endswith("text")]

    assert "−3" not in plain_texts and "O" in plain_texts
    assert {"−3", "−2", "3", "5"} <= set(fixed_texts)
    assert "O" not in fixed_texts


def _labels_crossing_plotted_marks(svg):
    """Text boxes that a plotted line, curve or point runs through, ignoring plated labels."""
    from question_bank.svg_metrics import iter_texts, path_polylines, segment_box_distance

    root = ET.fromstring(svg)
    segments = []
    for element in root.iter():
        if not element.attrib.get("data-chart-mark"):
            continue
        if element.tag.endswith("line"):
            x1, y1, x2, y2 = (float(element.attrib[k]) for k in ("x1", "y1", "x2", "y2"))
            segments.append(((x1, y1), (x2, y2)))
        elif element.tag.endswith("path"):
            for polyline in path_polylines(element.attrib["d"]):
                segments += list(zip(polyline, polyline[1:], strict=False))
        elif element.tag.endswith("circle"):
            x, y, r = (float(element.attrib[k]) for k in ("cx", "cy", "r"))
            segments += [((x - r, y), (x + r, y)), ((x, y - r), (x, y + r))]
    plates = [
        tuple(float(element.attrib[k]) for k in ("x", "y", "width", "height"))
        for element in root.iter()
        if element.attrib.get("data-role") == "label-plate"
    ]

    def plated(box):
        return any(
            x <= box.x0 and y <= box.y0 and box.x1 <= x + w and box.y1 <= y + h
            for x, y, w, h in plates
        )

    return [
        text.text
        for text in iter_texts(root)
        if not plated(text.box)
        and any(segment_box_distance(a, b, text.box) < 2 for a, b in segments)
    ]


GRAPH_CASES = {
    "two_lines_through_axis_numbers": (
        "line_graph",
        {
            "lines": [
                {"a": 1, "b": 1, "c": 8, "label": "x + y = 8", "label_x": 6.3, "label_y": 2.6},
                {"a": 4, "b": 3, "c": 29, "label": "4x + 3y = 29", "label_x": 1.6, "label_y": 9.4},
            ],
            "x_min": -1,
            "x_max": 9,
            "y_min": -1,
            "y_max": 10,
            "points": [{"x": 5, "y": 3, "label": "(5, 3)", "dx": -16, "dy": -12, "anchor": "end"}],
            "alt_text": "Two lines crossing at (5, 3).",
        },
    ),
    "labels_on_crossing_lines": (
        "line_graph",
        {
            "lines": [
                {"a": -2, "b": 1, "c": 1, "label": "y = 2x + 1", "label_x": 1.0, "label_y": 4.2},
                {"a": 1, "b": 1, "c": 1, "label": "y = −x + 1", "label_x": -2.9, "label_y": -1.6},
            ],
            "x_min": -3,
            "x_max": 3,
            "y_min": -3,
            "y_max": 5,
            "points": [{"x": 0, "y": 1, "label": "(0, 1)", "dx": 14, "dy": 24}],
            "alt_text": "Two lines through (0, 1).",
        },
    ),
    "vertex_on_the_y_axis": (
        "parabola_graph",
        {
            "a": 1,
            "b": 0,
            "c": -4,
            "x_min": -3.5,
            "x_max": 3.5,
            "y_min": -5,
            "y_max": 6,
            "points": [{"x": -2, "label": 1}, {"x": 2, "label": 1}, {"x": 0, "label": 1}],
            "alt_text": "Parabola y = x² − 4.",
        },
    ),
}


@pytest.mark.parametrize("case", sorted(GRAPH_CASES))
def test_graph_labels_and_axis_numbers_keep_clear_of_plotted_lines(case):
    template, inputs = GRAPH_CASES[case]
    diagram = charts.TEMPLATES[template](inputs)

    assert _labels_crossing_plotted_marks(diagram.svg) == []
    assert findings(diagram) == []


def test_lesson_graphs_keep_labels_clear_of_plotted_lines(repository_root):
    courses = repository_root / "backend_resources/courses/g3_math"
    checked = 0
    for path in sorted(courses.glob("*/*/v1/lessons/*.json")):
        for asset in json.loads(path.read_text())["assets"]:
            spec = asset["generation_spec"]
            if spec.get("template") in {"line_graph", "parabola_graph"}:
                svg = (path.parent.parent / asset["path"]).read_text()
                assert _labels_crossing_plotted_marks(svg) == [], asset["asset_key"]
                checked += 1
    assert checked >= 9


def test_quadratic_graph_can_move_the_zero_off_the_y_axis():
    inputs = {"roots": [-5, 3], "a": 1, "x_min": -7, "x_max": 5}
    moved = charts.quadratic_graph({**inputs, "clear_labels": True})
    zero = [
        text
        for text in ET.fromstring(moved.svg).iter()
        if text.tag.endswith("text") and text.text == "0"
    ][0]
    axis_x = 90 + 7 / 12 * 590
    assert zero.attrib["text-anchor"] in {"start", "end"}
    assert abs(float(zero.attrib["x"]) - axis_x) >= 9
    assert findings(moved) == []


def test_data_table_can_name_its_header_row_and_end_below_the_table():
    inputs = {"columns": ["-1", "0", "1"], "rows": ["y"], "cells": [[1, 0, 1]]}
    plain = charts.data_table(inputs)
    named = charts.data_table({**inputs, "corner": "x", "compact": True})
    texts = [node.text for node in ET.fromstring(named.svg).iter() if node.tag.endswith("text")]

    assert "x" in texts
    assert named.height < plain.height
    assert findings(named) == []
