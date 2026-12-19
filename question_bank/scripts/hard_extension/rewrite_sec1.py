"""Rewrite Sec 1 mock questions that an audit found far easier than labelled (20 December 2026).

Each question keeps its stable key, topic, primary outcome, difficulty and total marks, so the
mock papers keep their mark totals and difficulty mix. Answers are recomputed below with exact
arithmetic, independently of the written solutions.

    python rewrite_sec1.py            # write, update review metadata, packets, verify
    python rewrite_sec1.py --verify   # verify only
"""
from __future__ import annotations

import json
import re
import sys
from fractions import Fraction as F

from lib import blocks, num, part
from pipeline import META_ROOT, ROOT, SYLLABUS, answer_of, bank_root

from question_bank.authoring import export_reviewer_batch
from question_bank.checking import check_answer
from question_bank.content_lint import lint_question
from question_bank.models import Question
from question_bank.repository import content_hash

NOTE = ("Rewritten to be genuinely harder on 20 Dec 2026; needs re-approval before "
        "publishing again.")
PI = F(22, 7)
TAKE = r"Take \(\pi\) as \(\frac{22}{7}\)."


def solve(pred, values):
    found = [v for v in values if pred(v)]
    assert len(found) == 1, found
    return found[0]


# key -> (title, stem, parts, independent check per part)
REWRITES = {}

# ------------------------------------------------- G1 1.6, d4: two regular polygons, n and 2n sides
n = solve(lambda n: F(180 * (2 * n - 2), 2 * n) - F(180 * (n - 2), n) == 12, range(3, 200))
mean = (F(180 * (n - 2), n) + F(180 * (2 * n - 2), 2 * n)) / 2
sides = solve(lambda m: F(180 * (m - 2), m) == mean, range(3, 400))
REWRITES["g1-l4-722"] = (
    "Doubling the sides of a regular polygon",
    r"A regular polygon has \(n\) sides. A second regular polygon has \(2n\) sides. Each interior angle of the second polygon is \(12^\circ\) larger than each interior angle of the first.",
    [part("a", r"Find \(n\).", 3, "1.6", num(str(n)),
          [r"Work with exterior angles: each interior angle is \(180^\circ\) minus the exterior angle.",
           r"The exterior angles are \(\frac{360^\circ}{n}\) and \(\frac{360^\circ}{2n}\), and they differ by \(12^\circ\)."],
          [("M", 1, r"The interior angles differ by as much as the exterior angles do, so \(\frac{360}{n}-\frac{360}{2n}=12\)."),
           ("M", 1, r"$$\frac{180}{n}=12$$"),
           ("A", 1, r"$$n=15$$")], "30"),
     part("b", r"A third regular polygon has interior angles equal to the mean of the interior angles of the first two polygons. How many sides does it have?", 2, "1.6", num(str(sides)),
          [r"The exterior angle of the third polygon is the mean of the other two exterior angles.",
           r"The exterior angles of the first two polygons are \(24^\circ\) and \(12^\circ\)."],
          [("M", 1, r"Exterior angle \(=\frac{24+12}{2}=18^\circ\)."),
           ("A", 1, r"$$\frac{360}{18}=20$$")], "22")],
    [n, sides])

# ------------------------------------------------- G5 5.5, d5: a hole that leaves the surface area unchanged
# Surface area unchanged: inside curved surface 2*pi*r*h added = two end circles 2*pi*r^2 removed.
r, h = solve(lambda rh: 2 * PI * rh[0] * rh[1] == 2 * PI * rh[0] ** 2 and PI * rh[0] ** 2 * rh[1] == 1078,
             [(r, h) for r in range(1, 14) for h in range(1, 60)])
left = PI * 14 * 14 * h - 1078
REWRITES["g5-l5-723"] = (
    "A hole that changes no surface area",
    r"A solid metal cylinder has radius 14 cm. A cylindrical hole is drilled through it along its axis, from one flat end to the other. After drilling, the total surface area of the solid is exactly the same as before. The volume of the metal drilled out is 1078 cm³. " + TAKE,
    [part("a", r"Find the height of the cylinder, in cm.", 4, "5.5", num(str(h), u="cm"),
          [r"Compare what the hole adds to the surface with what it takes away.",
           r"It adds a curved surface \(2\pi rh\) and removes two circles \(2\pi r^2\), where \(r\) is the radius of the hole."],
          [("M", 1, r"Let the hole have radius \(r\) cm. The surface area is unchanged, so \(2\pi rh=2\pi r^2\), giving \(h=r\)."),
           ("M", 1, r"Volume drilled out: \(\frac{22}{7}\times r^2\times r=1078\)."),
           ("M", 1, r"$$r^3=343$$"),
           ("A", 1, r"$$h=r=7$$")], "14"),
     part("b", r"Find the volume of the metal that remains, in cm³.", 2, "5.5", num(str(left), u="cm³"),
          [r"Find the volume of the whole cylinder first.",
           r"Subtract the 1078 cm³ that was drilled out."],
          [("M", 1, r"Whole cylinder: \(\frac{22}{7}\times14^2\times7=4312\)."),
           ("A", 1, r"$$4312-1078=3234$$")], "4312")],
    [h, left])

# ------------------------------------------------- N5 5.3, d5: a taxi formula found from two fares
a, b = solve(lambda ab: ab[0] + 10 * ab[1] == F("9.2") and F(5, 4) * (ab[0] + 20 * ab[1]) == 19,
             [(F(x, 10), F(y, 100)) for x in range(0, 100) for y in range(1, 200)])
d = solve(lambda d: F(5, 4) * (a + b * d) == d, range(1, 200))
REWRITES["n5-l5-710"] = (
    "Taxi fares by day and night",
    r"By day, a taxi fare for a trip of \(d\) km is \(F\) dollars, where $$F=a+bd$$ and \(a\) and \(b\) are fixed numbers. At night, every fare is 25% more than the day fare for the same trip. A 10 km trip by day costs $9.20. A 20 km trip at night costs $19.00.",
    [part("a", r"Find \(b\), the day charge per km, in dollars.", 4, "5.3", num(str(b), "0.6", u="$"),
          [r"First find what the 20 km trip would cost by day: $19.00 is 125% of it.",
           r"The extra 10 km by day costs the difference between the two day fares."],
          [("M", 1, r"Day fare for 20 km: \(19\div1.25=15.20\)."),
           ("M", 1, r"The extra 10 km costs \(15.20-9.20=6.00\)."),
           ("M", 1, r"$$10b=6$$"),
           ("A", 1, r"$$b=0.6$$")], "0.42"),
     part("b", r"For a night trip of what length is the average cost exactly $1.00 per km?", 3, "5.3", num(str(d), u="km"),
          [r"Find \(a\), then write the night fare \(N\) in terms of \(d\).",
           r"An average cost of $1.00 per km means \(N=d\)."],
          [("M", 1, r"\(a=9.20-10\times0.6=3.2\), so \(N=1.25(3.2+0.6d)=4+0.75d\)."),
           ("M", 1, r"$$4+0.75d=d$$"),
           ("A", 1, r"$$d=16$$")], "20")],
    [b, d])

# ------------------------------------------------- N4 4.1, d4: a round trip at two speeds
v = solve(lambda v: F(2) / (F(1, 4) + F(1, v)) == 6, range(1, 100))
dist = solve(lambda x: x / 4 + x / v == F(50, 60), [F(k, 10) for k in range(1, 200)])
REWRITES["n4-l4-715"] = (
    "Walking there, running back",
    r"Ali walks from home to school at 4 km/h. He runs back home along the same route. His average speed for the whole round trip is 6 km/h.",
    [part("a", r"Find his running speed, in km/h.", 3, "4.1", num(str(v), u="km/h"),
          [r"The average speed is not the mean of the two speeds. Call the distance from home to school \(x\) km.",
           r"Total time is \(\frac{x}{4}+\frac{x}{v}\), and it must equal \(\frac{2x}{6}\)."],
          [("M", 1, r"Total distance \(2x\) at 6 km/h takes \(\frac{x}{3}\) h, so \(\frac{x}{4}+\frac{x}{v}=\frac{x}{3}\)."),
           ("M", 1, r"$$\frac{1}{v}=\frac{1}{3}-\frac{1}{4}=\frac{1}{12}$$"),
           ("A", 1, r"$$v=12$$")], "8"),
     part("b", r"The round trip takes 50 minutes. Find the distance from home to school, in km.", 2, "4.1", num(str(dist), "2.5", u="km"),
          [r"The whole round trip is covered at an average of 6 km/h.",
           r"50 minutes is \(\frac{5}{6}\) h."],
          [("M", 1, r"Round trip: \(6\times\frac{5}{6}=5\) km."),
           ("A", 1, r"$$5\div2=2.5$$")], "5")],
    [v, dist])


def rewrite(key, title, stem, parts):
    topic = key.split("-")[0]
    path = bank_root("secondary_1", topic) / "questions" / f"{key}.json"
    q = json.loads(path.read_text())
    parts = [dict(p) for p in parts]
    for i, p in enumerate(parts, 1):
        p["position"] = i
    wrong = {p["label"]: p.pop("_wrong") for p in parts}
    assert all(p["primary_outcome"] == q["primary_outcome"] for p in parts), key
    total = sum(p["marks"] for p in parts)
    assert total == q["total_marks"], (key, total, q["total_marks"])
    assert len(parts) >= 2, key
    q.update(title=title, stem=blocks(stem), parts=parts, status="draft", assets=[])
    q["provenance"].update(reviewed_at=None, reviewed_by=None, review_notes=NOTE)
    return path, q, wrong


def batch_of(key):
    topic = key.split("-")[0]
    for path in sorted((bank_root("secondary_1", topic) / "batches").glob("*.json")):
        if key in json.loads(path.read_text())["question_keys"]:
            return path
    raise KeyError(key)


def repin(hashes):
    """Point each mock paper's pin at the rewritten content (text edit keeps the file layout)."""
    found = set()
    for path in sorted((ROOT / "backend_resources/courses/g3_math/mocks").glob("sec3-entry-*.json")):
        text = path.read_text()
        for key, digest in hashes.items():
            pattern = re.compile(r'("key": "%s",\s*"revision": \d+,\s*"sha256": ")[0-9a-f]{64}"' % re.escape(key))
            text, count = pattern.subn(lambda m: m.group(1) + digest + '"', text)
            if count:
                found.add(key)
        path.write_text(text)
    assert found == set(hashes), set(hashes) - found


def main(verify_only=False):
    bad, done = 0, []
    for key, (title, stem, parts, check) in REWRITES.items():
        raw = [dict(p) for p in parts]
        path, q, wrong = rewrite(key, title, stem, parts)
        model = Question.model_validate(q)
        findings = lint_question(model)
        if findings:
            bad += 1
            print("LINT", key, [f.code for f in findings], findings[0].message[:200])
        for p, expected, rp in zip(model.parts, check, raw, strict=True):
            r = p.response
            ok = check_answer(r, answer_of(r))["correct"]
            mine = check_answer(r, str(expected))["correct"]
            wr = check_answer(r, rp["_wrong"])["correct"]
            if not ok or not mine or wr:
                bad += 1
                print("FAIL", key, p.label, answer_of(r), expected, ok, mine, wr)
        done.append((path, q, wrong))
    print(f"{len(done)} rewrites, {bad} problems")
    if verify_only or bad:
        return bad
    batches = set()
    for path, q, wrong in done:
        path.write_text(json.dumps(q, indent=2, ensure_ascii=False) + "\n")
        batch = batch_of(q["stable_key"])
        batches.add(batch)
        meta = META_ROOT / batch.name
        if meta.exists():
            m = json.loads(meta.read_text())
            if q["stable_key"] in m["questions"]:
                m["questions"][q["stable_key"]]["wrong_answers"] = wrong
                meta.write_text(json.dumps(m, indent=2, ensure_ascii=False) + "\n")
    repin({q["stable_key"]: content_hash(Question.model_validate(q)) for _, q, _ in done})
    for batch in sorted(batches):
        batch_id = json.loads(batch.read_text())["batch_id"]
        output = batch.parent.parent / "review_packets" / batch_id
        export_reviewer_batch(batch, output, repository_root=ROOT, syllabus_path=SYLLABUS)
        print("packet", batch_id)
    return 0


if __name__ == "__main__":
    sys.exit(main("--verify" in sys.argv))
