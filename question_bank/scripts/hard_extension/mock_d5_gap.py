"""Four mock-only difficulty-5 questions that close the mocks' d5 gap (19 December 2026).

Mock-reserve d5 questions are 7-10 marks, so 20 d5 marks per paper needed one shorter d5 lesson
challenge question in each paper. These replace them, with the same topic and marks, in a new
mock batch per topic. No calculator; answers are recomputed below with exact arithmetic.

    python mock_d5_gap.py            # plan (first run only), write, packets, verify
    python mock_d5_gap.py --verify   # verify only
"""
from __future__ import annotations

import json
import sys
from fractions import Fraction as F

from lib import alg, num, part
from pipeline import (
    HOUSE_RULES,
    ROOT,
    SYLLABUS,
    _cells,
    assign_keys,
    bank_root,
    build_question,
    finish_manifest,
    verify,
)

from question_bank.authoring import export_reviewer_batch, load_manifest, plan_extension_batch

PI = F(22, 7)
TAKE = r"Take \(\pi\) as \(\frac{22}{7}\)."


def solve(pred, values):
    found = [v for v in values if pred(v)]
    assert len(found) == 1, found
    return found[0]


def mock5(outcome, title, stem, parts, *, check, topics=None):
    """Like pipeline.spec for a mock d5 question, but short: it replaces a 4-6 mark question."""
    assert 4 <= sum(p["marks"] for p in parts) <= 6 and len(parts) >= 2, title
    assert len(check) == len(parts), title
    return {"kind": "mock", "difficulty": 5, "outcome": outcome, "title": title, "stem": stem,
            "parts": parts, "check": check, "topics": topics, "diagram": None}


# (level, topic, batch id, spec)
QUESTIONS = []

# ---------------------------------------------------------------- Sec 1 G5: a hollow cylinder
h = solve(lambda h: PI * (14 * 14 - 7 * 7) * h == 4620, range(1, 100))
area = 2 * PI * 14 * h + 2 * PI * 7 * h + 2 * PI * (14 * 14 - 7 * 7)
QUESTIONS.append(("secondary_1", "g5", "g3-sec1-g5-mock-b004", mock5(
    "5.5", "A pipe section",
    r"A solid metal cylinder has radius 14 cm and height \(h\) cm. A cylindrical hole of radius 7 cm is drilled through it along its axis, from one flat end to the other. The volume of the metal that remains is 4620 cm³. " + TAKE,
    [part("a", r"Find \(h\).", 3, "5.5", num("10"),
          [r"The metal left is the large cylinder minus the hole, which has the same height.",
           r"Solve \(\frac{22}{7}\times(14^2-7^2)\times h=4620\)."],
          [("M", 1, r"$$\frac{22}{7}\times14^2\times h-\frac{22}{7}\times7^2\times h=4620$$"),
           ("M", 1, r"$$\frac{22}{7}\times147\times h=462h=4620$$"),
           ("A", 1, r"$$h=10$$")], "7.5"),
     part("b", r"Find the total surface area of the metal that remains, in cm².", 3, "5.5",
          num("2244", u="cm²"),
          [r"The surface has four pieces: the outside curved surface, the inside curved surface of the hole, and two ring-shaped ends.",
           r"Each end is a circle of radius 14 cm with a circle of radius 7 cm removed."],
          [("M", 1, r"Curved surfaces: \(2\times\frac{22}{7}\times14\times10+2\times\frac{22}{7}\times7\times10=880+440=1320\)."),
           ("M", 1, r"Two ends: \(2\times\frac{22}{7}\times(14^2-7^2)=2\times462=924\)."),
           ("A", 1, r"$$1320+924=2244$$")], "1804")],
    check=[h, area], topics=[("G5", "5.5"), ("N7", "7.4")])))

# ---------------------------------------------------------------- Sec 2 S2: two ways to change a bag
r, g = solve(lambda rg: F(rg[0] + 5, sum(rg) + 5) == F(1, 2) and F(rg[0], sum(rg) + 5) == F(1, 4),
             [(a, b) for a in range(1, 60) for b in range(1, 60)])
x = solve(lambda x: F(g, r + g + x) == F(2, 5), range(0, 100))
QUESTIONS.append(("secondary_2", "s2", "g3-sec2-s2-mock-b005", mock5(
    "2.2", "Two ways to change a bag",
    r"A bag holds some red balls and some green balls only. If 5 red balls were added to the bag, the probability of taking a red ball at random would be \(\frac{1}{2}\). If instead 5 green balls were added to the original bag, the probability of taking a red ball at random would be \(\frac{1}{4}\).",
    [part("a", r"Find the number of red balls in the original bag.", 4, "2.2", num(str(r)),
          [r"Let the bag hold \(r\) red and \(g\) green balls. Each change gives an equation with 5 more balls in the bag.",
           r"Use \(\frac{r+5}{r+g+5}=\frac{1}{2}\) and \(\frac{r}{r+g+5}=\frac{1}{4}\)."],
          [("M", 1, r"$$2(r+5)=r+g+5\;\Rightarrow\;g=r+5$$"),
           ("M", 1, r"$$4r=r+g+5$$"),
           ("M", 1, r"$$4r=r+(r+5)+5\;\Rightarrow\;2r=10$$"),
           ("A", 1, r"$$r=5$$")], "10"),
     part("b", r"How many red balls must be added to the original bag so that the probability of taking a green ball at random is \(\frac{2}{5}\)?", 2, "2.2", num(str(x)),
          [r"From part (a), the original bag holds 5 red and 10 green balls.",
           r"Solve \(\frac{10}{15+x}=\frac{2}{5}\)."],
          [("M", 1, r"$$\frac{10}{15+x}=\frac{2}{5}\;\Rightarrow\;15+x=25$$"),
           ("A", 1, r"$$x=10$$")], "15")],
    check=[r, x], topics=[("S2", "2.2"), ("N7", "7.4")])))

# ---------------------------------------------------------------- Sec 1 N5: a grid of unknown width
w = solve(lambda w: 2 * w + 2 == 22, range(2, 50))
n = solve(lambda n: 4 * n + 2 * w + 2 == 190, range(1, 200))
assert n % w != 0, "the square must not wrap onto the next row"
QUESTIONS.append(("secondary_1", "n5", "g3-sec1-n5-mock-b004", mock5(
    "5.4", "A grid of unknown width",
    r"The whole numbers 1, 2, 3, ... are written in order in a grid with \(w\) columns, so each row holds \(w\) numbers. A 2 by 2 square is drawn round four numbers in the grid. Its top-left number is \(n\).",
    [part("a", r"Find, in terms of \(n\) and \(w\), the sum of the four numbers in the square. Simplify your answer.", 2, "5.4",
          alg("symbolic_equivalence", "4*n+2*w+2", r"4n+2w+2", variables=["n", "w"], config={"form": "any"}),
          [r"The number to the right of \(n\) is \(n+1\). The number below \(n\) is a whole row later.",
           r"The four numbers are \(n\), \(n+1\), \(n+w\) and \(n+w+1\)."],
          [("M", 1, r"$$n+(n+1)+(n+w)+(n+w+1)$$"), ("A", 1, r"$$4n+2w+2$$")], "4*n+2"),
     part("b", r"In this grid, the sum of the four numbers in every 2 by 2 square is 22 more than 4 times its top-left number. Find \(w\).", 1, "5.7", num(str(w)),
          [r"Compare your answer to part (a) with \(4n+22\).",
           r"Solve \(2w+2=22\)."],
          [("B", 1, r"$$2w+2=22\;\Rightarrow\;w=10$$")], "11"),
     part("c", r"In the same grid, a 2 by 2 square has a sum of 190. Find the largest number in this square.", 2, "5.4", num(str(n + w + 1)),
          [r"Solve \(4n+22=190\) for the top-left number.",
           r"The largest number is the bottom-right one, \(n+w+1\)."],
          [("M", 1, r"$$4n+22=190\;\Rightarrow\;n=42$$"), ("A", 1, r"$$42+10+1=53$$")], "43")],
    check=["4*n+2*w+2", w, n + w + 1], topics=[("N5", "5.4"), ("N7", "7.4")])))

# ---------------------------------------------------------------- Sec 1 S1: a pie chart with unknown angles
xa = solve(lambda x: 3 * x + (2 * x + 30) + x + 60 == 360, range(1, 360))
per_pupil = F(60, 20)
mrt = (2 * xa + 30) / per_pupil
walk, car = xa / per_pupil, 20
s = solve(lambda s: F(walk + s, car - s) == F(4, 3), range(0, 20))
QUESTIONS.append(("secondary_1", "s1", "g3-sec1-s1-mock-b004", mock5(
    "1.2", "A pie chart with unknown angles",
    r"A pie chart shows how the pupils in a class travel to school. The angles of the sectors are: bus \(3x^\circ\), MRT \((2x+30)^\circ\), walk \(x^\circ\) and car \(60^\circ\). The car sector stands for 20 pupils.",
    [part("a", r"Find the number of pupils who travel by MRT.", 2, "1.2", num(str(mrt)),
          [r"The angles add up to \(360^\circ\). The car sector tells you how many degrees stand for one pupil.",
           r"Solve \(6x+90=360\), then divide the MRT angle by \(3^\circ\) per pupil."],
          [("M", 1, r"$$6x+90=360\;\Rightarrow\;x=45$$"),
           ("A", 1, r"MRT angle \(=120^\circ\), and \(60^\circ\) is 20 pupils, so \(\frac{120}{3}=40\).")], "120"),
     part("b", r"Some pupils who travelled by car start to walk instead. In the new pie chart, the angles of the walk and car sectors are in the ratio \(4:3\). How many pupils changed from car to walk?", 2, "1.2", num(str(s)),
          [r"At first 15 pupils walk and 20 go by car, 35 in all. Changing does not change this total.",
           r"Share 35 pupils in the ratio \(4:3\)."],
          [("M", 1, r"Walk: \(\frac{45}{3}=15\) pupils. After the change, walk \(=\frac{4}{7}\times35=20\)."),
           ("A", 1, r"$$20-15=5$$")], "20")],
    check=[mrt, s], topics=[("S1", "1.2"), ("N7", "7.4")])))


def main(verify_only=False):
    specs, levels, manifests = [], [], {}
    for level, topic, batch_id, s in QUESTIONS:
        root = bank_root(level, topic)
        path = root / "batches" / f"{batch_id}.json"
        if verify_only:
            s["key"] = f"{topic}-l5-999"
        else:
            if not path.exists():
                made = plan_extension_batch(root / "blueprint.json", ROOT, SYLLABUS, HOUSE_RULES,
                                            _cells([s]), kind="mock")
                assert made == path, (made, path)
            assign_keys(path, [s])
            manifests[s["key"]] = path
        specs.append(s)
        levels.append((level, topic))
    bad, questions, records = 0, [], {}
    for (level, topic), s in zip(levels, specs, strict=True):
        q, record = build_question(level, topic, s)
        blueprint = json.loads((bank_root(level, topic) / "blueprint.json").read_text())
        bad += verify([q], [s], [row["code"] for row in blueprint["outcome_distribution"]])
        questions.append(q)
        records[s["key"]] = record
    print(f"{len(questions)} questions, {bad} problems")
    if verify_only or bad:
        return bad
    for (level, topic), q in zip(levels, questions, strict=True):
        out = bank_root(level, topic) / "questions" / f"{q['stable_key']}.json"
        out.write_text(json.dumps(q, indent=2, ensure_ascii=False) + "\n")
    for (level, topic), q in zip(levels, questions, strict=True):
        path = manifests[q["stable_key"]]
        finish_manifest(path, records)
        manifest = load_manifest(path)
        export_reviewer_batch(path, bank_root(level, topic) / "review_packets" / manifest.batch_id,
                              repository_root=ROOT, syllabus_path=SYLLABUS)
        print(manifest.batch_id, q["stable_key"], q["total_marks"], len(q["parts"]), q["title"])
    return 0


if __name__ == "__main__":
    sys.exit(main("--verify" in sys.argv))
