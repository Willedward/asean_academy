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

# ------------------------------------------------- N1 1.3, d4: falling temperatures
first = solve(lambda t: sum(t - F(3, 2) * i for i in range(5)) / 5 == F(-12, 5), [F(k, 10) for k in range(-100, 100)])
reading = lambda i: first - F(3, 2) * (i - 1)
mean_of = lambda n: sum(reading(i) for i in range(1, n + 1)) / n
more = min(n for n in range(6, 100) if mean_of(n) < -6) - 5
REWRITES["n1-l4-717"] = (
    "Falling temperatures",
    r"Five temperature readings were taken, one every hour. Each reading was \(1.5\) °C lower than the one before. The mean of the five readings is \(-2.4\) °C.",
    [part("a", r"Find the first reading, in °C.", 3, "1.3", num(str(first), "0.6", u="°C"),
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
    [first, more])

# ------------------------------------------------- N6 6.5, d4: two staircases
k = solve(lambda k: F(3 * k + 4, 4 * k + 2) == F(5, 6), range(1, 100))
run = F(252, 100) / F(3, 4)
REWRITES["n6-l4-721"] = (
    "Steps on a staircase",
    r"All the steps of a staircase have the same height and the same depth, and the staircase has gradient \(\frac{3}{4}\). If every step were 4 cm higher and 2 cm deeper, the gradient would be \(\frac{5}{6}\).",
    [part("a", r"Find the depth of each step, in cm.", 3, "6.5", num(str(4 * k), u="cm"),
          [r"The gradient of the staircase is the height of one step divided by its depth.",
           r"Call the depth \(4k\) cm and the height \(3k\) cm, then use the new gradient."],
          [("M", 1, r"Height \(3k\), depth \(4k\): \(\frac{3k+4}{4k+2}=\frac{5}{6}\)."),
           ("M", 1, r"$$18k+24=20k+10,\quad k=7$$"),
           ("A", 1, r"Depth \(=4\times7=28\) cm.")], "21"),
     part("b", r"The staircase rises 2.52 m in total. Find the horizontal distance it covers, in m.", 2, "6.5", num(str(run), "3.36", u="m"),
          [r"The whole staircase has the same gradient as one step.",
           r"Horizontal distance \(=\) rise \(\div\) gradient."],
          [("M", 1, r"$$\frac{2.52}{\text{run}}=\frac{3}{4}$$"),
           ("A", 1, r"$$\text{run}=2.52\times\frac{4}{3}=3.36$$")], "1.89")],
    [4 * k, run])

# ------------------------------------------------- N7 7.4, d4: a rectangle whose area does not change
w = solve(lambda w: (3 * w + 2) * w == (3 * w + 2 - 5) * (w + 2), range(1, 100))
REWRITES["n7-l4-719"] = (
    "Reshaping a rectangle",
    r"The length of a rectangle is 2 cm more than 3 times its width. The length is made 5 cm shorter and the width is made 2 cm longer. The area of the rectangle does not change.",
    [part("a", r"Find the width of the original rectangle, in cm.", 3, "7.4", num(str(w), u="cm"),
          [r"Let the width be \(w\) cm and write both areas in terms of \(w\).",
           r"When you expand both sides, the \(w^2\) terms are the same and cancel."],
          [("M", 1, r"$$(3w+2)w=(3w-3)(w+2)$$"),
           ("M", 1, r"$$3w^2+2w=3w^2+3w-6$$"),
           ("A", 1, r"$$w=6$$")], "5"),
     part("b", r"Find the area of the rectangle, in cm².", 2, "7.4", num(str((3 * w + 2) * w), u="cm²"),
          [r"Use the width from (a) to find the length.",
           r"Length \(=3\times6+2\)."],
          [("M", 1, r"Length \(=20\) cm."),
           ("A", 1, r"$$20\times6=120$$")], "100")],
    [w, (3 * w + 2) * w])

# ------------------------------------------------- G1 1.3, d4 (now 4 marks): bisectors between parallel lines
import math


def bisector_check(angle_bpq):
    """AB is y=1 with B to the right of P=(0,1); CD is y=0 with D to the right of Q."""
    t = math.radians(angle_bpq)
    q = (math.cos(t) / math.sin(t), 0.0)  # PQ leaves P at angle_bpq below PB
    uP = (math.cos(-t / 2), math.sin(-t / 2))  # bisector of angle BPQ
    uQ = (math.cos((math.pi - t) / 2), math.sin((math.pi - t) / 2))  # bisector of angle DQP

    def angle(v, w):
        return math.degrees(math.acos((v[0] * w[0] + v[1] * w[1]) / math.hypot(*v) / math.hypot(*w)))

    det = uP[0] * (-uQ[1]) + uQ[0] * uP[1]  # solve P + s uP = Q + r uQ
    s = (q[0] * (-uQ[1]) + uQ[0] * (q[1] - 1)) / det
    r = (s * uP[0], 1 + s * uP[1])
    prq = angle((-r[0], 1 - r[1]), (q[0] - r[0], q[1] - r[1]))
    sx = -uP[0] / uP[1]  # the bisector from P meets y=0 at S
    psq = angle((-sx, 1.0), (q[0] - sx, 0.0))
    pqd = angle((0 - q[0], 1.0), (1.0, 0.0))
    return prq, psq, pqd


ang, _, _ = bisector_check(64)
assert abs(ang - 90) < 1e-9 and abs(bisector_check(23)[0] - 90) < 1e-9
_, psq, pqd = bisector_check(70)
assert abs(psq - 35) < 1e-9 and abs(pqd - 110) < 1e-9
REWRITES["g1-l4-709"] = (
    "Two bisectors between parallel lines",
    r"Lines \(AB\) and \(CD\) are parallel. A straight line meets \(AB\) at \(P\) and \(CD\) at \(Q\). The points \(B\) and \(D\) are on the same side of \(PQ\). The bisector of \(\angle BPQ\) and the bisector of \(\angle DQP\) meet at \(R\), between the two parallel lines.",
    [part("a", r"Find \(\angle PRQ\), in degrees.", 3, "1.3", num("90", u="°"),
          [r"No angle is given, so look for a fact that holds for every position of \(PQ\): \(\angle BPQ\) and \(\angle DQP\) are interior angles.",
           r"\(\angle BPQ+\angle DQP=180^\circ\), so their halves add to \(90^\circ\). Use the angle sum of triangle \(PRQ\)."],
          [("M", 1, r"Interior angles: \(\angle BPQ+\angle DQP=180^\circ\)."),
           ("M", 1, r"The bisectors halve them: \(\angle RPQ+\angle RQP=90^\circ\)."),
           ("A", 1, r"Triangle \(PRQ\): \(\angle PRQ=180^\circ-90^\circ=90^\circ\).")], "45"),
     part("b", r"The bisector of \(\angle BPQ\) is extended to meet \(CD\) at \(S\). Given that \(\angle PSQ=35^\circ\), find \(\angle PQD\), in degrees.", 2, "1.3", num("110", u="°"),
          [r"\(\angle BPS\) and \(\angle PSQ\) are alternate angles.",
           r"So \(\angle BPQ=2\times35^\circ\); then use interior angles."],
          [("M", 1, r"Alternate angles: \(\angle BPS=35^\circ\), so \(\angle BPQ=70^\circ\)."),
           ("A", 1, r"Interior angles: \(\angle PQD=180^\circ-70^\circ=110^\circ\).")], "70")],
    [90, 110])

# ------------------------------------------------- N3 3.6, d4: bags sold at a profit and a loss
loss = solve(lambda x: F(3, 5) * 30 - F(2, 5) * x == 10, range(0, 100))
bags = solve(lambda n: n * 40 * F(10, 100) == 480, range(1, 1000))
REWRITES["n3-l4-722"] = (
    "Bags sold at a profit and a loss",
    r"A shop buys some bags at $40 each. It sells \(\frac{3}{5}\) of them at a profit of 30% and the rest at a loss. Its overall profit on all the bags is 10% of what it paid.",
    [part("a", r"Find the percentage loss on each of the bags sold at a loss.", 3, "3.6", num(str(loss), u="%"),
          [r"Every bag cost the same, so the overall percentage is a weighted mean of the two percentages.",
           r"\(\frac{3}{5}\times30\%\) of profit on some bags, a loss of \(x\%\) on \(\frac{2}{5}\) of them, 10% overall."],
          [("M", 1, r"$$\frac{3}{5}\times30-\frac{2}{5}x=10$$"),
           ("M", 1, r"$$18-\frac{2}{5}x=10,\quad\frac{2}{5}x=8$$"),
           ("A", 1, r"$$x=20$$")], "10"),
     part("b", r"The shop's total profit is $480. How many bags did it buy?", 2, "3.6", num(str(bags)),
          [r"The overall profit is 10% of the cost of each bag, on average.",
           r"Average profit per bag \(=10\%\times\$40\)."],
          [("M", 1, r"Average profit per bag \(=\$4\)."),
           ("A", 1, r"$$480\div4=120$$")], "12")],
    [loss, bags])

# ------------------------------------------------- N6 6.4, d4 -> d5 (now 7 marks): a line and a triangle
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

# ------------------------------------------------- N7 7.3, d4: an equation with no solution
def coeff(kv):
    # 12 times both sides: 3(kx+1) - 4(x-2) = 2(x+5)  ->  (3k-6)x = -1
    return 3 * kv - 6


k_none = solve(lambda kv: coeff(kv) == 0, [F(i, 3) for i in range(-30, 30)])
k_one = solve(lambda kv: (kv * 1 + 1) / F(4) - F(1 - 2, 3) == F(1 + 5, 6), [F(i, 3) for i in range(-30, 30)])
REWRITES["n7-l4-701"] = (
    "An equation with no solution",
    [r"Here is an equation in \(x\), where \(k\) is a fixed number:", r"$$\frac{kx+1}{4}-\frac{x-2}{3}=\frac{x+5}{6}$$"],
    [part("a", r"For one value of \(k\), the equation has no solution. Find this value of \(k\).", 3, "7.3", num(str(k_none)),
          [r"Clear the fractions and collect the \(x\) terms on one side.",
           r"An equation \(ax=b\) with \(b\neq0\) has no solution when \(a=0\)."],
          [("M", 1, r"\(\times12\): \(3(kx+1)-4(x-2)=2(x+5)\)."),
           ("M", 1, r"$$3kx-4x-2x=10-11,\quad(3k-6)x=-1$$"),
           ("A", 1, r"No solution when \(3k-6=0\): \(k=2\).")], "6"),
     part("b", r"Find the value of \(k\) for which the solution is \(x=1\).", 2, "7.3", num("5/3", r"\frac{5}{3}"),
          [r"Use \((3k-6)x=-1\) from part (a).",
           r"Put \(x=1\)."],
          [("M", 1, r"$$3k-6=-1$$"),
           ("A", 1, r"$$k=\frac{5}{3}$$")], "7/3")],
    [k_none, k_one])

# ------------------------------------------------- G5 5.3, d4: a block stood in a tank
base = PI * 7 * 7
depth = solve(lambda H: (base - 77) * H == base * 9, range(1, 100))
assert 7 ** 2 + 11 ** 2 < 14 ** 2 and depth < 25
extra = (base - 77) * (25 - depth)
REWRITES["g5-l4-711"] = (
    "A block stood in a tank",
    r"A tall cylindrical tank of radius 7 cm stands upright and holds water to a depth of 9 cm. A solid cuboid with a base 7 cm by 11 cm and a height of 25 cm is stood upright on the bottom of the tank. " + TAKE,
    [part("a", r"Find the new depth of the water, in cm.", 3, "5.3", num(str(depth), u="cm"),
          [r"The amount of water does not change, but it now fills only the part of the base the block does not cover.",
           r"Compare the block's base area, 77 cm², with the tank's base area."],
          [("M", 1, r"Tank base \(=\frac{22}{7}\times7^2=154\) cm²; the block covers 77 cm², half of it."),
           ("M", 1, r"The water now stands on \(154-77=77\) cm², half the area."),
           ("A", 1, r"So its depth doubles: \(2\times9=18\) cm.")], "9"),
     part("b", r"How much more water, in cm³, can be poured in before the water just covers the block?", 2, "5.3", num(str(extra), u="cm³"),
          [r"The water must rise from 18 cm to 25 cm.",
           r"It still stands on 77 cm² of the base."],
          [("M", 1, r"$$77\times(25-18)$$"),
           ("A", 1, r"$$=539$$")], "1078")],
    [depth, extra])

# ------------------------------------------------- N3 3.2, d4: boys and girls
g = solve(lambda g: g + 30 == F(5, 4) * F(6, 5) * g, range(1, 1000))
less = (F(5, 4) * F(6, 5) * g - F(6, 5) * g) / (F(5, 4) * F(6, 5) * g) * 100
REWRITES["n3-l4-717"] = (
    "Boys and girls in a club",
    r"In a club, the number of boys is 20% more than the number of girls. Then 30 more girls join, and now the number of girls is 25% more than the number of boys.",
    [part("a", r"Find the number of girls in the club at first.", 3, "3.2", num(str(g)),
          [r"Write the boys in terms of the girls at first, \(g\). The number of boys does not change.",
           r"Boys \(=1.2g\), and the new number of girls is \(1.25\times1.2g\)."],
          [("M", 1, r"Boys \(=1.2g\); after: \(g+30=1.25\times1.2g=1.5g\)."),
           ("M", 1, r"$$0.5g=30$$"),
           ("A", 1, r"$$g=60$$")], "120"),
     part("b", r"Now, by what percentage is the number of boys less than the number of girls?", 2, "3.2", num(str(less), u="%"),
          [r"Compare with the number of girls now: that is the quantity you are comparing against.",
           r"There are 72 boys and 90 girls now."],
          [("M", 1, r"Boys \(=1.2\times60=72\), girls now \(=90\)."),
           ("A", 1, r"$$\frac{90-72}{90}\times100\%=20\%$$")], "25")],
    [g, less])

# ------------------------------------------------- N5 5.4, d5: a 3 by 3 square in a grid of unknown width
def square(w, top_left):
    return [top_left + r * w + c for r in range(3) for c in range(3)]


def valid(w, tl):
    return (tl - 1) % w + 3 <= w


w5 = solve(lambda w: any(valid(w, t) and sum(square(w, t)) == 360 and max(square(w, t)) == 56
                         for t in range(1, 200)), range(3, 100))
tl = solve(lambda t: valid(w5, t) and sum(square(w5, t)) == 900, range(1, 500))
REWRITES["n5-l5-723"] = (
    "A grid of unknown width",
    r"The whole numbers 1, 2, 3, ... are written in order in a grid with \(w\) columns, so each row holds \(w\) numbers. A 3 by 3 square is drawn round nine numbers in the grid.",
    [part("a", r"The nine numbers in one such square add up to 360, and the largest of them is 56. Find \(w\).", 3, "5.4", num(str(w5)),
          [r"Let the centre number be \(c\). Write the other eight numbers in terms of \(c\) and \(w\).",
           r"The numbers pair up round the centre, so the sum is \(9c\). The largest number is \(c+w+1\)."],
          [("M", 1, r"With centre \(c\), the numbers are \(c\), \(c\pm1\), \(c\pm w\), \(c\pm(w-1)\), \(c\pm(w+1)\), so the sum is \(9c\)."),
           ("M", 1, r"\(9c=360\), so \(c=40\)."),
           ("A", 1, r"Largest \(=c+w+1=56\), so \(w=15\).")], "16"),
     part("b", r"In the same grid, the nine numbers in another 3 by 3 square add up to 900. Find the smallest number in this square.", 2, "5.4", num(str(tl)),
          [r"The sum is 9 times the centre number.",
           r"The smallest number is \(c-w-1\)."],
          [("M", 1, r"\(9c=900\), so \(c=100\)."),
           ("A", 1, r"Smallest \(=100-15-1=84\).")], "100")],
    [w5, tl])

# ------------------------------------------------- N7 7.4, d4 (7 marks): passengers on a bus
start = solve(lambda x: F(2, 3) * (F(3, 4) * x + 9) + 4 == x, range(1, 200))
k7 = solve(lambda k: F(2, 3) * (F(3, 4) * start + k) + 4 == start + 2, range(0, 100))
REWRITES["n7-l5-706"] = (
    "Passengers on a bus",
    r"A bus sets off with some passengers. At the first stop, \(\frac{1}{4}\) of the passengers get off and 9 people get on. At the second stop, \(\frac{1}{3}\) of the passengers get off and 4 people get on. The bus now has the same number of passengers as when it set off.",
    [part("a", r"How many passengers were on the bus when it set off?", 4, "7.4", num(str(start)),
          [r"Let the starting number be \(x\) and follow it through both stops.",
           r"After the first stop there are \(\frac{3}{4}x+9\); after the second, \(\frac{2}{3}\) of that plus 4."],
          [("M", 1, r"After stop 1: \(\frac{3}{4}x+9\)."),
           ("M", 1, r"After stop 2: \(\frac{2}{3}\left(\frac{3}{4}x+9\right)+4=\frac{1}{2}x+10\)."),
           ("M", 1, r"$$\frac{1}{2}x+10=x$$"),
           ("A", 1, r"$$x=20$$")], "36"),
     part("b", r"The next day the bus again sets off with the same number of passengers, and the same fractions get off at each stop. This time \(k\) people get on at the first stop and 4 at the second, and the bus ends with 2 more passengers than it set off with. Find \(k\).", 3, "7.4", num(str(k7)),
          [r"Work backwards from the end: the bus ends with 22 passengers.",
           r"Before the 4 got on there were 18, which is \(\frac{2}{3}\) of the number after the first stop."],
          [("M", 1, r"Before 4 got on: \(22-4=18\)."),
           ("M", 1, r"After stop 1: \(18\div\frac{2}{3}=27\)."),
           ("A", 1, r"\(15+k=27\), so \(k=12\).")], "11")],
    [start, k7])

# ------------------------------------------------- S1 1.4, d5: a cut-off axis
hgt = F(70 - 35, 8 - 1)
kk = 35 - hgt
assert (70 - kk) == 4 * ((35 + hgt) - kk) and (35 + hgt - kk) == 2 * (35 - kk)
d_looks = (100 - kk) / (35 - kk)
REWRITES["s1-l5-714"] = (
    "Reading a cut-off axis",
    r"On a bar chart, the vertical axis does not start at 0. Bar \(A\) shows a value of 35 and bar \(C\) shows a value of 70. On the chart, bar \(C\) looks 4 times as tall as bar \(B\), and bar \(B\) looks twice as tall as bar \(A\).",
    [part("a", r"Find the value that bar \(B\) shows.", 4, "1.4", num(str(35 + hgt)),
          [r"Let bar \(A\) be \(h\) units tall on the chart. Then \(B\) is \(2h\) and \(C\) is \(8h\).",
           r"The difference between two values equals the difference between the heights of their bars."],
          [("M", 1, r"Heights: \(A=h\), \(B=2h\), \(C=8h\)."),
           ("M", 1, r"Differences of values equal differences of heights: \(70-35=8h-h\)."),
           ("M", 1, r"$$7h=35,\quad h=5$$"),
           ("A", 1, r"\(B=35+(2h-h)=40\).")], "17.5"),
     part("b", r"A fourth bar \(D\) shows a value of 100. How many times as tall as bar \(A\) does bar \(D\) look on the chart?", 3, "1.4", num(str(d_looks)),
          [r"Find the value where the axis starts: it is \(h\) below the value of bar \(A\).",
           r"The height of a bar on the chart is its value minus the starting value."],
          [("M", 1, r"The axis starts at \(35-5=30\)."),
           ("M", 1, r"Heights on the chart: \(D=100-30=70\), \(A=5\)."),
           ("A", 1, r"$$70\div5=14$$")], "20/7")],
    [35 + hgt, d_looks])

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

# ------------------------------------------------- N6 6.2, d4: points four apart
k6 = solve(lambda kv: F(11 - 5, kv - 2) == F(23 - 11, 4), [v for v in range(-20, 20) if v != 2])
a6 = solve(lambda a: a + (3 * a - 1) == 19, range(-50, 50))
REWRITES["n6-l4-709"] = (
    "Points on a straight-line graph",
    r"The points \((2,\,5)\), \((k,\,11)\) and \((k+4,\,23)\) all lie on the same straight-line graph.",
    [part("a", r"Find \(k\).", 3, "6.2", num(str(k6)),
          [r"You know how far apart the last two points are across, even without \(k\).",
           r"From \((k,\,11)\) to \((k+4,\,23)\) the graph goes up 12 for 4 across."],
          [("M", 1, r"Gradient \(=\frac{23-11}{4}=3\)."),
           ("M", 1, r"$$\frac{11-5}{k-2}=3,\quad k-2=2$$"),
           ("A", 1, r"$$k=4$$")], "6"),
     part("b", r"The point \((a,\,b)\) also lies on the graph, and \(a+b=19\). Find \(a\).", 3, "6.2", num(str(a6)),
          [r"Find the equation of the graph first.",
           r"The graph is \(y=3x-1\), so \(b=3a-1\)."],
          [("M", 1, r"Through \((2,\,5)\) with gradient 3: \(y=3x-1\)."),
           ("M", 1, r"$$a+3a-1=19$$"),
           ("A", 1, r"$$a=5$$")], "4")],
    [k6, a6])

# ------------------------------------------------- S1 1.2, d5: a pie chart after pupils switch
u = solve(lambda u: 21 * u - 15 * u == 6, [F(i, 2) for i in range(1, 40)])
walk0 = 14 * u
per_pupil = F(45, 15 * u)
class_size = F(360) / per_pupil
REWRITES["s1-l5-723"] = (
    "A pie chart after pupils switch",
    r"A pie chart shows how the pupils in a class travel to school. The angles of the walk and car sectors are in the ratio \(2:3\). Then 6 pupils change from car to walk. In the new pie chart the walk and car angles are in the ratio \(4:3\), and the car sector is \(45^\circ\).",
    [part("a", r"How many pupils walked to school at first?", 2, "1.2", num(str(walk0)),
          [r"The total of walk and car pupils does not change. Write both ratios with the same total.",
           r"Both \(2:3\) and \(4:3\) can be written with 35 units in total."],
          [("M", 1, r"Walk and car together stay the same: \(2:3=14:21\), \(4:3=20:15\), so 6 units \(=6\) pupils."),
           ("A", 1, r"Walk at first \(=14\) pupils.")], "8"),
     part("b", r"How many pupils are in the class?", 2, "1.2", num(str(class_size)),
          [r"Now 15 pupils go by car, shown by \(45^\circ\).",
           r"Find the angle for one pupil."],
          [("M", 1, r"\(45^\circ\div15=3^\circ\) per pupil."),
           ("A", 1, r"$$360\div3=120$$")], "35")],
    [walk0, class_size])

# Difficulty and marks stay as they were: the mock papers are generated by build_maths_mocks.py,
# and changing either reshuffles all four papers.
DIFFICULTY = {}
MARKS = {}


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
