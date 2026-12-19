"""Rewrite Secondary 2 mock questions that were far easier than labelled (20 December 2026).

Each rewrite keeps the stable key, topic, primary outcome, difficulty and total marks, so the mock
papers keep their marks and 25/50/25 mix. Answers are recomputed below by brute force or exact
arithmetic, independently of the worked solutions.

    python rewrite_sec2.py            # verify, write, update metadata, packets and mock pins
    python rewrite_sec2.py --verify   # verify only
"""
from __future__ import annotations

import json
import sys
from fractions import Fraction as F
from statistics import median

from lib import BANK, ROOT, blocks, num, part
from pipeline import SYLLABUS, META_ROOT, verify

from question_bank.authoring import export_reviewer_batch
from question_bank.models import Question
from question_bank.repository import content_hash

NOTE = "Rewritten to be genuinely harder on 20 Dec 2026; needs re-approval before publishing again."
MOCKS = ROOT / "backend_resources/courses/g3_math/mocks"
REWRITES = []  # (topic, key, title, stem, parts, check, keep_asset_ref)


def one(values):
    values = list(values)
    assert len(values) == 1, values
    return values[0]


# ------------------------------------------------------------------ g2-l5-756 (d5): lamp height
# Brute force: lamp height H and Ann's first distance d on a 0.5 m grid; shadow s = 1.5d/(H-1.5).
H, d = one((F(h, 2), F(x, 2)) for h in range(4, 40) for x in range(1, 60)
           if F(3, 2) * F(x, 2) / (F(h, 2) - F(3, 2)) == 2
           and F(3, 2) * (F(x, 2) + 3) / (F(h, 2) - F(3, 2)) == 3)
# Tip of the shadow of someone of height h at distance x from the post: t = Hx/(H-h).
ann_tip_speed = H * F(9, 10) / (H - F(3, 2))
ben = one(F(v, 100) for v in range(1, 200) if H * F(v, 100) / (H - 2) == ann_tip_speed)
REWRITES.append(("g2", "g2-l5-756", "A lamp of unknown height",
    r"A street lamp is at the top of a vertical post on level ground. Ann, who is 1.5 m tall, stands on the ground some distance from the post, and her shadow is 2 m long. She then walks 3 m further away from the post, in a straight line, and her shadow is now 3 m long.",
    [part("a", r"Find the height of the lamp above the ground, in m.", 4, "2.5", num(str(H), u="m"),
          [r"The lamp, Ann's head and the tip of her shadow give similar triangles, so her shadow is always the same fraction of her distance from the post.",
           r"If she first stands \(d\) m from the post, \(\frac{2}{d}=\frac{3}{d+3}\)."],
          [("M", 1, r"Shadow length is proportional to Ann's distance from the post, so \(\frac{2}{d}=\frac{3}{d+3}\)."),
           ("A", 1, r"$$2d+6=3d\;\Rightarrow\;d=6$$"),
           ("M", 1, r"The tip of the shadow is then \(6+2=8\) m from the post, so \(\frac{h}{8}=\frac{1.5}{2}\)."),
           ("A", 1, r"$$h=6$$")], "4.5"),
     part("b", r"Ann and her brother Ben, who is 2 m tall, start together at the foot of the post and walk away from it in the same direction. Ann walks at 0.9 m/s. Ben walks at the steady speed that keeps the tip of his shadow exactly at the tip of Ann's shadow. Find Ben's speed, in m/s.", 3, "2.5",
          num(str(float(ben)), u="m/s"),
          [r"For a person \(x\) m from the post, the tip of the shadow is \(t\) m from the post, where \(\frac{t}{6}=\frac{t-x}{\text{height}}\).",
           r"Ann's tip is \(\frac{4}{3}x\) from the post and Ben's tip is \(\frac{3}{2}x\), so their tips move at \(\frac{4}{3}\) and \(\frac{3}{2}\) of their walking speeds."],
          [("M", 1, r"Ann: \(\frac{t}{6}=\frac{t-x}{1.5}\Rightarrow t=\frac{4}{3}x\), so her tip moves at \(\frac{4}{3}\times0.9=1.2\) m/s."),
           ("M", 1, r"Ben: \(\frac{t}{6}=\frac{t-x}{2}\Rightarrow t=\frac{3}{2}x\), so \(\frac{3}{2}v=1.2\)."),
           ("A", 1, r"$$v=0.8$$")], "0.9")],
    [H, ben], False))

# ------------------------------------------------------------------ n7-l5-769 (d5): no solution
def solutions(k):
    """'none', 'many' or the unique (x, y) for kx + 2y = -18, 3x + (k + 5)y = 9."""
    det = k * (k + 5) - 6
    if det == 0:
        same = F(k, 3) == F(2, k + 5) == F(-18, 9)
        return "many" if same else "none"
    return (F(-18 * (k + 5) - 2 * 9, det), F(k * 9 - 3 * -18, det))

k_none = one(k for k in range(-50, 51) if solutions(k) == "none")
assert solutions(-6) == "many"
k_six = one(k for k in range(-50, 51) if solutions(k) not in ("none", "many") and solutions(k)[0] == 6)
REWRITES.append(("n7", "n7-l5-769", "No solution, or too many",
    r"Consider the simultaneous equations \(kx+2y=-18\) and \(3x+(k+5)y=9\), where \(k\) is a constant.",
    [part("a", r"Find the value of \(k\) for which the equations have no solution.", 4, "7.7", num(str(k_none)),
          [r"With no solution, the two lines are parallel: the \(x\) and \(y\) coefficients are in the same ratio, but the constants are not.",
           r"Solve \(\frac{k}{3}=\frac{2}{k+5}\), then check the constants for each value you find."],
          [("M", 1, r"Parallel lines: \(\frac{k}{3}=\frac{2}{k+5}\), so \(k^2+5k-6=0\)."),
           ("M", 1, r"$$(k+6)(k-1)=0\;\Rightarrow\;k=-6\text{ or }k=1$$"),
           ("M", 1, r"\(k=-6\) gives \(-6x+2y=-18\), which is \(-2\) times \(3x-y=9\): the same line, so infinitely many solutions."),
           ("A", 1, r"\(k=1\): \(x+2y=-18\) and \(x+2y=3\) are parallel and different, so \(k=1\).")], "-6"),
     part("b", r"For a certain value of \(k\), the equations have exactly one solution, and in it \(x=6\). Find this value of \(k\).", 3, "7.8", num(str(k_six)),
          [r"Put \(x=6\) into both equations and eliminate \(y\).",
           r"You get a quadratic in \(k\). One of its roots gives the same line twice, as in part (a)."],
          [("M", 1, r"\(x=6\): \(6k+2y=-18\), so \(y=-3k-9\)."),
           ("M", 1, r"\(18+(k+5)(-3k-9)=9\;\Rightarrow\;k^2+8k+12=0\;\Rightarrow\;(k+2)(k+6)=0\)"),
           ("A", 1, r"\(k=-6\) gives infinitely many solutions, so \(k=-2\).")], "-6")],
    [k_none, k_six], False))

# ------------------------------------------------------------------ s1-l4-758 (d4): late scripts
MARKS = [48, 52, 55, 57, 59, 61, 63, 66, 68, 70, 72, 74, 79, 81, 85]  # the diagram's data
found = [(k, m) for k in range(1, 40) for m in range(0, 101)
         if median(MARKS + [m] * k) == 70 and F(sum(MARKS) + k * m, 15 + k) == 70]
(k_more, m_more) = one(found)
REWRITES.append(("s1", "s1-l4-758", "Late test scripts",
    r"The stem-and-leaf diagram shows the test marks of 15 students. The test is marked out of 100.",
    [part("a", r"Some more students then take the test, and each of them scores the same mark. The median mark of all the students is then 70, and the mean mark is also 70. How many more students take the test?", 3, "1.5", num(str(k_more)),
          [r"The median goes up, so the new marks are all above 70, and 70 must be the middle mark.",
           r"Count the original marks below 70 and above 70. The new students go above."],
          [("M", 1, r"9 of the original marks are below 70 and 5 are above."),
           ("M", 1, r"For 70 to be the middle mark, the number above must also be 9: \(5+k=9\)."),
           ("A", 1, r"$$k=4$$")], "3"),
     part("b", r"Find the mark that each of these students scores.", 2, "1.8", num(str(m_more)),
          [r"Find the total of the 15 original marks and the total needed for a mean of 70.",
           r"The original total is 990 and the new total is \(70\times19\)."],
          [("M", 1, r"Original total 990; new total \(70\times19=1330\)."),
           ("A", 1, r"$$\frac{1330-990}{4}=85$$")], "90")],
    [k_more, m_more], True))

# ------------------------------------------------------------------ n5-l4-760 (d4): grouping
pairs = [(a, b) for a in range(1, 40) for b in range(1, 40) if a * b + 3 * a + 2 * b == 36]
REWRITES.append(("n5", "n5-l4-760", "Whole numbers by grouping",
    r"\(a\) and \(b\) are positive whole numbers such that \(ab+3a+2b=36\).",
    [part("a", r"How many pairs of values \((a,b)\) are possible?", 3, "5.13", num(str(len(pairs))),
          [r"Add a number to both sides so that the left side factorises by grouping.",
           r"\(ab+3a+2b+6=(a+2)(b+3)\)."],
          [("M", 1, r"$$ab+3a+2b+6=42$$"),
           ("M", 1, r"$$(a+2)(b+3)=42$$"),
           ("A", 1, r"With \(a+2\ge3\) and \(b+3\ge4\): \(3\times14\), \(6\times7\), \(7\times6\), giving \((1,11)\), \((4,4)\), \((5,3)\). 3 pairs.")], "4"),
     part("b", r"Find the largest possible value of \(ab\).", 2, "5.13", num(str(max(a * b for a, b in pairs))),
          [r"Use the pairs you found in part (a).",
           r"Work out \(ab\) for each of \((1,11)\), \((4,4)\) and \((5,3)\)."],
          [("M", 1, r"\(1\times11=11\), \(4\times4=16\), \(5\times3=15\)."),
           ("A", 1, r"$$16$$")], "15")],
    [len(pairs), max(a * b for a, b in pairs)], False))


def path_of(topic, key):
    return BANK / "secondary_2" / topic / "v1/questions" / f"{key}.json"


def build(topic, key, title, stem, parts, keep_asset):
    old = json.loads(path_of(topic, key).read_text())
    parts = [dict(p) for p in parts]
    wrong = {}
    for i, p in enumerate(parts, 1):
        p["position"] = i
        wrong[p["label"]] = p.pop("_wrong")
    q = dict(old)
    q["title"] = title
    q["stem"] = blocks(stem) + ([b for b in old["stem"] if b["type"] == "asset_ref"] if keep_asset else [])
    if not keep_asset:
        q["assets"] = []
    q["parts"] = parts
    assert sum(p["marks"] for p in parts) == old["total_marks"], key
    assert q["primary_outcome"] == old["primary_outcome"] and q["difficulty"] == old["difficulty"]
    q["status"] = "draft"
    q["provenance"] = {**old["provenance"], "reviewed_at": None, "reviewed_by": None, "review_notes": NOTE}
    return q, wrong


def main(verify_only=False):
    built, specs, bad = [], [], 0
    for topic, key, title, stem, parts, check, keep in REWRITES:
        q, wrong = build(topic, key, title, stem, parts, keep)
        raw = [{"_wrong": wrong[p["label"]]} for p in q["parts"]]
        blueprint = json.loads((BANK / "secondary_2" / topic / "v1/blueprint.json").read_text())
        bad += verify([q], [{"check": check, "parts": raw}],
                      [r["code"] for r in blueprint["outcome_distribution"]])
        built.append((topic, q, wrong))
    print(f"{len(built)} rewrites, {bad} problems")
    if verify_only or bad:
        return bad
    hashes = {}
    for topic, q, wrong in built:
        key = q["stable_key"]
        path_of(topic, key).write_text(json.dumps(q, indent=2, ensure_ascii=False) + "\n")
        hashes[key] = content_hash(Question.model_validate(q))
        for meta in META_ROOT.glob(f"g3-sec2-{topic}-*.json"):
            data = json.loads(meta.read_text())
            if key in data["questions"]:
                data["questions"][key]["wrong_answers"] = wrong
                meta.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
        root = BANK / "secondary_2" / topic / "v1"
        for batch in sorted((root / "batches").glob("*.json")):
            if key in json.loads(batch.read_text())["question_keys"]:
                export_reviewer_batch(batch, root / "review_packets" / batch.stem,
                                      repository_root=ROOT, syllabus_path=SYLLABUS)
    for form in sorted(MOCKS.glob("sec3-entry-*.json")):
        data = json.loads(form.read_text())
        changed = False
        for item in data["items"]:
            if item["key"] in hashes:
                item["sha256"], changed = hashes[item["key"]], True
        if changed:
            form.write_text(json.dumps(data, indent=2) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main("--verify" in sys.argv))
