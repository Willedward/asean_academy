#!/usr/bin/env python3
"""Read-only import of William's maths question bank into the preview (Living Islands Next).

Reads backend_resources/question_bank/g3_math/<level>/<topic>/<v1|v2>/questions/*.json (schema question-v1)
from a checkout of asean_academy and writes apps/web/src/living-islands/content/maths-bank.json in the app's
Question shape (content/types.ts). Never writes to William's repo.

  python3 tools/maths-bank/build-bank.py <path to asean_academy checkout> [source label]
"""
import json, sys, glob, os, re

repo = sys.argv[1]
label = sys.argv[2] if len(sys.argv) > 2 else os.path.basename(repo.rstrip("/"))
root = os.path.join(repo, "backend_resources/question_bank/g3_math")
out = os.path.join(os.path.dirname(__file__), "../../../apps/web/src/living-islands/content/maths-bank.json")

def svg_min(s):
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    return re.sub(r">\s+<", "><", s).strip()

questions, assets, topics = {}, {}, {}
for f in sorted(glob.glob(os.path.join(root, "*/*/v*/questions/*.json"))):
    rel = os.path.relpath(f, root).split(os.sep)
    level, topic, ver = rel[0], rel[1], rel[2]
    q = json.load(open(f))
    parts = []
    for p in q["parts"]:
        r = {k: v for k, v in p["response"].items() if v is not None and v != []}
        part = {"label": p.get("label"), "prompt": p["prompt"], "marks": p.get("marks"), "response": r}
        if p.get("hints"): part["hints"] = p["hints"]
        if p.get("solution"): part["solution"] = [{k: v for k, v in s.items() if v is not None} for s in p["solution"]]
        parts.append(part)
    key = q["stable_key"]
    assert key not in questions, key
    questions[key] = {
        "key": key, "title": q["title"], "difficulty": q["difficulty"], "calc": q["calculator_allowed"],
        "marks": q["total_marks"], "outcome": q.get("primary_outcome"), "stem": q.get("stem") or [], "parts": parts,
        "level": 1 if level == "secondary_1" else 2, "topic": q["topic_code"], "bank": "diagnostic" if ver == "v2" else "practice",
    }
    tk = f"{level[-1]}-{q['topic_code']}"
    topics.setdefault(tk, {"level": int(level[-1]), "code": q["topic_code"], "practice": 0, "diagnostic": 0})
    topics[tk]["diagnostic" if ver == "v2" else "practice"] += 1
    for a in q.get("assets") or []:
        path = os.path.join(os.path.dirname(os.path.dirname(f)), a["path"])
        if a.get("format") == "svg" and os.path.exists(path):
            assets[a["asset_key"]] = svg_min(open(path).read())

data = {"source": f"{label}, backend_resources/question_bank/g3_math (schema question-v1). Read-only copy, draft content.",
        "count": len(questions), "topics": list(topics.values()), "questions": questions, "assets": assets}
with open(out, "w") as fh:
    json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
print(len(questions), "questions,", len(assets), "diagrams,", os.path.getsize(out) // 1024, "KB ->", os.path.normpath(out))
