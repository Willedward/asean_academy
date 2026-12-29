"""Shared steps for the stage 3 Secondary 2 rewrites (20 December 2026).

Each topic script lists REWRITES as (key, difficulty, title, stem, parts, check). This module
builds each question from its current file (stable key, topic, outcomes, marks and number of
parts are kept), verifies it, relabels the difficulty if needed, writes it as a draft, updates
the review metadata (wrong answers and topic tags), re-exports review packets and re-pins mocks.
"""
from __future__ import annotations

import json

from lib import BANK, ROOT, blocks
from pipeline import META_ROOT, SYLLABUS, verify
import relabel_difficulty

from question_bank.authoring import export_reviewer_batch
from question_bank.models import Question
from question_bank.repository import content_hash

NOTE = ("Rewritten on 20 Dec 2026 (stage 3); labelled difficulty {d}; "
        "needs re-approval before publishing again.")
MOCKS = ROOT / "backend_resources/courses/g3_math/mocks"


def one(values):
    values = list(values)
    assert len(values) == 1, values
    return values[0]


def path_of(topic, key):
    return BANK / "secondary_2" / topic / "v1/questions" / f"{key}.json"


AUDITED_NOTE = ("Rewritten on 20 Dec 2026 (stage 3); difficulty {d} follows the 20 Dec 2026 "
                "independent audit; needs re-approval before publishing again.")
KEPT_NOTE = ("Reviewed on 20 Dec 2026 (stage 3): kept as a genuine difficulty {d}; "
             "needs re-approval before publishing again.")


def metadata_record(topic, key):
    for meta in [*META_ROOT.glob(f"g3-sec2-{topic}-*.json"),
                 *(ROOT / "backend_resources/question_bank_mixed_metadata").glob(f"g3-sec2-{topic}-*.json")]:
        data = json.loads(meta.read_text())
        if key in data["questions"]:
            return data["questions"][key]
    return None


def keep(topic, key, difficulty):
    """A question that already meets its label: only the label, status and notes change."""
    old = json.loads(path_of(topic, key).read_text())
    q = dict(old, difficulty=difficulty, status="draft")
    q["provenance"] = {**old["provenance"], "reviewed_at": None, "reviewed_by": None,
                       "review_notes": KEPT_NOTE.format(d=difficulty)}
    return q, dict(metadata_record(topic, key)["wrong_answers"])


def build(topic, key, difficulty, title, stem, parts):
    if title is None:
        return keep(topic, key, difficulty)
    old = json.loads(path_of(topic, key).read_text())
    assert difficulty in (3, 4, 5), key
    assert not old["assets"], key
    parts = [dict(p) for p in parts]
    wrong = {}
    for i, p in enumerate(parts, 1):
        p["position"] = i
        wrong[p["label"]] = p.pop("_wrong")
    if len(parts) == 1:
        parts[0]["label"] = None
        wrong = {None: wrong[next(iter(wrong))]}
    assert len(parts) == len(old["parts"]), key
    assert [p["primary_outcome"] for p in parts] == [p["primary_outcome"] for p in old["parts"]], key
    assert sum(p["marks"] for p in parts) == old["total_marks"], key
    q = dict(old)
    q["title"] = title
    q["stem"] = blocks(stem) if stem else []
    q["parts"] = parts
    q["difficulty"] = difficulty
    q["status"] = "draft"
    q["provenance"] = {**old["provenance"], "reviewed_at": None, "reviewed_by": None,
                       "review_notes": NOTE.format(d=difficulty)}
    return q, wrong


def run(topic, rewrites, overrides, argv):
    verify_only = "--verify" in argv
    blueprint = json.loads((BANK / "secondary_2" / topic / "v1/blueprint.json").read_text())
    outcomes = [r["code"] for r in blueprint["outcome_distribution"]]
    built, bad = [], 0
    for key, difficulty, title, stem, parts, check in rewrites:
        q, wrong = build(topic, key, difficulty, title, stem, parts)
        raw = [{"_wrong": wrong[p["label"]]} for p in q["parts"]]
        bad += verify([q], [{"check": check, "parts": raw}], outcomes)
        built.append((q, wrong))
    print(f"{topic}: {len(built)} questions, {bad} problems")
    if verify_only or bad:
        return bad
    batches, hashes = set(), {}
    for q, wrong in built:
        key = q["stable_key"]
        path = path_of(topic, key)
        old = json.loads(path.read_text())
        if old["difficulty"] != q["difficulty"]:
            if old["status"] != "draft":
                old["status"] = "draft"
                path.write_text(json.dumps(old, indent=2, ensure_ascii=False) + "\n")
            relabel_difficulty.relabel(key, q["difficulty"])
            print("relabelled", key, old["difficulty"], "->", q["difficulty"])
        path.write_text(json.dumps(q, indent=2, ensure_ascii=False) + "\n")
        hashes[key] = content_hash(Question.model_validate(q))
        metas = [*META_ROOT.glob(f"g3-sec2-{topic}-*.json"),
                 *(ROOT / "backend_resources/question_bank_mixed_metadata").glob(f"g3-sec2-{topic}-*.json")]
        for meta in metas:
            data = json.loads(meta.read_text())
            if key not in data["questions"]:
                continue
            record = data["questions"][key]
            record["wrong_answers"] = wrong
            if key in overrides:
                if overrides[key] is None:
                    record.pop("topics", None)
                    record.pop("outcomes", None)
                else:
                    record["topics"], record["outcomes"] = (list(x) for x in overrides[key])
            meta.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
        root = BANK / "secondary_2" / topic / "v1"
        for batch in sorted((root / "batches").glob("*.json")):
            if key in json.loads(batch.read_text())["question_keys"]:
                batches.add(batch)
    for batch in sorted(batches):
        batch_id = json.loads(batch.read_text())["batch_id"]
        export_reviewer_batch(batch, batch.parent.parent / "review_packets" / batch_id,
                              repository_root=ROOT, syllabus_path=SYLLABUS)
    for form in sorted(MOCKS.glob("sec3-entry-*.json")):
        data = json.loads(form.read_text())
        changed = False
        for item in data["items"]:
            if item["key"] in hashes and item["sha256"] != hashes[item["key"]]:
                item["sha256"], changed = hashes[item["key"]], True
        if changed:
            print("MOCK PIN CHANGED", form.name)
            form.write_text(json.dumps(data, indent=2) + "\n")
    return 0
