"""Run a second hard extension for one topic (December 2026): 12 d4 + 8 d5 questions.

A topic module calls ``add(batch, spec(...))`` for each question, then ``run(...)``. The batch
labels are ``challenge-b00N`` (questions that end the lesson practice pools) and
``mock-b00N`` (mock-only). This is the build of ``sec2_s2_b2.py`` made reusable.
"""
from __future__ import annotations

import json

from pipeline import (
    HOUSE_RULES,
    ROOT,
    SYLLABUS,
    _cells,
    assign_keys,
    bank_root,
    build_question,
    finish_manifest,
    place_challenges,
    verify,
)

from question_bank.authoring import export_reviewer_batch, load_manifest, plan_extension_batch


def solve(pred, values=range(0, 1000)):
    """The single value in ``values`` for which ``pred`` holds."""
    def holds(v):
        try:
            return pred(v)
        except ZeroDivisionError:
            return False
    found = [v for v in values if holds(v)]
    assert len(found) == 1, found
    return found[0]


def plan_batch(level, topic, label, group):
    kind = label.split("-")[0]
    root = bank_root(level, topic)
    path = root / "batches" / f"g3-sec{level[-1]}-{topic}-{label}.json"
    if path.exists():
        manifest = load_manifest(path)
        planned = {(a.outcome_code, a.difficulty): a.count for a in manifest.allocation}
        assert planned == _cells(group), (path.name, planned, _cells(group))
        return path
    made = plan_extension_batch(root / "blueprint.json", ROOT, SYLLABUS, HOUSE_RULES,
                                _cells(group), kind=kind)
    assert made.name == path.name, (made, path)
    return made


def run(level, topic, specs, verify_only=False, d4=12, d5=8):
    assert sum(s["difficulty"] == 4 for s in specs) == d4
    assert sum(s["difficulty"] == 5 for s in specs) == d5
    for s in specs:
        assert s["kind"] == ("challenge" if s["batch"].startswith("challenge") else "mock")
    batches = list(dict.fromkeys(s["batch"] for s in specs))
    manifests = {}
    if verify_only:
        counters = {4: 900, 5: 900}
        for s in specs:
            counters[s["difficulty"]] += 1
            s["key"] = f"{topic}-l{s['difficulty']}-{counters[s['difficulty']]}"
    else:
        for b in batches:
            group = [s for s in specs if s["batch"] == b]
            manifests[b] = plan_batch(level, topic, b, group)
            assign_keys(manifests[b], group)
    records, questions = {}, []
    for s in specs:
        q, record = build_question(level, topic, s)
        questions.append(q)
        records[s["key"]] = record
    blueprint = json.loads((bank_root(level, topic) / "blueprint.json").read_text())
    bad = verify(questions, specs, [row["code"] for row in blueprint["outcome_distribution"]])
    print(f"{len(questions)} questions, {bad} problems")
    if verify_only or bad:
        return bad
    for q in questions:
        path = bank_root(level, topic) / "questions" / f"{q['stable_key']}.json"
        path.write_text(json.dumps(q, indent=2, ensure_ascii=False) + "\n")
    for path in manifests.values():
        finish_manifest(path, records)
    challenge = [s for s in specs if s["kind"] == "challenge"]
    moved = place_challenges(level, topic, challenge, {s["key"] for s in challenge})
    for pool, out, new in moved:
        print(f"MOVED {out} from {pool} to the adaptive reserve (replaced by {new})")
    for path in manifests.values():
        manifest = load_manifest(path)
        output = bank_root(level, topic) / "review_packets" / manifest.batch_id
        export_reviewer_batch(path, output, repository_root=ROOT, syllabus_path=SYLLABUS)
    for s, q in zip(specs, questions, strict=True):
        print(s["batch"], q["stable_key"], q["difficulty"], q["primary_outcome"],
              q["total_marks"], len(q["parts"]), q["title"])
    return 0
