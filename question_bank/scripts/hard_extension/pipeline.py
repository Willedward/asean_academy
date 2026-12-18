"""Build one topic's hard extension (December 2026): 4 challenge + 6 mock-reserve questions.

A topic module (for example ``sec1_g1.py``) defines ``LEVEL``, ``TOPIC`` and ``SPECS``, a list
of ``spec(...)`` entries. Each spec is a question without a stable key, plus ``check``: the
answers recomputed independently in Python, one per part.

    python pipeline.py sec1_g1            # plan (first run only), write, pools, packets, verify
    python pipeline.py sec1_g1 --verify   # verify only

The first run calls ``plan_extension_batch`` for the challenge and mock batches, which grows
the blueprint and reserves stable keys. Later runs reuse the planned manifests, so the run is
repeatable. Keys are given to specs in the manifest's order (sorted by outcome, then difficulty),
keeping the order of the specs within each cell.
"""

from __future__ import annotations

import hashlib
import importlib
import json
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from lib import BANK, ROOT, blocks  # noqa: E402

from question_bank.authoring import (  # noqa: E402
    export_reviewer_batch,
    load_manifest,
    plan_extension_batch,
)
from question_bank.checking import check_answer  # noqa: E402
from question_bank.content_lint import lint_question  # noqa: E402
from question_bank.diagrams.questions import render_question_asset  # noqa: E402
from question_bank.models import Question  # noqa: E402

SYLLABUS = ROOT / "backend_resources/syllabi/g3_math/v1/catalogue.json"
HOUSE_RULES = ROOT / "backend_resources/question_bank/authoring/house-rules-v2.json"
META_ROOT = ROOT / "backend_resources/question_bank_extension_metadata"
COURSES = {
    "secondary_1": ROOT / "backend_resources/courses/g3_math/secondary_1/n1/v1",
    "secondary_2": ROOT / "backend_resources/courses/g3_math/secondary_2/g2/v1",
}
POOL_LIMIT = 20
RESERVE_LIMIT = 40
CREATED_AT = "2026-12-15T00:00:00Z"


def spec(kind, difficulty, outcome, title, stem, parts, *, check, topics=None, diagram=None):
    """One question waiting for its stable key. ``diagram`` is (renderer, template, inputs, kind)."""
    assert kind in ("challenge", "mock")
    assert difficulty in (4, 5)
    marks = sum(p["marks"] for p in parts)
    if kind == "challenge":
        assert 3 <= marks <= 6, (title, marks)
    elif difficulty == 4:
        assert 5 <= marks <= 6, (title, marks)
    else:
        assert 7 <= marks <= 11 and len(parts) >= 2, (title, marks)
    assert len(check) == len(parts), title
    return {"kind": kind, "difficulty": difficulty, "outcome": outcome, "title": title,
            "stem": stem, "parts": parts, "check": check, "topics": topics, "diagram": diagram}


def _cells(specs):
    cells = defaultdict(int)
    for s in specs:
        cells[(s["outcome"], s["difficulty"])] += 1
    return dict(cells)


def bank_root(level, topic):
    return BANK / level / topic / "v1"


def plan(level, topic, kind, specs):
    root = bank_root(level, topic)
    existing = sorted((root / "batches").glob(f"g3-sec{level[-1]}-{topic}-{kind}-b*.json"))
    if existing:
        path = existing[-1]
        manifest = load_manifest(path)
        planned = {(a.outcome_code, a.difficulty): a.count for a in manifest.allocation}
        assert planned == _cells(specs), (path.name, planned, _cells(specs))
        return path
    return plan_extension_batch(root / "blueprint.json", ROOT, SYLLABUS, HOUSE_RULES,
                                _cells(specs), kind=kind)


def assign_keys(manifest_path, specs):
    manifest = load_manifest(manifest_path)
    order = [cell for cell, count in sorted(_cells(specs).items()) for _ in range(count)]
    by_cell = defaultdict(list)
    for s in specs:
        by_cell[(s["outcome"], s["difficulty"])].append(s)
    for key, cell in zip(manifest.question_keys, order, strict=True):
        assert int(key.split("-")[1][1]) == cell[1], (key, cell)
        s = by_cell[cell].pop(0)
        s["key"] = key
    return manifest


def build_question(level, topic, s):
    parts = [dict(p) for p in s["parts"]]
    for i, p in enumerate(parts, 1):
        p["position"] = i
    wrong = {p["label"]: p.pop("_wrong") for p in parts}
    q = {"schema_version": "1.0.0", "revision": 1, "stable_key": s["key"],
         "bank_key": f"g3-sec{level[-1]}-{topic}-v1", "curriculum_version": "g3_math_v1_draft",
         "school_level": level, "topic_code": topic.upper(), "primary_outcome": s["outcome"],
         "title": s["title"], "difficulty": s["difficulty"], "calculator_allowed": False,
         "question_type": "structured", "status": "draft", "stem": blocks(s["stem"]),
         "parts": parts, "total_marks": sum(p["marks"] for p in parts), "assets": [],
         "provenance": {"authoring_method": "original_generated",
                        "style_references": [
                            "Approved December maths pilot",
                            "Singapore Sec 2 Express end-of-year paper style "
                            "(structure only; no items copied)"],
                        "created_at": CREATED_AT, "authored_by": "Claude",
                        "reviewed_at": None, "reviewed_by": None, "review_notes": None}}
    if s["diagram"]:
        renderer, template, inputs, kind = s["diagram"]
        key = s["key"]
        stub = {"asset_key": f"{key}-diagram", "generation_spec": {
            "renderer": renderer, "template": template, "inputs": inputs}}
        diagram = render_question_asset(q, stub)
        assets = bank_root(level, topic) / "assets"
        assets.mkdir(exist_ok=True)
        path = assets / f"{key}-diagram.svg"
        path.write_text(diagram.svg)
        q["assets"] = [{"asset_key": f"{key}-diagram", "kind": kind, "format": "svg",
                        "path": f"assets/{key}-diagram.svg", "alt_text": diagram.alt_text,
                        "generation_spec": diagram.generation_spec,
                        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                        "width": diagram.width, "height": diagram.height}]
        q["stem"].append({"type": "asset_ref", "asset_key": f"{key}-diagram"})
        if diagram.content_findings:
            print("FINDINGS", key, diagram.content_findings)
    record = {"wrong_answers": wrong}
    if s["topics"]:
        record = {"topics": [t for t, _ in s["topics"]], "outcomes": [o for _, o in s["topics"]],
                  "wrong_answers": wrong}
    return q, record


def finish_manifest(path, records):
    m = json.loads(path.read_text())
    m["status"] = "ready_for_review"
    m["generator"] = {"provider": "anthropic", "model": "claude-opus-5-5",
                      "generator_version": "hard-extension-2026-12",
                      "prompt_version": m["generator"]["prompt_version"]}
    path.write_text(json.dumps(m, indent=2, ensure_ascii=False) + "\n")
    # Only multi-part questions are recorded: the multipart regression test reads this folder.
    META_ROOT.mkdir(exist_ok=True)
    kept = {k: records[k] for k in m["question_keys"] if len(records[k]["wrong_answers"]) > 1}
    target = META_ROOT / f"{m['batch_id']}.json"
    if kept:
        target.write_text(json.dumps({"batch_id": m["batch_id"], "questions": kept},
                                     indent=2, ensure_ascii=False) + "\n")
    elif target.exists():
        target.unlink()
    return m


# ------------------------------------------------------------------------------ pools
def _pool_file(level, topic):
    course = COURSES[level]
    path = course / "question_pools" / f"{topic}.json"
    return path if path.exists() else course / "question_pools.json"


def _difficulty(level, topic, key):
    """The question's difficulty field; the key's level digit is only a name."""
    path = bank_root(level, topic) / "questions" / f"{key}.json"
    return json.loads(path.read_text())["difficulty"]


def place_challenges(level, topic, challenge_specs, challenge_keys):
    """End each lesson pool with its challenge questions; full pools move out d3 items."""
    course_path = COURSES[level] / "course.json"
    course = json.loads(course_path.read_text())
    lessons = {lesson["stable_key"]: lesson for unit in course["units"] for lesson in unit["lessons"]}
    pool_path = _pool_file(level, topic)
    payload = json.loads(pool_path.read_text())
    pools = [p for p in payload["pools"] if p["stable_key"].startswith(f"{topic}-")]
    placed = {i["question_key"] for p in pools for i in p["items"]}
    reserves = [p for p in pools if p["type"] == "adaptive_reserve"]
    moved = []
    for s in challenge_specs:
        if s["key"] in placed:
            continue
        pool = next(p for p in pools if p["type"] == "lesson_practice"
                    and s["outcome"] in lessons[p["lesson_key"]]["outcomes"])
        items = pool["items"]
        if len(items) >= POOL_LIMIT:
            # Mock papers pin ordinary practice questions, so those never move to a reserve.
            mock_keys = {item["key"] for form in (ROOT / "backend_resources/courses/g3_math/mocks").glob("*.json")
                         for item in json.loads(form.read_text())["items"]}
            # Earlier challenge-batch questions must stay in lesson practice too.
            from question_bank.authoring import challenge_question_keys
            batch_keys = challenge_question_keys(bank_root(level, topic))
            movable = [i for i in items if i["question_key"] not in challenge_keys
                       and i["question_key"] not in mock_keys and i["question_key"] not in batch_keys]
            out = (next((i for i in reversed(movable)
                         if _difficulty(level, topic, i["question_key"]) == 3 and i["stage"] == "challenge"), None)
                   or next((i for i in reversed(movable) if _difficulty(level, topic, i["question_key"]) == 3), None)
                   or movable[-1])
            items.remove(out)
            reserve = min(reserves, key=lambda p: len(p["items"]))
            if len(reserve["items"]) >= RESERVE_LIMIT:
                # Every reserve is full: open another one, as G5 does with -a and -b.
                reserve = {"stable_key": f"{topic}-adaptive-reserve-{chr(ord('a') + len(reserves))}",
                           "type": "adaptive_reserve", "lesson_key": None,
                           "expected_question_count": 0, "items": []}
                if len(reserves) == 1 and reserves[0]["stable_key"] == f"{topic}-adaptive-reserve":
                    reserve["stable_key"] = f"{topic}-adaptive-reserve-b"
                payload["pools"].append(reserve)
                pools.append(reserve)
                reserves.append(reserve)
            reserve["items"].append({"position": len(reserve["items"]) + 1,
                                     "question_key": out["question_key"], "stage": "adaptive",
                                     "weight": 1})
            reserve["expected_question_count"] = len(reserve["items"])
            moved.append((pool["stable_key"], out["question_key"], s["key"]))
        items.append({"position": len(items) + 1, "question_key": s["key"],
                      "stage": "challenge", "weight": 1})
        for i, item in enumerate(items, 1):
            item["position"] = i
        pool["expected_question_count"] = len(items)
        lessons[pool["lesson_key"]]["required_practice_count"] = len(items)
    pool_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")
    recount(level, course)
    course_path.write_text(json.dumps(course, indent=2, ensure_ascii=False) + "\n")
    return moved


def recount(level, course):
    counts = defaultdict(int)
    root = COURSES[level]
    for path in [root / "question_pools.json", *sorted((root / "question_pools").glob("*.json"))]:
        if path.exists():
            for pool in json.loads(path.read_text())["pools"]:
                counts[pool["type"]] += len(pool["items"])
    for kind in course["question_allocation_counts"]:
        course["question_allocation_counts"][kind] = counts[kind]


# ------------------------------------------------------------------------------ verify
def answer_of(response):
    if getattr(response, "comparison_mode", None) == "prime_factorisation":
        # The canonical expression is the plain number; learners type the factorisation.
        text = response.canonical_latex.replace("\\times", "*").replace(" ", "")
        return text.replace("{", "").replace("}", "")
    return getattr(response, "canonical_answer", None) or response.canonical_expression


def verify(questions, specs, outcomes=()):
    bad = 0
    for q, s in zip(questions, specs, strict=True):
        model = Question.model_validate(q)
        stray = {p.primary_outcome for p in model.parts} - set(outcomes)
        if outcomes and stray:
            bad += 1
            print("OUTCOME", q["stable_key"], sorted(stray))
        findings = lint_question(model)
        if findings:
            bad += 1
            print("LINT", q["stable_key"], [f.code for f in findings], findings[0].message[:200])
        for p, expected, raw in zip(model.parts, s["check"], s["parts"], strict=True):
            r = p.response
            ok = check_answer(r, answer_of(r))["correct"]
            mine = check_answer(r, str(expected))["correct"]
            wr = check_answer(r, raw["_wrong"])["correct"]
            if not ok or not mine or wr:
                bad += 1
                print("FAIL", q["stable_key"], p.label, answer_of(r), expected, ok, mine, wr)
    return bad


def main(name, verify_only=False):
    module = importlib.import_module(name)
    level, topic, specs = module.LEVEL, module.TOPIC, module.SPECS
    assert sum(s["kind"] == "challenge" for s in specs) == 4
    assert sum(s["kind"] == "mock" for s in specs) == 6
    records, questions, ordered = {}, [], []
    manifests = {}
    for kind in ("challenge", "mock"):
        group = [s for s in specs if s["kind"] == kind]
        path = plan(level, topic, kind, group)
        manifests[kind] = path
        assign_keys(path, group)
    for s in specs:
        q, record = build_question(level, topic, s)
        questions.append(q)
        ordered.append(s)
        records[s["key"]] = record
    blueprint = json.loads((bank_root(level, topic) / "blueprint.json").read_text())
    bad = verify(questions, ordered, [row["code"] for row in blueprint["outcome_distribution"]])
    print(f"{name}: {len(questions)} questions, {bad} problems")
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
    for s, q in zip(ordered, questions, strict=True):
        print(s["kind"], q["stable_key"], q["primary_outcome"], q["total_marks"], len(q["parts"]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], "--verify" in sys.argv))
