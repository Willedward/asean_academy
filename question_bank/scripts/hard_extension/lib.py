import re, json, hashlib, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
BANK = ROOT / 'backend_resources/question_bank/g3_math'
sys.path.insert(0, str(ROOT / 'question_bank/src'))

def blocks(markup):
    """'text \\(latex\\) text' -> content blocks; '$$latex$$' -> display block."""
    if isinstance(markup, list):
        out = []
        for m in markup: out += blocks(m)
        return out
    if markup.startswith('$$') and markup.endswith('$$'):
        return [{"type": "display_math", "latex": markup[2:-2]}]
    out = []
    pieces = re.split(r'\\\((.*?)\\\)', markup)
    for i, piece in enumerate(pieces):
        if i % 2:
            out.append({"type": "inline_math", "latex": piece})
            continue
        piece = re.sub(r'\s+', ' ', piece)
        if i == 0: piece = piece.lstrip()
        if i == len(pieces) - 1: piece = piece.rstrip()
        if piece.strip():
            out.append({"type": "text", "text": piece})
    return out

def unit(u):
    return None if u is None else {"canonical": u, "accepted": [u], "required": False}

def num(ans, latex=None, u=None, accepted=()):
    return {"type": "numeric", "comparison_mode": "exact_numeric", "canonical_answer": ans,
            "canonical_latex": latex or ans, "accepted_answers": list(accepted),
            "absolute_tolerance": None, "rounding_precision": None, "unit": unit(u)}

def alg(mode, expr, latex, variables=(), config=None, constraints=(), accepted=()):
    return {"type": "algebraic_expression", "comparison_mode": mode, "canonical_expression": expr,
            "canonical_latex": latex, "variables": list(variables), "domain_constraints": list(constraints),
            "accepted_equivalents": list(accepted), "checker_config": config or {}}

def surd(expr, latex): return alg("exact_surd", expr, latex)
def frac(expr, latex): return alg("symbolic_equivalence", expr, latex, config={"form": "simplest_fraction"})
def ratio(expr): return alg("exact_ratio", expr, expr, config={"terms": 2, "require_simplest_integer_terms": True}, constraints=["positive ratio terms"])
def expr(e, latex, var): return alg("symbolic_equivalence", e, latex, variables=[var], config={"form": "any"})

def part(label, prompt, marks, outcome, response, hints, solution, wrong, secondary=()):
    steps = []
    for i, (mt, mv, content) in enumerate(solution, 1):
        steps.append({"position": i, "mark_type": mt, "mark_value": mv, "content": blocks(content)})
    assert sum(s["mark_value"] for s in steps) == marks, (label, marks)
    return {"position": None, "label": label, "prompt": blocks(prompt), "marks": marks,
            "primary_outcome": outcome, "secondary_outcomes": list(secondary), "response": response,
            "hints": [{"stage": 1, "content": blocks(hints[0])}, {"stage": 2, "content": blocks(hints[1])}],
            "solution": steps, "_wrong": wrong}

LEVEL = {"n7": ("secondary_1", "g3-sec1-n7-v1"), "g4": ("secondary_2", "g3-sec2-g4-v1")}
META = {}

def question(key, outcome, title, stem, parts, topics=None, asset=None):
    topic = key.split('-')[0]
    level, bank = LEVEL[topic]
    for i, p in enumerate(parts, 1): p["position"] = i
    wrong = {p["label"]: p.pop("_wrong") for p in parts}
    q = {"schema_version": "1.0.0", "revision": 1, "stable_key": key, "bank_key": bank,
         "curriculum_version": "g3_math_v1_draft", "school_level": level, "topic_code": topic.upper(),
         "primary_outcome": outcome, "title": title, "difficulty": int(key.split('-')[1][1]),
         "calculator_allowed": False, "question_type": "structured", "status": "draft",
         "stem": blocks(stem), "parts": parts, "total_marks": sum(p["marks"] for p in parts),
         "assets": [], "provenance": {"authoring_method": "original_generated",
            "style_references": ["Approved December maths pilot",
                                 "Singapore Sec 2 Express end-of-year paper style (structure only; no items copied)"],
            "created_at": "2026-12-15T00:00:00Z", "authored_by": "Claude",
            "reviewed_at": None, "reviewed_by": None, "review_notes": None}}
    if asset:
        q["assets"].append(asset)
        q["stem"].append({"type": "asset_ref", "asset_key": asset["asset_key"]})
    rec = {"wrong_answers": wrong}
    if topics:
        rec = {"topics": [t for t, _ in topics], "outcomes": [o for _, o in topics], "wrong_answers": wrong}
    META[key] = rec
    return q

def write(q):
    level = q["school_level"]; topic = q["topic_code"].lower()
    path = BANK / level / topic / 'v1/questions' / f'{q["stable_key"]}.json'
    path.write_text(json.dumps(q, indent=2, ensure_ascii=False) + "\n")
    return path
