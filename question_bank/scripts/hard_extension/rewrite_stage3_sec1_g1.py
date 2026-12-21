"""Stage 3 round 3: rewrite overrated Sec 1 G1 (angles, triangles and polygons) hard questions (20 December 2026).

Each question keeps its stable key, topic, part outcomes, number of parts and total marks.
Every answer is recomputed below by brute force, coordinates or exact arithmetic,
independently of the written solutions. The write, metadata, packet and repin steps are
shared with rewrite_stage3_sec1_n1.py. None of these questions has a figure.

    python rewrite_stage3_sec1_g1.py            # write, update metadata, packets, verify
    python rewrite_stage3_sec1_g1.py --verify   # verify only
"""
from __future__ import annotations

import math
import sys
from fractions import Fraction as F
from itertools import combinations

import rewrite_stage3_sec1_n1 as base
from lib import frac, num, part
from rewrite_stage3_sec1_n1 import run, solve

base.NOTE = ("Rewritten on 20 Dec 2026 (stage 3, round 3) to be a genuine hard question; "
             "needs re-approval before publishing.")

REWRITES = {}
# Honest labels: one key idea each is d4; two linked ideas or a real search is d5.
DIFFICULTY = {k: 4 for k in ("g1-l5-008", "g1-l5-711", "g1-l5-713", "g1-l5-716", "g1-l5-717")}
DEG = "°"


def ang(u, v):
    """Angle in degrees between vectors u and v."""
    dot = u[0] * v[0] + u[1] * v[1]
    return math.degrees(math.acos(max(-1.0, min(1.0, dot / (math.hypot(*u) * math.hypot(*v))))))


def vec(p, q):
    return (q[0] - p[0], q[1] - p[1])


def at(p, q, r):
    """Angle PQR in degrees."""
    return ang(vec(q, p), vec(q, r))


def meet(p1, d1, p2, d2):
    """Intersection of lines p1 + s d1 and p2 + t d2, returned with s and t."""
    det = d1[0] * (-d2[1]) - d1[1] * (-d2[0])
    if abs(det) < 1e-12:
        return None, -1.0, -1.0
    rx, ry = p2[0] - p1[0], p2[1] - p1[1]
    s = (rx * (-d2[1]) - ry * (-d2[0])) / det
    t = (d1[0] * ry - d1[1] * rx) / det
    return (p1[0] + s * d1[0], p1[1] + s * d1[1]), s, t


def unit(deg):
    return (math.cos(math.radians(deg)), math.sin(math.radians(deg)))


def close(x, y):
    return abs(x - y) < 1e-6


# ------------------------------------------------- 1.3, d4: which sides are parallel decides the pairs
trap = []
for c in range(1, 180):
    for d in range(1, 180):
        a, b = 3 * c, 2 * d
        if not (0 < a < 180 and 0 < b < 180 and a + b + c + d == 360):
            continue
        ab_dc = a + d == 180 and b + c == 180   # AB parallel to DC
        ad_bc = a + b == 180 and c + d == 180   # AD parallel to BC
        if ab_dc != ad_bc:  # exactly one pair parallel
            trap.append((a, b, c, d))
assert len(trap) == 1
REWRITES["g1-l4-017"] = (
    "Which sides are parallel?",
    "",
    [part(None, r"\(ABCD\) is a trapezium: exactly one pair of its opposite sides is parallel, but you are not told which pair. \(\angle DAB\) is 3 times \(\angle BCD\), and \(\angle ABC\) is 2 times \(\angle CDA\). Find the largest angle of the trapezium, in degrees.", 4, "1.3", num(str(max(trap[0])), u=DEG),
          [r"Between two parallel sides, the two angles on the same side of a transversal add up to \(180^\circ\). Which pairs of angles add to \(180^\circ\) if \(AB\parallel DC\)? Which if \(AD\parallel BC\)?",
           r"Write \(\angle C=c\) and \(\angle D=d\), so \(\angle A=3c\) and \(\angle B=2d\). Try each case and check whether the angles make sense."],
          [("M", 1, r"If \(AD\parallel BC\): \(\angle C+\angle D=180^\circ\) and \(\angle A+\angle B=180^\circ\), so \(3c+2d=180=c+d\), giving \(2c+d=0\): impossible. So \(AB\parallel DC\)."),
           ("M", 1, r"Then \(\angle A+\angle D=180^\circ\) and \(\angle B+\angle C=180^\circ\): \(3c+d=180\) and \(2d+c=180\)."),
           ("M", 1, r"From the second, \(c=180-2d\); so \(540-6d+d=180\), \(d=72\) and \(c=36\)."),
           ("A", 1, r"The angles are \(108^\circ,144^\circ,36^\circ,72^\circ\); the largest is \(\angle ABC=144^\circ\).")], "108")],
    [max(trap[0])])

# ------------------------------------------------- 1.2, d4: eight different angles at a point
best019 = next(m for m in range(45, 361) if sum(range(m - 7, m + 1)) >= 360)
assert sum([49, 48, 47, 46, 45, 44, 43, 38]) == 360
REWRITES["g1-l4-019"] = (
    "Eight different angles",
    "",
    [part(None, r"Eight angles fit together exactly around a point. Each of them is a whole number of degrees, and no two of them are equal. Find the smallest possible size of the largest of the eight angles, in degrees.", 4, "1.2", num(str(best019), u=DEG),
          [r"The eight angles add up to \(360^\circ\). If the largest angle is \(L^\circ\), how big can the other seven be at most?",
           r"With the largest angle \(L\), the eight angles add up to at most \(L+(L-1)+\dots+(L-7)\)."],
          [("M", 1, r"If the largest angle is \(L^\circ\), the angles are different whole numbers, so their total is at most \(L+(L-1)+\dots+(L-7)=8L-28\)."),
           ("M", 1, r"The total is 360, so \(8L-28\ge360\), \(L\ge48.5\)."),
           ("M", 1, r"\(L=49\) works: \(49+48+47+46+45+44+43+38=360\)."),
           ("A", 1, r"Smallest possible largest angle \(=49^\circ\).")], "45")],
    [best019])


# ------------------------------------------------- 1.3, d4: two mirrors, the ray ends parallel to the first
def mirrors(theta, hit=24, towards_o=True):
    """Final directions (degrees) after a ray reflects off M1 (the positive x-axis) and then M2.

    With ``towards_o`` the ray, after its first reflection, heads back towards the side of O
    (as the question states); without it, both directions are allowed and no other check is made."""
    out = []
    p = (1.0, 0.0)
    for first in ((180 - hit,) if towards_o else (hit, 180 - hit)):
        _, s, t = meet(p, unit(first), (0.0, 0.0), unit(theta))
        if s <= 1e-9 or t <= 1e-9:  # it must go on to strike M2
            continue
        out.append((2 * theta - first) % 360)
    return out


def parallel_to_m1(towards_o):
    return [th / 2 for th in range(2, 360)
            if any(close(d % 180, 0) or close(d % 180, 180) for d in mirrors(th / 2, towards_o=towards_o))]


assert parallel_to_m1(False) == [12.0, 78.0]  # the audit's point: without the direction stated, 12 also works
theta020 = parallel_to_m1(True)
assert theta020 == [78.0], theta020
REWRITES["g1-l4-020"] = (
    "Two mirrors",
    "",
    [part(None, r"Two flat mirrors meet along a line at \(O\), with an angle of \(\theta^\circ\) between them. A ray of light, travelling in the space between the mirrors, strikes the first mirror at an angle of \(24^\circ\) to the mirror. After reflecting, it travels back towards \(O\) (getting closer to \(O\)), strikes the second mirror and reflects again. At each reflection the ray makes equal angles with the mirror before and after it. After the second reflection the ray travels parallel to the first mirror. Find \(\theta\).", 4, "1.3", num("78", u=DEG),
          [r"Draw the triangle formed by \(O\) and the two points where the ray strikes the mirrors. What is its angle at the first mirror?",
           r"The final ray is parallel to the first mirror, so it makes the same angle with the second mirror as the first mirror does."],
          [("M", 1, r"Let the ray strike the first mirror at \(P\) and the second at \(Q\). After reflecting, it leaves \(P\) at \(24^\circ\) to the mirror, so in triangle \(OPQ\), \(\angle OPQ=24^\circ\) and \(\angle OQP=180^\circ-\theta-24^\circ\)."),
           ("M", 1, r"The ray leaves \(Q\) at the same angle to the second mirror: \(156^\circ-\theta\)."),
           ("M", 1, r"It leaves parallel to \(OP\), so by corresponding angles it makes an angle \(\theta\) with the second mirror: \(156-\theta=\theta\)."),
           ("A", 1, r"\(\theta=78\)")], "66")],
    ["78"])

# ------------------------------------------------- 1.4, d4: angles with one five times another
tri021 = [(a, 180 - 6 * a, 5 * a) for a in range(1, 180) if a < 180 - 6 * a < 5 * a]
REWRITES["g1-l4-021"] = (
    "One angle five times another",
    "",
    [part(None, r"The angles of a triangle are \(A^\circ\), \(B^\circ\) and \(C^\circ\), where \(A\), \(B\) and \(C\) are whole numbers and \(A<B<C\). The largest angle is 5 times the smallest: \(C=5A\). How many different triangles' angles are possible?", 4, "1.4", num(str(len(tri021))),
          [r"Write \(B\) in terms of \(A\) using the angle sum.",
           r"Now use \(A<B\) and \(B<C\) to find the smallest and largest possible values of \(A\)."],
          [("M", 1, r"\(A+B+5A=180\), so \(B=180-6A\)."),
           ("M", 1, r"\(A<B\): \(7A<180\), so \(A\le25\)."),
           ("M", 1, r"\(B<C\): \(180-6A<5A\), so \(11A>180\) and \(A\ge17\)."),
           ("A", 1, r"\(A=17,18,\dots,25\): 9 possibilities.")], "25")],
    [len(tri021)])

# ------------------------------------------------- 1.4, d4: the tips of a five-pointed star
penta = [(0.0, 0.0), (5.0, -0.5), (7.0, 3.0), (3.5, 6.0), (-1.0, 3.5)]  # an irregular convex pentagon ABCDE
A, B, C, D, E = penta
tips = [at(C, A, D), at(D, B, E), at(E, C, A), at(A, D, B), at(B, E, C)]
assert close(sum(tips), 180)
interior = [at(E, A, B), at(A, B, C), at(B, C, D), at(C, D, E), at(D, E, A)]
assert close(sum(interior) - sum(tips), 360)
X, s1, t1 = meet(C, vec(C, E), A, vec(A, D))
Y, s2, t2 = meet(C, vec(C, E), B, vec(B, D))
assert 0 < s2 < s1 < 1 and 0 < t1 < 1 and 0 < t2 < 1  # along CE: C, Y, X, E
x703 = solve(lambda x: 5 * x + 60 == 180, range(1, 60))
REWRITES["g1-l4-703"] = (
    "The points of a star",
    r"\(ABCDE\) is a convex pentagon, not necessarily regular. The five diagonals \(AC\), \(CE\), \(EB\), \(BD\) and \(DA\) are drawn, making a five-pointed star. Its tip angles are \(\angle CAD\), \(\angle DBE\), \(\angle ECA\), \(\angle ADB\) and \(\angle BEC\). Give each answer in degrees.",
    [part("a", r"The five tip angles are \(x^\circ\), \((x+6)^\circ\), \((x+12)^\circ\), \((x+18)^\circ\) and \((x+24)^\circ\), in some order. Find the largest tip angle.", 3, "1.4", num(str(x703 + 24), u=DEG),
          [r"First find the sum of the five tip angles. Let \(CE\) meet \(BD\) at \(Y\) and \(AD\) at \(X\), and look at triangle \(DXY\).",
           r"\(\angle DXY\) is an exterior angle of triangle \(ACX\), and \(\angle DYX\) is an exterior angle of triangle \(BEY\)."],
          [("M", 1, r"Let \(CE\) meet \(BD\) at \(Y\) and \(AD\) at \(X\). Exterior angles: \(\angle DXY=\angle A+\angle C\) (triangle \(ACX\)) and \(\angle DYX=\angle B+\angle E\) (triangle \(BEY\)), using the tip angles."),
           ("M", 1, r"Triangle \(DXY\): \(\angle D+(\angle A+\angle C)+(\angle B+\angle E)=180^\circ\), so the five tips add up to \(180^\circ\)."),
           ("A", 1, r"\(5x+60=180\), \(x=24\); the largest tip is \(48^\circ\).")], "84"),
     part("b", r"At each vertex of the pentagon, the two diagonals split the interior angle into three parts; the middle part is the tip angle. Find the total of the other ten parts.", 2, "1.4", num("360", u=DEG),
          [r"What do the five interior angles of the pentagon add up to?",
           r"Take away the five middle parts."],
          [("M", 1, r"The interior angles add up to \(3\times180^\circ=540^\circ\)."),
           ("A", 1, r"The other ten parts total \(540^\circ-180^\circ=360^\circ\).")], "540")],
    [x703 + 24, 360])


# ------------------------------------------------- 1.1, d4: opposite and perpendicular clock hands
def hands(m):
    """Minute-hand angle minus hour-hand angle, m minutes after 3:00."""
    return 6 * m - (90 + F(m) / 2)


opp = solve(lambda m: hands(m) % 360 == 180, [F(k, 11) for k in range(1, 60 * 11)])
nxt = solve(lambda m: hands(m) % 360 == 180, [F(k, 11) for k in range(int(opp * 11) + 1, int(opp * 11) + 70 * 11)])
right = [F(k, 11) for k in range(0, 720 * 11) if (F(k, 11) * F(11, 2)) % 180 == 90]  # from 12:00
REWRITES["g1-l4-707"] = (
    "Clock hands in a line",
    r"The hands of a clock move steadily: the minute hand turns \(6^\circ\) every minute and the hour hand turns \(0.5^\circ\) every minute.",
    [part("a", r"How many minutes after 3:00 do the two hands first point in exactly opposite directions, forming a straight angle? Give your answer as a fraction in its simplest form.", 3, "1.1", frac("540/11", r"\frac{540}{11}"),
          [r"At 3:00 the minute hand is \(90^\circ\) behind the hour hand. How many degrees per minute does it gain on the hour hand?",
           r"To point the opposite way, the minute hand must get \(180^\circ\) ahead of the hour hand."],
          [("M", 1, r"The minute hand gains \(6-0.5=5.5^\circ\) per minute on the hour hand."),
           ("M", 1, r"It must gain \(90^\circ+180^\circ=270^\circ\)."),
           ("A", 1, r"\(270\div5.5=\frac{540}{11}\) minutes")], "180/11"),
     part("b", r"How many times between 12 noon and 12 midnight are the two hands at right angles?", 1, "1.1", num(str(len(right))),
          [r"How many full turns does the minute hand gain on the hour hand in 12 hours?",
           r"Each time it gains a full turn, how many times are the hands at right angles?"],
          [("A", 1, r"In 12 hours the minute hand gains \(5.5\times720=3960^\circ\), which is 11 full turns, and in each turn the hands are at right angles twice: \(22\) times.")], "24"),
     part("c", r"After the time in part (a), how many more minutes pass before the hands next point in exactly opposite directions? Give your answer as a fraction in its simplest form.", 1, "1.1", frac(f"{(nxt - opp).numerator}/{(nxt - opp).denominator}", r"\frac{720}{11}"),
          [r"From one straight angle to the next, how much must the minute hand gain?",
           r"It gains \(5.5^\circ\) per minute."],
          [("A", 1, r"It must gain a full \(360^\circ\): \(360\div5.5=\frac{720}{11}\) minutes.")], "60")],
    [opp, len(right), nxt - opp])
assert (opp, nxt - opp, len(right)) == (F(540, 11), F(720, 11), 22)

# ------------------------------------------------- 1.2, d4: three lines through a point
x708 = solve(lambda x: (2 * x + 5) + (3 * x - 20) + (x + 15) == 180, range(1, 100))
sets708 = [s for s in combinations(range(15, 180, 15), 3) if sum(s) == 180]
REWRITES["g1-l4-708"] = (
    "Three lines through a point",
    r"Three straight lines pass through the point \(O\), making six angles around \(O\).",
    [part("a", r"Three of the six angles, no two of which are vertically opposite, are \((2x+5)^\circ\), \((3x-20)^\circ\) and \((x+15)^\circ\). Find \(x\).", 2, "1.2", num(str(x708)),
          [r"Label the six angles in order round \(O\). Which ones are equal?",
           r"Choosing three angles with no two vertically opposite picks one from each equal pair. What do one of each add up to?"],
          [("M", 1, r"The six angles in order are \(p,q,r,p,q,r\) with \(p+q+r=180^\circ\) (a straight line). Three angles with no two vertically opposite are \(p\), \(q\) and \(r\) in some order."),
           ("A", 1, r"\(6x=180\), so \(x=30\).")], "35"),
     part("b", r"Find the largest of the six angles, in degrees.", 1, "1.2", num(str(max(2 * x708 + 5, 3 * x708 - 20, x708 + 15)), u=DEG),
          [r"Work out the three angles from part (a).", r"The other three angles are equal to these."],
          [("A", 1, r"The angles are \(65^\circ,70^\circ,45^\circ\) (each twice); the largest is \(70^\circ\).")], "65"),
     part("c", r"In a different figure, the six angles take three different sizes, and each size is a multiple of \(15^\circ\). How many different sets of three sizes are possible?", 2, "1.2", num(str(len(sets708))),
          [r"The three sizes add up to \(180^\circ\). Write each as a number of \(15^\circ\) steps.",
           r"Count the ways to write 12 as the sum of three different positive whole numbers."],
          [("M", 1, r"The sizes are \(15a,15b,15c\) with \(a+b+c=12\) and \(a<b<c\)."),
           ("A", 1, r"\(1+2+9,\ 1+3+8,\ 1+4+7,\ 1+5+6,\ 2+3+7,\ 2+4+6,\ 3+4+5\): 7 sets.")], "12")],
    [x708, 70, len(sets708)])

# ------------------------------------------------- 1.4, d4: isosceles, one angle four times another
iso710 = set()
for k in range(1, 180 * 4):
    p = F(k, 4)  # the two equal angles
    q = 180 - 2 * p
    if q > 0 and p != q and (q == 4 * p or p == 4 * q):
        iso710.add(tuple(sorted((p, p, q))))
acute710 = [t for t in iso710 if max(t) <= 90]
obtuse710 = [t for t in iso710 if max(t) > 90]
assert len(acute710) == 1 and len(obtuse710) == 1
REWRITES["g1-l4-710"] = (
    "Four times as big",
    r"An isosceles triangle has one angle that is exactly 4 times another of its angles. Give each answer in degrees.",
    [part("a", r"The triangle has no obtuse angle. Find its smallest angle.", 4, "1.4", num(str(min(acute710[0])), u=DEG),
          [r"Either the angle that is 4 times as big is one of the two equal angles, or it is the other angle.",
           r"Try both cases, find each triangle, and see which has no obtuse angle."],
          [("M", 1, r"Case 1: the two equal angles are \(x\), the third is \(4x\): \(6x=180\), angles \(30^\circ,30^\circ,120^\circ\)."),
           ("M", 1, r"Case 2: the third angle is \(x\), the equal angles are \(4x\): \(9x=180\), angles \(20^\circ,80^\circ,80^\circ\)."),
           ("M", 1, r"Case 1 has an obtuse angle, so the triangle is \(20^\circ,80^\circ,80^\circ\)."),
           ("A", 1, r"Smallest angle \(=20^\circ\)")], "30"),
     part("b", r"A different isosceles triangle also has one angle exactly 4 times another, but it has an obtuse angle. Find its obtuse angle.", 1, "1.4", num(str(max(obtuse710[0])), u=DEG),
          [r"Look back at your two cases.", r"Which case gave an obtuse angle?"],
          [("A", 1, r"Case 1: \(30^\circ,30^\circ,120^\circ\); the obtuse angle is \(120^\circ\).")], "100")],
    [min(acute710[0]), max(obtuse710[0])])

# ------------------------------------------------- 1.2, d4: six angles at a point, equally spaced
ap715 = [(a, d) for d in range(1, 73) for a in range(20, 361) if 6 * a + 15 * d == 360]
REWRITES["g1-l4-715"] = (
    "Six angles, evenly spaced",
    r"Six angles fit together exactly around a point. Each is a whole number of degrees, no two are equal, and the smallest is at least \(20^\circ\). Arranged in order of size, each angle is the same number of degrees, \(d\), larger than the one before.",
    [part("a", r"How many different values can \(d\) take?", 4, "1.2", num(str(len(ap715))),
          [r"Call the smallest angle \(a\). Write the total of the six angles in terms of \(a\) and \(d\).",
           r"You should get \(2a+5d=120\). Since \(a\) is a whole number, what must be true of \(d\)? And how large can \(d\) be if \(a\ge20\)?"],
          [("M", 1, r"\(a+(a+d)+\dots+(a+5d)=6a+15d=360\), so \(2a+5d=120\)."),
           ("M", 1, r"\(5d=120-2a\) is even, so \(d\) is even."),
           ("M", 1, r"\(a\ge20\) gives \(5d\le80\), so \(d\le16\)."),
           ("A", 1, r"\(d=2,4,6,\dots,16\): 8 values.")], "16"),
     part("b", r"Find the largest that any one of the angles can be, in degrees.", 1, "1.2", num(str(max(a + 5 * d for a, d in ap715)), u=DEG),
          [r"The largest angle is \(a+5d\). Use \(2a+5d=120\).", r"\(a+5d=60+2.5d\): make \(d\) as large as possible."],
          [("A", 1, r"\(a+5d=60+2.5d\), largest when \(d=16\) (\(a=20\)): \(100^\circ\).")], "90")],
    [len(ap715), max(a + 5 * d for a, d in ap715)])


# ------------------------------------------------- 1.4, d4: diagonals of a regular polygon
def regular(n):
    return [unit(90 + 360 * k / n) for k in range(n)]


n718 = solve(lambda n: close(at(regular(n)[1], regular(n)[0], regular(n)[2]), 12), range(3, 100))
P = regular(n718)
cross718, _, _ = meet(P[0], vec(P[0], P[2]), P[1], vec(P[1], P[3]))
acute718 = at(P[0], cross718, P[1])
acute718 = min(acute718, 180 - acute718)
assert close(acute718, 24)
REWRITES["g1-l4-718"] = (
    "Diagonals of a regular polygon",
    r"\(A\), \(B\), \(C\) and \(D\) are four consecutive vertices of a regular polygon, and \(\angle BAC=12^\circ\).",
    [part("a", r"How many sides does the polygon have?", 3, "1.4", num(str(n718)),
          [r"Triangle \(ABC\) is isosceles. Which two of its sides are equal?",
           r"Use \(\angle BAC\) to find \(\angle ABC\), the interior angle, and then the exterior angle."],
          [("M", 1, r"\(AB=BC\), so \(\angle BCA=\angle BAC=12^\circ\) and \(\angle ABC=180^\circ-24^\circ=156^\circ\)."),
           ("M", 1, r"Each exterior angle is \(180^\circ-156^\circ=24^\circ\)."),
           ("A", 1, r"\(360\div24=15\) sides")], "30"),
     part("b", r"The diagonals \(AC\) and \(BD\) cross at \(X\). Find the acute angle between them, in degrees.", 2, "1.4", num("24", u=DEG),
          [r"Triangle \(BCD\) is also isosceles. What is \(\angle CBD\)?",
           r"Look at triangle \(BXC\)."],
          [("M", 1, r"By the same reasoning \(\angle CBD=12^\circ\), so in triangle \(BXC\), \(\angle BXC=180^\circ-12^\circ-12^\circ=156^\circ\)."),
           ("A", 1, r"The acute angle is \(180^\circ-156^\circ=24^\circ\).")], "12")],
    [n718, 24])

# ------------------------------------------------- 1.5, d4: a trapezium with three equal sides
tA, tB, tC, tD = (3.0, 3 * math.sqrt(3)), (9.0, 3 * math.sqrt(3)), (12.0, 0.0), (0.0, 0.0)
assert all(close(math.dist(*s), 6) for s in ((tA, tB), (tA, tD), (tB, tC))) and close(math.dist(tD, tC), 12)
adc, dac, acb = at(tA, tD, tC), at(tD, tA, tC), at(tA, tC, tB)
assert close(adc, 60) and close(dac, 90) and close(acb, 30)
REWRITES["g1-l4-720"] = (
    "A trapezium with three equal sides",
    r"\(ABCD\) is a trapezium with \(AB\) parallel to \(DC\). \(AB=AD=BC=6\) cm and \(DC=12\) cm. Give each answer in degrees.",
    [part("a", r"Find \(\angle ADC\).", 3, "1.5", num("60", u=DEG),
          [r"Mark the midpoint \(M\) of \(DC\). What kind of quadrilateral is \(ABCM\)?",
           r"\(ABCM\) has a pair of equal parallel sides. What does that tell you about \(AM\)? Then look at triangle \(ADM\)."],
          [("M", 1, r"Let \(M\) be the midpoint of \(DC\). \(MC=6=AB\) and \(MC\parallel AB\), so \(ABCM\) is a parallelogram and \(AM=BC=6\) cm."),
           ("M", 1, r"Triangle \(ADM\) has \(AD=DM=AM=6\) cm, so it is equilateral."),
           ("A", 1, r"\(\angle ADC=60^\circ\)")], "45"),
     part("b", r"Find \(\angle DAC\).", 1, "1.5", num("90", u=DEG),
          [r"Triangle \(AMC\) is isosceles too.", r"\(\angle AMC=120^\circ\)."],
          [("A", 1, r"\(MA=MC\) and \(\angle AMC=120^\circ\), so \(\angle MAC=30^\circ\); \(\angle DAC=60^\circ+30^\circ=90^\circ\).")], "60"),
     part("c", r"Find \(\angle ACB\).", 1, "1.5", num("30", u=DEG),
          [r"\(\angle ABC=180^\circ-\angle BCD\), and \(BA=BC\).", r"By symmetry \(\angle BCD=60^\circ\)."],
          [("A", 1, r"\(\angle ABC=120^\circ\) and \(BA=BC\), so \(\angle ACB=\frac{180^\circ-120^\circ}{2}=30^\circ\).")], "60")],
    [60, 90, 30])

# ------------------------------------------------- 1.6, d4: interior angles going up by 5 degrees
ext721 = []
for n in range(3, 40):
    exts = [60 - 5 * k for k in range(n)]
    if sum(exts) == 360 and min(exts) > 0:
        ext721.append(n)
assert ext721 == [9]
REWRITES["g1-l4-721"] = (
    "Angles going up by five",
    r"The interior angles of a convex polygon, arranged in order of size, start at \(120^\circ\) and each is \(5^\circ\) larger than the one before.",
    [part("a", r"How many sides does the polygon have?", 3, "1.6", num("9"),
          [r"Work with the exterior angles instead of the interior ones.",
           r"The exterior angles start at \(60^\circ\) and go down by \(5^\circ\). What must they add up to?"],
          [("M", 1, r"The exterior angles are \(60^\circ,55^\circ,50^\circ,\dots\), and they add up to \(360^\circ\)."),
           ("M", 1, r"\(60+55+50+45+40+35+30+25+20=360\) (the polygon is convex, so every exterior angle is positive)."),
           ("A", 1, r"9 sides")], "16"),
     part("b", r"Find its largest interior angle, in degrees.", 2, "1.6", num("160", u=DEG),
          [r"Which exterior angle is the smallest?", r"Interior angle \(=180^\circ-\) exterior angle."],
          [("M", 1, r"The smallest exterior angle is \(20^\circ\)."),
           ("A", 1, r"Largest interior angle \(=160^\circ\)")], "165")],
    [9, 160])

# ------------------------------------------------- 1.6, d4: regular polygons with whole-number angles
whole = [n for n in range(3, 1000) if (F(180) - F(360, n)).denominator == 1]
tens = [n for n in whole if (180 - 360 // n) % 10 == 0]
REWRITES["g1-l5-007"] = (
    "Whole-number angles",
    r"Some regular polygons have interior angles that are a whole number of degrees, such as the regular hexagon with \(120^\circ\). Others do not.",
    [part("a", r"How many different regular polygons have each interior angle a whole number of degrees?", 3, "1.6", num(str(len(whole))),
          [r"Look at the exterior angle \(\frac{360^\circ}{n}\) instead.",
           r"The interior angle is a whole number exactly when \(n\) is a factor of 360. List the factors of 360 in pairs."],
          [("M", 1, r"Interior angle \(=180^\circ-\frac{360^\circ}{n}\) is a whole number exactly when \(n\) divides 360."),
           ("M", 1, r"\(360\) has 24 factors: 1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 30, 36, 40, 45, 60, 72, 90, 120, 180, 360."),
           ("A", 1, r"A polygon needs \(n\ge3\), so leave out 1 and 2: 22 polygons.")], "24"),
     part("b", r"Of these polygons, find the largest interior angle, in degrees.", 1, "1.6", num(str(180 - 360 // max(whole)), u=DEG),
          [r"Which of these polygons has the smallest exterior angle?", r"Take \(n=360\)."],
          [("A", 1, r"\(n=360\) gives exterior angle \(1^\circ\), interior angle \(179^\circ\).")], "180"),
     part("c", r"How many of these polygons have an interior angle that is a multiple of \(10^\circ\)?", 1, "1.6", num(str(len(tens))),
          [r"The exterior angle must also be a multiple of 10.", r"\(\frac{360}{n}=10k\) means \(n\) divides 36."],
          [("A", 1, r"\(n\) must divide 36 with \(n\ge3\): 3, 4, 6, 9, 12, 18, 36, so 7 polygons.")], "9")],
    [len(whole), 179, len(tens)])
assert (len(whole), len(tens)) == (22, 7)


# ------------------------------------------------- 1.6, d4: at most three acute angles
def feasible008(n):
    """Exactly three acute angles, every other angle 170 degrees."""
    rest = 360 - 10 * (n - 3)  # the three exterior angles at the acute vertices
    return 3 * 90 < rest < 3 * 180


most008 = max(n for n in range(4, 100) if feasible008(n))
REWRITES["g1-l5-008"] = (
    "Three acute angles",
    "",
    [part(None, r"A convex polygon has exactly three acute interior angles. Every one of its other interior angles is \(170^\circ\). Find the greatest number of sides the polygon can have.", 5, "1.6", num(str(most008)),
          [r"Use exterior angles. At a vertex with an acute interior angle, how big is the exterior angle?",
           r"The exterior angles add up to \(360^\circ\). The three at the acute vertices are each more than \(90^\circ\)."],
          [("M", 1, r"With \(n\) sides there are \(n-3\) angles of \(170^\circ\), each with exterior angle \(10^\circ\)."),
           ("M", 1, r"The three acute vertices have exterior angles that add up to \(360-10(n-3)\)."),
           ("M", 1, r"Each acute interior angle has an exterior angle greater than \(90^\circ\), so \(360-10(n-3)>270\)."),
           ("M", 1, r"\(10(n-3)<90\), so \(n-3\le8\)."),
           ("A", 1, r"\(n=11\) works, e.g. acute angles \(86^\circ,87^\circ,87^\circ\) (exterior angles \(94+93+93=280\)). Greatest number: 11.")], "12")],
    [most008])

# ------------------------------------------------- 1.3/1.4, d4: a hexagon with opposite sides parallel
hexA, hexB, hexC = 160, 120, 80
exts = [180 - a for a in (hexA, hexB, hexC, hexA, hexB, hexC)]
dirs = [0]
for e in exts[1:]:
    dirs.append(dirs[-1] + e)  # direction of AB, BC, CD, DE, EF, FA
assert sum(exts) == 360 and all(dirs[i + 3] - dirs[i] == 180 for i in range(3))
# closing lengths with AB = BC = 1, DE = 1 and EF = FA = v: solve AB+BC+t*CD+DE+v*(EF+FA) = 0 for t and v
fixed = [sum(unit(dirs[i])[k] for i in (0, 1, 3)) for k in (0, 1)]
w = [unit(dirs[4])[k] + unit(dirs[5])[k] for k in (0, 1)]
cd = unit(dirs[2])
det = cd[0] * w[1] - cd[1] * w[0]
t = (-fixed[0] * w[1] + fixed[1] * w[0]) / det
v = (-cd[0] * fixed[1] + cd[1] * fixed[0]) / det
best = (t, 1.0, v) if t > 0 and v > 0 else None
assert best is not None
pts = [(0.0, 0.0)]
for L, d in zip((1, 1, best[0], best[1], best[2], best[2]), dirs):
    pts.append((pts[-1][0] + L * unit(d)[0], pts[-1][1] + L * unit(d)[1]))
hA, hB, hC, hD, hE, hF = pts[:6]
assert close(at(hD, hE, hF), hexB) and close(at(hF, hA, hB), hexA) and math.dist(pts[6], pts[0]) < 1e-9
caf, cae = at(hC, hA, hF), at(hC, hA, hE)
assert close(caf, 130) and close(cae, 80)
REWRITES["g1-l5-702"] = (
    "A hexagon with parallel opposite sides",
    r"\(ABCDEF\) is a convex hexagon in which each side is parallel to the opposite side: \(AB\parallel DE\), \(BC\parallel EF\) and \(CD\parallel FA\). \(\angle ABC=120^\circ\) and \(\angle FAB=2\angle BCD\). Give each angle in degrees.",
    [part("a", r"Find \(\angle DEF\).", 2, "1.3", num(str(hexB), u=DEG),
          [r"Join the diagonal \(BE\).",
           r"\(BE\) is a transversal of \(AB\parallel DE\) and of \(BC\parallel EF\). Look for alternate angles."],
          [("M", 1, r"Join \(BE\). Alternate angles: \(\angle ABE=\angle BED\) and \(\angle CBE=\angle BEF\)."),
           ("A", 1, r"Adding, \(\angle DEF=\angle ABC=120^\circ\).")], "60"),
     part("b", r"Find \(\angle FAB\).", 2, "1.3", num(str(hexA), u=DEG),
          [r"In the same way, \(\angle FAB=\angle CDE\) and \(\angle BCD=\angle EFA\).",
           r"The six angles add up to \(720^\circ\), and they come in three equal pairs."],
          [("M", 1, r"Opposite angles are equal, so \(2(\angle A+\angle B+\angle C)=720^\circ\) and \(\angle A+\angle C=360^\circ-120^\circ=240^\circ\)."),
           ("A", 1, r"\(\angle A=2\angle C\): \(3\angle C=240^\circ\), \(\angle C=80^\circ\), \(\angle FAB=160^\circ\).")], "120"),
     part("c", r"Also \(AB=BC\). The diagonal \(AC\) is drawn. Find \(\angle CAF\).", 2, "1.4", num("130", u=DEG),
          [r"Triangle \(ABC\) is isosceles with \(\angle B=120^\circ\).", r"Find \(\angle BAC\) and subtract it from \(\angle FAB\)."],
          [("M", 1, r"\(\angle BAC=\frac{180^\circ-120^\circ}{2}=30^\circ\)."),
           ("A", 1, r"\(\angle CAF=160^\circ-30^\circ=130^\circ\)")], "140"),
     part("d", r"Also \(EF=FA\). The diagonal \(AE\) is drawn. Find \(\angle CAE\).", 2, "1.4", num("80", u=DEG),
          [r"Which angle of the hexagon is \(\angle EFA\)? Use part (b).", r"Triangle \(EFA\) is isosceles."],
          [("M", 1, r"\(\angle EFA=\angle BCD=80^\circ\), so \(\angle FAE=\frac{180^\circ-80^\circ}{2}=50^\circ\)."),
           ("A", 1, r"\(\angle CAE=160^\circ-30^\circ-50^\circ=80^\circ\)")], "100")],
    [hexB, hexA, 130, 80])


# ------------------------------------------------- 1.4, d5: equal steps between two rays
def zigzag(x, limit=60):
    """Points P1, P2, ... alternately on two rays at angle x with OP1 = P1P2 = ... = 1."""
    rays = [unit(0), unit(x)]
    pts = [(0.0, 0.0), rays[0]]
    while len(pts) < limit:
        p, ray, prev = pts[-1], rays[(len(pts) - 1) % 2], pts[-2]
        # points t*ray with |t*ray - p| = 1: t^2 - 2t(ray.p) + |p|^2 - 1 = 0
        b = ray[0] * p[0] + ray[1] * p[1]
        disc = b * b - (p[0] ** 2 + p[1] ** 2 - 1)
        if disc <= 1e-12:
            break
        t = b + math.sqrt(disc)
        if t <= math.hypot(*prev) + 1e-9:  # no new point further out
            break
        pts.append((t * ray[0], t * ray[1]))
    return pts


z = zigzag(20)
segments20 = len(z) - 1
assert close(at(z[1], z[2], z[3]), 100) and close(at(z[2], z[3], z[4]), 60)
eight = [x for x in range(1, 90) if len(zigzag(x)) - 1 == 8]
REWRITES["g1-l5-704"] = (
    "Equal steps between two rays",
    r"Two straight rays \(OX\) and \(OY\) start from \(O\), with \(\angle XOY=x^\circ\). Points \(P_1,P_3,P_5,\dots\) are marked on \(OX\) and \(P_2,P_4,\dots\) on \(OY\), so that \(OP_1=P_1P_2=P_2P_3=P_3P_4=\dots\), each new point being further from \(O\) than the last point on its ray. Points are added for as long as this is possible.",
    [part("a", r"Given \(x=20\), find \(\angle P_1P_2P_3\), in degrees.", 3, "1.4", num("100", u=DEG),
          [r"Triangle \(OP_1P_2\) is isosceles. Which angles are equal?",
           r"Use the exterior angle of triangle \(OP_1P_2\) at \(P_1\), then triangle \(P_1P_2P_3\), which is also isosceles."],
          [("M", 1, r"\(P_1O=P_1P_2\), so \(\angle P_1P_2O=20^\circ\), and the exterior angle \(\angle P_2P_1P_3=20^\circ+20^\circ=40^\circ\)."),
           ("M", 1, r"\(P_2P_1=P_2P_3\), so \(\angle P_2P_3P_1=40^\circ\)."),
           ("A", 1, r"\(\angle P_1P_2P_3=180^\circ-80^\circ=100^\circ\)")], "140"),
     part("b", r"Given \(x=20\), find \(\angle P_2P_3P_4\), in degrees.", 1, "1.4", num("60", u=DEG),
          [r"Find \(\angle P_3P_2P_4\) from the straight line \(OY\).", r"Triangle \(P_2P_3P_4\) is isosceles."],
          [("A", 1, r"\(\angle P_3P_2P_4=180^\circ-20^\circ-100^\circ=60^\circ\); the base angles are \(60^\circ\), so \(\angle P_2P_3P_4=60^\circ\).")], "80"),
     part("c", r"Given \(x=20\), how many equal segments (counting \(OP_1\)) are drawn altogether?", 2, "1.4", num(str(segments20)),
          [r"In parts (a) and (b), the base angles of the isosceles triangles were \(20^\circ\), \(40^\circ\), \(60^\circ\). Continue the pattern.",
           r"A new isosceles triangle needs base angles less than \(90^\circ\)."],
          [("M", 1, r"The isosceles triangles \(OP_1P_2\), \(P_1P_2P_3\), \(P_2P_3P_4\), … have base angles \(20^\circ,40^\circ,60^\circ,80^\circ\); the next would need \(100^\circ\), which is impossible."),
           ("A", 1, r"Segments \(OP_1,P_1P_2,P_2P_3,P_3P_4,P_4P_5\): 5")], "4"),
     part("d", r"For a different whole number \(x\), exactly 8 equal segments (counting \(OP_1\)) are drawn. Find the largest possible value of \(x\).", 2, "1.4", num(str(max(eight))),
          [r"With 8 segments there are 7 isosceles triangles. What are their base angles?",
           r"The last triangle needs \(7x<90\), and there must be no room for another: \(8x\ge90\)."],
          [("M", 1, r"The base angles are \(x,2x,\dots,7x\), so \(7x<90\) and \(8x\ge90\): \(11.25\le x<12.86\)."),
           ("A", 1, r"Largest whole number \(x=12\)")], "11")],
    [100, 60, segments20, max(eight)])
assert segments20 == 5 and max(eight) == 12

# ------------------------------------------------- 1.6/1.4, d4: an equilateral triangle in a regular pentagon
pent = regular(5)
pD = pent[0]
pC, pE = pent[4], pent[1]
pB, pA = pent[3], pent[2]  # AB is the bottom side, D is the top vertex
assert close(pA[1], pB[1]) and pA[0] < pB[0]
side = math.dist(pA, pB)
pF = ((pA[0] + pB[0]) / 2, pA[1] + side * math.sqrt(3) / 2)  # equilateral triangle on AB, inside
eaf, afe, efd = at(pE, pA, pF), at(pA, pF, pE), at(pE, pF, pD)
assert close(eaf, 48) and close(afe, 66) and close(efd, 84)
REWRITES["g1-l5-706"] = (
    "A triangle inside a pentagon",
    r"\(ABCDE\) is a regular pentagon. An equilateral triangle \(ABF\) is drawn on the side \(AB\), with \(F\) inside the pentagon. Give each answer in degrees.",
    [part("a", r"Find one interior angle of the pentagon.", 1, "1.6", num("108", u=DEG),
          [r"The interior angles of a pentagon add up to \(540^\circ\).", r"All five are equal."],
          [("A", 1, r"\(540^\circ\div5=108^\circ\)")], "72"),
     part("b", r"Find one exterior angle of the pentagon.", 1, "1.6", num("72", u=DEG),
          [r"The exterior angles add up to \(360^\circ\).", r"All five are equal."],
          [("A", 1, r"\(360^\circ\div5=72^\circ\)")], "108"),
     part("c", r"Find \(\angle EAF\).", 2, "1.2", num(str(round(eaf)), u=DEG),
          [r"\(\angle EAB\) is split into two angles by \(AF\).", r"\(\angle FAB=60^\circ\)."],
          [("M", 1, r"\(\angle EAB=108^\circ\) and \(\angle FAB=60^\circ\)."),
           ("A", 1, r"\(\angle EAF=108^\circ-60^\circ=48^\circ\)")], "60"),
     part("d", r"Find \(\angle AFE\).", 2, "1.4", num(str(round(afe)), u=DEG),
          [r"Compare the lengths \(AE\) and \(AF\).", r"Both equal the side of the pentagon."],
          [("M", 1, r"\(AE=AB=AF\), so triangle \(AEF\) is isosceles."),
           ("A", 1, r"\(\angle AFE=\frac{180^\circ-48^\circ}{2}=66^\circ\)")], "48"),
     part("e", r"Find \(\angle EFD\).", 2, "1.6", num(str(round(efd)), u=DEG),
          [r"The pentagon and the triangle are both symmetrical about the line through \(D\) and the midpoint of \(AB\). Where is \(F\)?",
           r"\(F\) lies on that line, so \(FD\) bisects \(\angle CDE\). Then look at triangle \(EFD\)."],
          [("M", 1, r"\(F\) is on the line of symmetry through \(D\), so \(\angle FDE=54^\circ\); and \(\angle FED=108^\circ-66^\circ=42^\circ\)."),
           ("A", 1, r"\(\angle EFD=180^\circ-54^\circ-42^\circ=84^\circ\)")], "72")],
    [108, 72, 48, 66, 84])

# ------------------------------------------------- 1.4, d4: an inside and an outside bisector
def bisector_point(a_deg, b_deg):
    """Triangle with angles A, B at given sizes; return I, E and the angles BIC, BEC, ICE."""
    c_deg = 180 - a_deg - b_deg
    tB, tC = (0.0, 0.0), (10.0, 0.0)
    tA, _, _ = meet(tB, unit(b_deg), tC, unit(180 - c_deg))
    inner_b = unit(b_deg / 2)
    inner_c = unit(180 - c_deg / 2)
    outer_c = unit(90 - c_deg / 2)  # bisects the angle between CA and the extension of BC beyond C
    I, _, _ = meet(tB, inner_b, tC, inner_c)
    E, _, _ = meet(tB, inner_b, tC, outer_c)
    return at(tB, I, tC), at(tB, E, tC), at(I, tC, E)


bic, bec, ice = bisector_point(64, 70)
assert close(bec, 32) and close(ice, 90)
a711 = solve(lambda a: close(bisector_point(a, (180 - a) / 3)[0], 3 * bisector_point(a, (180 - a) / 3)[1]), range(2, 178))
REWRITES["g1-l5-711"] = (
    "An inside and an outside bisector",
    r"In triangle \(ABC\), the side \(BC\) is extended beyond \(C\) to \(D\). The bisector of \(\angle ABC\) and the bisector of the exterior angle \(\angle ACD\) meet at \(E\). The bisectors of \(\angle ABC\) and \(\angle ACB\) meet at \(I\).",
    [part("a", r"Given that \(\angle BAC=64^\circ\), find \(\angle BEC\), in degrees.", 4, "1.4", num("32", u=DEG),
          [r"Let \(\angle ABC=2p\). The exterior angle \(\angle ACD\) is the sum of two interior angles of triangle \(ABC\).",
           r"Use the same idea in triangle \(BCE\): \(\angle ECD\) is an exterior angle of it."],
          [("M", 1, r"Let \(\angle ABC=2p\). Then \(\angle ACD=64^\circ+2p\) (exterior angle of triangle \(ABC\))."),
           ("M", 1, r"So \(\angle ECD=32^\circ+p\)."),
           ("M", 1, r"In triangle \(BCE\), \(\angle ECD=\angle EBC+\angle BEC=p+\angle BEC\)."),
           ("A", 1, r"\(\angle BEC=32^\circ\), half of \(\angle BAC\).")], "64"),
     part("b", r"In a different triangle, \(\angle BIC\) is 3 times \(\angle BEC\). Find \(\angle BAC\), in degrees.", 2, "1.4", num(str(a711), u=DEG),
          [r"From part (a), \(\angle BEC=\frac12\angle BAC\). Find \(\angle BIC\) in terms of \(\angle BAC\) in the same way.",
           r"In triangle \(BIC\), \(\angle IBC+\angle ICB=\frac12(180^\circ-\angle BAC)\)."],
          [("M", 1, r"\(\angle BIC=180^\circ-\frac12(180^\circ-A)=90^\circ+\frac12A\), and \(\angle BEC=\frac12A\)."),
           ("A", 1, r"\(90+\frac12A=\frac32A\), so \(\angle BAC=90^\circ\).")], "60"),
     part("c", r"Find \(\angle ICE\), in degrees.", 1, "1.4", num("90", u=DEG),
          [r"\(CI\) and \(CE\) bisect two angles that together make a straight line.", r"Halve the straight angle."],
          [("A", 1, r"\(\angle ACB+\angle ACD=180^\circ\), so \(\angle ICE=\frac12\angle ACB+\frac12\angle ACD=90^\circ\).")], "45")],
    [32, a711, 90])
assert a711 == 90

# ------------------------------------------------- 1.5, d5: a rectangle whose diagonals meet at 60 degrees
rA, rB = (0.0, 0.0), (7.0, 0.0)
rC, rD = (7.0, 7 * math.sqrt(3)), (0.0, 7 * math.sqrt(3))
rO = (3.5, 3.5 * math.sqrt(3))
assert close(at(rA, rO, rB), 60) and close(math.dist(rA, rC), 14)
rE, _, _ = meet(rA, unit(45), rB, (0.0, 1.0))  # bisector of angle DAB meets BC
boe, aeo = at(rB, rO, rE), at(rA, rE, rO)
assert close(boe, 75) and close(aeo, 30) and rE[1] < rC[1]
REWRITES["g1-l5-712"] = (
    "A rectangle and a bisector",
    r"\(ABCD\) is a rectangle whose diagonals \(AC\) and \(BD\) meet at \(O\). \(\angle AOB=60^\circ\) and \(AC=14\) cm. The bisector of \(\angle DAB\) meets the side \(BC\) at \(E\).",
    [part("a", r"Find the length of \(AB\), in cm.", 2, "1.5", num("7", u="cm"),
          [r"The diagonals of a rectangle are equal and cut each other in half. What does this tell you about triangle \(AOB\)?",
           r"\(OA=OB\) and \(\angle AOB=60^\circ\)."],
          [("M", 1, r"\(OA=OB=7\) cm, so triangle \(AOB\) is isosceles with apex \(60^\circ\): it is equilateral."),
           ("A", 1, r"\(AB=7\) cm")], "14"),
     part("b", r"Find \(\angle BOE\), in degrees.", 3, "1.5", num("75", u=DEG),
          [r"Triangle \(ABE\) has a right angle at \(B\) and a \(45^\circ\) angle at \(A\). Compare \(BE\) with \(AB\), and then with \(BO\).",
           r"\(BE=BA=BO\), so triangle \(BOE\) is isosceles. Find \(\angle OBE\)."],
          [("M", 1, r"\(\angle BAE=45^\circ\) and \(\angle ABE=90^\circ\), so \(BE=AB=7\) cm \(=BO\)."),
           ("M", 1, r"\(\angle OBE=90^\circ-\angle ABO=90^\circ-60^\circ=30^\circ\)."),
           ("A", 1, r"\(\angle BOE=\frac{180^\circ-30^\circ}{2}=75^\circ\)")], "60"),
     part("c", r"Find \(\angle AEO\), in degrees.", 2, "1.5", num("30", u=DEG),
          [r"\(\angle BEO=\angle BOE\).", r"Subtract \(\angle BEA\)."],
          [("M", 1, r"\(\angle BEO=75^\circ\) and \(\angle BEA=45^\circ\)."),
           ("A", 1, r"\(\angle AEO=75^\circ-45^\circ=30^\circ\)")], "45")],
    [7, 75, 30])


# ------------------------------------------------- 1.6, d4: a pentagon and two other tiles round a point
def interior(n):
    return F(180) - F(360, n)


pairs713 = [(b, c) for b in range(3, 200) for c in range(b + 1, 200)
            if 5 not in (b, c) and interior(5) + interior(b) + interior(c) == 360]
two_pent = [n for n in range(3, 200) if 2 * interior(5) + interior(n) == 360]
REWRITES["g1-l5-713"] = (
    "Tiles round a point",
    r"Regular polygons, all with sides of the same length, fit together exactly around a point, with no gaps or overlaps.",
    [part("a", r"A regular pentagon and two other regular polygons fit exactly around a point. The other two polygons have different numbers of sides from each other and from the pentagon. Find the larger of their numbers of sides.", 4, "1.6", num(str(pairs713[0][1])),
          [r"The pentagon's angle is \(108^\circ\), so the other two interior angles add up to \(252^\circ\). Write each interior angle as \(180^\circ-\frac{360^\circ}{n}\).",
           r"You need \(\frac{360}{b}+\frac{360}{c}=108\). The smaller polygon's exterior angle is more than half of \(108^\circ\). Try the possible values of \(b\)."],
          [("M", 1, r"\((180-\frac{360}{b})+(180-\frac{360}{c})=252\), so \(\frac{360}{b}+\frac{360}{c}=108\)."),
           ("M", 1, r"If \(b<c\), then \(\frac{360}{b}>54\), so \(b\le6\); also \(\frac{360}{b}<108\), so \(b\ge4\)."),
           ("M", 1, r"\(b=4\): \(\frac{360}{c}=18\), \(c=20\). \(b=5\) is not allowed; \(b=6\): \(\frac{360}{c}=48\), not a whole number of sides."),
           ("A", 1, r"A square and a 20-sided polygon: 20 sides.")], "10"),
     part("b", r"Find one exterior angle of that polygon, in degrees.", 1, "1.6", num("18", u=DEG),
          [r"Use \(\frac{360^\circ}{n}\).", r"\(n=20\)."],
          [("A", 1, r"\(360^\circ\div20=18^\circ\)")], "162"),
     part("c", r"Two regular pentagons and one other regular polygon fit exactly around a point. How many sides does the other polygon have?", 2, "1.6", num(str(two_pent[0])),
          [r"What angle is left after the two pentagons?", r"Which regular polygon has that interior angle?"],
          [("M", 1, r"\(360^\circ-2\times108^\circ=144^\circ\), so its exterior angle is \(36^\circ\)."),
           ("A", 1, r"\(360\div36=10\) sides")], "8")],
    [pairs713[0][1], 18, two_pent[0]])
assert pairs713 == [(4, 20)] and two_pent == [10]

# ------------------------------------------------- 1.6, d5: all the angles different
most714 = max(n for n in range(3, 40) if n * (n + 1) // 2 <= 360)
smallest714 = 180 - (360 - sum(range(1, most714)))
REWRITES["g1-l5-714"] = (
    "No two angles the same",
    r"A convex polygon has every interior angle a whole number of degrees, and no two of its interior angles are equal.",
    [part("a", r"Find the greatest number of sides the polygon can have.", 4, "1.6", num(str(most714)),
          [r"Look at the exterior angles. What can you say about them?",
           r"The exterior angles are different whole numbers of degrees, at least \(1^\circ\) each, and they add up to \(360^\circ\)."],
          [("M", 1, r"The exterior angles are different positive whole numbers adding up to \(360\)."),
           ("M", 1, r"With \(n\) sides their total is at least \(1+2+\dots+n\)."),
           ("M", 1, r"\(1+2+\dots+26=351\le360\) but \(1+2+\dots+27=378>360\)."),
           ("A", 1, r"26 sides (for example exterior angles \(1,2,\dots,25,35\)).")], "27"),
     part("b", r"The polygon has this greatest number of sides. Find the smallest possible size of one of its interior angles, in degrees.", 2, "1.6", num(str(smallest714), u=DEG),
          [r"A small interior angle means a large exterior angle.",
           r"Make the other 25 exterior angles as small as possible."],
          [("M", 1, r"The other 25 exterior angles total at least \(1+2+\dots+25=325\), so the largest is at most \(360-325=35^\circ\)."),
           ("A", 1, r"Smallest interior angle \(=180^\circ-35^\circ=145^\circ\)")], "154"),
     part("c", r"Find the sum of its interior angles, in degrees.", 1, "1.6", num(str(180 * (most714 - 2)), u=DEG),
          [r"Use \((n-2)\times180^\circ\).", r"\(n=26\)."],
          [("A", 1, r"\(24\times180^\circ=4320^\circ\)")], "4680")],
    [most714, smallest714, 180 * (most714 - 2)])
assert (most714, smallest714) == (26, 145)

# ------------------------------------------------- 1.2, d4: two bisectors in a straight line
def rays716(a, b, c, d):
    """Positions of OA, OB, OC, OD and the bisectors OP (of AOB) and OQ (of COD), in degrees from OA."""
    return {"A": 0, "B": a, "C": a + b, "D": a + b + c, "P": F(a, 2), "Q": a + b + F(c, 2)}


x716 = solve(lambda x: 3 * x + 10 == 5 * x - 30, range(1, 100))
b716 = 3 * x716 + 10
cod716 = solve(lambda c: (c + 40) + b716 + c + b716 == 360, range(1, 180))
pos = rays716(cod716 + 40, b716, cod716, b716)
assert (pos["Q"] - pos["P"]) % 360 == 180  # P, O, Q in a straight line
poc716 = pos["C"] - pos["P"]
REWRITES["g1-l5-716"] = (
    "Two bisectors in a straight line",
    r"Four rays \(OA\), \(OB\), \(OC\) and \(OD\) go round the point \(O\) in that order, so \(\angle AOB+\angle BOC+\angle COD+\angle DOA=360^\circ\). \(OP\) bisects \(\angle AOB\) and \(OQ\) bisects \(\angle COD\), and \(P\), \(O\) and \(Q\) lie on a straight line.",
    [part("a", r"\(\angle BOC=(3x+10)^\circ\) and \(\angle DOA=(5x-30)^\circ\). Find \(x\).", 3, "1.2", num(str(x716)),
          [r"Let \(\angle AOB=2p\) and \(\angle COD=2q\). Write \(\angle POQ\) (through \(B\) and \(C\)) and \(\angle QOP\) (through \(D\) and \(A\)).",
           r"Both of these are \(180^\circ\). What does that tell you about \(\angle BOC\) and \(\angle DOA\)?"],
          [("M", 1, r"Let \(\angle AOB=2p\), \(\angle COD=2q\). Going round through \(B\) and \(C\): \(p+\angle BOC+q=180^\circ\)."),
           ("M", 1, r"Going round the other way through \(D\) and \(A\): \(q+\angle DOA+p=180^\circ\). So \(\angle BOC=\angle DOA\)."),
           ("A", 1, r"\(3x+10=5x-30\), so \(x=20\).")], "22.5"),
     part("b", r"\(\angle AOB\) is \(40^\circ\) larger than \(\angle COD\). Find \(\angle COD\), in degrees.", 2, "1.2", num(str(cod716), u=DEG),
          [r"\(\angle BOC=\angle DOA=70^\circ\). What is left for the other two angles?",
           r"\(\angle AOB+\angle COD=220^\circ\)."],
          [("M", 1, r"\(\angle AOB+\angle COD=360^\circ-70^\circ-70^\circ=220^\circ\)."),
           ("A", 1, r"\(2\angle COD+40^\circ=220^\circ\), so \(\angle COD=90^\circ\).")], "110"),
     part("c", r"Find \(\angle POC\), in degrees.", 2, "1.2", num(str(poc716), u=DEG),
          [r"\(\angle POC=\angle POB+\angle BOC\).", r"\(\angle AOB=130^\circ\)."],
          [("M", 1, r"\(\angle AOB=130^\circ\), so \(\angle POB=65^\circ\)."),
           ("A", 1, r"\(\angle POC=65^\circ+70^\circ=135^\circ\)")], "160")],
    [x716, cod716, poc716])
assert (x716, cod716, poc716) == (20, 90, 135)


# ------------------------------------------------- 1.3, d4: folding a strip of paper
def fold(theta):
    """Strip 0 <= y <= 1 folded along PQ (P on top, Q on bottom, crease at theta to the edges).

    Returns angle PRQ, RP and RQ, where R is where the folded top edge meets the bottom edge."""
    P = (0.0, 1.0)
    Q = (1 / math.tan(math.radians(theta)), 0.0)
    d = unit(-2 * theta)  # the top edge to the right of P, reflected in PQ
    R, s, _ = meet(P, d, (0.0, 0.0), (1.0, 0.0))
    assert s > 0 and R[0] < Q[0]
    return at(P, R, Q), math.dist(R, P), math.dist(R, Q), at(Q, P, R), at(P, Q, R)


prq, rp, rq, qpr, pqr = fold(64)
assert close(prq, 52) and close(rp, rq) and close(qpr, 64) and close(pqr, 64)
theta717 = solve(lambda t: close(fold(t)[0], 4 * fold(t)[3]), range(1, 90))
REWRITES["g1-l5-717"] = (
    "Folding a strip of paper",
    r"A long strip of paper has straight, parallel top and bottom edges. It is folded along a straight crease \(PQ\), with \(P\) on the top edge and \(Q\) on the bottom edge. The part of the strip to the right of \(PQ\) is folded over on top of the rest. After folding, the part of the top edge that was to the right of \(P\) runs from \(P\) down to the bottom edge, meeting it at \(R\).",
    [part("a", r"The crease makes an acute angle of \(64^\circ\) with each edge. Find \(\angle PRQ\), in degrees.", 3, "1.3", num(str(round(prq)), u=DEG),
          [r"Folding does not change angles. What is \(\angle QPR\)?",
           r"Use alternate angles to find \(\angle PQR\), then the angle sum of triangle \(PQR\)."],
          [("M", 1, r"Before folding, the top edge to the right of \(P\) made \(64^\circ\) with \(PQ\), so after folding \(\angle QPR=64^\circ\)."),
           ("M", 1, r"Alternate angles (the edges are parallel): \(\angle PQR=64^\circ\)."),
           ("A", 1, r"\(\angle PRQ=180^\circ-128^\circ=52^\circ\)")], "64"),
     part("b", r"\(PR=7.5\) cm. Find the length of \(QR\), in cm.", 2, "1.3", num("7.5", u="cm"),
          [r"Look at the two angles you found in part (a).", r"Triangle \(PQR\) has two equal angles."],
          [("M", 1, r"\(\angle QPR=\angle PQR\), so triangle \(PQR\) is isosceles with \(RP=RQ\)."),
           ("A", 1, r"\(QR=7.5\) cm")], "15"),
     part("c", r"A second strip is folded in the same way, and this time \(\angle PRQ\) is 4 times \(\angle QPR\). Find the acute angle between the crease and the edges, in degrees.", 2, "1.3", num(str(theta717), u=DEG),
          [r"Call the acute angle \(\theta\). Part (a) shows \(\angle QPR=\angle PQR=\theta\).", r"Then \(\angle PRQ=180^\circ-2\theta\)."],
          [("M", 1, r"\(180-2\theta=4\theta\)"),
           ("A", 1, r"\(\theta=30^\circ\)")], "36")],
    [52, "7.5", theta717])
assert theta717 == 30


# ------------------------------------------------- 1.4, d5: cutting an isosceles triangle into two isosceles triangles
def lin_pairs(t):
    """Values of x making two of the three angles (each c0 + c1*x) equal; None means always equal."""
    out = []
    for i in range(3):
        for j in range(i + 1, 3):
            c0, c1 = t[i][0] - t[j][0], t[i][1] - t[j][1]
            if c1:
                out.append(F(-c0) / c1)
            elif c0 == 0:
                out.append(None)
    return out


def isosceles(t, x):
    vals = [c0 + c1 * x for c0, c1 in t]
    return len(set(vals)) < 3


def base_cuts():
    """Apex angles a of AB = AC for which a line BD (D on AC) gives two isosceles triangles."""
    found = set()
    for num_ in range(1, 180 * 84):
        a = F(num_, 84)
        b = (180 - a) / 2
        abd = [(a, 0), (0, 1), (180 - a, -1)]        # angles of ABD with x = angle ABD
        bdc = [(b, -1), (b, 0), (a, 1)]              # angles of BDC
        for x in lin_pairs(abd) + lin_pairs(bdc):
            if x is not None and 0 < x < b and isosceles(abd, x) and isosceles(bdc, x):
                found.add(a)
    return sorted(found)


def apex_cuts():
    """Apex angles a for which a line AD (D on BC) gives two isosceles triangles."""
    found = set()
    for num_ in range(1, 180 * 84):
        a = F(num_, 84)
        b = (180 - a) / 2
        abd = [(b, 0), (0, 1), (180 - b, -1)]        # y = angle BAD
        adc = [(b, 0), (a, -1), (180 - b - a, 1)]
        for y in lin_pairs(abd) + lin_pairs(adc):
            if y is not None and 0 < y < a and isosceles(abd, y) and isosceles(adc, y):
                found.add(a)
    return sorted(found)


cuts719 = base_cuts()
apex719 = apex_cuts()
assert cuts719 == [F(180, 7), 36] and apex719 == [90, 108], (cuts719, apex719)
REWRITES["g1-l5-719"] = (
    "One cut, two isosceles triangles",
    r"In triangle \(ABC\), \(AB=AC\). One straight cut through a vertex divides the triangle into two smaller triangles, and both of them are isosceles. Give each answer in degrees.",
    [part("a", r"The cut goes from \(B\) to a point \(D\) on \(AC\). There are two possible values of \(\angle BAC\). Find the larger one.", 4, "1.4", num(str(cuts719[-1]), u=DEG),
          [r"Let \(\angle BAC=a\). In triangle \(BDC\), \(\angle BDC\) is an exterior angle of triangle \(ABD\), so it is larger than \(a\). Which pairs of angles could be equal in each small triangle?",
           r"Try \(DA=DB\) in triangle \(ABD\), which gives \(\angle BDC=2a\), with either \(BD=BC\) or \(CB=CD\) in triangle \(BDC\)."],
          [("M", 1, r"Let \(\angle BAC=a\), so \(\angle C=90^\circ-\frac a2\). The only choice for triangle \(ABD\) that leads to an answer is \(DA=DB\) (\(BA=BD\) leaves no isosceles triangle \(BDC\), and \(AB=AD\) puts \(D\) at \(C\)), so \(\angle ABD=a\) and \(\angle BDC=2a\)."),
           ("M", 1, r"In triangle \(BDC\), \(CB=CD\) gives \(\angle CBD=\angle BDC=2a\), and the angle sum of triangle \(BDC\) then makes \(\angle BAC=\frac{180}{7}^\circ\) (see part (b)). (\(DB=DC\) would need \(\angle BDC=180-2C=a\), not \(2a\).)"),
           ("M", 1, r"\(BD=BC\) gives \(\angle BDC=\angle C\): \(2a=90-\frac a2\), so \(a=36\)."),
           ("A", 1, r"The larger value is \(36^\circ\).")], "45"),
     part("b", r"Find the smaller possible value of \(\angle BAC\) in part (a), as a fraction in its simplest form.", 2, "1.4", frac("180/7", r"\frac{180}{7}"),
          [r"Look again at the case \(CB=CD\) in triangle \(BDC\).", r"The angles of triangle \(BDC\) are \(2a\), \(2a\) and \(90-\frac a2\)."],
          [("M", 1, r"\(2a+2a+90-\frac a2=180\), so \(\frac72a=90\)."),
           ("A", 1, r"\(a=\frac{180}{7}\)")], "20"),
     part("c", r"Instead, the cut goes from \(A\) to a point on \(BC\), and \(\angle BAC\) is obtuse. Find \(\angle BAC\).", 1, "1.4", num(str(apex719[-1]), u=DEG),
          [r"Let the cut be \(AD\). Try making triangle \(ABD\) have equal angles at \(A\) and \(B\).",
           r"If \(\angle BAD=\angle B\), then the other triangle must have \(CA=CD\)."],
          [("A", 1, r"With \(\angle BAD=\angle B=b\) and \(CA=CD\): \(\angle CAD=\angle CDA=2b\), so \(a=3b\) and \(5b=180\): \(b=36\), \(\angle BAC=108^\circ\).")], "120")],
    [36, F(180, 7), 108])

# Honest labels after the independent audit (20 Dec 2026), applied with relabel_difficulty.py.
DIFFICULTY["g1-l4-017"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l4-019"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l4-020"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l4-021"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l4-703"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l4-707"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l4-708"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l4-710"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l4-715"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l4-718"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l4-720"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l4-721"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l5-007"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l5-008"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l5-702"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l5-704"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l5-706"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l5-711"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l5-712"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l5-713"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l5-714"] = 5  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l5-716"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l5-717"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g1-l5-719"] = 5  # independent audit, 20 Dec 2026

assert len(REWRITES) == 24, len(REWRITES)


if __name__ == "__main__":
    sys.exit(run(REWRITES, DIFFICULTY, verify_only="--verify" in sys.argv))
