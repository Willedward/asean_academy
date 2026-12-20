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


def dec(x):
    """A terminating Fraction as a plain decimal string, so canonical answers read like 0.6."""
    x = F(x)
    if x.denominator == 1:
        return str(x.numerator)
    d = x.denominator
    while d % 2 == 0:
        d //= 2
    while d % 5 == 0:
        d //= 5
    assert d == 1, x
    s = f"{float(x):.10f}".rstrip("0").rstrip(".")
    assert F(s) == x, (s, x)
    return s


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
     part("b", r"The round trip takes 50 minutes. Find the distance from home to school, in km.", 2, "4.1", num(dec(dist), u="km"),
          [r"The whole round trip is covered at an average of 6 km/h.",
           r"50 minutes is \(\frac{5}{6}\) h."],
          [("M", 1, r"Round trip: \(6\times\frac{5}{6}=5\) km."),
           ("A", 1, r"$$5\div2=2.5$$")], "5")],
    [v, dec(dist)])

# ------------------------------------------------- N1 1.3, d4: falling temperatures
first = solve(lambda t: sum(t - F(3, 2) * i for i in range(5)) / 5 == F(-12, 5), [F(k, 10) for k in range(-100, 100)])
reading = lambda i: first - F(3, 2) * (i - 1)
mean_of = lambda n: sum(reading(i) for i in range(1, n + 1)) / n
more = min(n for n in range(6, 100) if mean_of(n) < -6) - 5
REWRITES["n1-l4-717"] = (
    "Falling temperatures",
    r"Five temperature readings were taken, one every hour. Each reading was \(1.5\) °C lower than the one before. The mean of the five readings is \(-2.4\) °C.",
    [part("a", r"Find the first reading, in °C.", 3, "1.3", num(dec(first), u="°C"),
          [r"The readings go down in equal steps, so the mean is the middle (third) reading.",
           r"The first reading is two steps of \(1.5\) °C above the third."],
          [("M", 1, r"Equal steps, so the third reading is the mean: \(-2.4\) °C."),
           ("M", 1, r"First reading \(=-2.4+2\times1.5\)."),
           ("A", 1, r"$$=0.6$$")], "-2.4"),
     part("b", r"The readings carry on falling by \(1.5\) °C every hour. How many more readings must be taken before the mean of all the readings is first below \(-6\) °C?", 2, "1.3", num(str(more)),
          [r"The mean of equally spaced readings is the mean of the first and last readings.",
           r"With \(N\) readings the last is \(0.6-1.5(N-1)\), so the mean is \(0.6-0.75(N-1)\)."],
          [("M", 1, r"Mean of \(N\) readings \(=0.6-0.75(N-1)\): \(N=9\) gives \(-5.4\), \(N=10\) gives \(-6.15\)."),
           ("A", 1, r"So 10 readings are needed: 5 more.")], "10")],
    [dec(first), more])

# ------------------------------------------------- N6 6.4, d4: a line that cuts a triangle in a given ratio
c = solve(lambda c: F(1, 2) * c * F(3, 2) * c == 27, range(1, 50))
xA = F(3, 2) * c
yP = solve(lambda y: F(1, 2) * xA * y == 9, [F(i, 2) for i in range(1, 40)])
xP = (c - yP) * F(3, 2)
m = yP / xP
REWRITES["n6-l4-718"] = (
    "A line that cuts off a triangle",
    r"A straight line has gradient \(-\frac{2}{3}\). It meets the positive \(x\)-axis at \(A\) and the positive \(y\)-axis at \(B\). Triangle \(OAB\), where \(O\) is the origin, has area 27 square units.",
    [part("a", r"Find the equation of the line. Write \(y\) in terms of \(x\).", 3, "6.4",
          {"type": "algebraic_expression", "comparison_mode": "symbolic_equivalence",
           "canonical_expression": "-2*x/3+6", "canonical_latex": r"-\frac{2}{3}x+6", "variables": ["x"],
           "domain_constraints": [], "accepted_equivalents": [], "checker_config": {"form": "any"}},
          [r"If the line meets the \(y\)-axis at \((0,\,c)\), the gradient tells you where it meets the \(x\)-axis.",
           r"Going down \(c\) means going across \(\frac{3}{2}c\), so the area is \(\frac{1}{2}\times c\times\frac{3}{2}c\)."],
          [("M", 1, r"\(B=(0,\,c)\) and \(A=(\frac{3}{2}c,\,0)\)."),
           ("M", 1, r"$$\frac{1}{2}\times\frac{3}{2}c\times c=27,\quad c^2=36$$"),
           ("A", 1, r"$$c=6,\quad y=-\frac{2}{3}x+6$$")], "-2*x/3+27"),
     part("b", r"A straight line through \(O\), \(y=mx\), cuts triangle \(OAB\) into two parts. The part next to the \(x\)-axis has area 9 square units. Find \(m\).", 3, "6.4",
          num(str(m), r"\frac{1}{3}"),
          [r"The part next to the \(x\)-axis is a triangle \(OAP\), where \(P\) is on \(AB\). Its base is \(OA\).",
           r"Its height is the \(y\)-coordinate of \(P\). Find it from the area, then find \(P\) on the line."],
          [("M", 1, r"\(A=(9,\,0)\); triangle \(OAP\) has area \(\frac{1}{2}\times9\times y_P=9\), so \(y_P=2\)."),
           ("M", 1, r"\(P\) is on the line: \(2=-\frac{2}{3}x+6\), so \(P=(6,\,2)\)."),
           ("A", 1, r"$$m=\frac{2}{6}=\frac{1}{3}$$")], "2/3")],
    ["-2*x/3+6", m])

# ------------------------------------------------- N1 1.3, d5: a test with minus marks
fay = [(c_, w_, 30 - c_ - w_) for c_ in range(31) for w_ in range(31 - c_)
       if 3 * c_ - w_ == -15 and w_ == 3 * (30 - c_ - w_)]
assert len(fay) == 1
scores = {3 * c_ - w_ for c_ in range(31) for w_ in range(31 - c_)}
impossible = sum(s for s in range(-30, 91) if s not in scores)
REWRITES["n1-l5-712"] = (
    "A test with minus marks",
    r"A test has 30 questions. Each correct answer scores 3 marks, each wrong answer scores \(-1\) mark, and an unanswered question scores 0.",
    [part("a", r"Fay scores \(-15\). She gets 3 times as many questions wrong as she leaves unanswered. How many questions does she get right?", 4, "1.3", num(str(fay[0][0])),
          [r"Let her leave \(u\) unanswered. Then she gets \(3u\) wrong, and the rest right.",
           r"She gets \(30-4u\) right, so her score is \(3(30-4u)-3u\)."],
          [("M", 1, r"Unanswered \(u\), wrong \(3u\), right \(30-4u\)."),
           ("M", 1, r"$$3(30-4u)-3u=-15$$"),
           ("M", 1, r"$$90-15u=-15,\quad u=7$$"),
           ("A", 1, r"Right \(=30-28=2\).")], "7"),
     part("b", r"Every score from \(-30\) to 90 can be made except a few. Find the sum of the scores from \(-30\) to 90 that cannot be made.", 5, "1.3", num(str(impossible)),
          [r"With \(c\) right, the score can be anything from \(3c-(30-c)=4c-30\) up to \(3c\).",
           r"These ranges overlap for small \(c\). Look at \(c=30,\,29,\,28,\,27\) to see where the gaps are."],
          [("M", 1, r"With \(c\) right the scores are \(4c-30\) to \(3c\)."),
           ("M", 1, r"\(c=30\): 90. \(c=29\): 86 to 87. \(c=28\): 82 to 84. \(c=27\): 78 to 81."),
           ("M", 1, r"For \(c\le28\) the top of one range, \(3(c-1)\), is at least \(4c-31\), one below the bottom of the next, so every score from \(-30\) to 84 can be made."),
           ("M", 1, r"Missing: 85, 88, 89."),
           ("A", 1, r"$$85+88+89=262$$")], "177")],
    [fay[0][0], impossible])

# ================================================= second pass (20 Dec 2026, stricter bar)
# d4: a non-routine idea, and once set up it is not a single linear equation.
# d5: more than one hard idea, chained.


# ------------------------------------------------- G5 5.5, d5: cubes glued in a row, then rearranged
n_cubes = solve(lambda n: 6 * n * 4 - 2 * 4 * (n - 1) == 168, range(1, 100))


def cuboid_faces(a, b, c):
    return 2 * (a * b + b * c + c * a)


best = min(cuboid_faces(a, b, n_cubes // (a * b)) for a in range(1, n_cubes + 1)
           for b in range(a, n_cubes + 1) if n_cubes % (a * b) == 0 and n_cubes // (a * b) >= b)
REWRITES["g5-l5-723"] = (
    "Cubes in a row, then in a block",
    r"Some identical cubes of edge 2 cm are glued face to face in a single straight row. The solid they make has a total surface area of 168 cm².",
    [part("a", r"Find the volume of the solid, in cm³.", 2, "5.5", num(str(8 * n_cubes), u="cm³"),
          [r"Each cube has 6 faces of 4 cm². Every join hides two of those faces.",
           r"With \(n\) cubes there are \(n-1\) joins, so the surface area is \(24n-8(n-1)\)."],
          [("M", 1, r"\(24n-8(n-1)=16n+8=168\), so \(n=10\) cubes."),
           ("A", 1, r"Volume \(=10\times2^3=80\) cm³.")], "168"),
     part("b", r"The same cubes are glued together instead to make one solid cuboid with the smallest possible total surface area. Find this surface area, in cm².", 4, "5.5", num(str(4 * best), u="cm²"),
          [r"The cuboid is \(a\) by \(b\) by \(c\) cubes with \(abc=10\). List the possible shapes.",
           r"Only \(1\times1\times10\) and \(1\times2\times5\) are possible. Count the cube faces on the outside of each."],
          [("M", 1, r"\(abc=10\): the shapes are \(1\times1\times10\) and \(1\times2\times5\) (in cubes)."),
           ("M", 1, r"Outside faces: \(2(1+10+10)=42\) and \(2(2+5+10)=34\)."),
           ("M", 1, r"The smallest is 34 faces, each 4 cm²."),
           ("A", 1, r"$$34\times4=136$$")], "168")],
    [8 * n_cubes, 4 * best])

# ------------------------------------------------- N6 6.5, d4: whole-number steps on a staircase
def stairs(ok):
    """Numbers of steps for steps with whole-cm height 3k and depth 4k rising 252 cm."""
    return [252 // (3 * k) for k in range(1, 100) if 252 % (3 * k) == 0 and ok(3 * k, 4 * k)]


fewest = min(stairs(lambda h, d: h <= 20))
deep = stairs(lambda h, d: 25 <= d <= 30)
assert len(deep) == 1
REWRITES["n6-l4-721"] = (
    "Steps on a staircase",
    r"A staircase rises 2.52 m and has gradient \(\frac{3}{4}\). All its steps have the same height and the same depth, and both are whole numbers of centimetres.",
    [part("a", r"No step may be more than 20 cm high. Find the fewest number of steps the staircase can have.", 3, "6.5", num(str(fewest)),
          [r"Height : depth \(=3:4\) with whole numbers, so the height is \(3k\) cm and the depth \(4k\) cm.",
           r"The height \(3k\) must divide 252 exactly. Fewest steps means the tallest step allowed."],
          [("M", 1, r"Height \(3k\) cm, depth \(4k\) cm, and \(3k\) divides \(252=2^2\times3^2\times7\)."),
           ("M", 1, r"Multiples of 3 up to 20 that divide 252: 3, 6, 9, 12, 18. The tallest is 18 cm."),
           ("A", 1, r"$$252\div18=14$$")], "13"),
     part("b", r"A second staircase also rises 2.52 m with gradient \(\frac{3}{4}\) and whole-centimetre steps, but each step is between 25 cm and 30 cm deep. How many steps does it have?", 2, "6.5", num(str(deep[0])),
          [r"The depth \(4k\) is a multiple of 4 between 25 and 30.",
           r"Then check that the height \(3k\) divides 252."],
          [("M", 1, r"Depth 28 cm, so \(k=7\) and the height is 21 cm (21 divides 252)."),
           ("A", 1, r"$$252\div21=12$$")], "9")],
    [fewest, deep[0]])

# ------------------------------------------------- N7 7.4, d4: pens and notebooks for exactly $52
buys = [(p, n) for n in range(1, 20) for p in range(1, 20) if 3 * p + 5 * n == 52]
ways = sum(p > n for p, n in buys)
most = max(p + n for p, n in buys)
REWRITES["n7-l4-719"] = (
    "Spending exactly $52",
    r"Pens cost $3 each and notebooks cost $5 each. Mei buys at least one of each and spends exactly $52.",
    [part("a", r"Mei buys more pens than notebooks. How many different combinations of pens and notebooks could she have bought?", 3, "7.4", num(str(ways)),
          [r"With \(n\) notebooks, the pens cost \(52-5n\) dollars, which must be a multiple of 3.",
           r"Try \(n=1,2,3,\dots\); the multiples of 3 come every third value of \(n\)."],
          [("M", 1, r"\(3p=52-5n\): \(n=2\) gives \(p=14\); \(n=5\) gives \(p=9\); \(n=8\) gives \(p=4\); \(n\ge11\) is too many."),
           ("M", 1, r"More pens than notebooks rules out \(n=8\)."),
           ("A", 1, r"2 combinations.")], "3"),
     part("b", r"Without the condition in (a), what is the greatest number of items she could buy?", 2, "7.4", num(str(most)),
          [r"Use your list of possible \((p,\,n)\) from (a), including \(n=8\).",
           r"Pens are cheaper, so the most items comes with the fewest notebooks."],
          [("M", 1, r"Totals: \(14+2=16\), \(9+5=14\), \(4+8=12\)."),
           ("A", 1, r"Greatest is 16.")], "17")],
    [ways, most])

# ------------------------------------------------- G1 1.3, d4: two bends between parallel lines
import math


def bend(x, y, f=1):
    """AB on y=1 (A to the left of B=(0,1)); CD on y=0 (C to the left of D=(0,0)).

    E is where the rays from B and D, at angles x and y to BA and DC, meet; F is the same
    for the bisected angles.  Returns angle BED (or BFD when f=1/2), from coordinates.
    """
    tx, ty = math.radians(x * f), math.radians(y * f)
    u = (-math.cos(tx), -math.sin(tx))  # from B, below BA
    v = (-math.cos(ty), math.sin(ty))  # from D, above DC
    det = u[0] * (-v[1]) + v[0] * u[1]
    s = ((0 - 0) * (-v[1]) + v[0] * (0 - 1)) / det
    e = (s * u[0], 1 + s * u[1])
    assert 0 < e[1] < 1 and e[0] < 0
    a, b = (0 - e[0], 1 - e[1]), (0 - e[0], 0 - e[1])
    return math.degrees(math.acos((a[0] * b[0] + a[1] * b[1]) / math.hypot(*a) / math.hypot(*b)))


found = [(x, y) for x in range(1, 90) for y in range(1, 90)
         if abs(bend(x, y) - bend(x, y, 0.5) - 40) < 1e-9 and x / 2 - y / 2 == 10]
assert len(found) == 1, found
x709, y709 = found[0]
REWRITES["g1-l4-709"] = (
    "Two bends between parallel lines",
    r"Lines \(AB\) and \(CD\) are parallel, with \(A\) and \(C\) to the left of \(B\) and \(D\). A point \(E\) between the lines, to the left of \(B\) and \(D\), is joined to \(B\) and to \(D\). The bisectors of \(\angle ABE\) and \(\angle CDE\) meet at \(F\), between \(E\) and the line \(BD\). \(\angle BED\) is \(40^\circ\) larger than \(\angle BFD\).",
    [part("a", r"Find \(\angle BED\), in degrees.", 3, "1.3", num(str(round(bend(x709, y709))), u="°"),
          [r"Extend \(BE\) to meet \(CD\). Alternate angles and the exterior angle of the triangle give \(\angle BED=\angle ABE+\angle CDE\).",
           r"The same fact holds for \(F\), with the two half angles."],
          [("M", 1, r"Extend \(BE\) to meet \(CD\): alternate angles and the exterior angle of the triangle give \(\angle BED=\angle ABE+\angle CDE\)."),
           ("M", 1, r"The same for \(F\): \(\angle BFD=\frac{1}{2}(\angle ABE+\angle CDE)=\frac{1}{2}\angle BED\)."),
           ("A", 1, r"\(\frac{1}{2}\angle BED=40^\circ\), so \(\angle BED=80^\circ\).")], "40"),
     part("b", r"Also, \(\angle FBE\) is \(10^\circ\) larger than \(\angle FDE\). Find \(\angle CDE\), in degrees.", 2, "1.3", num(str(y709), u="°"),
          [r"\(\angle FBE=\frac{1}{2}\angle ABE\) and \(\angle FDE=\frac{1}{2}\angle CDE\).",
           r"So \(\angle ABE-\angle CDE=20^\circ\), and from (a) they add to \(80^\circ\)."],
          [("M", 1, r"\(\angle ABE-\angle CDE=20^\circ\) and \(\angle ABE+\angle CDE=80^\circ\)."),
           ("A", 1, r"\(\angle CDE=\frac{80-20}{2}=30^\circ\).")], "50")],
    [round(bend(x709, y709)), y709])

# ------------------------------------------------- N3 3.6, d4: up by x%, then down by x%
xpct = solve(lambda x: (1 + F(x, 100)) * (1 - F(x, 100)) == F(64, 100), range(1, 100))
back = (1 / F(64, 100) - 1) * 100
REWRITES["n3-l4-722"] = (
    "Up by x%, then down by x%",
    r"A shop raises the price of a bag by \(x\%\). Later, in a sale, it reduces the new price by \(x\%\). The sale price is 36% lower than the original price.",
    [part("a", r"Find \(x\).", 3, "3.6", num(str(xpct)),
          [r"Percentage changes multiply: the sale price is \(\left(1+\frac{x}{100}\right)\left(1-\frac{x}{100}\right)\) of the original.",
           r"That product is \(1-\left(\frac{x}{100}\right)^2\), and it equals 0.64."],
          [("M", 1, r"$$\left(1+\frac{x}{100}\right)\left(1-\frac{x}{100}\right)=0.64$$"),
           ("M", 1, r"$$1-\left(\frac{x}{100}\right)^2=0.64,\quad\left(\frac{x}{100}\right)^2=0.36$$"),
           ("A", 1, r"\(\frac{x}{100}=0.6\), so \(x=60\).")], "18"),
     part("b", r"After the sale, by what percentage must the sale price be increased to bring it back to the original price?", 2, "3.6", num(dec(back), u="%"),
          [r"The increase is a percentage of the sale price, not of the original price.",
           r"Find \(\frac{100}{64}\)."],
          [("M", 1, r"Original \(\div\) sale price \(=\frac{100}{64}=1.5625\)."),
           ("A", 1, r"Increase \(=56.25\%\).")], "36")],
    [xpct, dec(back)])

# ------------------------------------------------- N5 5.3, d5: a triangular-number puzzle
tri = lambda n: n * (n + 1) // 2
same = [n for n in range(1, 200) if 100 <= tri(n) <= 999 and len(set(str(tri(n)))) == 1]
assert len(same) == 1
n710 = same[0]
m710 = solve(lambda m: tri(n710) - tri(m - 1) == 630, range(2, n710))
REWRITES["n5-l5-710"] = (
    "A sum with all its digits the same",
    [r"The sum of the whole numbers from 1 to \(n\) is given by the formula", r"$$S=\frac{n(n+1)}{2}$$"],
    [part("a", r"For one value of \(n\), \(S\) is a three-digit number with all three digits the same (such as 444). Find \(n\).", 4, "5.3", num(str(n710)),
          [r"A three-digit number with equal digits is \(111d=3\times37\times d\), where \(d\) is a digit from 1 to 9. So \(n(n+1)\) is a multiple of 37.",
           r"37 is prime, so \(n\) or \(n+1\) is a multiple of 37. \(S\le999\) keeps \(n\) below 45."],
          [("M", 1, r"\(S=111d=3\times37\times d\), so 37 divides \(n(n+1)\); 37 is prime, so it divides \(n\) or \(n+1\)."),
           ("M", 1, r"\(S\le999\) means \(n\le44\), so \(n=36\) or \(n=37\)."),
           ("M", 1, r"\(n=37\): \(S=703\). \(n=36\): \(S=\frac{36\times37}{2}=666\)."),
           ("A", 1, r"$$n=36$$")], "37"),
     part("b", r"The sum of the whole numbers from \(m\) to \(n\), for the \(n\) in (a), is 630. Find \(m\).", 3, "5.3", num(str(m710)),
          [r"The numbers from \(m\) to 36 are the numbers from 1 to 36 without those from 1 to \(m-1\).",
           r"So \(\frac{(m-1)m}{2}=666-630\). Look for two consecutive whole numbers with that product."],
          [("M", 1, r"$$666-\frac{(m-1)m}{2}=630$$"),
           ("M", 1, r"\((m-1)m=72=8\times9\)."),
           ("A", 1, r"$$m=9$$")], "8")],
    [n710, m710])

# ------------------------------------------------- N7 7.3, d4: when is the solution a whole number?
def sol(kv):
    # 6 times both sides: kx - 1 - 2(x - 1) = 3(x + 7), so (k - 5)x = 20.
    return None if kv == 5 else F(20, kv - 5)


for kv in range(-30, 30):  # the rearrangement agrees with the original equation
    xv = sol(kv)
    if xv is not None:
        assert (kv * xv - 1) / 6 - (xv - 1) / 3 == (xv + 7) / F(2)
count701 = sum(1 for kv in range(-100, 100) if sol(kv) is not None and sol(kv) > 0 and sol(kv).denominator == 1)
least701 = min(kv for kv in range(-100, 100) if sol(kv) is not None and sol(kv).denominator == 1)
REWRITES["n7-l4-701"] = (
    "When is the solution a whole number?",
    [r"Here is an equation in \(x\), where \(k\) is an integer:", r"$$\frac{kx-1}{6}-\frac{x-1}{3}=\frac{x+7}{2}$$"],
    [part("a", r"For how many values of \(k\) is the solution a positive whole number?", 3, "7.3", num(str(count701)),
          [r"Clear the fractions and write the equation as (something)\(\times x=\) a number.",
           r"You should get \((k-5)x=20\). Then \(k-5\) must be a positive factor of 20."],
          [("M", 1, r"\(\times6\): \(kx-1-2x+2=3x+21\), so \((k-5)x=20\)."),
           ("M", 1, r"\(x=\frac{20}{k-5}\) is a positive whole number when \(k-5\) is 1, 2, 4, 5, 10 or 20."),
           ("A", 1, r"6 values.")], "8"),
     part("b", r"Find the smallest integer \(k\) for which the solution is an integer.", 2, "7.3", num(str(least701)),
          [r"Now \(x\) may be negative, so \(k-5\) may be a negative factor of 20.",
           r"The smallest \(k\) comes from \(k-5=-20\)."],
          [("M", 1, r"\(k-5\) can be any factor of 20, positive or negative; the smallest is \(-20\)."),
           ("A", 1, r"\(k=-15\) (then \(x=-1\)).")], "6")],
    [count701, least701])

# ------------------------------------------------- G5 5.3, d4: is the block under water?
base = PI * 7 * 7
water = base * 9


def depth_with(t):
    """Water depth with a 7 by 11 by t block stood in the tank."""
    if (base - 77) * t >= water:  # the block sticks out
        return water / (base - 77)
    return (water + 77 * t) / base


assert 7 ** 2 + 11 ** 2 < 14 ** 2
d711 = depth_with(12)
tallest = max(t for t in range(1, 100) if depth_with(t) >= t)
REWRITES["g5-l4-711"] = (
    "Is the block under water?",
    r"A tall cylindrical tank of radius 7 cm stands upright and holds water to a depth of 9 cm. A solid cuboid with a base 7 cm by 11 cm is stood upright on the bottom of the tank. " + TAKE,
    [part("a", r"The cuboid is 12 cm tall. Find the new depth of the water, in cm.", 3, "5.3", num(str(d711), u="cm"),
          [r"First decide whether the water covers the block. If the block stuck out, the water would stand on \(154-77=77\) cm² only.",
           r"On 77 cm² the water would be 18 cm deep, more than 12 cm, so the block is under water and its whole volume pushes the water up."],
          [("M", 1, r"Tank base \(=\frac{22}{7}\times7^2=154\) cm². If the block stuck out, depth \(=\frac{154\times9}{77}=18>12\), so the block is covered."),
           ("M", 1, r"Water and block together: \(154\times9+7\times11\times12=1386+924=2310\) cm³."),
           ("A", 1, r"$$2310\div154=15$$")], "18"),
     part("b", r"What is the greatest height, in cm, that a cuboid with this base can have if it is to be completely covered by the water?", 2, "5.3", num(str(tallest), u="cm"),
          [r"If the block is just covered, the water depth equals the block's height.",
           r"The water then stands on 77 cm² of the base."],
          [("M", 1, r"Just covered: the 1386 cm³ of water fills \(77t\) cm², so \(77t=1386\)."),
           ("A", 1, r"$$t=18$$")], "15")],
    [d711, tallest])

# ------------------------------------------------- N3 3.2, d4: a rectangle stretched one way
width_pct = solve(lambda p: F(125, 100) * (1 - F(p, 100)) == F(110, 100), range(0, 100))
perim_pct = (2 * (F(125, 100) + F(88, 100)) / 4 - 1) * 100
REWRITES["n3-l4-717"] = (
    "A rectangle stretched one way",
    r"The length of a rectangle is increased by 25%. Its width is changed so that its area increases by 10%.",
    [part("a", r"By what percentage is the width reduced?", 3, "3.2", num(str(width_pct), u="%"),
          [r"Percentage changes multiply: area factor \(=\) length factor \(\times\) width factor.",
           r"Solve \(1.25\times(\text{width factor})=1.1\)."],
          [("M", 1, r"$$1.25\times w=1.1$$"),
           ("M", 1, r"$$w=\frac{1.1}{1.25}=0.88$$"),
           ("A", 1, r"The width is reduced by 12%.")], "15"),
     part("b", r"The rectangle was a square before the change. By what percentage does its perimeter increase?", 2, "3.2", num(dec(perim_pct), u="%"),
          [r"Take the square's side as 100 units.",
           r"The new sides are 125 and 88."],
          [("M", 1, r"Old perimeter 400; new perimeter \(2(125+88)=426\)."),
           ("A", 1, r"$$\frac{26}{400}\times100\%=6.5\%$$")], "13")],
    [width_pct, dec(perim_pct)])

# ------------------------------------------------- N5 5.4, d5: a 2 by 2 square in the 4th row
grid = [(w, n) for w in range(2, 200) for n in range(1, 400)
        if (n - 1) // w == 3 and n % w != 0 and n + (n + 1) + (n + w) + (n + w + 1) == 190]
assert len(grid) == 1, grid
w723, n723 = grid[0]
REWRITES["n5-l5-723"] = (
    "A grid of unknown width",
    r"The whole numbers 1, 2, 3, ... are written in order in a grid with \(w\) columns, starting a new row after every \(w\) numbers. A 2 by 2 square is drawn round four numbers in the grid. The four numbers add up to 190, and the top two of them are in the 4th row.",
    [part("a", r"Find \(w\).", 3, "5.4", num(str(w723)),
          [r"Write the four numbers in terms of the top-left number \(n\) and \(w\). One equation in two unknowns is not enough: use the row too.",
           r"In the 4th row, \(n=3w+j\) where \(j\) is the column, \(1\le j\le w-1\). Then \(7w+2j=94\)."],
          [("M", 1, r"Sum \(=4n+2w+2=190\), so \(2n+w=94\)."),
           ("M", 1, r"4th row, column \(j\) with \(1\le j\le w-1\): \(n=3w+j\), so \(7w+2j=94\)."),
           ("A", 1, r"\(2\le 94-7w\le2w-2\) gives \(\frac{32}{3}\le w\le\frac{92}{7}\); \(w\) must be even, so \(w=12\) (then \(j=5\)).")], "10"),
     part("b", r"Find the largest of the four numbers.", 2, "5.4", num(str(n723 + w723 + 1)),
          [r"Find \(n\) from \(2n+w=94\).",
           r"The largest number is \(n+w+1\)."],
          [("M", 1, r"\(n=\frac{94-12}{2}=41\)."),
           ("A", 1, r"Largest \(=41+12+1=54\).")], "53")],
    [w723, n723 + w723 + 1])

# ------------------------------------------------- N7 7.4, d4: two gyms
gym_a = lambda v: 40 + 6 * v
gym_b = lambda v: 10 * (v - v // 5)
first_cheaper = min(v for v in range(1, 200) if gym_a(v) < gym_b(v))
last_b = max(v for v in range(1, 200) if gym_b(v) <= gym_a(v))
REWRITES["n7-l5-706"] = (
    "Two gyms",
    r"Gym \(A\) charges a $40 joining fee and then $6 for each visit. Gym \(B\) has no joining fee and charges $10 for each visit, but every 5th visit (the 5th, 10th, 15th, ...) is free.",
    [part("a", r"Find the smallest number of visits for which gym \(A\) costs less than gym \(B\).", 4, "7.4", num(str(first_cheaper)),
          [r"Write the cost of \(v\) visits at each gym. For gym \(B\), count the free visits: there is one in every 5.",
           r"Check whole blocks of 5 first: after \(5k\) visits, \(A\) costs \(40+30k\) and \(B\) costs \(40k\). Then look inside the block."],
          [("M", 1, r"Write \(v=5k+j\) with \(0\le j\le4\): \(A=40+6(5k+j)\) and \(B=10(4k+j)\), since \(k\) visits are free."),
           ("M", 1, r"$$B-A=10k+4j-40$$"),
           ("M", 1, r"\(A\) is cheaper when \(10k+4j>40\). \(k\le2\) gives at most 36; \(k=3\) needs \(j\ge3\)."),
           ("A", 1, r"18 visits.")], "21"),
     part("b", r"Find the largest number of visits for which gym \(B\) costs no more than gym \(A\).", 3, "7.4", num(str(last_b)),
          [r"The free 20th visit lets gym \(B\) catch up.",
           r"After 20 visits, check whether \(B\) can ever catch up again."],
          [("M", 1, r"\(B\) costs no more when \(10k+4j\le40\), using \(B-A=10k+4j-40\) from (a)."),
           ("M", 1, r"\(k=4\) allows only \(j=0\), and \(k\ge5\) allows none, so the largest is \(v=5\times4+0\)."),
           ("A", 1, r"20 visits.")], "17")],
    [first_cheaper, last_b])

# ------------------------------------------------- S1 1.4, d5: pictures on a cut-off scale
k714 = solve(lambda k: (F(60) - k) == 3 * (F(40) - k), range(0, 40))  # area 9x -> height 3x
s2026 = k714 + 2 * (60 - k714)  # area 4x of 2025 -> height 2x
rise714 = F(s2026 - 40, 40) * 100
REWRITES["s1-l5-714"] = (
    "Pictures on a cut-off scale",
    r"A company shows its sales with pictures of a bag. Every picture is an enlargement of the same bag. The height of each picture is read against a vertical scale that starts at \(k\) thousand dollars instead of 0. Sales were $40 thousand in 2024 and $60 thousand in 2025, and the 2025 picture has 9 times the area of the 2024 picture.",
    [part("a", r"Find \(k\).", 4, "1.4", num(str(k714)),
          [r"For enlargements, the ratio of areas is the square of the ratio of heights.",
           r"So the 2025 picture is 3 times as tall. Heights are measured from \(k\): \(60-k=3(40-k)\)."],
          [("M", 1, r"Area ratio 9, so height ratio \(\sqrt9=3\)."),
           ("M", 1, r"Heights on the scale: \(60-k=3(40-k)\)."),
           ("M", 1, r"$$60-k=120-3k,\quad2k=60$$"),
           ("A", 1, r"$$k=30$$")], "40"),
     part("b", r"The 2026 picture has 4 times the area of the 2025 picture. By what percentage did sales actually increase from 2024 to 2026?", 3, "1.4", num(str(rise714), u="%"),
          [r"Area ratio 4 means the 2026 picture is twice as tall as the 2025 one.",
           r"Measured from 30, the 2025 height is 30, so 2026 is 60 above 30."],
          [("M", 1, r"Height ratio 2, so the 2026 height is \(2\times(60-30)=60\) and the 2026 sales are \(30+60=90\) thousand dollars."),
           ("M", 1, r"Increase from 2024: \(90-40=50\)."),
           ("A", 1, r"$$\frac{50}{40}\times100\%=125\%$$")], "3500")],
    [k714, rise714])

# ------------------------------------------------- N6 6.2, d4: two mirrored points
k709 = solve(lambda k: k != 4 and (4 - k) * (1 - 4) == (k - 4) * (10 - k), range(-50, 50))  # collinear
area709 = F((k709 + 4) ** 2, 2)
REWRITES["n6-l4-709"] = (
    "Two mirrored points",
    r"The points \((k,\,4)\), \((4,\,k)\) and \((10,\,1)\) lie on the same straight-line graph, where \(k\neq4\).",
    [part("a", r"Find \(k\).", 3, "6.2", num(str(k709)),
          [r"Find the gradient between \((k,\,4)\) and \((4,\,k)\). It does not depend on \(k\).",
           r"The gradient is \(-1\), so on this line \(x+y\) is the same for every point."],
          [("M", 1, r"Gradient \(=\frac{k-4}{4-k}=-1\), so the line is \(x+y=\) constant."),
           ("M", 1, r"Through \((10,\,1)\): \(x+y=11\)."),
           ("A", 1, r"\(k+4=11\), so \(k=7\).")], "4"),
     part("b", r"Find the area of the triangle enclosed by this line and the two axes, in square units.", 3, "6.2", num(dec(area709)),
          [r"The line is \(x+y=11\). Find where it meets each axis.",
           r"It meets the axes at \((11,\,0)\) and \((0,\,11)\)."],
          [("M", 1, r"\(x+y=11\) meets the axes at \((11,\,0)\) and \((0,\,11)\)."),
           ("M", 1, r"$$\text{Area}=\frac{1}{2}\times11\times11$$"),
           ("A", 1, r"$$=60.5$$")], "121")],
    [k709, dec(area709)])

# ------------------------------------------------- S1 1.2, d5: a pie chart for fewer than 200 pupils
pie = []
for total in range(1, 200):  # total = walk + car pupils, unchanged by the switch
    if total % 5 or total % 7:
        continue
    car_after = F(3 * total, 7)
    pupils = car_after * 8  # car sector 45 degrees = 1/8 of the chart
    if pupils.denominator == 1 and pupils < 200:
        pie.append((F(3 * total, 5) - car_after, pupils))
assert len(pie) == 1, pie
moved, pupils723 = pie[0]
REWRITES["s1-l5-723"] = (
    "A pie chart after pupils switch",
    r"A pie chart shows how the pupils in a year group travel to school. There are fewer than 200 pupils. The walk and car sectors have angles in the ratio \(2:3\). Then some pupils change from car to walk. In the new pie chart the walk and car angles are in the ratio \(4:3\), and the car sector is \(45^\circ\).",
    [part("a", r"How many pupils changed from car to walk?", 2, "1.2", num(str(moved)),
          [r"The walk and car pupils together, \(T\), do not change. Walk is \(\frac{2}{5}T\) before and \(\frac{4}{7}T\) after, both whole numbers.",
           r"So \(T\) is a multiple of 35. The car pupils after, \(\frac{3}{7}T\), are \(\frac{1}{8}\) of the year group because \(45^\circ=\frac{360^\circ}{8}\)."],
          [("M", 1, r"\(T\) is a multiple of 35, and the year group is \(8\times\frac{3}{7}T=\frac{24}{7}T<200\), so \(T=35\)."),
           ("A", 1, r"Car goes from \(\frac{3}{5}\times35=21\) to \(\frac{3}{7}\times35=15\): 6 pupils changed.")], "4"),
     part("b", r"How many pupils are in the year group?", 2, "1.2", num(str(pupils723)),
          [r"After the change, 15 pupils go by car.",
           r"They are shown by \(45^\circ\), which is \(\frac{1}{8}\) of the chart."],
          [("M", 1, r"15 pupils is \(\frac{45}{360}=\frac{1}{8}\) of the year group."),
           ("A", 1, r"$$15\times8=120$$")], "240")],
    [moved, pupils723])

# Difficulty and marks stay as they were: the mock papers are generated by build_maths_mocks.py,
# and changing either reshuffles all four papers.
DIFFICULTY = {}
MARKS = {}


# ================================================= Fourth pass (20 Dec 2026): written by the main
# session to the strict bar after two helper passes stayed overrated.

# ------------------------------------------------- G5 5.5, d5: a painted cuboid of 1 cm cubes
def blocks_of(vol):
    return [(x, y, z) for x in range(1, vol + 1) for y in range(x, vol + 1) for z in range(y, vol + 1)
            if x * y * z == vol]

def sa(x, y, z):
    return 2 * (x * y + y * z + z * x)

inner = blocks_of(12)  # unpainted cubes form the inside block
outer = [(x + 2, y + 2, z + 2) for x, y, z in inner]
best = min(outer, key=lambda d: sa(*d))
assert [d for d in outer if sa(*d) == sa(*best)] == [best]
cubes723 = best[0] * best[1] * best[2]
one_face = [d for d in inner if sa(*d) == 40]  # one-face cubes cover the inside block's faces
assert len(one_face) == 1
sa723 = sa(*(c + 2 for c in one_face[0]))
REWRITES["g5-l5-723"] = (
    "A painted cuboid of small cubes",
    r"A solid cuboid is built from 1 cm cubes, and its whole outside surface is painted. Exactly 12 of the cubes have no paint on them.",
    [part("a", r"The cuboid has the smallest surface area that is possible. How many cubes does it contain?", 2, "5.5", num(str(cubes723)),
          [r"The unpainted cubes form a smaller cuboid inside, made of 12 cubes. The whole cuboid is 2 cm longer in each direction.",
           r"List the cuboids made of 12 cubes: \(1\times1\times12\), \(1\times2\times6\), \(1\times3\times4\), \(2\times2\times3\)."],
          [("M", 1, r"Inside block \(a\times b\times c\) with \(abc=12\); the cuboid is \((a+2)\times(b+2)\times(c+2)\). Surface areas: \(3\times3\times14\to186\), \(3\times4\times8\to136\), \(3\times5\times6\to126\), \(4\times4\times5\to112\)."),
           ("A", 1, r"Smallest is \(4\times4\times5\): \(80\) cubes.")], "112"),
     part("b", r"A different cuboid also has exactly 12 unpainted cubes, and exactly 40 cubes that are painted on one face only. Find its surface area.", 4, "5.5", num(str(sa723), u="cm²"),
          [r"A cube painted on one face only sits in the middle of a face of the big cuboid, directly against the unpainted block.",
           r"So the number of such cubes equals the surface area of the unpainted block: \(2(ab+bc+ca)=40\)."],
          [("M", 1, r"One-face cubes lie over the faces of the inside block, so their number is \(2(ab+bc+ca)\)."),
           ("M", 1, r"With \(abc=12\): \(1\times1\times12\to50\), \(1\times2\times6\to40\), \(1\times3\times4\to38\), \(2\times2\times3\to32\)."),
           ("M", 1, r"Inside block \(1\times2\times6\), so the cuboid is \(3\times4\times8\)."),
           ("A", 1, r"$$2(12+32+24)=136\text{ cm}^2$$")], "126")],
    [cubes723, sa723])

# ------------------------------------------------- N5 5.3, d5: the formula n(n+1)/2
def S(n):
    return n * (n + 1) // 2

rep = [n for n in range(1, 200) if 100 <= S(n) <= 999 and len(set(str(S(n)))) == 1]
assert len(rep) == 1
small100 = min(n for n in range(1, 1000) if S(n) % 100 == 0)
REWRITES["n5-l5-710"] = (
    "Adding up the first n whole numbers",
    r"The sum of the whole numbers from 1 to \(n\) is given by the formula \(S=\frac{n(n+1)}{2}\).",
    [part("a", r"\(S\) is a three-digit number whose digits are all the same. Find \(n\).", 4, "5.3", num(str(rep[0])),
          [r"A three-digit number with equal digits is \(111k=3\times37\times k\) for some digit \(k\).",
           r"Then \(n(n+1)=222k\) is divisible by 37, so \(n\) or \(n+1\) is a multiple of 37."],
          [("M", 1, r"\(S=111k\), so \(n(n+1)=2\times3\times37\times k\)."),
           ("M", 1, r"37 is prime, so \(n\) or \(n+1\) is 37 or 74 (since \(n(n+1)\le1998\), \(n\le44\))."),
           ("M", 1, r"\(n=36\): \(S=666\); \(n=37\): \(S=703\) (not all the same digit)."),
           ("A", 1, r"$$n=36$$")], "37"),
     part("b", r"Find the smallest value of \(n\) for which \(S\) is a multiple of 100.", 3, "5.3", num(str(small100)),
          [r"\(S\) is a multiple of 100 when \(n(n+1)\) is a multiple of 200, which is \(8\times25\).",
           r"\(n\) and \(n+1\) have no common factor, so the 8 must all go into one of them and the 25 into one of them."],
          [("M", 1, r"\(n(n+1)\) must be a multiple of \(200=8\times25\), and \(n\), \(n+1\) share no factor."),
           ("M", 1, r"Try the smallest multiples of 25 next to a multiple of 8: \(24\times25\) works; nothing smaller does."),
           ("A", 1, r"\(n=24\) (\(S=300\)).")], "25")],
    [rep[0], small100])

# ------------------------------------------------- S1 1.4, d5: a cut-off axis hides the real rise
found = []
for J in range(10, 400):
    for s in range(0, J):
        M = F(3, 2) * J
        if M - s == 5 * (J - s):
            Fb = 3 * (J - s) + s
            found.append(F(Fb - J, J) * 100)
assert found and len(set(found)) == 1
rise714 = found[0]
J714 = F(1800) / F(3, 2)
start714 = solve(lambda t: 1800 - t == 2 * (J714 - t), range(0, 1800))
REWRITES["s1-l5-714"] = (
    "A bar chart that starts above zero",
    r"A shop draws a bar chart of its sales in January, February and March. The vertical axis starts at a value above 0. On this chart the February bar is 3 times as tall as the January bar, and the March bar is 5 times as tall as the January bar. In fact, March sales were 1.5 times January sales.",
    [part("a", r"By what percentage did sales really increase from January to February?", 4, "1.4", num(dec(rise714), u="%"),
          [r"Call January's sales \(J\) and the value where the axis starts \(s\). Each bar's height is its sales minus \(s\).",
           r"Use the March information to find \(s\) in terms of \(J\) first."],
          [("M", 1, r"March: \(1.5J-s=5(J-s)\)."),
           ("M", 1, r"$$4s=3.5J,\quad s=0.875J$$"),
           ("M", 1, r"February: \(F-s=3(J-s)\), so \(F=3J-2s=1.25J\)."),
           ("A", 1, r"An increase of \(25\%\).")], "200"),
     part("b", r"March sales were $1800. The shop wants a new chart on which the March bar is exactly twice as tall as the January bar. At what value should its vertical axis start?", 3, "1.4", num(str(start714)),
          [r"January sales were \(1800\div1.5\).",
           r"With the axis starting at \(t\): \(1800-t=2(\text{January}-t)\)."],
          [("M", 1, r"January sales \(=1800\div1.5=1200\)."),
           ("M", 1, r"$$1800-t=2(1200-t)$$"),
           ("A", 1, r"$$t=600$$")], "900")],
    [rise714, start714])

# ------------------------------------------------- N7 7.4, d4: two sales of bags
def left(x):
    y = x - (F(x, 3) + 4)
    return y - (y / 2 + 3)

start719 = solve(lambda x: left(x) == 9, range(1, 500))
k719 = solve(lambda x: left(x) == 0, range(1, 500))
REWRITES["n7-l4-719"] = (
    "Two sales of school bags",
    r"In the morning a shop sells \(\frac{1}{3}\) of its school bags and then 4 more. In the afternoon it sells \(\frac{1}{2}\) of the bags that are left and then 3 more.",
    [part("a", r"On Monday the shop has 9 bags left at the end of the day. How many bags did it have at the start of Monday?", 3, "7.4", num(str(start719)),
          [r"Work backwards from the evening: before the last 3 were sold there were 12, which was half of the afternoon's stock.",
           r"Or let the shop start with \(x\) bags and write the number left after each sale in terms of \(x\)."],
          [("M", 1, r"After the morning: \(x-\left(\frac{x}{3}+4\right)=\frac{2x}{3}-4\)."),
           ("M", 1, r"After the afternoon: \(\frac{1}{2}\left(\frac{2x}{3}-4\right)-3=9\), so \(\frac{2x}{3}-4=24\)."),
           ("A", 1, r"$$x=42$$")], "30"),
     part("b", r"On Tuesday the shop sells in the same way and has no bags left at the end of the day. How many bags did it have at the start of Tuesday?", 2, "7.4", num(str(k719)),
          [r"Nothing is left, so the afternoon stock \(y\) satisfies \(\frac{y}{2}-3=0\).",
           r"Then \(\frac{2x}{3}-4=y\)."],
          [("M", 1, r"Afternoon stock \(6\), so \(\frac{2x}{3}-4=6\)."),
           ("A", 1, r"$$x=15$$")], "18")],
    [start719, k719])

# ------------------------------------------------- N3 3.2, d4: drying cucumbers
dry_mass = solve(lambda m: F(1) == F(2, 100) * m, range(1, 101))   # 1 kg of solid is 2% of the new mass
mass95 = solve(lambda m: F(1) == F(5, 100) * m, range(1, 101))
REWRITES["n3-l4-717"] = (
    "Drying cucumbers",
    r"A farmer has 100 kg of cucumbers. By mass, 99% of the cucumbers is water and the other 1% is solid matter. The cucumbers are left in the sun. Only water evaporates; the solid matter does not change.",
    [part("a", r"After a while, 98% of the mass is water. Find the new mass of the cucumbers.", 3, "3.2", num(str(dry_mass), u="kg"),
          [r"The mass that is not water does not change. How much of it is there?",
           r"That fixed mass is now 2% of the whole."],
          [("M", 1, r"Not water: \(1\%\) of 100 kg \(=1\) kg, which stays the same."),
           ("M", 1, r"Now \(1\) kg is \(2\%\) of the mass."),
           ("A", 1, r"$$\frac{1}{0.02}=50\text{ kg}$$")], "99"),
     part("b", r"How much more water must evaporate from the 50 kg for the cucumbers to be 95% water?", 2, "3.2", num(str(dry_mass - mass95), u="kg"),
          [r"The 1 kg that is not water will then be 5% of the mass.",
           r"Find the mass then and compare it with 50 kg."],
          [("M", 1, r"\(1\) kg is \(5\%\), so the mass will be 20 kg."),
           ("A", 1, r"\(50-20=30\) kg more must evaporate.")], "3")],
    [dry_mass, dry_mass - mass95])

# ------------------------------------------------- N6 6.2, d4: whole-number points on a line
line = lambda x: 3 + F(2, 3) * x
lattice = [x for x in range(0, 13) if line(x).denominator == 1]
first_over = min(x for x in range(0, 1000) if line(x).denominator == 1 and line(x) > 100)
REWRITES["n6-l4-709"] = (
    "Whole-number points on a line",
    r"A straight-line graph passes through the points \((0,\,3)\) and \((12,\,11)\).",
    [part("a", r"How many points with whole-number coordinates lie on the line from \(x=0\) to \(x=12\), including both ends?", 3, "6.2", num(str(len(lattice))),
          [r"Find the equation of the line first.",
           r"\(y=3+\frac{2}{3}x\) is a whole number only when \(x\) is a multiple of 3."],
          [("M", 1, r"Gradient \(\frac{11-3}{12}=\frac{2}{3}\), so \(y=\frac{2}{3}x+3\)."),
           ("M", 1, r"\(y\) is whole exactly when \(x\) is a multiple of 3: \(x=0,3,6,9,12\)."),
           ("A", 1, r"5 points.")], "13"),
     part("b", r"The line is extended. Find the \(x\)-coordinate of the first point with whole-number coordinates on the line where \(y\) is greater than 100.", 3, "6.2", num(str(first_over)),
          [r"Write \(x=3t\); then \(y=2t+3\).",
           r"\(y\) goes up in steps of 2, and it is always odd."],
          [("M", 1, r"Whole-number points: \(x=3t\), \(y=2t+3\)."),
           ("M", 1, r"\(2t+3>100\) gives \(t>48.5\), so \(t=49\)."),
           ("A", 1, r"\(x=147\) (the point is \((147,\,101)\)).")], "146")],
    [len(lattice), first_over])


# ------------------------------------------------- N7 7.4, d4: digits that swap (replaces the bags)
two_digit = [10 * a + b for a in range(1, 10) for b in range(10)]
num719 = solve(lambda m: m == 4 * (m // 10 + m % 10) and m + 27 == 10 * (m % 10) + m // 10, two_digit)
count719 = len([m for m in two_digit if m == 7 * (m // 10 + m % 10)])
REWRITES["n7-l4-719"] = (
    "A number and the sum of its digits",
    r"A two-digit number has tens digit \(a\) and ones digit \(b\), so its value is \(10a+b\).",
    [part("a", r"A two-digit number is 4 times the sum of its digits. When 27 is added to it, its digits swap places. Find the number.", 3, "7.4", num(str(num719)),
          [r"Write both facts as equations in \(a\) and \(b\). The first one tells you how \(b\) depends on \(a\).",
           r"\(10a+b=4(a+b)\) gives \(b=2a\). Substitute into the second equation, \(10a+b+27=10b+a\)."],
          [("M", 1, r"\(10a+b=4(a+b)\Rightarrow6a=3b\Rightarrow b=2a\)."),
           ("M", 1, r"\(10a+b+27=10b+a\Rightarrow b-a=3\), so \(2a-a=3\)."),
           ("A", 1, r"\(a=3\), \(b=6\): the number is 36.")], "63"),
     part("b", r"How many two-digit numbers are equal to 7 times the sum of their digits?", 2, "7.4", num(str(count719)),
          [r"Solve \(10a+b=7(a+b)\) for the link between \(a\) and \(b\).",
           r"Then list the digit pairs that work."],
          [("M", 1, r"\(10a+b=7a+7b\Rightarrow3a=6b\Rightarrow a=2b\)."),
           ("A", 1, r"\(21, 42, 63, 84\): 4 numbers.")], "1")],
    [num719, count719])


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
    assert total == MARKS.get(key, q["total_marks"]), (key, total, q["total_marks"])
    assert len(parts) >= 2, key
    old = q["difficulty"]
    q.update(title=title, stem=blocks(stem), parts=parts, status="draft", assets=[],
             total_marks=total, difficulty=DIFFICULTY.get(key, old))
    q["provenance"].update(reviewed_at=None, reviewed_by=None, review_notes=NOTE)
    return path, q, wrong, old


def move_count(counts, old, new):
    counts[str(old)] -= 1
    counts[str(new)] += 1
    assert counts[str(old)] >= 0


def relabel(batch, q, old):
    """Move one question from difficulty ``old`` to its new one in the batch and blueprint."""
    new, outcome = q["difficulty"], q["primary_outcome"]
    m = json.loads(batch.read_text())
    cells = {(a["outcome_code"], a["difficulty"]): a["count"] for a in m["allocation"]}
    cells[(outcome, old)] -= 1
    cells[(outcome, new)] = cells.get((outcome, new), 0) + 1
    m["allocation"] = [{"outcome_code": o, "difficulty": d, "count": n}
                       for (o, d), n in sorted(cells.items()) if n]
    batch.write_text(json.dumps(m, indent=2, ensure_ascii=False) + "\n")
    path = batch.parent.parent / "blueprint.json"
    b = json.loads(path.read_text())
    move_count(b["difficulty_distribution"], old, new)
    row = next(r for r in b["outcome_distribution"] if r["code"] == outcome)
    move_count(row["difficulty_counts"], old, new)
    path.write_text(json.dumps(b, indent=2, ensure_ascii=False) + "\n")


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
        path, q, wrong, old = rewrite(key, title, stem, parts)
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
        done.append((path, q, wrong, old))
    print(f"{len(done)} rewrites, {bad} problems")
    if verify_only or bad:
        return bad
    batches = set()
    for path, q, wrong, old in done:
        path.write_text(json.dumps(q, indent=2, ensure_ascii=False) + "\n")
        batch = batch_of(q["stable_key"])
        if q["difficulty"] != old:
            relabel(batch, q, old)
        batches.add(batch)
        meta = META_ROOT / batch.name
        if meta.exists():
            m = json.loads(meta.read_text())
            if q["stable_key"] in m["questions"]:
                m["questions"][q["stable_key"]]["wrong_answers"] = wrong
                meta.write_text(json.dumps(m, indent=2, ensure_ascii=False) + "\n")
    repin({q["stable_key"]: content_hash(Question.model_validate(q)) for _, q, _, _ in done})
    for batch in sorted(batches):
        batch_id = json.loads(batch.read_text())["batch_id"]
        output = batch.parent.parent / "review_packets" / batch_id
        export_reviewer_batch(batch, output, repository_root=ROOT, syllabus_path=SYLLABUS)
        print("packet", batch_id)
    return 0


if __name__ == "__main__":
    sys.exit(main("--verify" in sys.argv))
