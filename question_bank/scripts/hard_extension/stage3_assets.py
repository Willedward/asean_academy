"""Let a stage 3 Sec 2 topic script rewrite a question that has a diagram (20 December 2026).

ASSETS maps a key to True (the rewrite still matches the figure: keep it) or False (drop the
figure; the text is self-contained). Questions not listed go through the shared build unchanged.
"""
from __future__ import annotations

import json

import stage3_sec2_common as common


def install(assets, keep_wrong=None):
    """keep_wrong gives the wrong answer of a kept question that has no metadata record."""
    original = common.build
    keep_wrong = keep_wrong or {}

    def build(topic, key, difficulty, title, stem, parts):
        if title is None and key in keep_wrong and common.metadata_record(topic, key) is None:
            old = json.loads(common.path_of(topic, key).read_text())
            q = dict(old, difficulty=difficulty, status="draft")
            q["provenance"] = {**old["provenance"], "reviewed_at": None, "reviewed_by": None,
                               "review_notes": common.KEPT_NOTE.format(d=difficulty)}
            return q, {None: keep_wrong[key]}
        if key not in assets or title is None:
            return original(topic, key, difficulty, title, stem, parts)
        path = common.path_of(topic, key)
        old = json.loads(path.read_text())
        saved = old["assets"]
        old["assets"] = []
        path_text = path.read_text()
        try:
            path.write_text(json.dumps(old, indent=2, ensure_ascii=False) + "\n")
            q, wrong = original(topic, key, difficulty, title, stem, parts)
        finally:
            path.write_text(path_text)
        if assets[key]:
            q["assets"] = saved
            q["stem"] = q["stem"] + [b for b in json.loads(path_text)["stem"] if b["type"] == "asset_ref"]
        return q, wrong

    common.build = build


def mark_text_only(bank_root, key, reason):
    """Record in the topic's diagram audit that a rewritten question no longer has a figure."""
    path = bank_root / "diagram_audit.json"
    audit = json.loads(path.read_text())
    for decision in audit["decisions"]:
        if decision["question_key"] == key:
            decision.clear()
            decision.update({"question_key": key, "decision": "text_sufficient", "reason": reason})
    audit["diagram_question_count"] = sum(d["decision"] == "diagram_added" for d in audit["decisions"])
    path.write_text(json.dumps(audit, indent=2, ensure_ascii=False) + "\n")
