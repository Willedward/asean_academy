"""Build one topic's third hard extension (18 December 2026): 12 d4 + 8 d5 questions.

A topic module (for example ``b3_sec2_n2.py``) defines ``LEVEL``, ``TOPIC`` and ``SPECS``; each
spec carries ``batch``: "challenge" (4 questions that end the lesson practice pools), "mockA" or
"mockB" (8 mock-only questions each). Batch numbers continue the topic's existing batches.

    python ext3.py b3_sec2_n2            # plan (first run only), write, pools, packets, verify
    python ext3.py b3_sec2_n2 --verify   # verify only, with provisional keys
"""
from __future__ import annotations

import importlib
import json
import sys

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

from question_bank.authoring import (
    challenge_question_keys,
    export_reviewer_batch,
    load_manifest,
    plan_extension_batch,
)

STATE = ROOT / "question_bank/scripts/hard_extension/ext3_batches.json"


def batch_names(level, topic):
    """The batch ids this extension uses, fixed on the first run and recorded in STATE."""
    state = json.loads(STATE.read_text()) if STATE.exists() else {}
    key = f"{level}/{topic}"
    if key not in state:
        root = bank_root(level, topic) / "batches"
        prefix = f"g3-sec{level[-1]}-{topic}"

        def nxt(kind, skip=0):
            numbers = [int(p.stem.rsplit("-b", 1)[1]) for p in root.glob(f"{prefix}-{kind}-b*.json")]
            return f"{prefix}-{kind}-b{max(numbers, default=0) + 1 + skip:03d}"
        state[key] = {"challenge": nxt("challenge"), "mockA": nxt("mock"), "mockB": nxt("mock", 1)}
        STATE.write_text(json.dumps(state, indent=2) + "\n")
    return state[key]


def plan_batch(level, topic, batch_id, group):
    root = bank_root(level, topic)
    path = root / "batches" / f"{batch_id}.json"
    if path.exists():
        manifest = load_manifest(path)
        planned = {(a.outcome_code, a.difficulty): a.count for a in manifest.allocation}
        assert planned == _cells(group), (path.name, planned, _cells(group))
        return path
    kind = "challenge" if "-challenge-" in batch_id else "mock"
    made = plan_extension_batch(root / "blueprint.json", ROOT, SYLLABUS, HOUSE_RULES,
                                _cells(group), kind=kind)
    assert made.name == path.name, (made, path)
    return made


def main(name, verify_only=False):
    module = importlib.import_module(name)
    level, topic, specs = module.LEVEL, module.TOPIC, module.SPECS
    assert len(specs) == 20, len(specs)
    assert sum(s["difficulty"] == 4 for s in specs) == 12
    assert sum(s["difficulty"] == 5 for s in specs) == 8
    assert sum(s["batch"] == "challenge" for s in specs) == 4
    for s in specs:
        assert (s["batch"] == "challenge") == (s["kind"] == "challenge"), s["title"]
    titles = [s["title"] for s in specs]
    assert len(set(titles)) == len(titles), "duplicate titles"
    manifests = {}
    if verify_only:
        counters = {4: 900, 5: 900}
        for s in specs:
            counters[s["difficulty"]] += 1
            s["key"] = f"{topic}-l{s['difficulty']}-{counters[s['difficulty']]}"
    else:
        names = batch_names(level, topic)
        for b in ("challenge", "mockA", "mockB"):
            group = [s for s in specs if s["batch"] == b]
            assert 1 <= len(group) <= 10, (b, len(group))
            manifests[b] = plan_batch(level, topic, names[b], group)
            assign_keys(manifests[b], group)
    records, questions = {}, []
    for s in specs:
        q, record = build_question(level, topic, s)
        questions.append(q)
        records[s["key"]] = record
    blueprint = json.loads((bank_root(level, topic) / "blueprint.json").read_text())
    bad = verify(questions, specs, [row["code"] for row in blueprint["outcome_distribution"]])
    print(f"{name}: {len(questions)} questions, {bad} problems")
    if verify_only or bad:
        return bad
    for q in questions:
        path = bank_root(level, topic) / "questions" / f"{q['stable_key']}.json"
        path.write_text(json.dumps(q, indent=2, ensure_ascii=False) + "\n")
    for path in manifests.values():
        finish_manifest(path, records)
    challenge = [s for s in specs if s["kind"] == "challenge"]
    # No challenge-batch question may leave a lesson pool, old or new.
    keep = challenge_question_keys(bank_root(level, topic)) | {s["key"] for s in challenge}
    moved = place_challenges(level, topic, challenge, keep)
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


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], "--verify" in sys.argv))
