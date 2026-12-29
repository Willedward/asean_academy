"""Stage 3 round 2: rewrite overrated Secondary 2 G4 hard questions (20 December 2026).

Every answer below is recomputed by brute force or exact arithmetic, independently of the
worked solutions. Keys, outcomes, marks and number of parts are kept. No calculator: all
trigonometry uses exact given ratios. g4-l5-508 already met its anchor and is only relabelled
(d4). g4-l5-753 keeps its figure (the rewrite uses the same rectangle and circles); g4-l5-505
and g4-l5-754 lose theirs and are recorded as text only.

    python rewrite_stage3_sec2_g4.py            # verify, write, metadata, packets, mock pins
    python rewrite_stage3_sec2_g4.py --verify   # verify only
"""
from __future__ import annotations

import sys
from fractions import Fraction as F
from itertools import product
from math import isqrt

from lib import BANK, alg, frac, num, part
from stage3_sec2_common import one, run
import stage3_assets

REWRITES = []  # (key, difficulty, title, stem, parts, check); title None = kept as it is
TOPICS_OVERRIDE = {}
ASSETS = {"g4-l5-505": False, "g4-l5-753": True, "g4-l5-754": False}


def fs(x):
    x = F(x)
    return str(x.numerator) if x.denominator == 1 else f"{x.numerator}/{x.denominator}"


def sqrt_exact(x):
    x = F(x)
    r = F(isqrt(x.numerator), isqrt(x.denominator))
    assert r * r == x, x
    return r


def d2(p, q):
    return (F(p[0]) - F(q[0])) ** 2 + (F(p[1]) - F(q[1])) ** 2


# ------------------------------------------------------------------ g4-l5-505 (d4): walking at right angles
# Foot F; FA = h / (5/4), FB = h / (3/4); angle FAB = 90 degrees so FB^2 = FA^2 + AB^2.
h505 = one(F(n, 4) for n in range(1, 400) if (F(n, 4) * F(4, 3)) ** 2 == (F(n, 4) * F(4, 5)) ** 2 + 16 ** 2)
assert h505 == 15
REWRITES.append(("g4-l5-505", 4, "Walking at right angles to a tower",
    r"A vertical tower \(FT\) stands on level ground, with its foot at \(F\). From a point \(A\) on the ground, the angle of elevation of the top \(T\) is \(\alpha\), where \(\tan\alpha=\frac{5}{4}\). Ali walks 16 m in a straight line along the ground from \(A\) to \(B\), at right angles to \(AF\) (so \(\angle FAB=90^\circ\)). From \(B\), the angle of elevation of \(T\) is \(\beta\), where \(\tan\beta=\frac{3}{4}\).",
    [part("a", r"Find the height of the tower, in m.", 5, "4.3", num(fs(h505)),
          [r"Let the height be \(h\). Write \(FA\) and \(FB\) in terms of \(h\).",
           r"The triangle \(FAB\) on the ground has a right angle at \(A\). Use Pythagoras' theorem in it."],
          [("M", 1, r"$$FA=\frac{h}{\tan\alpha}=\frac{4h}{5},\qquad FB=\frac{h}{\tan\beta}=\frac{4h}{3}$$"),
           ("M", 1, r"Triangle \(FAB\) lies on the level ground with \(\angle FAB=90^\circ\), so \(FB^2=FA^2+AB^2\)."),
           ("M", 1, r"$$\frac{16h^2}{9}-\frac{16h^2}{25}=256$$"),
           ("M", 1, r"$$16h^2\times\frac{16}{225}=256\;\Rightarrow\;h^2=225$$"),
           ("A", 1, r"$$h=15$$")], "12")],
    [h505]))

# ------------------------------------------------------------------ g4-l5-508 (d4): kept, relabelled
REWRITES.append(("g4-l5-508", 4, None, None, None, ["15/2"]))

# ------------------------------------------------------------------ g4-l4-519 (d4): a rope via the ground
def rope(x):
    return (9 + x * x, 25 + (6 - x) ** 2)                  # squares of the two pieces


best = min(((9 + (k / 1000) ** 2) ** 0.5 + (25 + (6 - k / 1000) ** 2) ** 0.5, k) for k in range(0, 6001))
x519 = F(9, 4)
len519 = sqrt_exact(rope(x519)[0]) + sqrt_exact(rope(x519)[1])
assert abs(best[0] - float(len519)) < 1e-6 and len519 == 10
assert sqrt_exact(6 ** 2 + (3 + 5) ** 2) == 10
REWRITES.append(("g4-l4-519", 4, "A rope pegged to the ground",
    r"Two vertical poles stand on level ground with their feet 6 m apart. One pole is 3 m tall and the other is 5 m tall. A rope is tied to the top of the shorter pole, runs in a straight line down to a peg \(P\) on the ground between the poles, and then runs in a straight line up to the top of the taller pole. The peg can be placed anywhere on the ground between the feet of the poles.",
    [part("a", r"Find the shortest possible length of the rope, in m.", 5, "4.1", num(fs(len519)),
          [r"Imagine the shorter pole reflected in the ground, so that its top is 3 m below ground level. How does the length of rope change?",
           r"The rope from the reflected top to the peg is as long as the real piece. The shortest path between two points is a straight line."],
          [("M", 1, r"Reflect the shorter pole in the ground: its top \(S'\) is 3 m below the ground, and \(S'P=SP\) for every peg \(P\)."),
           ("M", 1, r"So the rope length equals \(S'P+PT\), which is shortest when \(S'\), \(P\) and the top \(T\) of the taller pole are in a straight line."),
           ("M", 1, r"From \(S'\) to \(T\): 6 m across and \(3+5=8\) m up."),
           ("M", 1, r"$$S'T^2=6^2+8^2=100$$"),
           ("A", 1, r"$$S'T=10$$")], "11")],
    [len519]))

# ------------------------------------------------------------------ g4-l4-520 (d4): right angles on the x-axis
A, B = (1, 2), (9, 6)
ks520 = []
for k4 in range(-400, 400):
    k = F(k4, 4)
    ab, ac, bc = d2(A, B), d2(A, (k, 0)), d2(B, (k, 0))
    if ab + ac == bc or ab + bc == ac or ac + bc == ab:
        ks520.append(k)
assert ks520 == [2, 3, 7, 12]
sum520 = sum(ks520)
REWRITES.append(("g4-l4-520", 4, "Right angles with a point on the x-axis",
    r"The points \(A(1,2)\) and \(B(9,6)\) are fixed. The point \(C(k,0)\) lies on the \(x\)-axis. For some values of \(k\), triangle \(ABC\) is right-angled.",
    [part("a", r"Find the sum of all the values of \(k\) for which triangle \(ABC\) is right-angled.", 4, "4.2", num(fs(sum520)),
          [r"The right angle could be at \(A\), at \(B\) or at \(C\). Write \(AB^2\), \(AC^2\) and \(BC^2\) in terms of \(k\).",
           r"For each vertex, the square of the opposite side equals the sum of the squares of the other two. One case gives a quadratic equation."],
          [("M", 1, r"\(AB^2=80\), \(AC^2=(k-1)^2+4\), \(BC^2=(k-9)^2+36\)."),
           ("M", 1, r"Right angle at \(A\): \(BC^2=AB^2+AC^2\) simplifies to a linear equation, giving \(C=(2,0)\). Right angle at \(B\): \(AC^2=AB^2+BC^2\) gives \(C=(12,0)\)."),
           ("M", 1, r"Right angle at \(C\): \(AC^2+BC^2=AB^2\) simplifies to a quadratic with roots 3 and 7, so \(C=(3,0)\) or \(C=(7,0)\)."),
           ("A", 1, r"$$2+12+3+7=24$$")], "14")],
    [sum520]))

# ------------------------------------------------------------------ g4-l4-521 (d4): half the angle
QF521 = one(q for q in range(25, 500) if F(24, q) * 2 / (1 - F(24, q) ** 2) == F(4, 3))   # tan 2x formula, check only
assert QF521 == 48
REWRITES.append(("g4-l4-521", 4, "Half the angle of elevation",
    r"A vertical tower is 24 m tall. From a point \(P\) on the level ground, the angle of elevation of the top of the tower is \(\theta\), where \(\tan\theta=\frac{4}{3}\). A point \(Q\) is on the ground, on the same straight line through \(P\) and the foot of the tower but further from the tower, and the angle of elevation of the top from \(Q\) is exactly \(\frac{1}{2}\theta\).",
    [part("a", r"Find the distance from \(Q\) to the foot of the tower, in m.", 4, "4.3", num(str(QF521)),
          [r"Let \(T\) be the top. In triangle \(QPT\), the exterior angle at \(P\) is \(\theta\). What is \(\angle QTP\)?",
           r"\(\angle QTP=\theta-\frac{1}{2}\theta=\frac{1}{2}\theta\), so triangle \(QPT\) is isosceles."],
          [("M", 1, r"With \(F\) the foot and \(T\) the top: \(PF=\frac{24}{\tan\theta}=18\) m, and \(PT=\sqrt{18^2+24^2}=30\) m."),
           ("M", 1, r"The exterior angle of triangle \(QPT\) at \(P\) is \(\theta\), so \(\angle QTP=\theta-\frac{1}{2}\theta=\frac{1}{2}\theta=\angle TQP\)."),
           ("M", 1, r"Triangle \(QPT\) is isosceles: \(QP=PT=30\) m."),
           ("A", 1, r"$$QF=30+18=48$$")], "36")],
    [QF521]))

# ------------------------------------------------------------------ g4-l4-751 (d4): a shorter side of 12
tri751 = sorted((b, isqrt(144 + b * b)) for b in range(1, 1000) if isqrt(144 + b * b) ** 2 == 144 + b * b)
assert tri751 == [(5, 13), (9, 15), (16, 20), (35, 37)]
odd751 = one(b for b, c in tri751 if b % 2 and b > 20)
per751 = min(12 + b + c for b, c in tri751)
REWRITES.append(("g4-l4-751", 4, "Right-angled triangles with a side of 12",
    r"Some right-angled triangles have three sides that are whole numbers of centimetres, and one of the two shorter sides equal to 12 cm. Let the other shorter side be \(b\) cm and the longest side \(c\) cm.",
    [part("a", r"One of these triangles has \(b\) odd and greater than 20. Find \(b\).", 2, "4.1", num(str(odd751)),
          [r"Write Pythagoras' theorem and move \(b^2\) to the other side.",
           r"\(c^2-b^2=(c-b)(c+b)=144\). Look at factor pairs of 144."],
          [("M", 1, r"\((c-b)(c+b)=144\); for \(b>20\) odd, \(c-b\) is small and odd, so \(c-b=1\) is impossible (144 is even); try \(c-b=2\), \(c+b=72\)."),
           ("A", 1, r"\(c=37\), \(b=35\)")], "37"),
     part("b", r"Find the smallest possible perimeter of such a triangle, in cm.", 2, "4.1", num(str(per751)),
          [r"Use the factor pairs of 144 again.",
           r"\(c-b\) and \(c+b\) must both be even. Which pair makes \(b+c\) smallest?"],
          [("M", 1, r"\(c+b\) is smallest for the pair \(8\times18\): \(c=13\), \(b=5\)."),
           ("A", 1, r"$$12+5+13=30$$")], "36"),
     part("c", r"How many different triangles of this kind are there?", 2, "4.1", num(str(len(tri751))),
          [r"\(c-b\) and \(c+b\) multiply to 144 and have the same parity. Why must both be even?",
           r"List the pairs \(c-b<c+b\) of even numbers with product 144."],
          [("M", 1, r"\(c-b\) and \(c+b\) differ by \(2b\), so they are both odd or both even; their product is even, so both are even: \(2\times72\), \(4\times36\), \(6\times24\), \(8\times18\)."),
           ("A", 1, r"These give \(b=35, 16, 9, 5\): 4 triangles.")], "8")],
    [odd751, per751, len(tri751)]))
TOPICS_OVERRIDE["g4-l4-751"] = (["G4", "N5"], ["4.1", "5.12"])

# ------------------------------------------------------------------ g4-l5-753 (d4): circles in a rectangle (figure kept)
P, Q, S = (F(9), F(9)), (F(21), F(4)), (F(21), F(14))
assert d2(P, Q) == 13 ** 2 and Q[0] + 4 == 25 and S[0] + 4 == 25 and d2(P, S) == 13 ** 2
r_c = one(F(n, 16) for n in range(1, 160) if d2((25 - F(n, 16), 9), Q) == (4 + F(n, 16)) ** 2)
r_d = one(F(n, 7) for n in range(1, 70) if d2((18 + F(n, 7), 9), Q) == (4 + F(n, 7)) ** 2)
assert d2((18 + r_d, 9), P) == (9 + r_d) ** 2 and 18 + 2 * r_d < 25
assert (r_c, r_d) == (F(25, 16), F(9, 7))
REWRITES.append(("g4-l5-753", 4, "More circles in a rectangle",
    r"In the diagram, \(ABCD\) is a rectangle with \(AD=18\) cm. The large circle, centre \(P\), touches \(AB\), \(AD\) and \(DC\). Each small circle has radius 4 cm. The circle with centre \(Q\) touches \(AB\), \(BC\) and the large circle. The circle with centre \(S\) touches \(DC\), \(BC\) and the large circle.",
    [part("a", r"Find the length of \(PQ\), in cm.", 1, "4.1", num("13"),
          [r"The circles touch, so \(PQ\) is the sum of the radii.", r"The large circle has radius 9 cm."],
          [("A", 1, r"\(PQ=9+4=13\)")], "5"),
     part("b", r"Find the length of \(AB\), in cm.", 4, "4.1", num("25"),
          [r"Make a right-angled triangle with hypotenuse \(PQ\), one side vertical and one horizontal.",
           r"\(P\) is 9 cm above \(AB\) and \(Q\) is 4 cm above it."],
          [("M", 1, r"The vertical side is \(9-4=5\) cm."),
           ("M", 1, r"$$\text{horizontal side}=\sqrt{13^2-5^2}=12$$"),
           ("M", 1, r"\(P\) is 9 cm from \(AD\) and \(Q\) is 4 cm from \(BC\)."),
           ("A", 1, r"$$AB=9+12+4=25$$")], "21"),
     part("c", r"Another circle (not shown in the diagram) touches \(BC\) and touches both small circles. Find its radius, in cm. Give your answer as a fraction.", 2, "4.1",
          frac(fs(r_c), fs(r_c)),
          [r"By symmetry its centre is level with \(P\), 9 cm above \(AB\). Let its radius be \(r\).",
           r"Its centre is \(r\) cm from \(BC\), and its distance from \(Q\) is \(4+r\)."],
          [("M", 1, r"Centre to \(Q\): \(4-r\) across and 5 up, so \((4-r)^2+5^2=(4+r)^2\)."),
           ("A", 1, r"$$25=16r,\quad r=\frac{25}{16}$$")], "9/4"),
     part("d", r"A different circle (not shown) lies in the gap between the three circles and touches all three of them. Find its radius, in cm. Give your answer as a fraction.", 3, "4.1",
          frac(fs(r_d), fs(r_d)),
          [r"Its centre is level with \(P\). Use the large circle to say how far the centre is from \(P\).",
           r"If the radius is \(r\), the centre is \(9+r\) cm from \(P\), so \(18+r\) cm from \(AD\); then use the distance to \(Q\)."],
          [("M", 1, r"The centre is level with \(P\) and \(9+r\) from it, so it is \(18+r\) cm from \(AD\), and \(21-(18+r)=3-r\) cm across from \(Q\)."),
           ("M", 1, r"$$(3-r)^2+5^2=(4+r)^2\;\Rightarrow\;34-6r=16+8r$$"),
           ("A", 1, r"$$r=\frac{18}{14}=\frac{9}{7}$$")], "25/16")],
    ["13", "25", fs(r_c), fs(r_d)]))
TOPICS_OVERRIDE["g4-l5-753"] = (["G4", "N7"], ["4.1", "7.5"])

# ------------------------------------------------------------------ g4-l5-754 (d4): lunes on a right-angled triangle
def lunes(a, b, c):
    # small semicircles + triangle - large semicircle; the pi terms are (a^2 + b^2 - c^2) pi / 8
    assert a * a + b * b == c * c
    return F(a * b, 2), F(a * a + b * b - c * c, 8)       # (rational part, coefficient of pi)


ab754 = sqrt_exact(9 ** 2 + 12 ** 2)
lune754, pi_part = lunes(9, 12, ab754)
assert (ab754, lune754, pi_part) == (15, 54, 0)
per754 = one(13 + a + b for a in range(1, 13) for b in range(a, 13) if a * a + b * b == 169 and lunes(a, b, 13)[0] == 30)
leg754 = one(a for a in range(1, 100) if F(a * a, 2) == 50)
assert F(leg754 * leg754, 2) == 50
semi754 = F(2 * leg754 ** 2, 8)                           # (pi/8) * hypotenuse^2
assert semi754 == 25
REWRITES.append(("g4-l5-754", 4, "Moons on a right-angled triangle",
    r"Triangle \(ABC\) has a right angle at \(C\). A semicircle is drawn outwards on each of \(AC\) and \(BC\), with that side as its diameter. A third semicircle is drawn on \(AB\) as its diameter, on the same side of \(AB\) as \(C\); it passes through \(C\). The two parts of the smaller semicircles that lie outside the semicircle on \(AB\) are crescent-shaped regions called lunes.",
    [part("a", r"\(AC=9\) cm and \(BC=12\) cm. Find \(AB\), in cm.", 2, "4.1", num(fs(ab754)),
          [r"Use Pythagoras' theorem.", r"\(AB^2=9^2+12^2\)."],
          [("M", 1, r"$$AB^2=81+144=225$$"),
           ("A", 1, r"$$AB=15$$")], "21"),
     part("b", r"Find the total area of the two lunes, in cm².", 2, "4.1", num(fs(lune754)),
          [r"The two small semicircles together with the triangle make a shape. Take away the large semicircle from it.",
           r"Compare the area of the semicircle on \(AB\) with the areas of the other two, using \(AB^2=AC^2+BC^2\)."],
          [("M", 1, r"Lunes = (small semicircles) + (triangle) \(-\) (semicircle on \(AB\)). A semicircle on a side \(s\) has area \(\frac{\pi s^2}{8}\), and \(AC^2+BC^2=AB^2\), so the semicircles cancel."),
           ("A", 1, r"Lunes = triangle \(=\frac{1}{2}\times9\times12=54\)")], "54\\pi"),
     part("c", r"For a different right-angled triangle drawn in the same way, the longest side is 13 cm and the total area of the two lunes is 30 cm². Find the perimeter of the triangle, in cm.", 2, "4.1", num(str(per754)),
          [r"By part (b), the area of the triangle equals the total area of the lunes. Call the two shorter sides \(a\) and \(b\).",
           r"\((a+b)^2=a^2+b^2+2ab\)."],
          [("M", 1, r"\(ab=60\) and \(a^2+b^2=169\), so \((a+b)^2=169+120=289\) and \(a+b=17\)."),
           ("A", 1, r"$$17+13=30$$")], "23"),
     part("d", r"For a right-angled triangle with \(AC=BC\), drawn in the same way, the total area of the two lunes is 50 cm². Find the area of the semicircle on \(AB\), in cm². Leave your answer in terms of \(\pi\).", 2, "4.1",
          alg("exact_surd", "25\\pi", "25\\pi"),
          [r"The triangle has area 50 cm², so \(\frac{1}{2}AC^2=50\).",
           r"\(AB^2=AC^2+BC^2\), and the semicircle on \(AB\) has area \(\frac{\pi AB^2}{8}\)."],
          [("M", 1, r"\(\frac{1}{2}AC^2=50\), so \(AC^2=BC^2=100\) and \(AB^2=200\)."),
           ("A", 1, r"$$\frac{\pi\times200}{8}=25\pi$$")], "50\\pi")],
    [ab754, lune754, per754, "25\\pi"]))
TOPICS_OVERRIDE["g4-l5-754"] = (["G4", "G5"], ["4.1", "5.2"])

# ------------------------------------------------------------------ g4-l4-757 (d4): two ships
def gap2(t):
    return (50 - 6 * t) ** 2 + (8 * t) ** 2


again757 = one(F(n, 10) for n in range(1, 2000) if gap2(F(n, 10)) == 2500)
least757 = min(gap2(F(n, 100)) for n in range(0, 2000))
assert again757 == 6 and least757 == 1600 and sqrt_exact(least757) == 40
REWRITES.append(("g4-l4-757", 4, "Two ships",
    r"At noon, ship \(A\) is 50 km due west of a port. It sails due east, towards the port, at 6 km/h. At the same moment ship \(B\) leaves the port and sails due north at 8 km/h. Both keep the same speed and direction.",
    [part("a", r"At noon the ships are 50 km apart. After how many hours are they 50 km apart again?", 3, "4.1", num(fs(again757)),
          [r"After \(t\) hours, how far is ship \(A\) from the port, and how far is ship \(B\)?",
           r"The distance between them is the hypotenuse of a right-angled triangle with sides \(50-6t\) and \(8t\)."],
          [("M", 1, r"$$d^2=(50-6t)^2+(8t)^2=2500-600t+100t^2$$"),
           ("M", 1, r"$$2500-600t+100t^2=2500\;\Rightarrow\;100t(t-6)=0$$"),
           ("A", 1, r"\(t=6\) hours")], "5"),
     part("b", r"Find the least distance between the ships, in km.", 2, "4.1", num(fs(sqrt_exact(least757))),
          [r"The distance is 50 km at \(t=0\) and at \(t=6\). When do you expect it to be least?",
           r"Complete the square: \(100t^2-600t+2500=100(t-3)^2+1600\)."],
          [("M", 1, r"\(d^2=100(t-3)^2+1600\), which is least when \(t=3\)."),
           ("A", 1, r"$$d=\sqrt{1600}=40$$")], "50")],
    [again757, 40]))
TOPICS_OVERRIDE["g4-l4-757"] = (["G4", "N6"], ["4.1", "6.7"])

# ------------------------------------------------------------------ g4-l4-758 (d4): a 13-14-15 triangle
foot = one(F(n, 10) for n in range(0, 141) if 169 - F(n, 10) ** 2 == 225 - (14 - F(n, 10)) ** 2)
ht = sqrt_exact(169 - foot ** 2)
area758 = F(14, 2) * ht
median758 = ht ** 2 + (7 - foot) ** 2
assert (foot, ht, area758, median758) == (5, 12, 84, 148)
REWRITES.append(("g4-l4-758", 3, "A triangle with sides 13, 14 and 15",
    r"Triangle \(ABC\) has \(AB=13\) cm, \(BC=14\) cm and \(CA=15\) cm.",
    [part("a", r"Find the area of the triangle, in cm².", 3, "4.1", num(fs(area758)),
          [r"Drop the perpendicular \(AD\) to \(BC\). Let \(BD=x\), so \(DC=14-x\).",
           r"Write \(AD^2\) in two ways, from triangles \(ABD\) and \(ACD\)."],
          [("M", 1, r"$$AD^2=13^2-x^2=15^2-(14-x)^2$$"),
           ("M", 1, r"$$169-x^2=29+28x-x^2\;\Rightarrow\;x=5,\quad AD=\sqrt{169-25}=12$$"),
           ("A", 1, r"$$\frac{1}{2}\times14\times12=84$$")], "42"),
     part("b", r"\(M\) is the midpoint of \(BC\). Find \(AM^2\).", 2, "4.1", num(fs(median758)),
          [r"Use the perpendicular \(AD\) from part (a).", r"\(DM=7-5=2\) cm."],
          [("M", 1, r"\(BM=7\), so \(DM=2\)."),
           ("A", 1, r"$$AM^2=12^2+2^2=148$$")], "193")],
    [area758, median758]))

# ------------------------------------------------------------------ g4-l4-759 (d4): three face diagonals of a cuboid
box = one((a, b, c) for a, b, c in product(range(1, 20), repeat=3)
          if (a * a + b * b, b * b + c * c, a * a + c * c) == (34, 74, 58))
diag759 = sum(x * x for x in box)
vol759 = box[0] * box[1] * box[2]
assert (diag759, vol759) == (83, 105)
REWRITES.append(("g4-l4-759", 4, "Three diagonals of a cuboid",
    r"The diagonals of three different faces of a cuboid have lengths \(\sqrt{34}\) cm, \(\sqrt{58}\) cm and \(\sqrt{74}\) cm.",
    [part("a", r"The diagonal of the cuboid joins a corner to the opposite corner, through the inside. Find the square of its length.", 3, "4.1", num(str(diag759)),
          [r"Let the edges be \(a\), \(b\) and \(c\). Write the three face diagonals using Pythagoras' theorem.",
           r"The diagonal of the cuboid has square \(a^2+b^2+c^2\). Add the three equations."],
          [("M", 1, r"\(a^2+b^2=34\), \(b^2+c^2=74\), \(a^2+c^2=58\)."),
           ("M", 1, r"Adding: \(2(a^2+b^2+c^2)=166\)."),
           ("A", 1, r"$$a^2+b^2+c^2=83$$")], "166"),
     part("b", r"Find the volume of the cuboid, in cm³.", 2, "4.1", num(str(vol759)),
          [r"Subtract each face equation from part (a).", r"\(c^2=83-34\), and so on."],
          [("M", 1, r"\(c^2=83-34=49\), \(a^2=83-74=9\), \(b^2=83-58=25\): edges 3, 5 and 7 cm."),
           ("A", 1, r"$$3\times5\times7=105$$")], "83")],
    [diag759, vol759]))

# ------------------------------------------------------------------ g4-l4-760 (d4): three squares in a row
O, A, C = (0, 0), (2, 1), (1, 3)
assert d2(O, A) + d2(A, C) == d2(O, C) and d2(O, A) == d2(A, C)   # right angle at A, isosceles
t1, t2 = F(1, 2), F(1, 3)
assert (t1 + t2) / (1 - t1 * t2) == 1                      # independent check: tan of the sum is 1
REWRITES.append(("g4-l4-760", 4, "Three squares in a row",
    r"On a square grid, \(O\) is the point \((0,0)\), \(A\) is \((2,1)\) and \(C\) is \((1,3)\).",
    [part("a", r"Find the size of \(\angle AOC\), in degrees.", 2, "4.2", num("45"),
          [r"Find \(OA^2\), \(AC^2\) and \(OC^2\).",
           r"Is triangle \(OAC\) right-angled? Is it isosceles?"],
          [("M", 1, r"\(OA^2=5\), \(AC^2=1+4=5\), \(OC^2=10\). Since \(OA^2+AC^2=OC^2\), \(\angle OAC=90^\circ\)."),
           ("A", 1, r"\(OA=AC\), so the triangle is isosceles and \(\angle AOC=45^\circ\).")], "90"),
     part("b", r"Three identical squares are placed side by side in a row to make a rectangle. The bottom-left corner of the rectangle is \(O\) and its top-left corner is \(T\). Along the bottom edge, \(Q\) is the point where the second and third squares meet, and \(R\) is the bottom-right corner of the rectangle. Find \(\angle TQO+\angle TRO\), in degrees.", 3, "4.2", num("45"),
          [r"Take each square to have side 1. What are \(\tan\angle TQO\) and \(\tan\angle TRO\)?",
           r"Place two angles with tangents \(\frac{1}{2}\) and \(\frac{1}{3}\) next to each other at one grid point, as in part (a)."],
          [("M", 1, r"With squares of side 1: \(\tan\angle TQO=\frac{1}{2}\) and \(\tan\angle TRO=\frac{1}{3}\)."),
           ("M", 1, r"On the grid of part (a), \(OA\) (2 across, 1 up) makes an angle with \(\tan=\frac{1}{2}\) with the \(x\)-axis, and \(OC\) (1 across, 3 up) makes an angle with \(\tan=\frac{1}{3}\) with the \(y\)-axis."),
           ("A", 1, r"These two angles and \(\angle AOC=45^\circ\) fill the right angle between the axes, so \(\angle TQO+\angle TRO=90^\circ-45^\circ=45^\circ\).")], "60")],
    ["45", "45"]))

# ------------------------------------------------------------------ g4-l4-761 (d4): a median half the side
# right angle at A: A(0,0), B(6,0), C(0,8), M(3,4)
assert d2((0, 0), (6, 0)) + d2((0, 0), (0, 8)) == d2((6, 0), (0, 8))
am761 = sqrt_exact(d2((0, 0), (3, 4)))
x = one(F(n, 13) for n in range(0, 13 * 13) if F(n, 13) ** 2 - (F(n, 13) - F(13, 2)) ** 2 == 25 - F(169, 4))
y2 = 25 - x * x
area761 = F(13, 2) * sqrt_exact(y2)
assert (am761, area761) == (5, 30)
REWRITES.append(("g4-l4-761", 4, "A line to the midpoint",
    "",
    [part("a", r"Triangle \(ABC\) has \(AB=6\) cm, \(AC=8\) cm and \(BC=10\) cm. \(M\) is the midpoint of \(BC\). Find the length of \(AM\), in cm.", 2, "4.2", num(fs(am761)),
          [r"Is triangle \(ABC\) right-angled? Where is the right angle?",
           r"Put \(A\) at the corner of a rectangle with sides \(AB\) and \(AC\). Where is \(M\)?"],
          [("M", 1, r"\(6^2+8^2=100=10^2\), so \(\angle BAC=90^\circ\). Completing the rectangle \(ABDC\), \(M\) is the midpoint of its diagonal \(BC\), which is also the midpoint of the other diagonal \(AD\)."),
           ("A", 1, r"The diagonals are equal, so \(AM=\frac{1}{2}AD=\frac{1}{2}BC=5\)")], "7"),
     part("b", r"Triangle \(PQR\) has \(QR=13\) cm and \(PQ=5\) cm. \(N\) is the midpoint of \(QR\), and \(PN=6.5\) cm. Find the area of triangle \(PQR\), in cm².", 3, "4.2", num(fs(area761)),
          [r"\(NP=NQ=NR\). Look at the two isosceles triangles \(NPQ\) and \(NPR\).",
           r"Use the base angles to show \(\angle QPR=90^\circ\)."],
          [("M", 1, r"\(NP=NQ\) and \(NP=NR\), so \(\angle NPQ=\angle Q\) and \(\angle NPR=\angle R\). Then \(\angle QPR=\angle Q+\angle R=\frac{180^\circ}{2}=90^\circ\)."),
           ("M", 1, r"$$PR=\sqrt{13^2-5^2}=12$$"),
           ("A", 1, r"$$\frac{1}{2}\times5\times12=30$$")], "65/2")],
    [am761, area761]))

# ------------------------------------------------------------------ g4-l4-763 (d4): a tower and its reflection
sol763 = one((d, h) for d in range(1, 200) for h in range(13, 200)
             if F(h - 12, d) == F(1, 4) and F(h + 12, d) == F(3, 4))
d763, h763 = sol763
tan763 = F(h763 + 18, d763)
assert (d763, h763, tan763) == (48, 24, F(7, 8))
REWRITES.append(("g4-l4-763", 3, "A tower reflected in a lake",
    r"A tower stands at the edge of a calm lake, across the water from a building. Mei looks out of a window 12 m above the water. The angle of elevation of the top of the tower is \(\alpha\), where \(\tan\alpha=\frac{1}{4}\). She also sees the reflection of the top of the tower in the water; its angle of depression is \(\beta\), where \(\tan\beta=\frac{3}{4}\). The reflection of a point appears as far below the water surface as the point is above it.",
    [part("a", r"Find the horizontal distance from the window to the tower, in m.", 2, "4.3", num(str(d763)),
          [r"Let the distance be \(d\) and the height of the tower \(h\). How far above the window is the top, and how far below the window is the reflection?",
           r"\(h-12=\frac{d}{4}\) and \(h+12=\frac{3d}{4}\). Subtract."],
          [("M", 1, r"The top is \(h-12\) above the window, and its reflection is \(h+12\) below it: \(h-12=\frac{d}{4}\), \(h+12=\frac{3d}{4}\)."),
           ("A", 1, r"Subtracting: \(24=\frac{d}{2}\), so \(d=48\)")], "24"),
     part("b", r"Mei goes to a window in the same building 18 m above the water. Find the tangent of the angle of depression of the reflection of the top of the tower from there. Give your answer as a fraction in its simplest form.", 3, "4.3",
          frac(fs(tan763), fs(tan763)),
          [r"Find the height of the tower first.", r"The reflection of the top is 24 m below the water, so \(24+18\) m below the new window."],
          [("M", 1, r"$$h=12+\frac{48}{4}=24$$"),
           ("M", 1, r"From 18 m up, the reflection is \(24+18=42\) m below the window and 48 m away."),
           ("A", 1, r"$$\frac{42}{48}=\frac{7}{8}$$")], "3/4")],
    [d763, fs(tan763)]))

# ------------------------------------------------------------------ g4-l4-764 (d4): a path across a slope
rise764 = one(r for r in range(1, 15) if F(r, 15) == F(4, 5))    # tan 4/3 means sin 4/5 on a 15 m run
run764 = sqrt_exact(15 ** 2 - rise764 ** 2)
flat764 = sqrt_exact(12 ** 2 + run764 ** 2)
tan764 = F(rise764, flat764)
assert (rise764, run764, flat764, tan764) == (12, 9, 15, F(4, 5))
REWRITES.append(("g4-l4-764", 4, "A path across a slope",
    r"A rectangular slope \(ABCD\) is part of a hillside. Its bottom edge \(AB\) is horizontal and 12 m long. The edge \(AD\) runs straight up the slope at right angles to \(AB\), is 15 m long, and makes an angle \(\theta\) with the horizontal, where \(\tan\theta=\frac{4}{3}\). A straight path goes across the slope from \(A\) to \(C\).",
    [part("a", r"Find the height of \(D\) above the level of \(AB\), in m.", 2, "4.3", num(str(rise764)),
          [r"If \(\tan\theta=\frac{4}{3}\), the sides of a right-angled triangle with angle \(\theta\) are in the ratio \(3:4:5\).",
           r"So \(\sin\theta=\frac{4}{5}\)."],
          [("M", 1, r"\(\tan\theta=\frac{4}{3}\) gives \(\sin\theta=\frac{4}{5}\)."),
           ("A", 1, r"$$15\times\frac{4}{5}=12$$")], "9"),
     part("b", r"Find the horizontal distance between \(A\) and \(C\), measured on a map, in m.", 2, "4.1", num(str(flat764)),
          [r"On a map, \(AB\) keeps its length 12 m. What does \(AD\) become?",
           r"Seen from above, \(AD\) covers \(15\times\frac{3}{5}=9\) m, at right angles to \(AB\)."],
          [("M", 1, r"Seen from above, \(AD\) covers 9 m at right angles to \(AB\), so \(C\) is 12 m along and 9 m across from \(A\)."),
           ("A", 1, r"$$\sqrt{12^2+9^2}=15$$")], "12"),
     part("c", r"The path \(AC\) makes an angle \(\phi\) with the horizontal. Find \(\tan\phi\) as a fraction in its simplest form.", 1, "4.3",
          frac(fs(tan764), fs(tan764)),
          [r"\(C\) is as high as \(D\).", r"Rise over horizontal distance."],
          [("A", 1, r"\(C\) is 12 m higher than \(A\): \(\tan\phi=\frac{12}{15}=\frac{4}{5}\)")], "4/3")],
    [rise764, flat764, fs(tan764)]))

# ------------------------------------------------------------------ g4-l4-765 (d4): perpendicular diagonals
h765 = one(h for h in range(1, 50) if (10 * -10) + h * h == 0)   # A(0,0) B(14,0) D(4,h) C(10,h): AC.BD = 0
assert h765 == 10
tan765 = F(h765, 4)
ac765 = d2((0, 0), (10, h765))
assert (tan765, ac765) == (F(5, 2), 200)
REWRITES.append(("g4-l4-765", 4, "A trapezium with perpendicular diagonals",
    r"\(ABCD\) is a trapezium with \(AB\) parallel to \(DC\), \(AB=14\) cm, \(DC=6\) cm and \(AD=BC\). Its diagonals \(AC\) and \(BD\) are perpendicular.",
    [part("a", r"Find \(\tan\angle DAB\) as a fraction in its simplest form.", 2, "4.3", frac(fs(tan765), fs(tan765)),
          [r"Let the diagonals meet at \(O\). By symmetry, what kind of triangles are \(AOB\) and \(DOC\)?",
           r"They are right-angled and isosceles, so the height of each from \(O\) is half its base."],
          [("M", 1, r"Triangles \(AOB\) and \(DOC\) are isosceles with a right angle at \(O\), so their heights from \(O\) are 7 cm and 3 cm: the trapezium is 10 cm high."),
           ("A", 1, r"\(D\) is \(\frac{14-6}{2}=4\) cm along from \(A\): \(\tan\angle DAB=\frac{10}{4}=\frac{5}{2}\)")], "3/2"),
     part("b", r"Find \(AC^2\).", 3, "4.1", num(str(ac765)),
          [r"Drop a perpendicular from \(C\) to \(AB\).", r"\(C\) is \(4+6=10\) cm along from \(A\) and 10 cm up."],
          [("M", 1, r"The height is 10 cm (part (a))."),
           ("M", 1, r"The foot of the perpendicular from \(C\) is \(14-4=10\) cm from \(A\)."),
           ("A", 1, r"$$AC^2=10^2+10^2=200$$")], "116")],
    [fs(tan765), ac765]))

# ------------------------------------------------------------------ g4-l5-766 (d4): whole-number points on a circle
def lattice(r2):
    m = isqrt(r2)
    return sum(1 for x in range(-m, m + 1) for y in range(-m, m + 1) if x * x + y * y == r2)


c10, c25, c125 = lattice(100), lattice(625), lattice(125)
assert (c10, c25, c125) == (12, 20, 16)
REWRITES.append(("g4-l5-766", 4, "Whole-number points at a fixed distance",
    r"A point is called a grid point if both of its coordinates are whole numbers (positive, negative or zero). \(O\) is the origin \((0,0)\).",
    [part("a", r"How many grid points are exactly 10 units from \(O\)?", 2, "4.1", num(str(c10)),
          [r"A grid point \((x,y)\) is 10 units from \(O\) when \(x^2+y^2=100\).",
           r"Find all ways to write 100 as a sum of two squares, then count signs and orders."],
          [("M", 1, r"\(100=0^2+10^2=6^2+8^2\)."),
           ("A", 1, r"\((\pm10,0),(0,\pm10)\): 4 points; \((\pm6,\pm8),(\pm8,\pm6)\): 8 points. Total 12.")], "8"),
     part("b", r"How many grid points are exactly 25 units from \(O\)?", 2, "4.1", num(str(c25)),
          [r"Solve \(x^2+y^2=625\) in whole numbers.",
           r"Besides scaling 3, 4, 5, look for another right-angled triangle with hypotenuse 25."],
          [("M", 1, r"\(625=0^2+25^2=7^2+24^2=15^2+20^2\)."),
           ("A", 1, r"\(4+8+8=20\)")], "12"),
     part("c", r"How many grid points \(P\) have \(OP^2=125\)?", 3, "4.1", num(str(c125)),
          [r"Try \(x=0,1,2,\ldots,11\) and see when \(125-x^2\) is a perfect square.",
           r"Each pair of different positive numbers gives 8 points."],
          [("M", 1, r"\(125-x^2\) is a square for \(x=2\) (121), \(x=5\) (100), \(x=10\) (25) and \(x=11\) (4); 125 is not a square, so no point has a zero coordinate."),
           ("M", 1, r"So \(125=2^2+11^2=5^2+10^2\)."),
           ("A", 1, r"Each pair gives 8 points: \(2\times8=16\)")], "8")],
    [c10, c25, c125]))

# ------------------------------------------------------------------ g4-l5-767 (d4): a point inside a rectangle
import math
px, py = 1.0, math.sqrt(3)
w, h = px + math.sqrt(22), py + math.sqrt(99)
dist = [math.hypot(px, py), math.hypot(w - px, py), math.hypot(w - px, h - py), math.hypot(px, h - py)]
assert all(abs(a - b) < 1e-9 for a, b in zip(dist, [2, 5, 11, 10])) and 0 < px < w and 0 < py < h
pd767 = one(d for d in range(1, 30) if 2 ** 2 + 11 ** 2 == 5 ** 2 + d * d)
qh767 = 6 ** 2 + 9 ** 2 - 7 ** 2
rz767 = 4 ** 2 + 9 ** 2 - 8 ** 2
assert (pd767, qh767, rz767) == (10, 68, 33)
REWRITES.append(("g4-l5-767", 4, "A point and the corners of a rectangle",
    r"\(ABCD\) is a rectangle, with the corners in order. A point \(P\) inside it has \(PA=2\) cm, \(PB=5\) cm and \(PC=11\) cm.",
    [part("a", r"Find \(PD\), in cm.", 4, "4.1", num(str(pd767)),
          [r"Draw lines through \(P\) parallel to the sides. Each of \(PA\), \(PB\), \(PC\), \(PD\) is the hypotenuse of a right-angled triangle.",
           r"Call the distances from \(P\) to the four sides \(p,q,r,s\). Compare \(PA^2+PC^2\) with \(PB^2+PD^2\)."],
          [("M", 1, r"Let \(P\) be \(p\) from \(AD\), \(q\) from \(BC\), \(r\) from \(AB\) and \(s\) from \(DC\)."),
           ("M", 1, r"\(PA^2=p^2+r^2\), \(PC^2=q^2+s^2\), \(PB^2=q^2+r^2\), \(PD^2=p^2+s^2\)."),
           ("M", 1, r"So \(PA^2+PC^2=PB^2+PD^2\): \(4+121=25+PD^2\)."),
           ("A", 1, r"\(PD^2=100\), \(PD=10\)")], "8"),
     part("b", r"A point \(Q\) inside another rectangle \(EFGH\), with the corners in order, has \(QE=6\) cm, \(QF=7\) cm and \(QG=9\) cm. Find \(QH^2\).", 1, "4.1", num(str(qh767)),
          [r"Use the result of part (a).", r"\(QE^2+QG^2=QF^2+QH^2\)."],
          [("A", 1, r"$$36+81-49=68$$")], "32"),
     part("c", r"A point \(R\) lies outside a rectangle \(WXYZ\), with the corners in order, and \(RW=4\) cm, \(RX=8\) cm and \(RY=9\) cm. Find \(RZ^2\).", 2, "4.1", num(str(rz767)),
          [r"Do the right-angled triangles of part (a) still work when the point is outside?",
           r"The lines through \(R\) parallel to the sides still give \(RW^2+RY^2=RX^2+RZ^2\)."],
          [("M", 1, r"The distances from \(R\) to the lines of the sides still give \(RW^2+RY^2=RX^2+RZ^2\)."),
           ("A", 1, r"$$16+81-64=33$$")], "145")],
    [pd767, qh767, rz767]))

# ------------------------------------------------------------------ g4-l5-768 (d4): two medians of a right-angled triangle
legs = one((a, b) for a in range(1, 50) for b in range(1, 50)
           if 4 * b * b + a * a == 4 * 73 and 4 * a * a + b * b == 4 * 52)   # AM^2 = b^2 + (a/2)^2
a768, b768 = legs
c768 = sqrt_exact(a768 ** 2 + b768 ** 2)
assert (a768, b768, c768) == (6, 8, 10)
REWRITES.append(("g4-l5-768", 3, "Two medians of a right-angled triangle",
    r"Triangle \(ABC\) has a right angle at \(C\). \(M\) is the midpoint of \(BC\) and \(N\) is the midpoint of \(AC\). \(AM=\sqrt{73}\) cm and \(BN=2\sqrt{13}\) cm.",
    [part("a", r"Find the length of \(AB\), in cm.", 4, "4.1", num(str(c768)),
          [r"Let \(BC=a\) and \(AC=b\). Write \(AM^2\) and \(BN^2\) using Pythagoras' theorem.",
           r"You need \(a^2+b^2\), not \(a\) and \(b\). Add the two equations."],
          [("M", 1, r"$$AM^2=b^2+\frac{a^2}{4}=73$$"),
           ("M", 1, r"$$BN^2=a^2+\frac{b^2}{4}=52$$"),
           ("M", 1, r"Adding: \(\frac{5}{4}(a^2+b^2)=125\), so \(a^2+b^2=100\)."),
           ("A", 1, r"$$AB=10$$")], "125"),
     part("b", r"Find the length of \(BC\), in cm.", 1, "4.1", num(str(a768)),
          [r"Subtract one equation from \(a^2+b^2=100\).", r"\(b^2+\frac{a^2}{4}=73\)."],
          [("A", 1, r"\(100-73=\frac{3a^2}{4}\), so \(a^2=36\), \(BC=6\)")], "8"),
     part("c", r"Find the length of \(AC\), in cm.", 1, "4.1", num(str(b768)),
          [r"Use \(a^2+b^2=100\).", r"\(b^2=100-36\)."],
          [("A", 1, r"\(b^2=64\), \(AC=8\)")], "6"),
     part("d", r"Find \(\tan\angle ABC\) as a fraction in its simplest form.", 1, "4.3", frac("4/3", "4/3"),
          [r"Opposite over adjacent, from \(B\).", r"\(\frac{AC}{BC}\)."],
          [("A", 1, r"$$\frac{8}{6}=\frac{4}{3}$$")], "3/4")],
    [c768, a768, b768, "4/3"]))

# ------------------------------------------------------------------ g4-l5-770 (d4): two possible triangles
# AB = 20 with tan B = 3/4: the height from A is 12 and BD = 16; AC = 13 gives DC = 5.
cands = sorted(bc for bc in range(1, 60)
               for cx in [F(bc)] if d2((F(16), F(12)), (cx, 0)) == 169)
obtuse770 = one(bc for bc in cands if bc < 16)              # C between B and D: angle C is obtuse
assert cands == [11, 21] and obtuse770 == 11
REWRITES.append(("g4-l5-770", 4, "Two possible triangles",
    r"In triangle \(ABC\), \(AB=20\) cm, \(AC=13\) cm and \(\tan\angle ABC=\frac{3}{4}\).",
    [part("a", r"The angle \(ACB\) is obtuse. Find the length of \(BC\), in cm.", 4, "4.3", num(str(obtuse770)),
          [r"Drop the perpendicular \(AD\) from \(A\) to the line \(BC\). Find \(AD\) and \(BD\).",
           r"Then find \(DC\). On which side of \(D\) is \(C\) if \(\angle ACB\) is obtuse?"],
          [("M", 1, r"\(\tan B=\frac{3}{4}\), so \(AD:BD:AB=3:4:5\): \(AD=12\), \(BD=16\)."),
           ("M", 1, r"$$DC=\sqrt{13^2-12^2}=5$$"),
           ("M", 1, r"If \(C\) were beyond \(D\), \(\angle ACB\) would be acute. So \(C\) is between \(B\) and \(D\)."),
           ("A", 1, r"$$BC=16-5=11$$")], "21"),
     part("b", r"Find the area of triangle \(ABC\), in cm².", 1, "4.3", num("66"),
          [r"Base \(BC\), height \(AD\).", r"\(\frac{1}{2}\times11\times12\)"],
          [("A", 1, r"$$\frac{1}{2}\times11\times12=66$$")], "126"),
     part("c", r"A second triangle \(ABC'\) has \(AB=20\) cm, \(AC'=13\) cm and \(\tan\angle ABC'=\frac{3}{4}\), but \(\angle AC'B\) is acute. Find its area, in cm².", 2, "4.3", num("126"),
          [r"\(C'\) is on the other side of \(D\).", r"\(BC'=16+5\)."],
          [("M", 1, r"$$BC'=16+5=21$$"),
           ("A", 1, r"$$\frac{1}{2}\times21\times12=126$$")], "66")],
    [obtuse770, 66, F(21 * 12, 2)]))

# ------------------------------------------------------------------ g4-l5-771 (d4): an angle at a midpoint
A, B, C, D = (0, 0), (8, 0), (8, 12), (0, 12)               # AB = 8, BC = 12, M the midpoint of BC
M = (8, 6)
am771 = sqrt_exact(d2(A, M))
sinB771 = F(8) / am771                                      # sin AMB = AB / AM
MA, MD = (A[0] - M[0], A[1] - M[1]), (D[0] - M[0], D[1] - M[1])
dot, cross = MA[0] * MD[0] + MA[1] * MD[1], abs(MA[0] * MD[1] - MA[1] * MD[0])
assert dot > 0                                              # angle AMD is acute
cos771 = F(dot) / (am771 * sqrt_exact(d2(D, M)))            # exact, independent of the method below
area_amd = F(12 * 8, 2)
assert area_amd == F(cross, 2)
dh = 2 * area_amd / am771                                   # perpendicular from D to AM
sin771 = dh / sqrt_exact(d2(D, M))
mh = sqrt_exact(d2(D, M) - dh * dh)
assert 0 < mh < am771 and F(dot) / am771 == mh              # foot H lies on the segment MA
tan771 = dh / mh
assert sin771 ** 2 + cos771 ** 2 == 1 and tan771 == sin771 / cos771
assert (am771, sinB771, cos771, sin771, tan771) == (10, F(4, 5), F(7, 25), F(24, 25), F(24, 7))
REWRITES.append(("g4-l5-771", 4, "An angle at a midpoint",
    r"\(ABCD\) is a rectangle, with the corners in order, \(AB=8\) cm and \(BC=12\) cm. \(M\) is the midpoint of \(BC\).",
    [part("a", r"Find the length of \(AM\), in cm.", 2, "4.1", num(str(am771)),
          [r"Triangle \(ABM\) has a right angle at \(B\).", r"\(BM=6\)."],
          [("M", 1, r"$$AM^2=8^2+6^2=100$$"),
           ("A", 1, r"$$AM=10$$")], "8"),
     part("b", r"Find \(\sin\angle AMB\) as a fraction in its simplest form.", 1, "4.3", frac("4/5", "4/5"),
          [r"Opposite over hypotenuse in triangle \(ABM\).", r"\(\frac{AB}{AM}\)."],
          [("A", 1, r"$$\frac{8}{10}=\frac{4}{5}$$")], "3/5"),
     part("c", r"Find \(\sin\angle AMD\) as a fraction in its simplest form.", 2, "4.3", frac(fs(sin771), fs(sin771)),
          [r"Triangle \(AMD\) has no right angle. Make one: drop the perpendicular \(DH\) from \(D\) to the line \(AM\).",
           r"Find \(DH\) from the area of triangle \(AMD\), which is half the rectangle."],
          [("M", 1, r"Area of \(AMD=\frac{1}{2}\times12\times8=48\), so \(\frac{1}{2}\times AM\times DH=48\) and \(DH=9.6\)."),
           ("A", 1, r"\(DM=10\), so \(\sin\angle AMD=\frac{9.6}{10}=\frac{24}{25}\)")], "4/5"),
     part("d", r"Find \(\tan\angle AMD\) as a fraction in its simplest form.", 2, "4.3", frac(fs(tan771), fs(tan771)),
          [r"Use the right-angled triangle \(DHM\) from part (c).", r"\(MH^2=DM^2-DH^2\)."],
          [("M", 1, r"\(MH=\sqrt{10^2-9.6^2}=\sqrt{7.84}=2.8\), less than \(AM=10\), so \(H\) lies between \(M\) and \(A\)."),
           ("A", 1, r"$$\tan\angle AMD=\frac{9.6}{2.8}=\frac{24}{7}$$")], "7/24")],
    [am771, fs(sinB771), fs(sin771), fs(tan771)]))

# ------------------------------------------------------------------ g4-l5-772 (d4): a ladder that swaps
def slide(L):
    # foot 3k from the wall, top 4k up (cos = 3/5); slides out by s and down by s
    k = F(L, 5)
    return one(F(n, 100) for n in range(1, 1000) if (3 * k + F(n, 100)) ** 2 + (4 * k - F(n, 100)) ** 2 == L * L)


s772 = slide(5)
assert s772 == 1
L2 = one(F(n, 10) for n in range(1, 500) if slide(F(n, 10)) == F(3, 2))
assert L2 == F(15, 2)
REWRITES.append(("g4-l5-772", 3, "A ladder that slides",
    r"A ladder 5 m long leans against a vertical wall, with its foot on level ground. The angle \(\theta\) between the ladder and the ground has \(\cos\theta=\frac{3}{5}\). The foot of the ladder then slides away from the wall, and the top slides down the wall by exactly the same distance as the foot moves.",
    [part("a", r"Find how high up the wall the top of the ladder is at first, in m.", 2, "4.3", num("4"),
          [r"Find the distance of the foot from the wall first.", r"\(5\cos\theta=3\)."],
          [("M", 1, r"The foot is \(5\times\frac{3}{5}=3\) m from the wall."),
           ("A", 1, r"$$\sqrt{5^2-3^2}=4$$")], "3"),
     part("b", r"Find the distance that the foot of the ladder slides, in m.", 2, "4.1", num(fs(s772)),
          [r"Let the distance be \(s\). Write Pythagoras' theorem for the new position.",
           r"\((3+s)^2+(4-s)^2=25\)"],
          [("M", 1, r"$$9+6s+s^2+16-8s+s^2=25\;\Rightarrow\;2s^2-2s=0$$"),
           ("A", 1, r"\(s\ne0\), so \(s=1\)")], "2"),
     part("c", r"Find the new value of \(\tan\theta\). Give your answer as a fraction.", 1, "4.3", frac("3/4", "3/4"),
          [r"The foot is now 4 m out and the top 3 m up.", r"Opposite over adjacent."],
          [("A", 1, r"$$\frac{3}{4}$$")], "4/3"),
     part("d", r"A longer ladder leans at the same first angle, with \(\cos\theta=\frac{3}{5}\). Its foot slides out, and its top slides down, by the same distance as each other, 1.5 m. Find the length of this ladder, in m. Give your answer as a fraction.", 2, "4.3", frac(fs(L2), fs(L2)),
          [r"From parts (a) to (c): sliding out and down by the same amount swaps the two distances.",
           r"With length \(5k\), the foot starts \(3k\) out and the top \(4k\) up; the slide is \(4k-3k\)."],
          [("M", 1, r"Sliding the same distance swaps the foot distance and the height (as in parts (b) and (c)), so the slide is \(4k-3k=k\) for a ladder of length \(5k\)."),
           ("A", 1, r"\(k=1.5\), so the length is \(5\times1.5=\frac{15}{2}\)")], "6")],
    ["4", fs(s772), "3/4", fs(L2)]))


if __name__ == "__main__":
    stage3_assets.install(ASSETS, keep_wrong={"g4-l5-508": "25/4"})
    code = run("g4", REWRITES, TOPICS_OVERRIDE, sys.argv)
    if not code and "--verify" not in sys.argv:
        for key in ("g4-l5-505", "g4-l5-754"):
            stage3_assets.mark_text_only(
                BANK / "secondary_2/g4/v1", key,
                "Rewritten on 20 Dec 2026 (stage 3): every value needed is stated in the text, so "
                "it is delivered without a figure.")
    sys.exit(code)
