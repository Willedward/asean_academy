"""Allowlist for static SVG pictures stored as content and served to learners.

Delivery also sends a strict Content-Security-Policy. This check keeps anything that is not
a plain drawing out of the content in the first place: no scripts, events, links, styles,
embedded documents, external references or document type declarations.
"""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET

MAX_SVG_BYTES = 120_000
SVG_NAMESPACE = "http://www.w3.org/2000/svg"
ELEMENTS = frozenset(
    "svg g defs rect circle ellipse line path polygon polyline text tspan title desc "
    "pattern clipPath mask".split()
)
ATTRIBUTES = frozenset(
    "id width height viewBox preserveAspectRatio x y x1 y1 x2 y2 cx cy r rx ry d points dx dy "
    "fill fill-rule fill-opacity stroke stroke-width stroke-linecap stroke-linejoin "
    "stroke-miterlimit stroke-dasharray stroke-dashoffset stroke-opacity opacity transform "
    "font-family font-size font-weight font-style text-anchor dominant-baseline "
    "clip-path clip-rule clipPathUnits mask maskUnits patternUnits patternContentUnits "
    "patternTransform aria-hidden role".split()
)
_LOCAL_REFERENCE = re.compile(r"url\(#[A-Za-z][\w-]*\)")


def svg_safety_issues(source: str) -> list[str]:
    """Return every reason the picture is refused; an empty list means it is a safe drawing."""

    if len(source.encode("utf-8")) > MAX_SVG_BYTES:
        return [f"the picture is larger than {MAX_SVG_BYTES} bytes"]
    # Checked on the raw text because the parser resolves or drops these before we see them.
    if "<!" in source or "<?" in source.replace('<?xml version="1.0" encoding="UTF-8"?>', "", 1):
        return ["declarations, comments and processing instructions are not allowed"]
    try:
        root = ET.fromstring(source)
    except ET.ParseError as exc:
        return [f"the picture is not valid XML: {exc}"]
    if root.tag != f"{{{SVG_NAMESPACE}}}svg":
        return ["the root element must be svg in the SVG namespace"]
    issues = []
    if not re.fullmatch(r"-?[\d.]+( -?[\d.]+){3}", root.get("viewBox", "")):
        issues.append("the picture needs a numeric viewBox so it can scale")
    for node in root.iter():
        namespace, _, name = str(node.tag).rpartition("}")
        if namespace != f"{{{SVG_NAMESPACE}" or name not in ELEMENTS:
            issues.append(f"element {name or node.tag} is not allowed")
            continue
        for attribute, value in node.attrib.items():
            if attribute not in ATTRIBUTES:
                issues.append(f"attribute {attribute} is not allowed")
            elif "url(" in value.lower() and not _LOCAL_REFERENCE.fullmatch(value.strip()):
                issues.append(f"attribute {attribute} refers to something outside the picture")
            elif re.search(r"javascript:|data:|https?:", value, re.IGNORECASE):
                issues.append(f"attribute {attribute} refers to something outside the picture")
    return sorted(set(issues))
