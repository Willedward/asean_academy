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


# ================================================================== second round (founder approved)
from lib import alg, frac  # noqa: E402

PI = r"\pi"


def pi_ans(n):
    return alg("exact_surd", f"{n}\\pi", f"{n}\\pi")


# ------------------------------------------------------------------ n7-l5-756 (d4): paving costs
def lawn(x):
    return (20 - 2 * x) * (15 - 2 * x)

x_path = one(F(t, 2) for t in range(1, 15) if 25 * (300 - lawn(F(t, 2))) + 15 * lawn(F(t, 2)) == 5740)
x_equal = one(F(t, 2) for t in range(1, 15) if lawn(F(t, 2)) == 150)
REWRITES.append(("n7", "n7-l5-756", "A path inside a garden",
    r"A rectangular garden is 20 m long and 15 m wide. A path of the same width \(x\) m runs all the way round the inside edge of the garden. The path is paved at $25 per m² and the lawn inside the path is turfed at $15 per m². The total cost is $5740.",
    [part("a", r"Find \(x\).", 4, "7.9", num(str(x_path)),
          [r"Think of the whole garden costing $15 per m², with an extra $10 per m² on the path.",
           r"\(15\times300+10\times(\text{path area})=5740\) gives the path area, and so the lawn area."],
          [("M", 1, r"\(4500+10\times\text{path}=5740\), so the path is 124 m² and the lawn is 176 m²."),
           ("M", 1, r"$$(20-2x)(15-2x)=176$$"),
           ("M", 1, r"$$2x^2-35x+62=0\;\Rightarrow\;(2x-31)(x-2)=0$$"),
           ("A", 1, r"\(x=15.5\) is wider than the garden allows, so \(x=2\).")], "15.5"),
     part("b", r"The owner wants the path and the lawn to have equal areas instead. Find the width the path must have, in m.", 3, "7.9",
          num(str(float(x_equal)), u="m"),
          [r"The lawn must then be half the garden, 150 m².",
           r"Solve \((20-2x)(15-2x)=150\) and reject the root that is too wide."],
          [("M", 1, r"$$(20-2x)(15-2x)=150$$"),
           ("M", 1, r"$$2x^2-35x+75=0\;\Rightarrow\;(2x-5)(x-15)=0$$"),
           ("A", 1, r"\(x=15\) is too wide, so \(x=2.5\).")], "15")],
    [x_path, x_equal], False))

# ------------------------------------------------------------------ g2-l4-769 (d4): photo
k_photo = one(F(t, 10) for t in range(11, 40) if F(t, 10) ** 2 == F(225, 100))
P = one(p for p in range(1, 200) if k_photo * p - p == 25)
L, W = one((l, w) for l in range(1, 50) for w in range(1, 50) if 2 * (l + w) == P and l - w == 5)
REWRITES.append(("g2", "g2-l4-769", "Enlarging a photo",
    r"A rectangular photo is enlarged. The area of the enlarged photo is 125% more than the area of the original photo, and its perimeter is 25 cm more than the perimeter of the original.",
    [part("a", r"Find the perimeter of the original photo, in cm.", 3, "2.4", num(str(P), u="cm"),
          [r"125% more means the area is multiplied by 2.25. Lengths are multiplied by the square root of the area factor.",
           r"The scale factor is 1.5, so the perimeter grows by half of itself."],
          [("M", 1, r"Area factor \(2.25\), so the scale factor is \(\sqrt{2.25}=1.5\)."),
           ("M", 1, r"$$1.5P-P=25$$"),
           ("A", 1, r"$$P=50$$")], "20"),
     part("b", r"The original photo is 5 cm longer than it is wide. Find the area of the enlarged photo, in cm².", 2, "2.4",
          num(str(float(k_photo ** 2 * L * W)), u="cm²"),
          [r"The length and width add up to half the perimeter.",
           r"The original is 15 cm by 10 cm; multiply its area by 2.25."],
          [("M", 1, r"\(l+w=25\) and \(l-w=5\), so the original is 15 cm by 10 cm, area 150 cm²."),
           ("A", 1, r"$$150\times2.25=337.5$$")], "187.5")],
    [P, float(k_photo ** 2 * L * W)], False))

# ------------------------------------------------------------------ g4-l5-756 (d4): trapezium
# Coordinates: D(0,0), C(16,0), A(0,12), B(b,12); AC perpendicular to BC.
AB = one(b for b in range(17, 200) if 16 * (16 - b) + (-12) * (-12) == 0)
prob = F(AB * 12, 2) / (F(AB + 16, 2) * 12)
REWRITES.append(("g4", "g4-l5-756", "A right-angled trapezium",
    r"\(ABCD\) is a trapezium with \(AB\) parallel to \(DC\) and \(\angle DAB=\angle ADC=90^\circ\). \(DC=16\) cm and \(AD=12\) cm. The diagonal \(AC\) is perpendicular to \(BC\).",
    [part("a", r"Find the length of \(AB\), in cm.", 5, "4.3", num(str(AB), u="cm"),
          [r"Find \(AC\) first. Then compare angle \(CAB\) with angle \(ACD\).",
           r"\(\angle CAB=\angle ACD\) (alternate angles), so \(\cos\angle CAB=\frac{16}{20}\). In triangle \(ACB\), \(\cos\angle CAB=\frac{AC}{AB}\)."],
          [("M", 1, r"$$AC^2=12^2+16^2=400$$"),
           ("A", 1, r"$$AC=20$$"),
           ("M", 1, r"\(\angle CAB=\angle ACD\) (alternate angles, \(AB\parallel DC\))."),
           ("M", 1, r"\(\cos\angle CAB=\frac{16}{20}=\frac{4}{5}\), and in right-angled triangle \(ACB\), \(\frac{AC}{AB}=\frac{4}{5}\)."),
           ("A", 1, r"$$AB=20\div\frac{4}{5}=25$$")], "20"),
     part("b", r"A point is chosen at random inside the trapezium. Find the probability that it lies inside triangle \(ABC\). Give your answer as a fraction in its simplest form.", 3, "4.3",
          frac(f"{prob.numerator}/{prob.denominator}", rf"\frac{{{prob.numerator}}}{{{prob.denominator}}}"),
          [r"Triangle \(ABC\) has base \(AB\) and height \(AD\).",
           r"Divide the area of triangle \(ABC\) by the area of the trapezium."],
          [("M", 1, r"Triangle \(ABC\): \(\frac{1}{2}\times25\times12=150\)."),
           ("M", 1, r"Trapezium: \(\frac{1}{2}\times(25+16)\times12=246\)."),
           ("A", 1, r"$$\frac{150}{246}=\frac{25}{41}$$")], "16/41")],
    [AB, f"{prob.numerator}/{prob.denominator}"], False))

# ------------------------------------------------------------------ n5-l5-770 (d5): b + c = 23
R = range(-60, 61)
pos = [(p, q) for p in R for q in R if 0 < p <= q and p + q + p * q == 23]
c_max = max(p * q for p, q in pos)
exprs = {(p + q, p * q) for p in R for q in R if p + q + p * q == 23}
REWRITES.append(("n5", "n5-l5-770", "When b + c = 23",
    r"The expression \(x^2+bx+c\) can be factorised as \((x+p)(x+q)\), where \(p\) and \(q\) are integers. It is known that \(b+c=23\).",
    [part("a", r"If \(p\) and \(q\) are both positive, find the largest possible value of \(c\).", 4, "5.14", num(str(c_max)),
          [r"Expand \((x+p)(x+q)\) to write \(b\) and \(c\) in terms of \(p\) and \(q\).",
           r"\(pq+p+q=23\). Add 1 to both sides and factorise by grouping."],
          [("M", 1, r"\(b=p+q\) and \(c=pq\), so \(pq+p+q=23\)."),
           ("M", 1, r"$$(p+1)(q+1)=24$$"),
           ("M", 1, r"\(2\times12\), \(3\times8\), \(4\times6\) give \((p,q)=(1,11),(2,7),(3,5)\)."),
           ("A", 1, r"\(c=11,\;14,\;15\), so the largest is 15.")], "11"),
     part("b", r"If \(p\) and \(q\) can be any integers (positive, negative or zero), how many different expressions \(x^2+bx+c\) are possible?", 3, "5.14", num(str(len(exprs))),
          [r"Use \((p+1)(q+1)=24\) again, now allowing negative factors.",
           r"Each unordered pair of integer factors of 24 gives one expression."],
          [("M", 1, r"Positive pairs: \(1\times24,\;2\times12,\;3\times8,\;4\times6\)."),
           ("M", 1, r"Negative pairs: \((-1)(-24),\;(-2)(-12),\;(-3)(-8),\;(-4)(-6)\)."),
           ("A", 1, r"$$4+4=8$$")], "4")],
    [c_max, len(exprs)], False))

# ------------------------------------------------------------------ s2-l5-786 (d5): two boxes
nA = one(n for n in range(5, 200, 5) if (n + 10) % 4 == 0
         and F(F(2, 5) * n + F(3, 4) * (n + 10), 2 * n + 10) == F(3, 5))
redA, redB = F(2, 5) * nA, F(3, 4) * (nA + 10)
moved = one(m for m in range(0, int(redB) + 1)
            if F(redA + m, nA + m) == F(redB - m, nA + 10 - m))
REWRITES.append(("s2", "s2-l5-786", "Two boxes of balls",
    r"Box A and box B each hold red balls and blue balls only. The probability of taking a red ball at random is \(\frac{2}{5}\) from box A and \(\frac{3}{4}\) from box B. Box B holds 10 more balls than box A. If all the balls from both boxes were put together, the probability of taking a red ball at random would be \(\frac{3}{5}\).",
    [part("a", r"Find the number of balls in box A.", 4, "2.2", num(str(nA)),
          [r"Compare each box with \(\frac{3}{5}\). Box A is short of red balls and box B has extra, and these must balance.",
           r"With \(n\) balls in box A: \(\left(\frac{3}{5}-\frac{2}{5}\right)n=\left(\frac{3}{4}-\frac{3}{5}\right)(n+10)\)."],
          [("M", 1, r"Box A has \(\frac{1}{5}n\) fewer reds than \(\frac{3}{5}\) of its balls; box B has \(\frac{3}{20}(n+10)\) more."),
           ("M", 1, r"$$\frac{1}{5}n=\frac{3}{20}(n+10)$$"),
           ("M", 1, r"$$4n=3n+30$$"),
           ("A", 1, r"$$n=30$$")], "40"),
     part("b", r"Instead, some red balls are moved from box B to box A, so that the probability of taking a red ball is the same for both boxes. How many red balls are moved?", 2, "2.2", num(str(moved)),
          [r"If both boxes have the same probability, the two boxes together have that probability too.",
           r"So box A must end with \(\frac{3}{5}\) red. It starts with 12 red out of 30."],
          [("M", 1, r"Both boxes must have probability \(\frac{3}{5}\), so \(\frac{12+m}{30+m}=\frac{3}{5}\)."),
           ("A", 1, r"$$60+5m=90+3m\;\Rightarrow\;m=15$$")], "18")],
    [nA, moved], False))

# ------------------------------------------------------------------ g5-l4-763 (d4): cone
r_cone, l_cone = one((r, l) for r in range(1, 50) for l in range(1, 60)
                     if F(r, l) == F(216, 360) and r * r + 144 == l * l)
vol = F(1, 3) * r_cone ** 2 * 12
r_water = F(r_cone * 8, 12)
water = F(1, 3) * r_water ** 2 * 8
REWRITES.append(("g5", "g5-l4-763", "Rolling a sector into a cone",
    r"A sector of a circle with angle \(216^\circ\) is rolled up, without overlap, to make the curved surface of an open cone. The cone has height 12 cm.",
    [part("a", r"Find the volume of the cone. Leave your answer in terms of \(\pi\).", 3, "5.6", pi_ans(vol),
          [r"The arc of the sector becomes the circumference of the base, so the base radius is \(\frac{216}{360}\) of the slant height.",
           r"Base radius : slant height \(=3:5\), so base radius : height : slant height \(=3:4:5\)."],
          [("M", 1, r"\(2\pi r=\frac{216}{360}\times2\pi l\), so \(r:l=3:5\)."),
           ("M", 1, r"Then \(r:h:l=3:4:5\) with \(h=12\), so \(r=9\)."),
           ("A", 1, r"$$V=\frac{1}{3}\pi\times9^2\times12=324\pi$$")], "972\\pi"),
     part("b", r"The cone is held with its vertex pointing down and filled with water to a depth of 8 cm. Find the volume of the water. Leave your answer in terms of \(\pi\).", 3, "5.6", pi_ans(water),
          [r"The water is a smaller cone with the same shape as the full cone.",
           r"By similar triangles its radius is \(9\times\frac{8}{12}\)."],
          [("M", 1, r"Water radius \(=9\times\frac{8}{12}=6\)."),
           ("M", 1, r"$$\frac{1}{3}\pi\times6^2\times8$$"),
           ("A", 1, r"$$96\pi$$")], "144\\pi")],
    [f"{vol}\\pi", f"{water}\\pi"], False))

# ------------------------------------------------------------------ n2-l5-760 (d5): two prints
n_map = one(n for n in range(1000, 200001, 1000)
            if F(25, 16) == F((n + 10000) ** 2, n ** 2))
km_per_cm = F(n_map, 100000)
park = 25 * km_per_cm ** 2
road = one(F(t, 10) for t in range(1, 200)
           if F(t, 10) * 100000 / n_map - F(t, 10) * 100000 / (n_map + 10000) == F(3, 2))
m_third = one(m for m in range(1000, 500001, 1000) if road * 100000 / m == 5)
REWRITES.append(("n2", "n2-l5-760", "One map, three prints",
    r"A town map is printed at two scales, \(1:n\) and \(1:(n+10\,000)\). A park has an area of 25 cm² on the first print and 16 cm² on the second print.",
    [part("a", r"Find the actual area of the park, in km².", 4, "2.4", num(str(park), u="km²"),
          [r"Areas on the two prints are in the ratio \(25:16\), so lengths are in the ratio \(5:4\).",
           r"A length on the first print is \(\frac{5}{4}\) of the same length on the second, so \(\frac{n+10\,000}{n}=\frac{5}{4}\)."],
          [("M", 1, r"Length ratio \(\sqrt{25}:\sqrt{16}=5:4\)."),
           ("M", 1, r"\(\frac{n+10\,000}{n}=\frac{5}{4}\), so \(n=40\,000\)."),
           ("M", 1, r"1 cm stands for 0.4 km, so 1 cm² stands for 0.16 km²."),
           ("A", 1, r"$$25\times0.16=4$$")], "6.25"),
     part("b", r"A straight road is 1.5 cm shorter on the second print than on the first. On a third print, at scale \(1:m\), the road is 5 cm long. Find \(m\).", 4, "2.4", num(str(m_third)),
          [r"Work per kilometre: how long is 1 km on each of the first two prints?",
           r"1 km is 2.5 cm on the first print and 2 cm on the second, so each km is 0.5 cm shorter."],
          [("M", 1, r"1 km is 2.5 cm on the first print and 2 cm on the second."),
           ("M", 1, r"\(1.5\div0.5=3\), so the road is 3 km long."),
           ("M", 1, r"3 km \(=300\,000\) cm is shown by 5 cm."),
           ("A", 1, r"$$m=300\,000\div5=60\,000$$")], "50000")],
    [park, m_third], False))

# ------------------------------------------------------------------ s2-l5-769 (d4): spinner
R_ang, Y_ang = one((r, y) for r in range(1, 360) for y in range(1, 360)
                   if r + (r + 45) + 3 * y == 360 and 3 * y == r)
moved_deg = F(28, 144) * 360
new_yellow = F(Y_ang + moved_deg, 360)
REWRITES.append(("s2", "s2-l5-769", "Four coloured sectors",
    r"A spinner has red, blue, green and yellow sectors. The angle of the blue sector is \(45^\circ\) more than the angle of the red sector. The probability of green is twice the probability of yellow, and the probability of red is equal to the probability of getting green or yellow.",
    [part("a", r"Find the angle of the yellow sector, in degrees.", 4, "2.1", num(str(Y_ang)),
          [r"Red takes up the same angle as green and yellow together.",
           r"So red \(+\) (red \(+45^\circ\)) \(+\) red \(=360^\circ\)."],
          [("M", 1, r"Let red be \(r^\circ\); green and yellow together are also \(r^\circ\)."),
           ("M", 1, r"$$r+(r+45)+r=360\;\Rightarrow\;r=105$$"),
           ("M", 1, r"Green \(=2\times\) yellow, so yellow is \(\frac{1}{3}\times105^\circ\)."),
           ("A", 1, r"$$35$$")], "70"),
     part("b", r"Part of the blue sector is repainted yellow. After this, in 144 spins, the expected number of blue results is 28 fewer than before. Find the new probability of yellow. Give your answer as a fraction in its simplest form.", 3, "2.1",
          frac(f"{new_yellow.numerator}/{new_yellow.denominator}", rf"\frac{{{new_yellow.numerator}}}{{{new_yellow.denominator}}}"),
          [r"28 out of 144 spins is the fraction of the spinner that changed colour.",
           r"\(\frac{28}{144}\times360^\circ=70^\circ\) moved from blue to yellow."],
          [("M", 1, r"$$\frac{28}{144}\times360^\circ=70^\circ$$"),
           ("M", 1, r"New yellow angle \(=35^\circ+70^\circ=105^\circ\)."),
           ("A", 1, r"$$\frac{105}{360}=\frac{7}{24}$$")], "7/36")],
    [Y_ang, f"{new_yellow.numerator}/{new_yellow.denominator}"], False))

# ------------------------------------------------------------------ g2-l4-751 (d4): frame
k_frame = one(F(t, 10) for t in range(11, 30) if F(t, 10) ** 2 * 150 == 216)
side_short = (15 * k_frame - 15) / 2
k_big = one(t for t in range(1, 10) if t * t * 216 == 864)
REWRITES.append(("g2", "g2-l4-751", "Framing a photo",
    r"A rectangular photo 15 cm long and 10 cm wide is put in a frame. The border has one width along the two longer sides and another width along the two shorter sides. The outer edge of the frame is similar to the photo, and the area of the border is 66 cm².",
    [part("a", r"Find the width of the border along the two shorter sides, in cm.", 3, "2.2", num(str(float(side_short)), u="cm"),
          [r"Find the area inside the outer edge, then compare it with the photo's area.",
           r"\(\frac{216}{150}=\frac{36}{25}\), so the outer edge is the photo enlarged by \(\frac{6}{5}\)."],
          [("M", 1, r"Outer area \(=150+66=216\) cm²."),
           ("M", 1, r"Area factor \(\frac{216}{150}=\frac{36}{25}\), scale factor \(\frac{6}{5}\): outer edge 18 cm by 12 cm."),
           ("A", 1, r"$$\frac{18-15}{2}=1.5$$")], "1"),
     part("b", r"The framed photo is enlarged so that the area inside its outer edge is 864 cm². Find the length of the photo in the enlargement, in cm.", 2, "2.2", num(str(15 * k_big), u="cm"),
          [r"Compare 864 with the outer area 216.",
           r"The area factor is 4, so lengths double."],
          [("M", 1, r"\(\frac{864}{216}=4\), so the scale factor is 2."),
           ("A", 1, r"$$15\times2=30$$")], "60")],
    [float(side_short), 15 * k_big], False))

# ------------------------------------------------------------------ g4-l4-762 (d4): cliff
h_cliff = one(h for h in range(1, 300) if F(h * 10, 6) - F(h * 10, 15) == 30)
t_45 = (F(h_cliff * 10, 6) - h_cliff) / 2
REWRITES.append(("g4", "g4-l4-762", "A boat seen from a cliff",
    r"Hana stands at the top of a vertical cliff and looks down at a boat sailing straight towards the foot of the cliff. The sea is level with the foot of the cliff. At first, the tangent of the angle of depression of the boat is \(0.6\). After the boat has sailed 30 m, the tangent is \(1.5\).",
    [part("a", r"Find the height of the cliff, in m.", 3, "4.3", num(str(h_cliff), u="m"),
          [r"Let the cliff be \(h\) m high and write both distances from the foot of the cliff in terms of \(h\).",
           r"The distances are \(\frac{h}{0.6}=\frac{5h}{3}\) and \(\frac{h}{1.5}=\frac{2h}{3}\); they differ by 30 m."],
          [("M", 1, r"Distances \(\frac{h}{0.6}=\frac{5h}{3}\) and \(\frac{h}{1.5}=\frac{2h}{3}\)."),
           ("M", 1, r"$$\frac{5h}{3}-\frac{2h}{3}=h=30$$"),
           ("A", 1, r"$$h=30$$")], "50"),
     part("b", r"The boat sails at a steady 2 m/s. How many seconds after the first sighting is the angle of depression \(45^\circ\)?", 2, "4.3", num(str(t_45), u="s"),
          [r"At \(45^\circ\) the tangent is 1, so the boat is as far from the cliff as the cliff is high.",
           r"At first the boat is 50 m away; at \(45^\circ\) it is 30 m away."],
          [("M", 1, r"\(\tan45^\circ=1\), so the boat is 30 m away; at first it was \(\frac{30}{0.6}=50\) m away."),
           ("A", 1, r"$$\frac{50-30}{2}=10$$")], "15")],
    [h_cliff, t_45], False))

# ------------------------------------------------------------------ n2-l4-766 (d4): two maps
w_map, l_map = one((w, 2 * w) for w in range(1, 20) if 2 * (w + 2 * w) == 18)
real = F(w_map * 20000, 100000) * F(l_map * 20000, 100000)
area_B = w_map * l_map - 16
n_B = one(n for n in range(1000, 500001, 1000) if area_B * F(n, 100000) ** 2 == real)
REWRITES.append(("n2", "n2-l4-766", "A nature reserve on two maps",
    r"A rectangular nature reserve is shown on two maps. On map A, with scale \(1:20\,000\), the length of the reserve is twice its width and its perimeter is 18 cm. On map B, with scale \(1:n\), the area of the reserve is 16 cm² less than on map A.",
    [part("a", r"Find the actual area of the reserve, in km².", 3, "2.4", num(str(float(real)), u="km²"),
          [r"Find the length and width on map A first.",
           r"On map A the reserve is 6 cm by 3 cm, and 1 cm stands for 0.2 km."],
          [("M", 1, r"\(2(2w+w)=18\), so map A shows 6 cm by 3 cm."),
           ("M", 1, r"Actual size \(1.2\) km by \(0.6\) km."),
           ("A", 1, r"$$1.2\times0.6=0.72$$")], "72"),
     part("b", r"Find \(n\).", 3, "2.4", num(str(n_B)),
          [r"Map A shows an area of 18 cm², so map B shows 2 cm².",
           r"Find what 1 cm² stands for on map B, then take the square root to get what 1 cm stands for."],
          [("M", 1, r"Map B area \(=18-16=2\) cm², so 1 cm² stands for \(0.36\) km²."),
           ("M", 1, r"1 cm stands for \(\sqrt{0.36}=0.6\) km \(=60\,000\) cm."),
           ("A", 1, r"$$n=60\,000$$")], "36000")],
    [float(real), n_B], False))

# ------------------------------------------------------------------ n6-l4-757 (d4): symmetry
abc = one((a, b, c) for a in range(-10, 11) for b in range(-20, 21) for c in range(-20, 21)
          if a != 0 and c == -6 and a - b + c == -6 and 4 * a + 2 * b + c == 0)
a6, b6, c6 = abc
other_root = one(x for x in range(-50, 51) if x != 2 and a6 * x * x + b6 * x + c6 == 0)
xv = F(-b6, 2 * a6)
lowest = a6 * xv ** 2 + b6 * xv + c6
REWRITES.append(("n6", "n6-l4-757", "A curve through three points",
    r"The curve \(y=ax^2+bx+c\) passes through the points \((0,-6)\), \((-1,-6)\) and \((2,0)\).",
    [part("a", r"The curve crosses the \(x\)-axis at \((2,0)\) and at one other point. Find the \(x\)-coordinate of the other point.", 3, "6.6", num(str(other_root)),
          [r"Two of the points have the same \(y\)-coordinate. What does that tell you about the line of symmetry?",
           r"The line of symmetry is \(x=-\frac{1}{2}\), halfway between 0 and \(-1\). The two \(x\)-intercepts are the same distance from it."],
          [("M", 1, r"\((0,-6)\) and \((-1,-6)\) give the line of symmetry \(x=-\frac{1}{2}\)."),
           ("M", 1, r"\(2\) is \(2\frac{1}{2}\) to the right of \(-\frac{1}{2}\), so the other point is \(2\frac{1}{2}\) to the left."),
           ("A", 1, r"$$x=-3$$")], "-2"),
     part("b", r"Find the \(y\)-coordinate of the lowest point of the curve.", 2, "6.7",
          num(f"{lowest.numerator}/{lowest.denominator}", latex=r"-\frac{25}{4}", accepted=["-6.25"]),
          [r"Write the curve as \(y=a(x-2)(x+3)\) and use \((0,-6)\) to find \(a\).",
           r"The lowest point is on the line of symmetry, \(x=-\frac{1}{2}\)."],
          [("M", 1, r"\(-6=a(-2)(3)\), so \(a=1\) and \(y=(x-2)(x+3)\)."),
           ("A", 1, r"At \(x=-\frac{1}{2}\): \(\left(-\frac{5}{2}\right)\left(\frac{5}{2}\right)=-\frac{25}{4}\).")], "-6")],
    [other_root, f"{lowest.numerator}/{lowest.denominator}"], False))

# ------------------------------------------------------------------ s1-l4-765 (d4): apples
apples = [(x, y) for x in range(0, 100) for y in range(0, 100)
          if F(40 + 30 * x + 50 * y + 420, 10 + x + y) == 44
          and F(40 + 30 * x + 50 * y + 420 + 12 * 70, 10 + x + y + 12) == 50]
x_ap, y_ap = one(apples)
REWRITES.append(("s1", "s1-l4-765", "Adding apples to a sample",
    r"The masses, \(m\) g, of some apples are grouped as follows: \(0<m\le20\): 4 apples; \(20<m\le40\): \(x\) apples; \(40<m\le60\): \(y\) apples; \(60<m\le80\): 6 apples. The estimated mean mass is 44 g. Then 12 more apples, each with a mass in the class \(60<m\le80\), are added, and the estimated mean mass becomes 50 g.",
    [part("a", r"Find the number of apples in the original group.", 3, "1.10", num(str(10 + x_ap + y_ap)),
          [r"You do not need \(x\) and \(y\) yet. Write the estimated total mass before and after in terms of the number of apples, \(N\).",
           r"The 12 new apples each count as 70 g: \(44N+12\times70=50(N+12)\)."],
          [("M", 1, r"Totals: \(44N\) before; the new apples add \(12\times70=840\)."),
           ("M", 1, r"$$44N+840=50N+600$$"),
           ("A", 1, r"$$N=40$$")], "30"),
     part("b", r"Find \(x\).", 2, "1.10", num(str(x_ap)),
          [r"Use \(x+y=30\) and the original estimated total \(44\times40=1760\).",
           r"\(40+30x+50y+420=1760\), so \(30x+50y=1300\)."],
          [("M", 1, r"\(x+y=30\) and \(30x+50y=1300\), so \(20y=400\)."),
           ("A", 1, r"\(y=20\), so \(x=10\).")], "20")],
    [10 + x_ap + y_ap, x_ap], False))

# ------------------------------------------------------------------ g4-l3-851 (d4): perimeter 30
legs = one((a, b) for a in range(1, 30) for b in range(a, 30) if a + b + 13 == 30 and a * a + b * b == 169)
tri_area = F(legs[0] * legs[1], 2)
foot = 2 * tri_area / 13
REWRITES.append(("g4", "g4-l3-851", "A right-angled triangle from its perimeter",
    r"A right-angled triangle has a perimeter of 30 cm. Its longest side is 13 cm.",
    [part("a", r"Find the area of the triangle, in cm².", 5, "4.1", num(str(tri_area), u="cm²"),
          [r"Call the shorter sides \(a\) and \(b\). You know \(a+b\) and \(a^2+b^2\).",
           r"Expand \((a+b)^2\): it is \(a^2+b^2+2ab\), and the area is \(\frac{1}{2}ab\)."],
          [("M", 1, r"\(a+b=30-13=17\)."),
           ("M", 1, r"Pythagoras' theorem: \(a^2+b^2=169\)."),
           ("M", 1, r"$$(a+b)^2=a^2+b^2+2ab\;\Rightarrow\;289=169+2ab$$"),
           ("M", 1, r"$$ab=60$$"),
           ("A", 1, r"Area \(=\frac{1}{2}ab=30\).")], "60"),
     part("b", r"Find the perpendicular distance from the right angle to the longest side, in cm. Give your answer as an exact fraction.", 3, "4.1",
          num(f"{foot.numerator}/{foot.denominator}", latex=r"\frac{60}{13}", accepted=["4 8/13"]),
          [r"Work out the area again, using the longest side as the base.",
           r"\(\frac{1}{2}\times13\times h=30\)."],
          [("M", 1, r"Using the longest side as base: \(\frac{1}{2}\times13\times h\)."),
           ("M", 1, r"$$\frac{1}{2}\times13\times h=30\;\Rightarrow\;13h=60$$"),
           ("A", 1, r"$$h=\frac{60}{13}$$")], "5")],
    [tri_area, f"{foot.numerator}/{foot.denominator}"], False))
TOPICS_OVERRIDE = {"g4-l3-851": (["G4", "N5"], ["4.1", "5.9"])}

# ================================================================== third round (stricter bar, 20 Dec 2026)
# These replace the second-round versions of the same keys.
import math  # noqa: E402

THIRD = []

# ------------------------------------------------------------------ g2-l4-769 (d4): strip from a card
L_card = one(F(t, 4) for t in range(49, 400)
             if F(t, 4) - 7 < 12 and F(t, 4) / 12 == 12 / (F(t, 4) - 7))
k_card = 12 / L_card
second = one(F(t, 100) for t in range(1, 900)
             if F(12, 9) == F(9, 1) / (12 - F(t, 100)))
assert second == 7 * k_card
THIRD.append(("g2", "g2-l4-769", "Cutting a strip from a card",
    r"A rectangular card is 12 cm wide. A strip 7 cm wide is cut off one end of the card, parallel to its 12 cm sides. The rectangle that is left is a reduction of the original card.",
    [part("a", r"Find the length of the original card, in cm.", 3, "2.4", num(str(L_card), u="cm"),
          [r"The rectangle left is \((L-7)\) cm by 12 cm, and it is smaller than the card. Which of its sides matches the card's length \(L\)?",
           r"Its 12 cm side is now its longer side, so \(\frac{L}{12}=\frac{12}{L-7}\)."],
          [("M", 1, r"The 12 cm side of the piece left matches the length \(L\): \(\frac{L}{12}=\frac{12}{L-7}\)."),
           ("M", 1, r"$$L^2-7L-144=0\;\Rightarrow\;(L-16)(L+9)=0$$"),
           ("A", 1, r"$$L=16$$")], "19"),
     part("b", r"A second strip is cut off the end of the rectangle that is left, parallel to its shorter sides, so that what remains is again a reduction of it. Find the width of this second strip, in cm.", 2, "2.4",
          num(str(float(second)), u="cm"),
          [r"The 12 cm by 9 cm rectangle is the original card reduced by the scale factor \(\frac{12}{16}\).",
           r"Every length in the second cut is \(\frac{3}{4}\) of the matching length in the first cut, including the strip."],
          [("M", 1, r"Scale factor \(\frac{12}{16}=\frac{3}{4}\), so the second strip is \(\frac{3}{4}\) of the first."),
           ("A", 1, r"$$\frac{3}{4}\times7=5.25$$")], "3")],
    [L_card, float(second)], False))

# ------------------------------------------------------------------ n5-l5-770 (d5): a perfect square
squares = {m * m for m in range(0, 2000)}
ns = [n for n in range(-2000, 2001) if n * n + 20 * n in squares]
n_pos = one(n for n in ns if n > 0)
THIRD.append(("n5", "n5-l5-770", "When is it a perfect square?",
    r"\(n\) is an integer. A perfect square is the square of an integer, such as 0, 1, 4, 9, 16, ...",
    [part("a", r"There is exactly one positive integer \(n\) for which \(n^2+20n\) is a perfect square. Find it.", 4, "5.14", num(str(n_pos)),
          [r"Write \(n^2+20n\) as \((n+10)^2\) minus a number. If it equals \(m^2\), factorise the difference of two squares.",
           r"\((n+10-m)(n+10+m)=100\). The two factors differ by \(2m\), so they are both odd or both even."],
          [("M", 1, r"\(n^2+20n=(n+10)^2-100\), so \((n+10)^2-m^2=100\)."),
           ("M", 1, r"$$(n+10-m)(n+10+m)=100$$"),
           ("M", 1, r"Both factors are even: \(2\times50\) or \(10\times10\). \(10\times10\) gives \(m=0\) and \(n=0\)."),
           ("A", 1, r"\(2\times50\): \(n+10=\frac{2+50}{2}=26\), so \(n=16\).")], "24"),
     part("b", r"How many integers \(n\) (positive, negative or zero) make \(n^2+20n\) a perfect square?", 3, "5.14", num(str(len(ns))),
          [r"Use the same factor pairs of 100, now allowing both factors to be negative.",
           r"The pairs are \(2\times50\), \(10\times10\), \((-50)\times(-2)\) and \((-10)\times(-10)\); \(n+10\) is half their sum."],
          [("M", 1, r"Even pairs: \(2\times50,\;10\times10,\;(-50)\times(-2),\;(-10)\times(-10)\)."),
           ("M", 1, r"\(n+10=26,\;10,\;-26,\;-10\), so \(n=16,\;0,\;-36,\;-20\)."),
           ("A", 1, r"$$4$$")], "2")],
    [n_pos, len(ns)], False))

# ------------------------------------------------------------------ s2-l5-786 (d5): cards and multiples
def p_mult(n, d):
    return F(n // d, n)

ns6 = [n for n in range(1, 2000) if p_mult(n, 6) == F(1, 7)]
both = [n for n in ns6 if p_mult(n, 3) == F(2, 7)]
THIRD.append(("s2", "s2-l5-786", "Cards and multiples of 6",
    r"Cards numbered \(1, 2, 3, \ldots, n\) are put in a box, and one card is taken at random. The probability that its number is a multiple of 6 is \(\frac{1}{7}\).",
    [part("a", r"How many different values can \(n\) have?", 3, "2.2", num(str(len(ns6))),
          [r"If \(k\) of the cards are multiples of 6, then \(\frac{k}{n}=\frac{1}{7}\), so \(n=7k\). How many multiples of 6 are there up to \(7k\)?",
           r"There are exactly \(k\) multiples of 6 up to \(7k\) only if \(7k<6(k+1)\)."],
          [("M", 1, r"\(k\) multiples of 6 and \(\frac{k}{n}=\frac{1}{7}\), so \(n=7k\)."),
           ("M", 1, r"The \((k+1)\)th multiple, \(6k+6\), must be more than \(7k\): \(k<6\)."),
           ("A", 1, r"\(k=1,2,3,4,5\) (\(n=7,14,21,28,35\)): 5 values.")], "6"),
     part("b", r"The probability that the number is a multiple of 3 is \(\frac{2}{7}\). Find the largest possible value of \(n\).", 3, "2.2", num(str(max(both))),
          [r"Now \(n=7k\) has \(2k\) multiples of 3 as well as \(k\) multiples of 6.",
           r"The next multiple of 3, \(6k+3\), must be more than \(7k\)."],
          [("M", 1, r"Multiples of 3 up to \(7k\): \(2k\), so \(6k\le7k<6k+3\)."),
           ("M", 1, r"\(k<3\), and with part (a), \(k=1\) or \(2\)."),
           ("A", 1, r"Largest \(n=7\times2=14\).")], "7")],
    [len(ns6), max(both)], False))

# ------------------------------------------------------------------ n2-l5-760 (d5): park on two prints
n_pr = one(n for n in range(1000, 200001, 1000) if F(25, 16) == F((n + 10000) ** 2, n ** 2))
park_sides = [(F(a, 2), F(b, 2)) for a in range(1, 100) for b in range(1, a + 1)
              if F(a, 2) * F(b, 2) == 25 and 2 * (F(a, 2) + F(b, 2)) * F(1, 5) == 5]
long_side, _ = one(park_sides)
long_km = long_side * F(n_pr, 100000)
THIRD.append(("n2", "n2-l5-760", "One park, two prints",
    r"A town map is printed at two scales, \(1:n\) and \(1:(n+10\,000)\). A rectangular park has an area of 25 cm² on the first print and 16 cm² on the second print.",
    [part("a", r"Find \(n\).", 4, "2.4", num(str(n_pr)),
          [r"Areas are in the ratio \(25:16\), so lengths on the two prints are in the ratio \(5:4\).",
           r"A length on a print is inversely proportional to the scale number, so \(\frac{n+10\,000}{n}=\frac{5}{4}\)."],
          [("M", 1, r"Length ratio \(\sqrt{25}:\sqrt{16}=5:4\)."),
           ("M", 1, r"$$\frac{n+10\,000}{n}=\frac{5}{4}$$"),
           ("M", 1, r"$$4n+40\,000=5n$$"),
           ("A", 1, r"$$n=40\,000$$")], "50000"),
     part("b", r"The perimeter of the park is 5 cm longer on the first print than on the second. Find the actual length of the longer side of the park, in km.", 4, "2.4",
          num(str(long_km), u="km"),
          [r"The perimeter on the second print is \(\frac{4}{5}\) of the perimeter on the first, so the 5 cm is \(\frac{1}{5}\) of the first perimeter.",
           r"On the first print the sides add up to 12.5 cm and multiply to 25 cm². Solve the quadratic."],
          [("M", 1, r"\(\frac{1}{5}P=5\), so \(P=25\) cm on the first print."),
           ("M", 1, r"Sides \(l\) and \(12.5-l\) with \(l(12.5-l)=25\)."),
           ("M", 1, r"$$2l^2-25l+50=0\;\Rightarrow\;(2l-5)(l-10)=0$$"),
           ("A", 1, r"Longer side 10 cm; 1 cm stands for 0.4 km, so 4 km.")], "10")],
    [n_pr, long_km], False))

# ------------------------------------------------------------------ g4-l4-762 (d4): two observers
h_t, d_t = one((h, d) for h in range(13, 200) for d in range(1, 300)
               if F(h, d) == F(3, 4) and F(h - 12, d) == F(9, 20))
d_new = one(d for d in range(1, 300) if F(h_t - 12, d) == F(3, 4))
THIRD.append(("g4", "g4-l4-762", "A boat seen from a tower",
    r"Hana stands at the top of a vertical tower and Ben stands on a balcony of the tower, 12 m directly below her. The foot of the tower is at sea level. Both look down at the same boat. The tangent of the angle of depression of the boat is \(0.75\) from Hana and \(0.45\) from Ben.",
    [part("a", r"Find the height of the tower, in m.", 3, "4.3", num(str(h_t), u="m"),
          [r"Both lines of sight reach the same boat, so they use the same horizontal distance \(d\).",
           r"Hana is \(0.75d\) above the sea and Ben is \(0.45d\); the difference is 12 m."],
          [("M", 1, r"Height of Hana \(=0.75d\), height of Ben \(=0.45d\)."),
           ("M", 1, r"\(0.75d-0.45d=12\), so \(d=40\)."),
           ("A", 1, r"$$h=0.75\times40=30$$")], "12"),
     part("b", r"The boat then sails straight towards the tower until the angle of depression from Ben is equal to the first angle of depression from Hana. How far does the boat sail, in m?", 2, "4.3", num(str(d_t - d_new), u="m"),
          [r"Ben is 18 m above the sea. Find his new distance when the tangent is 0.75.",
           r"\(\frac{18}{d}=0.75\)."],
          [("M", 1, r"\(\frac{18}{d}=0.75\), so the boat is 24 m from the tower."),
           ("A", 1, r"$$40-24=16$$")], "24")],
    [h_t, d_t - d_new], False))

# ------------------------------------------------------------------ n2-l4-766 (d4): a road on two maps
n_ab = one(n for n in range(1000, 500001, 1000) if F(15, 2) * n == 5 * (n + 20000))
km_A, km_B = F(n_ab, 100000), F(n_ab + 20000, 100000)
width = one(F(t, 10) for t in range(1, 100)
            if F(6, 5) * F(t, 10) / km_A ** 2 - F(6, 5) * F(t, 10) / km_B ** 2 == F(5, 2))
THIRD.append(("n2", "n2-l4-766", "A road on two maps",
    r"A straight road is 7.5 cm long on map A, which has scale \(1:n\). The same road is 5 cm long on map B, which has scale \(1:(n+20\,000)\).",
    [part("a", r"Find \(n\).", 3, "2.5", num(str(n_ab)),
          [r"For the same road, the map length times the scale number is the actual length, so it is the same on both maps.",
           r"\(7.5n=5(n+20\,000)\)."],
          [("M", 1, r"Map length is inversely proportional to the scale number: \(7.5n=5(n+20\,000)\)."),
           ("M", 1, r"$$2.5n=100\,000$$"),
           ("A", 1, r"$$n=40\,000$$")], "60000"),
     part("b", r"A rectangular park is 1.2 km long. Its area on map A is 2.5 cm² more than its area on map B. Find the actual width of the park, in km.", 3, "2.4", num(str(float(width)), u="km"),
          [r"Lengths on map B are \(\frac{2}{3}\) of those on map A, so areas on map B are \(\frac{4}{9}\) of those on map A.",
           r"So 2.5 cm² is \(\frac{5}{9}\) of the area on map A. On map A, 1 cm² stands for 0.16 km²."],
          [("M", 1, r"Area on B \(=\frac{4}{9}\) of area on A, so \(\frac{5}{9}A=2.5\) and \(A=4.5\) cm²."),
           ("M", 1, r"Actual area \(=4.5\times0.16=0.72\) km²."),
           ("A", 1, r"$$\frac{0.72}{1.2}=0.6$$")], "0.72")],
    [n_ab, float(width)], False))

# ------------------------------------------------------------------ g4-l3-851 (d4): no whole-number sides
s_sum, hyp = 28 - 12, 12
disc = s_sum ** 2 - 4 * F(s_sum ** 2 - hyp ** 2, 2)
assert disc > 0 and math.isqrt(int(disc)) ** 2 != disc  # the shorter sides are not whole numbers
leg1 = (s_sum + math.sqrt(disc)) / 2
leg2 = (s_sum - math.sqrt(disc)) / 2
assert abs(leg1 ** 2 + leg2 ** 2 - hyp ** 2) < 1e-9 and abs(leg1 + leg2 + hyp - 28) < 1e-9
tri = F(round(leg1 * leg2 * 2), 4)
sq = F(round(leg1 * leg2 / (leg1 + leg2) * 1000), 1000)
assert abs(float(tri) - leg1 * leg2 / 2) < 1e-9 and abs(float(sq) - leg1 * leg2 / (leg1 + leg2)) < 1e-9
THIRD.append(("g4", "g4-l3-851", "A right-angled triangle from its perimeter",
    r"A right-angled triangle has a perimeter of 28 cm. Its longest side is 12 cm.",
    [part("a", r"Find the area of the triangle, in cm².", 5, "4.1", num(str(tri), u="cm²"),
          [r"Call the shorter sides \(a\) and \(b\). They are not whole numbers, but you know \(a+b\) and \(a^2+b^2\).",
           r"Expand \((a+b)^2=a^2+b^2+2ab\); the area is \(\frac{1}{2}ab\)."],
          [("M", 1, r"\(a+b=28-12=16\)."),
           ("M", 1, r"Pythagoras' theorem: \(a^2+b^2=144\)."),
           ("M", 1, r"$$(a+b)^2=a^2+b^2+2ab\;\Rightarrow\;256=144+2ab$$"),
           ("M", 1, r"$$ab=56$$"),
           ("A", 1, r"Area \(=\frac{1}{2}ab=28\).")], "56"),
     part("b", r"A square is drawn inside the triangle, with one corner at the right angle and the opposite corner on the longest side. Find the side length of the square, in cm.", 3, "4.1",
          num(str(float(sq)), u="cm"),
          [r"Join the right angle to the corner of the square on the longest side. This splits the triangle into two triangles.",
           r"Each of the two triangles has height equal to the square's side \(s\), on bases \(a\) and \(b\)."],
          [("M", 1, r"Area \(=\frac{1}{2}as+\frac{1}{2}bs=\frac{1}{2}s(a+b)\)."),
           ("M", 1, r"$$\frac{1}{2}s\times16=28$$"),
           ("A", 1, r"$$s=3.5$$")], "14/3")],
    [tri, float(sq)], False))

_third_keys = {entry[1] for entry in THIRD}
REWRITES[:] = [entry for entry in REWRITES if entry[1] not in _third_keys] + THIRD
TOPICS_OVERRIDE["s2-l5-786"] = (["S2", "N7"], ["2.2", "7.6"])

# ================================================================== Fourth pass (20 Dec 2026):
# written by the main session to the strict bar after two helper passes stayed overrated.
FOURTH = []

def dec(x):
    x = F(x)
    s = f"{float(x):.10f}".rstrip("0").rstrip(".")
    assert F(s) == x, (s, x)
    return s


# ------------------------------------------------------------------ s2-l5-786 (d5): swapping balls
def swap_ok(n):
    if n % 4 or n % 6:
        return None
    red, blue = n // 4, n // 6
    x = F(2 * red - blue, 3)  # blue + x = 2(red - x)
    return x if x.denominator == 1 and 0 < x < red else None

n786 = min(n for n in range(1, 1000) if swap_ok(n))
x786 = int(swap_ok(n786))
red786, white786 = n786 // 4 - x786, n786 - n786 // 4 - n786 // 6
w786 = one(w for w in range(0, white786 + 1) if red786 + w == white786 - w)
FOURTH.append(("s2", "s2-l5-786", "Swapping balls in a bag",
    r"A bag contains \(n\) balls, which are red, blue or white. One ball is taken at random. The probability that it is red is \(\frac{1}{4}\) and the probability that it is blue is \(\frac{1}{6}\). Some red balls are then taken out and the same number of blue balls are put in. Now a blue ball is twice as likely as a red ball.",
    [part("a", r"Find the smallest possible value of \(n\).", 3, "2.2", num(str(n786)),
          [r"There are \(\frac{n}{4}\) red and \(\frac{n}{6}\) blue balls. Let \(x\) red balls be swapped for blue ones.",
           r"\(\frac{n}{6}+x=2\left(\frac{n}{4}-x\right)\) gives \(x\) in terms of \(n\). Every count must be a whole number."],
          [("M", 1, r"$$\frac{n}{6}+x=2\left(\frac{n}{4}-x\right)\;\Rightarrow\;3x=\frac{n}{3},\quad x=\frac{n}{9}$$"),
           ("M", 1, r"\(\frac{n}{4}\), \(\frac{n}{6}\) and \(\frac{n}{9}\) must all be whole numbers, so \(n\) is a multiple of 4, 6 and 9."),
           ("A", 1, r"Smallest \(n=36\).")], "12"),
     part("b", r"For this smallest bag, after the swap, some white balls are painted red. Now a red ball and a white ball are equally likely. How many white balls are painted?", 3, "2.2", num(str(w786)),
          [r"Work out how many balls of each colour there are after the swap.",
           r"Painting \(w\) white balls red adds \(w\) to the red count and takes \(w\) from the white count."],
          [("M", 1, r"\(x=4\): red \(9-4=5\), blue \(6+4=10\), white \(36-9-6=21\)."),
           ("M", 1, r"$$5+w=21-w$$"),
           ("A", 1, r"$$w=8$$")], "16")],
    [n786, w786], False))

# ------------------------------------------------------------------ n2-l5-760 (d5): a park on three maps
km2_per_cm2_A = F(20000, 100000) ** 2      # 1 cm on map A is 0.2 km
km2_per_cm2_B = F(1, 4)                     # given
park = one(F(p, 10) for p in range(1, 1000) if F(p, 10) / km2_per_cm2_A - F(p, 10) / km2_per_cm2_B == 42)
km_per_cm_B = F(1, 2)
area_B = park / km2_per_cm2_B
wB = one(F(w, 10) for w in range(1, 1000) if 2 * F(w, 10) ** 2 == area_B)
perim_km = 2 * (wB + 2 * wB) * km_per_cm_B
perim_3 = 2 * (wB + 2 * wB) - 4
n760 = perim_km / perim_3 * 100000
FOURTH.append(("n2", "n2-l5-760", "A park on three maps",
    r"Map A has a scale of \(1:20\,000\). On map B, 1 cm² represents 0.25 km². A rectangular park has an area 42 cm² larger on map A than on map B.",
    [part("a", r"Find the actual area of the park, in km².", 4, "2.4", num(dec(park), u="km²"),
          [r"Work out what 1 cm² stands for on map A.",
           r"If the park's area is \(P\) km², its area on a map is \(P\) divided by what 1 cm² stands for."],
          [("M", 1, r"On map A, 1 cm stands for 0.2 km, so 1 cm² stands for 0.04 km²."),
           ("M", 1, r"$$\frac{P}{0.04}-\frac{P}{0.25}=42$$"),
           ("M", 1, r"$$25P-4P=42$$"),
           ("A", 1, r"$$P=2\text{ km}^2$$")], "0.5"),
     part("b", r"The park is twice as long as it is wide. On map C its perimeter is 4 cm shorter than on map B. The scale of map C is \(1:n\). Find \(n\).", 4, "2.4", num(str(n760)),
          [r"On map B the park has an area of 8 cm². Use length \(=2\times\) width to find its sides on map B.",
           r"Find the actual perimeter, then what 1 cm on map C stands for."],
          [("M", 1, r"On map B: area \(\frac{2}{0.25}=8\) cm², so \(2w^2=8\), \(w=2\) cm, length 4 cm, perimeter 12 cm."),
           ("M", 1, r"1 cm² stands for 0.25 km², so 1 cm stands for 0.5 km: actual perimeter 6 km."),
           ("M", 1, r"On map C the perimeter is 8 cm, so 1 cm stands for 0.75 km \(=75\,000\) cm."),
           ("A", 1, r"$$n=75\,000$$")], "50000")],
    [park, n760], False))

# ------------------------------------------------------------------ g4-l4-762 (d4): angles that add to 90
h762 = one(h for h in range(1, 200) if F(h, 32) == F(8, h))     # tan(theta) = h/PF = QF/h
q762 = one(q for q in range(1, 200) if q * (q + 30) == 20 ** 2)
FOURTH.append(("g4", "g4-l4-762", "Two angles of elevation that add up to 90°",
    r"\(T\) is the top of a vertical tower \(FT\) standing on level ground. Points \(P\) and \(Q\) lie on the ground in a straight line with \(F\), on the same side of the tower, with \(Q\) nearer the tower. The angle of elevation of \(T\) from \(P\) is \(\theta\), and from \(Q\) it is \(90^\circ-\theta\).",
    [part("a", r"\(PF=32\) m and \(QF=8\) m. Find the height of the tower.", 3, "4.3", num(str(h762), u="m"),
          [r"In triangle \(TFQ\), angle \(QTF=90^\circ-(90^\circ-\theta)=\theta\).",
           r"Write \(\tan\theta\) in two ways: from triangle \(TFP\) and from triangle \(TFQ\)."],
          [("M", 1, r"Angle \(QTF=\theta\), so \(\tan\theta=\frac{TF}{PF}=\frac{QF}{TF}\)."),
           ("M", 1, r"$$TF^2=PF\times QF=32\times8=256$$"),
           ("A", 1, r"$$TF=16\text{ m}$$")], "20"),
     part("b", r"For a different tower, 20 m tall, with the same angle condition, \(PQ=30\) m. Find \(QF\).", 2, "4.3", num(str(q762), u="m"),
          [r"As in part (a), \(TF^2=PF\times QF\), and \(PF=QF+30\).",
           r"Solve \(q(q+30)=400\)."],
          [("M", 1, r"$$q(q+30)=400\;\Rightarrow\;(q+40)(q-10)=0$$"),
           ("A", 1, r"\(QF=10\) m.")], "5")],
    [h762, q762], False))

# ------------------------------------------------------------------ n2-l4-766 (d4): building a road
leave766 = one(k for k in range(1, 12) if 12 * 5 + (12 - k) * (15 - 5 + 5) == 12 * 15)
road_km = F(64, 10) * F(250000, 100000)
km_per_cm_2 = road_km / 4
lake = F(5, 10) * km_per_cm_2 ** 2
FOURTH.append(("n2", "n2-l4-766", "Building a road",
    r"A team of 12 workers is due to build a road in 15 days. All the workers work at the same rate.",
    [part("a", r"After 5 days, some of the workers leave. The rest finish the road 5 days later than planned. How many workers leave?", 3, "2.5", num(str(leave766)),
          [r"Count the work in worker-days: the whole road takes \(12\times15\) worker-days.",
           r"After 5 days, \(12\times5\) worker-days are done. The rest is done in \(10+5=15\) more days."],
          [("M", 1, r"Total work \(=12\times15=180\) worker-days; after 5 days, 60 are done."),
           ("M", 1, r"The remaining 120 worker-days take 15 days, so \(\frac{120}{15}=8\) workers stay."),
           ("A", 1, r"\(12-8=4\) workers leave.")], "6")],
    [leave766], False))
FOURTH[-1][4].append(
     part("b", r"The road is 6.4 cm long on a map of scale \(1:250\,000\), and 4 cm long on a second map. A lake has an area of 0.5 cm² on the second map. Find the actual area of the lake, in km².", 3, "2.4", num(dec(lake), u="km²"),
          [r"Find the actual length of the road, then what 1 cm on the second map stands for.",
           r"Square that to find what 1 cm² stands for."],
          [("M", 1, r"Road: \(6.4\times2.5=16\) km, so on the second map 1 cm stands for 4 km."),
           ("M", 1, r"1 cm² stands for 16 km²."),
           ("A", 1, r"\(0.5\times16=8\) km².")], "2"))
FOURTH[-1] = FOURTH[-1][:5] + ([leave766, lake], False)

_fourth_keys = {entry[1] for entry in FOURTH}
REWRITES[:] = [entry for entry in REWRITES if entry[1] not in _fourth_keys] + FOURTH
TOPICS_OVERRIDE["s2-l5-786"] = (["S2", "N1"], ["2.2", "1.2"])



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
        metas = [*META_ROOT.glob(f"g3-sec2-{topic}-*.json"),
                 *(ROOT / "backend_resources/question_bank_mixed_metadata").glob(f"g3-sec2-{topic}-*.json")]
        for meta in metas:
            data = json.loads(meta.read_text())
            if key in data["questions"]:
                data["questions"][key]["wrong_answers"] = wrong
                if key in TOPICS_OVERRIDE:
                    topics, outcomes = TOPICS_OVERRIDE[key]
                    data["questions"][key]["topics"], data["questions"][key]["outcomes"] = topics, outcomes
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
