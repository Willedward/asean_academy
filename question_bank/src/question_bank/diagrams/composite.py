"""Composite figures for hard multi-step questions (renderer ``nextscholar-composite-figure-svg-v1``).

Each template draws one fixed kind of figure from stored ``generation_spec.inputs``; no figure is
matched from prompt wording. Every coordinate is computed from the givens, the figure is drawn to
scale, and values the learner must find are withheld: only the stated givens are printed.
"""

from __future__ import annotations

import math
from collections.abc import Callable, Sequence
from typing import Any

from .canvas import ACCENT, FILL_ALT, THIN, Canvas
from .common import (
    COMPOSITE_RENDERER,
    Diagram,
    Quantity,
    UnsupportedDiagram,
    base_spec,
    decimal_forms,
    finish,
    layout,
    withheld_labels,
)

POINT_LABEL_SIZE = 24


def _q(item: dict[str, Any]) -> Quantity:
    return Quantity(float(item["value"]), item.get("unit"))


def _forbid(
    answers: Sequence[str], derived: Sequence[float], canvas: Canvas
) -> tuple[list[str], list[dict[str, str]]]:
    candidates = [*answers]
    for value in derived:
        candidates.extend(decimal_forms(value))
    visible = [label["text"] for label in canvas.placed_labels]
    return withheld_labels(candidates, visible)


def _point_label(canvas: Canvas, name: str, direction: tuple[float, float]) -> None:
    x, y = canvas.points[name]
    dx, dy = direction
    size = math.hypot(dx, dy) or 1.0
    dx, dy = dx / size, dy / size
    candidates = [(x + dx * gap, y + dy * gap) for gap in (20, 26, 32, 40, 50)]
    canvas.text(name, candidates, target=f"point:{name}", size=POINT_LABEL_SIZE)


def _spec(canvas, template, inputs, dimensions, forbidden, exemptions, relationships):
    return base_spec(
        renderer=COMPOSITE_RENDERER,
        diagram_kind="composite_figure",
        template=template,
        inputs=inputs,
        dimensions=dimensions,
        canvas=canvas,
        forbidden=forbidden,
        exemptions=exemptions,
        unknowns=[],
        relationships=relationships,
        extra={"drawn_to_scale": True},
    )


# ------------------------------------------------------------------ circles in a rectangle
def circles_in_rectangle(inputs: dict[str, Any], answers: Sequence[str] = ()) -> Diagram:
    """A rectangle ABCD (AB at the bottom) with height AD. A large circle centre P touches
    AB, AD and DC. Two equal small circles touch BC and the large circle: centre Q touches AB
    and centre S touches DC."""
    height, small = _q(inputs["height"]), _q(inputs["small_radius"])
    big = height.value / 2
    r = small.value
    if not 0 < r < big:
        raise UnsupportedDiagram("The small circles must be smaller than the large circle.")
    gap = math.sqrt((big + r) ** 2 - (big - r) ** 2)
    width = big + gap + r
    if height.value - 2 * r <= 0:
        raise UnsupportedDiagram("The small circles overlap.")
    model = [(0.0, 0.0), (width, height.value)]
    canvas, transform = layout(model, max_width=380, max_height=280, top=48, bottom=110)
    for name, xy in (
        ("A", (0.0, 0.0)),
        ("B", (width, 0.0)),
        ("C", (width, height.value)),
        ("D", (0.0, height.value)),
        ("P", (big, big)),
        ("Q", (width - r, r)),
        ("S", (width - r, height.value - r)),
        ("K", (width, r)),
    ):
        canvas.point(name, transform(xy))
    canvas.polygon(["A", "B", "C", "D"], fill=FILL_ALT)
    for key, start, end in (("AB", "A", "B"), ("BC", "B", "C"), ("CD", "C", "D"), ("DA", "D", "A")):
        canvas.segment(key, start, end)
    factor = transform.factor  # type: ignore[attr-defined]
    canvas.circle("P", "P", big * factor)
    canvas.circle("Q", "Q", r * factor)
    canvas.circle("S", "S", r * factor)
    canvas.segment("QK", "Q", "K", stroke=ACCENT, width=THIN, role="radius")
    for name in ("P", "Q", "S"):
        canvas.dot(name, 4.5)
    centre = (sum(canvas.points[n][0] for n in "ABCD") / 4, sum(canvas.points[n][1] for n in "ABCD") / 4)
    canvas.segment_label(height.text, "D", "A", away_from=centre)
    canvas.leader_label(small.text, "Q", "K", directions=[(1.0, 0.6), (1.0, 1.0), (1.0, -0.4)])
    _point_label(canvas, "A", (-1, 1))
    _point_label(canvas, "B", (1, 1))
    _point_label(canvas, "C", (1, -1))
    _point_label(canvas, "D", (-1, -1))
    _point_label(canvas, "P", (-0.6, -1))
    _point_label(canvas, "Q", (-1, -0.2))
    _point_label(canvas, "S", (-1, 0.2))
    derived = [big, big + r, gap, width, big - r, height.value - 2 * r, height.value * width]
    forbidden, exemptions = _forbid(answers, derived, canvas)
    relationships = [
        {"type": "parallel", "segments": ["AB", "CD"]},
        {"type": "parallel", "segments": ["BC", "DA"]},
        {"type": "perpendicular", "segments": ["AB", "BC"]},
        {"type": "circle_centre", "circle": "P", "point": "P"},
        {"type": "circle_centre", "circle": "Q", "point": "Q"},
        {"type": "circle_centre", "circle": "S", "point": "S"},
        {"type": "on_circle", "circle": "Q", "points": ["K"]},
    ]
    spec = _spec(
        canvas,
        "circles_in_rectangle",
        inputs,
        {"height": height.as_spec(), "small_radius": small.as_spec()},
        forbidden,
        exemptions,
        relationships,
    )
    alt = (
        f"Rectangle ABCD with AB along the bottom and AD = {height.text}. A large circle with "
        "centre P touches AB, AD and DC. Two small circles with centres Q and S, each of radius "
        f"{small.text}, touch BC and the large circle; the circle with centre Q also touches AB "
        "and the circle with centre S also touches DC."
    )
    return finish(
        canvas,
        renderer=COMPOSITE_RENDERER,
        title="Three circles in a rectangle",
        alt_text=alt,
        spec=spec,
    )


# --------------------------------------------------------- right triangle with an altitude
def altitude_foot_perpendicular(inputs: dict[str, Any], answers: Sequence[str] = ()) -> Diagram:
    """Triangle ABC, right-angled at B, with BD perpendicular to AC and DE perpendicular to BC."""
    ab, bc = _q(inputs["ab"]), _q(inputs["bc"])
    hyp = math.hypot(ab.value, bc.value)
    t = ab.value**2 / hyp**2  # AD / AC
    a, c = (0.0, ab.value), (bc.value, 0.0)
    d = (a[0] + t * (c[0] - a[0]), a[1] + t * (c[1] - a[1]))
    model = [(0.0, 0.0), a, c]
    canvas, transform = layout(model, max_width=360, max_height=270, top=48, bottom=120, left=150)
    for name, xy in (("A", a), ("B", (0.0, 0.0)), ("C", c), ("D", d), ("E", (d[0], 0.0))):
        canvas.point(name, transform(xy))
    canvas.polygon(["A", "B", "C"], role="triangle")
    for key, start, end in (
        ("AB", "A", "B"),
        ("BC", "B", "C"),
        ("AC", "A", "C"),
        ("BD", "B", "D"),
        ("DE", "D", "E"),
    ):
        canvas.segment(key, start, end)
    canvas.right_angle("B", "A", "E")
    canvas.right_angle("D", "B", "C")
    canvas.right_angle("E", "D", "C")
    inside = (
        sum(canvas.points[n][0] for n in "ABC") / 3,
        sum(canvas.points[n][1] for n in "ABC") / 3,
    )
    canvas.segment_label(ab.text, "A", "B", away_from=inside)
    canvas.dimension(bc.text, "B", "C", normal=(0.0, 1.0), offset=58)
    _point_label(canvas, "A", (-1, -0.4))
    _point_label(canvas, "B", (-1, 1))
    _point_label(canvas, "C", (1, 1))
    _point_label(canvas, "D", (1, -1))
    _point_label(canvas, "E", (0.3, 1))
    ad = t * hyp
    derived = [
        hyp,
        ab.value * bc.value / hyp,
        ad,
        hyp - ad,
        ab.value * (hyp - ad) / hyp,
        d[0],
    ]
    forbidden, exemptions = _forbid(answers, derived, canvas)
    relationships = [
        {"type": "collinear", "points": ["A", "D", "C"]},
        {"type": "collinear", "points": ["B", "E", "C"]},
        {"type": "perpendicular", "segments": ["BD", "AC"]},
        {"type": "perpendicular", "segments": ["DE", "BC"]},
        {"type": "parallel", "segments": ["DE", "AB"]},
    ]
    spec = _spec(
        canvas,
        "altitude_foot_perpendicular",
        inputs,
        {"ab": ab.as_spec(), "bc": bc.as_spec()},
        forbidden,
        exemptions,
        relationships,
    )
    alt = (
        f"Triangle ABC with a right angle at B, AB = {ab.text} and BC = {bc.text}. D is on AC "
        "with BD perpendicular to AC, marked with a right angle. E is on BC with DE "
        "perpendicular to BC, also marked with a right angle."
    )
    return finish(
        canvas,
        renderer=COMPOSITE_RENDERER,
        title="Right-angled triangle with perpendiculars",
        alt_text=alt,
        spec=spec,
    )


TEMPLATES: dict[str, Callable[..., Diagram]] = {
    "circles_in_rectangle": circles_in_rectangle,
    "altitude_foot_perpendicular": altitude_foot_perpendicular,
}
# Composite figures are drawn only from stored template inputs, never from prompt wording.
PATTERNS: list = []
