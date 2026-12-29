"""Give questions an honest difficulty after an independent audit (20 December 2026).

    python relabel_difficulty.py s1-l5-714=4 s2-l5-786=4

Updates the question, its batch allocation and blueprint counts, and its review packet. The
question must already be a draft: a changed published question has to be approved again.
"""
from __future__ import annotations

import json
import sys

from pipeline import ROOT, SYLLABUS

from question_bank.authoring import export_reviewer_batch

BANK = ROOT / "backend_resources/question_bank/g3_math"


def move(counts, old, new):
    counts[str(old)] -= 1
    assert counts[str(old)] >= 0
    counts[str(new)] = counts.get(str(new), 0) + 1


def relabel(key, new):
    path = next(BANK.glob(f"*/*/v1/questions/{key}.json"))
    q = json.loads(path.read_text())
    old, outcome = q["difficulty"], q["primary_outcome"]
    if old == new:
        return None
    assert q["status"] == "draft", (key, q["status"])
    q["difficulty"] = new
    path.write_text(json.dumps(q, indent=2, ensure_ascii=False) + "\n")
    root = path.parent.parent
    batch = next(b for b in sorted((root / "batches").glob("*.json"))
                 if key in json.loads(b.read_text())["question_keys"])
    m = json.loads(batch.read_text())
    cells = {(a["outcome_code"], a["difficulty"]): a["count"] for a in m["allocation"]}
    cells[(outcome, old)] -= 1
    cells[(outcome, new)] = cells.get((outcome, new), 0) + 1
    m["allocation"] = [{"outcome_code": o, "difficulty": d, "count": n}
                       for (o, d), n in sorted(cells.items()) if n]
    batch.write_text(json.dumps(m, indent=2, ensure_ascii=False) + "\n")
    bp_path = root / "blueprint.json"
    bp = json.loads(bp_path.read_text())
    move(bp["difficulty_distribution"], old, new)
    move(next(r for r in bp["outcome_distribution"] if r["code"] == outcome)["difficulty_counts"], old, new)
    bp_path.write_text(json.dumps(bp, indent=2, ensure_ascii=False) + "\n")
    return batch


def main(args):
    batches = set()
    for arg in args:
        key, new = arg.split("=")
        batch = relabel(key, int(new))
        if batch:
            batches.add(batch)
            print("relabelled", key, "->", new)
    for batch in sorted(batches):
        batch_id = json.loads(batch.read_text())["batch_id"]
        export_reviewer_batch(batch, batch.parent.parent / "review_packets" / batch_id,
                              repository_root=ROOT, syllabus_path=SYLLABUS)
        print("packet", batch_id)


if __name__ == "__main__":
    main(sys.argv[1:])
