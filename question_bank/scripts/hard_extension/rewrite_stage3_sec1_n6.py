"""Stage 3 round 4: rewrite overrated Sec 1 N6 (functions and graphs) hard questions (21 December 2026).

Each question keeps its stable key, topic, part outcomes, number of parts and total marks.
Every answer is recomputed below by brute force over grids of points or exact arithmetic,
independently of the written solutions, and each search also checks that no other value
fits the wording. None of these questions had a figure. The write, metadata, packet and
repin steps are shared with rewrite_stage3_sec1_n1.py.

    python rewrite_stage3_sec1_n6.py            # write, update metadata, packets, verify
    python rewrite_stage3_sec1_n6.py --verify   # verify only
"""
from __future__ import annotations

import sys
from fractions import Fraction as F

import rewrite_stage3_sec1_n1 as base
from lib import alg, frac, num, part
from rewrite_stage3_sec1_n1 import run, solve

base.NOTE = ("Rewritten on 21 Dec 2026 (stage 3, round 4) to be a genuine hard question; "
             "needs re-approval before publishing.")

REWRITES = {}
# Honest labels: one key idea each is d4; two linked ideas or a real search is d5.
DIFFICULTY = {  # honest labels from the independent audit, 21 Dec 2026
    "n6-l4-019": 3,
    "n6-l4-021": 3,
    "n6-l4-707": 3,
    "n6-l4-710": 4,
    "n6-l4-712": 4,
    "n6-l4-715": 4,
    "n6-l4-716": 4,
    "n6-l4-720": 3,
    "n6-l5-008": 4,
    "n6-l5-706": 3,
    "n6-l5-708": 4,
    "n6-l5-711": 4,
    "n6-l5-713": 4,
    "n6-l5-714": 4,
    "n6-l5-717": 3,
    "n6-l5-719": 4,
    "n6-l5-722": 3,
}


def ex(e, latex, *variables, form="any"):
    return alg("symbolic_equivalence", e, latex, variables=variables, config={"form": form})


def fr(x):
    x = F(x)
    return frac(f"{x.numerator}/{x.denominator}", rf"\frac{{{x.numerator}}}{{{x.denominator}}}" if x > 0
                else rf"-\frac{{{-x.numerator}}}{{{x.denominator}}}")


def dec(x):
    x = F(x)
    s = f"{float(x):g}"
    assert F(s) == x, x
    return s


def area(*pts):
    """Shoelace area of a polygon with vertices in order."""
    s = 0
    for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]):
        s += F(x1) * F(y2) - F(x2) * F(y1)
    return abs(s) / 2


def grad(p, q):
    return F(q[1] - p[1], 1) / F(q[0] - p[0], 1)


HALVES = [F(k, 2) for k in range(-80, 81)]

# ------------------------------------------------- 6.3, d4: the mean of ten values is the middle value
lines019 = [(a, b) for a in HALVES for b in HALVES
            if sum(a * x + b for x in range(1, 11)) == 185 and 20 * a + b == 62]
assert lines019 == [(3, 2)]
y019 = -4 * lines019[0][0] + lines019[0][1]
REWRITES["n6-l4-019"] = (
    "Ten values of a linear function",
    "",
    [part(None, r"For the linear function \(y=ax+b\), the values of \(y\) when \(x=1,2,3,\ldots,10\) add up to 185. When \(x=20\), \(y=62\). Find the value of \(y\) when \(x=-4\).", 4, "6.3", num(str(y019)),
          [r"The ten values of \(y\) go up in equal steps. What is their mean, and at which value of \(x\) does \(y\) equal the mean?",
           r"Pair the values: \(x=1\) with \(x=10\), \(x=2\) with \(x=9\), and so on. Each pair adds to the same total."],
          [("M", 1, r"The values go up in equal steps, so their mean, \(18.5\), is the value of \(y\) halfway between \(x=1\) and \(x=10\), that is at \(x=5.5\)."),
           ("M", 1, r"From \((5.5,\,18.5)\) to \((20,\,62)\): gradient \(=\frac{43.5}{14.5}=3\)."),
           ("M", 1, r"So \(y=3x+b\) with \(62=60+b\): \(b=2\)."),
           ("A", 1, r"\(y=3\times(-4)+2=-10\)")], "-14")],
    [y019])
assert y019 == -10

# ------------------------------------------------- 6.5, d4: equal and opposite gradients mean symmetry
A021, B021 = (-2, 1), (10, 1)
xs021 = [F(k, 24) for k in range(-24 * 30, 24 * 30 + 1)]
pts021 = [(x, 2 * x - 3) for x in xs021 if x not in (-2, 10) and 2 * x - 3 > 1
          and grad(A021, (x, 2 * x - 3)) == -grad(B021, (x, 2 * x - 3))]
assert pts021 == [(4, 5)]
g021 = grad(A021, pts021[0])
REWRITES["n6-l4-021"] = (
    "Equal and opposite gradients",
    "",
    [part(None, r"\(A\) is the point \((-2,\,1)\) and \(B\) is the point \((10,\,1)\). The point \(P\) lies on the line \(y=2x-3\), above the line \(AB\). The gradient of \(AP\) is the negative of the gradient of \(BP\). Find the gradient of \(AP\). Give your answer as a fraction.", 4, "6.5", fr(g021),
          [r"Sketch \(A\), \(B\) and a point \(P\) above them. If \(AP\) rises as steeply as \(BP\) falls, what does the triangle \(ABP\) look like?",
           r"The rise from \(A\) to \(P\) equals the rise from \(B\) to \(P\), so the two runs must be equal too. Where is \(P\) across from \(A\) and \(B\)?"],
          [("M", 1, r"\(A\) and \(B\) are at the same height, so the rise to \(P\) is the same from both. Equal and opposite gradients then need equal runs."),
           ("M", 1, r"So \(P\) is directly above the midpoint of \(AB\): \(x=4\)."),
           ("M", 1, r"On \(y=2x-3\): \(P=(4,\,5)\)."),
           ("A", 1, r"Gradient of \(AP=\frac{5-1}{4-(-2)}=\frac{2}{3}\)")], "-2/3")],
    [f"{g021.numerator}/{g021.denominator}"])
assert g021 == F(2, 3)

# ------------------------------------------------- 6.1, d4: turn the side through a right angle
A707, B707 = (1, 2), (4, 6)


def is_square(p, q, r, s):
    sides = [(q[0] - p[0], q[1] - p[1]), (r[0] - q[0], r[1] - q[1]), (s[0] - r[0], s[1] - r[1]), (p[0] - s[0], p[1] - s[1])]
    lengths = {u * u + v * v for u, v in sides}
    right = all(sides[i][0] * sides[i + 1][0] + sides[i][1] * sides[i + 1][1] == 0 for i in range(3))
    return len(lengths) == 1 and right and 0 not in lengths


squares707 = [(c, d) for c in ((x, y) for x in range(-15, 16) for y in range(-15, 16))
              for d in ((x, y) for x in range(-15, 16) for y in range(-15, 16)) if is_square(A707, B707, c, d)]
assert sorted(squares707) == [((0, 9), (-3, 5)), ((8, 3), (5, -1))]
area707 = area(A707, B707, *squares707[0])
c707 = [c for c, d in squares707 if d[0] < 0][0][1]
REWRITES["n6-l4-707"] = (
    "A tilted square",
    r"\(ABCD\) is a square, with its vertices labelled in order. \(A\) is the point \((1,\,2)\) and \(B\) is the point \((4,\,6)\).",
    [part("a", r"Find the area of the square, in square units.", 2, "6.1", num(str(area707)),
          [r"The square is tilted. Draw the smallest rectangle with sides along the grid lines that contains it.",
           r"The side \(AB\) goes 3 across and 4 up. The surrounding square is \(7\times7\); take away four right-angled triangles."],
          [("M", 1, r"The square fits in a \(7\times7\) grid square with four triangles of legs 3 and 4 cut off."),
           ("A", 1, r"\(49-4\times\frac{1}{2}\times3\times4=25\)")], "24"),
     part("b", r"There are two such squares. In one of them, \(D\) has a negative \(x\)-coordinate. For that square, find the \(y\)-coordinate of \(C\).", 3, "6.1", num(str(c707)),
          [r"From \(A\) to \(B\) is 3 across and 4 up. Turn this step through a right angle.",
           r"A quarter turn of '3 across, 4 up' is '4 back, 3 up' (or '4 across, 3 down'). Which one gives \(D\) a negative \(x\)-coordinate?"],
          [("M", 1, r"\(BC\) and \(AD\) are \(AB\) turned through a right angle: either 4 left and 3 up, or 4 right and 3 down."),
           ("M", 1, r"4 left and 3 up from \(A\) gives \(D=(-3,\,5)\), with a negative \(x\)-coordinate."),
           ("A", 1, r"\(C=(4-4,\,6+3)=(0,\,9)\): the \(y\)-coordinate is 9.")], "3")],
    [area707, c707])
assert (area707, c707) == (25, 9)

# ------------------------------------------------- 6.3, d4: a family of lines through one point
xs710 = [F(k, 4) for k in range(-80, 81)]
fixed710 = [x for x in xs710 if len({k * x + 2 * k + 3 for k in range(-5, 6)}) == 1]
ks710 = [k for k in range(-500, 501) if k != 0 and F(-(2 * k + 3), k).denominator == 1]
assert fixed710 == [-2] and sorted(ks710) == [-3, -1, 1, 3]
REWRITES["n6-l4-710"] = (
    "A family of lines",
    r"For each number \(k\), the equation \(y=kx+2k+3\) gives a straight line.",
    [part("a", r"There is one point that lies on the line for every value of \(k\). Find the \(x\)-coordinate of this point.", 2, "6.3", num(str(fixed710[0])),
          [r"Collect the terms that contain \(k\).",
           r"\(y=k(x+2)+3\). For which \(x\) does \(k\) stop mattering?"],
          [("M", 1, r"\(y=k(x+2)+3\)."),
           ("A", 1, r"When \(x=-2\), \(y=3\) whatever \(k\) is. The \(x\)-coordinate is \(-2\).")], "3"),
     part("b", r"For how many integers \(k\), with \(k\ne0\), does the line cross the \(x\)-axis at a point whose \(x\)-coordinate is an integer?", 3, "6.3", num(str(len(ks710))),
          [r"Put \(y=0\) and find \(x\) in terms of \(k\).",
           r"\(x=-2-\frac{3}{k}\). When is \(\frac{3}{k}\) an integer?"],
          [("M", 1, r"\(0=k(x+2)+3\) gives \(x=-2-\frac{3}{k}\)."),
           ("M", 1, r"This is an integer exactly when \(k\) divides 3."),
           ("A", 1, r"\(k=1,-1,3,-3\): 4 integers.")], "2")],
    [fixed710[0], len(ks710)])

# ------------------------------------------------- 6.4, d4: which lines stay out of the third quadrant
def enters_third(a, b):
    xs = [F(-k, 100) for k in range(1, 100001)]
    return any(a * x + b < 0 for x in xs[::97] + [F(-1, 1000), F(-10 ** 6)])


lines712 = [(a, b) for a in range(-3, 4) for b in range(-3, 4) if a != 0 and not enters_third(a, b)]
whole712 = [(a, b) for a, b in lines712 if F(-b, a).denominator == 1]
assert sorted(lines712) == [(a, b) for a in (-3, -2, -1) for b in (0, 1, 2, 3)]
REWRITES["n6-l4-712"] = (
    "Lines that miss a quadrant",
    r"A straight line \(y=ax+b\) is drawn, where \(a\) and \(b\) are integers from \(-3\) to 3 and \(a\ne0\). The third quadrant is the part of the plane where \(x<0\) and \(y<0\) (not including the axes).",
    [part("a", r"How many of these lines do not pass through the third quadrant?", 3, "6.4", num(str(len(lines712))),
          [r"Think about the graph far to the left, where \(x\) is a large negative number. Then think about it just to the left of the \(y\)-axis.",
           r"If \(a>0\), what happens to \(y\) as \(x\) becomes very negative? If \(a<0\), what is the lowest the line gets for \(x<0\)?"],
          [("M", 1, r"If \(a>0\), \(y\) is negative far to the left, so the line enters the third quadrant."),
           ("M", 1, r"If \(a<0\), \(y\) goes down as \(x\) goes up, so for \(x<0\) every \(y\) is bigger than \(b\). The line misses the third quadrant exactly when \(b\ge0\)."),
           ("A", 1, r"\(a=-1,-2,-3\) and \(b=0,1,2,3\): \(3\times4=12\) lines.")], "21"),
     part("b", r"How many of the lines in part (a) cross the \(x\)-axis at a point whose \(x\)-coordinate is an integer?", 2, "6.4", num(str(len(whole712))),
          [r"The line crosses the \(x\)-axis where \(x=-\frac{b}{a}\).",
           r"Go through \(b=0,1,2,3\) in turn."],
          [("M", 1, r"\(b=0\): all 3 lines (crossing at 0). Otherwise \(a\) must divide \(b\): \(a=-1\) with \(b=1,2,3\); \(a=-2\) with \(b=2\); \(a=-3\) with \(b=3\)."),
           ("A", 1, r"\(3+3+1+1=8\)")], "6")],
    [len(lines712), len(whole712)])
assert len(lines712) == 12 and len(whole712) == 8

# ------------------------------------------------- 6.1, d4: a robot's moves leave an invariant
def reachable(limit=14):
    seen, frontier = {(0, 0)}, [(0, 0)]
    while frontier:
        nxt = []
        for x, y in frontier:
            for dx, dy in ((2, 1), (1, 2)):
                p = (x + dx, y + dy)
                if p[0] <= limit and p[1] <= limit and p not in seen:
                    seen.add(p)
                    nxt.append(p)
        frontier = nxt
    return seen


moves715 = [(a, b) for a in range(0, 30) for b in range(0, 30) if (2 * a + b, a + 2 * b) == (10, 11)]
assert moves715 == [(3, 4)]
grid715 = [p for p in reachable() if 1 <= p[0] <= 10 and 1 <= p[1] <= 10]
assert sorted(grid715) == sorted((x, y) for x in range(1, 11) for y in range(1, 11)
                                 if (x + y) % 3 == 0 and y <= 2 * x and x <= 2 * y)
REWRITES["n6-l4-715"] = (
    "A robot on a grid",
    r"A robot starts at the origin \(O(0,\,0)\). Each move takes it either 2 units right and 1 unit up, or 1 unit right and 2 units up. It can make as many moves as it likes, of either kind, in any order.",
    [part("a", r"The robot ends at the point \((10,\,11)\). How many of its moves were of the first kind (2 right and 1 up)?", 3, "6.1", num(str(moves715[0][0])),
          [r"What does every move do to \(x+y\)? Use this to find the total number of moves.",
           r"Every move adds 3 to \(x+y\), so there were 7 moves. Now compare how far right the robot went."],
          [("M", 1, r"Each move adds 3 to \(x+y\). \(10+11=21\), so there were 7 moves."),
           ("M", 1, r"If \(a\) moves are of the first kind, the \(x\)-coordinate is \(2a+(7-a)=a+7\)."),
           ("A", 1, r"\(a+7=10\), so \(a=3\).")], "4"),
     part("b", r"How many points \((x,\,y)\) with \(x\) and \(y\) both whole numbers from 1 to 10 can the robot reach?", 2, "6.1", num(str(len(grid715))),
          [r"From part (a): which values of \(x+y\) are possible? Also, can the robot ever be more than twice as far up as across?",
           r"A point can be reached exactly when \(x+y\) is a multiple of 3, \(y\le2x\) and \(x\le2y\). Go through \(x+y=3,6,\ldots,18\)."],
          [("M", 1, r"With \(n\) moves, \(x+y=3n\) and \(x\) can be anything from \(n\) to \(2n\). For \(x+y=3,6,9,12,15,18\) the points with \(1\le x,y\le10\) number \(2,3,4,5,6,3\)."),
           ("A", 1, r"\(2+3+4+5+6+3=23\)")], "33")],
    [moves715[0][0], len(grid715)])
assert len(grid715) == 23


# ------------------------------------------------- 6.3, d4: a linear machine used twice
def twice(a, b, x):
    return a * (a * x + b) + b


THIRDS = [F(k, 3) for k in range(-60, 61)]
machines = [(a, b) for a in THIRDS for b in THIRDS if all(twice(a, b, x) == 9 * x + 8 for x in (0, 1, 2))]
assert sorted(machines) == [(-3, -4), (3, 2)]
q716 = solve(lambda q: all(twice(2, 5, x) == 4 * x + q for x in range(-3, 4)), range(-100, 101))
s716 = sum(a + b for a, b in machines)
REWRITES["n6-l4-716"] = (
    "A machine used twice",
    r"A number machine takes a number \(x\) and gives out \(ax+b\), where \(a\) and \(b\) are fixed numbers. The output can be fed straight back into the same machine.",
    [part("a", r"For the machine with \(a=2\) and \(b=5\), feeding a number \(x\) through the machine twice gives out \(4x+q\). Find \(q\).", 2, "6.3", num(str(q716)),
          [r"After one pass the number is \(2x+5\).",
           r"Put \(2x+5\) in place of \(x\) in \(2x+5\)."],
          [("M", 1, r"\(2(2x+5)+5\)"),
           ("A", 1, r"\(=4x+15\), so \(q=15\).")], "10"),
     part("b", r"For a different machine, feeding any number \(x\) through it twice always gives out \(9x+8\). Find the sum of all the possible outputs when the number 1 is fed through this machine once.", 3, "6.3", num(str(s716)),
          [r"Twice through gives \(a(ax+b)+b=a^2x+ab+b\). Compare this with \(9x+8\).",
           r"\(a^2=9\) has two answers. Find \(b\) for each one."],
          [("M", 1, r"\(a^2x+(a+1)b=9x+8\) for every \(x\), so \(a^2=9\) and \((a+1)b=8\)."),
           ("M", 1, r"\(a=3\): \(b=2\), so \(y=3x+2\). \(a=-3\): \(-2b=8\), \(b=-4\), so \(y=-3x-4\)."),
           ("A", 1, r"Outputs for 1: \(5\) and \(-7\). Sum \(=-2\).")], "5")],
    [q716, s716])
assert (q716, s716) == (15, -2)

# ------------------------------------------------- 6.5, d4: two lines with opposite gradients through P
P720 = (2, 3)
area720a = area((0, 0), (8, 0), (0, 4))
assert all(F(3) + F(-1, 2) * (x - 2) == F(-x, 2) + 4 for x in range(-5, 6))
ms720 = [F(k, 20) for k in range(1, 400)
         if area((2 - 3 / F(k, 20), 0), (2 + 3 / F(k, 20), 0), P720) == 12]
assert ms720 == [F(3, 4)]
REWRITES["n6-l4-720"] = (
    "Opposite gradients through a point",
    r"\(P\) is the point \((2,\,3)\) and \(O\) is the origin.",
    [part("a", r"The line through \(P\) with gradient \(-\frac{1}{2}\) meets the \(x\)-axis at \(A\) and the \(y\)-axis at \(B\). Find the area of triangle \(OAB\), in square units.", 2, "6.5", num(str(area720a)),
          [r"From \(P\), how far right must you go for the line to drop 3 units to the \(x\)-axis?",
           r"From \(P\), going 2 left raises the line by 1."],
          [("M", 1, r"Dropping 3 needs 6 across, so \(A=(8,\,0)\); going 2 left from \(P\) rises 1, so \(B=(0,\,4)\)."),
           ("A", 1, r"Area \(=\frac{1}{2}\times8\times4=16\)")], "12"),
     part("b", r"Two lines pass through \(P\): one has gradient \(m\) and the other has gradient \(-m\), where \(m>0\). Together with the \(x\)-axis they form a triangle of area 12 square units. Find \(m\). Give your answer as a fraction.", 3, "6.5", fr(ms720[0]),
          [r"Both lines drop 3 units from \(P\) to the \(x\)-axis. How far across does each one go?",
           r"A line of gradient \(m\) goes \(\frac{3}{m}\) across while it drops 3. The base of the triangle is therefore \(\frac{6}{m}\) and its height is 3."],
          [("M", 1, r"Each line meets the \(x\)-axis \(\frac{3}{m}\) away from \(x=2\), one on each side, so the base is \(\frac{6}{m}\)."),
           ("M", 1, r"The height is the \(y\)-coordinate of \(P\), 3, so the area is \(\frac{1}{2}\times\frac{6}{m}\times3=\frac{9}{m}\)."),
           ("A", 1, r"\(\frac{9}{m}=12\), so \(m=\frac{3}{4}\).")], "4/3")],
    [area720a, "3/4"])
assert area720a == 16

# ------------------------------------------------- 6.1, d5: shortest route via a point on the x-axis
A008, B008 = (1, 3), (7, 5)


def route(x):
    return ((x - 1) ** 2 + 9) ** 0.5 + ((x - 7) ** 2 + 25) ** 0.5


best008 = min((F(k, 400) for k in range(-4000, 4001)), key=lambda x: route(float(x)))
assert best008 == F(13, 4)
assert (F(13, 4) - 1) / (7 - F(13, 4)) == F(3, 5)
REWRITES["n6-l5-008"] = (
    "The shortest way via the river",
    "",
    [part(None, r"A river runs along the \(x\)-axis. Ali walks in a straight line from \(A(1,\,3)\) to a point \(P\) on the river, and then in a straight line from \(P\) to \(B(7,\,5)\). Find the \(x\)-coordinate of \(P\) that makes the total distance \(AP+PB\) as short as possible. Give your answer as a fraction.", 5, "6.1", fr(best008),
          [r"Reflect \(B\) in the \(x\)-axis to \(B'\). Why is \(PB\) always equal to \(PB'\)?",
           r"\(AP+PB'\) is shortest when \(A\), \(P\) and \(B'\) lie on one straight line. Where does the line \(AB'\) cross the \(x\)-axis?"],
          [("M", 1, r"Reflect \(B\) in the \(x\)-axis: \(B'=(7,\,-5)\). For any \(P\) on the axis, \(PB=PB'\)."),
           ("M", 1, r"\(AP+PB'\) is shortest when \(P\) is on the straight line \(AB'\)."),
           ("M", 1, r"From \(A\) to \(B'\): 6 across and 8 down, gradient \(-\frac{4}{3}\)."),
           ("M", 1, r"To drop 3 from \(A\) to the axis, go \(3\times\frac{3}{4}=\frac{9}{4}\) across."),
           ("A", 1, r"\(x=1+\frac{9}{4}=\frac{13}{4}\)")], "4")],
    ["13/4"])

# ------------------------------------------------- 6.5/6.4/6.1, d4: same base, parallel line, both sides
A706, B706, C706 = (-3, 0), (3, 4), (6, 0)
c706 = solve(lambda c: all(grad(A706, B706) * x + c == y for x, y in (A706, B706)), HALVES)
d706 = solve(lambda d: grad(A706, B706) * 6 + d == 0, HALVES)
ys706 = [F(k, 4) for k in range(-200, 201) if area(A706, B706, (0, F(k, 4))) == area(A706, B706, C706)]
assert sorted(ys706) == [-4, 8]
REWRITES["n6-l5-706"] = (
    "A triangle and a parallel line",
    r"The points \(A(-3,\ 0)\), \(B(3,\ 4)\) and \(C(6,\ 0)\) are plotted on a coordinate grid.",
    [part("a", r"Find the gradient of \(AB\). Give your answer as a fraction.", 1, "6.5", fr(grad(A706, B706)),
          [r"Rise over run.",
           r"From \(A\) to \(B\): 6 across, 4 up."],
          [("A", 1, r"\(\frac{4}{6}=\frac{2}{3}\)")], "3/2"),
     part("b", r"Find the gradient of \(BC\). Give your answer as a fraction.", 1, "6.5", fr(grad(B706, C706)),
          [r"Going from \(B\) to \(C\), does the line go up or down?",
           r"3 across and 4 down."],
          [("A", 1, r"\(-\frac{4}{3}\)")], "4/3"),
     part("c", r"The line \(AB\) has equation \(y=mx+c\). Find the value of \(c\).", 2, "6.4", num(str(c706)),
          [r"Use \(m=\frac{2}{3}\) and one of the points.",
           r"Substitute \(A(-3,\,0)\)."],
          [("M", 1, r"\(0=\frac{2}{3}\times(-3)+c\)"),
           ("A", 1, r"\(c=2\)")], "-2"),
     part("d", r"The line through \(C\) parallel to \(AB\) crosses the \(y\)-axis at \((0,\ d)\). Find \(d\).", 1, "6.4", num(str(d706)),
          [r"Parallel lines have the same gradient.",
           r"Substitute \(C(6,\,0)\) into \(y=\frac{2}{3}x+d\)."],
          [("A", 1, r"\(0=4+d\), so \(d=-4\).")], "4"),
     part("e", r"The point \(E\) is on the \(y\)-axis, and triangle \(ABE\) has the same area as triangle \(ABC\). \(E\) is not the point \((0,\ d)\) from part (d). Find the \(y\)-coordinate of \(E\).", 3, "6.1", num(str(max(ys706))),
          [r"Triangles on the same base \(AB\) have equal areas when their third corners are the same distance from \(AB\). Where are all such points?",
           r"They lie on two lines parallel to \(AB\), one on each side. Part (d) gives one of them."],
          [("M", 1, r"Same base \(AB\) and same area means the same distance from line \(AB\): \(E\) lies on a line parallel to \(AB\)."),
           ("M", 1, r"The line through \(C\) crosses the \(y\)-axis 6 units below \(AB\) (at \(-4\) against 2). The other parallel line is 6 units above: \(y=\frac{2}{3}x+8\)."),
           ("A", 1, r"\(E=(0,\,8)\): the \(y\)-coordinate is 8.")], "-4")],
    [f"{grad(A706, B706).numerator}/{grad(A706, B706).denominator}", "-4/3", c706, d706, max(ys706)])
assert (c706, d706, max(ys706)) == (2, -4, 8)

# ------------------------------------------------- 6.1, d5: a triangle from the midpoints of its sides
P708, Q708, R708 = (2, 3), (6, 1), (5, 6)   # midpoints of BC, CA, AB


def mid(p, q):
    return (F(p[0] + q[0], 2), F(p[1] + q[1], 2))


tri708 = [(a, b, c) for a in ((x, y) for x in range(-20, 21) for y in range(-20, 21))
          for b in [(2 * R708[0] - a[0], 2 * R708[1] - a[1])]
          for c in [(2 * P708[0] - b[0], 2 * P708[1] - b[1])]
          if mid(c, a) == Q708]
assert tri708 == [((9, 4), (1, 8), (3, -2))]
A708, B708, C708 = tri708[0]
REWRITES["n6-l5-708"] = (
    "A triangle from its midpoints",
    r"\(ABC\) is a triangle. The midpoint of \(BC\) is \(P(2,\,3)\), the midpoint of \(CA\) is \(Q(6,\,1)\) and the midpoint of \(AB\) is \(R(5,\,6)\).",
    [part("a", r"Find the \(y\)-coordinate of \(C\).", 3, "6.1", num(str(C708[1])),
          [r"Joining the midpoints of two sides gives a line parallel to the third side and half as long. What shape is \(CPRQ\)?",
           r"\(CPRQ\) is a parallelogram, so the step from \(R\) to \(P\) equals the step from \(Q\) to \(C\)."],
          [("M", 1, r"\(PR\) is parallel to \(CA\) and half its length, so \(PR=CQ\) as steps: \(CPRQ\) is a parallelogram."),
           ("M", 1, r"From \(R\) to \(P\) is 3 left and 3 down, so from \(Q\) to \(C\) is also 3 left and 3 down."),
           ("A", 1, r"\(C=(3,\,-2)\): the \(y\)-coordinate is \(-2\).")], "-1"),
     part("b", r"Find the gradient of \(BC\).", 1, "6.1", num(str(grad(B708, C708))),
          [r"Which line through two of the midpoints is parallel to \(BC\)?",
           r"\(QR\) is parallel to \(BC\)."],
          [("A", 1, r"Gradient of \(QR=\frac{6-1}{5-6}=-5\), so the gradient of \(BC\) is \(-5\).")], "5"),
     part("c", r"Find the area of triangle \(ABC\), in square units.", 3, "6.1", num(str(area(A708, B708, C708))),
          [r"Find the area of triangle \(PQR\) first, using a rectangle around it.",
           r"The three midpoint lines cut \(ABC\) into four identical triangles."],
          [("M", 1, r"Rectangle around \(PQR\): \(x\) from 2 to 6, \(y\) from 1 to 6, area 20. Take away triangles \(\frac{1}{2}\times4\times2+\frac{1}{2}\times1\times5+\frac{1}{2}\times3\times3=11\)."),
           ("M", 1, r"Area of \(PQR=9\). The midpoint lines split \(ABC\) into 4 copies of \(PQR\)."),
           ("A", 1, r"Area of \(ABC=36\)")], "18")],
    [C708[1], grad(B708, C708), area(A708, B708, C708)])
assert area(P708, Q708, R708) == 9 and area(A708, B708, C708) == 36 and grad(B708, C708) == -5

# ------------------------------------------------- 6.3, d4: when can the middle firm be cheapest?
def costs(d, fee):
    return 30 + F(d) / 2, F(4, 5) * d, fee + F(3, 10) * d


DS = [F(k, 10) for k in range(1, 5001)]
ab711 = solve(lambda d: costs(d, 45)[0] == costs(d, 45)[1], range(1, 500))
bc711 = solve(lambda d: costs(d, 45)[1] == costs(d, 45)[2], range(1, 500))
fee711 = min(f for f in range(0, 200) if any(costs(d, f)[0] < min(costs(d, f)[1:]) for d in DS))
long711 = max(d for d in range(1, 500) if costs(d, fee711)[0] < min(costs(d, fee711)[1:]))
assert (ab711, bc711, fee711, long711) == (100, 90, 51, 104)
REWRITES["n6-l5-711"] = (
    "When is the middle firm cheapest?",
    r"The cost, \(C\) dollars, of hiring a car to drive \(d\) km is \(C=30+0.5d\) for firm \(A\) and \(C=0.8d\) for firm \(B\). Firm \(C\) charges a fixed fee of \(F\) dollars plus $0.30 per km, so \(C=F+0.3d\).",
    [part("a", r"Find the distance at which firms \(A\) and \(B\) charge the same.", 2, "6.3", num(str(ab711)),
          [r"Set the two costs equal.",
           r"\(30+0.5d=0.8d\)"],
          [("M", 1, r"\(30=0.3d\)"),
           ("A", 1, r"\(d=100\) km")], "60"),
     part("b", r"When \(F=45\), find the distance at which firms \(B\) and \(C\) charge the same.", 2, "6.3", num(str(bc711)),
          [r"Set \(0.8d=45+0.3d\).",
           r"Solve for \(d\)."],
          [("M", 1, r"\(0.5d=45\)"),
           ("A", 1, r"\(d=90\) km")], "75"),
     part("c", r"Find the smallest whole number \(F\) for which there is some distance at which firm \(A\) is cheaper than both firm \(B\) and firm \(C\).", 3, "6.3", num(str(fee711)),
          [r"Firm \(A\) is cheaper than \(B\) only beyond some distance. What must be true of firm \(C\) there?",
           r"Just beyond 100 km, \(A\) beats \(B\). At 100 km both cost $80. \(A\) can only win if firm \(C\) costs more than $80 at 100 km."],
          [("M", 1, r"\(A\) is cheaper than \(B\) only when \(d>100\). \(A\) has the steeper graph of \(A\) and \(C\), so \(A\) is cheaper than \(C\) only for distances below where they meet."),
           ("M", 1, r"So \(A\) and \(C\) must meet beyond 100 km: at \(d=100\), \(C\) must cost more than \(A\)'s $80: \(F+30>80\)."),
           ("A", 1, r"\(F>50\), so the smallest whole number is \(F=51\).")], "50"),
     part("d", r"With this value of \(F\), find the greatest whole number of km for which firm \(A\) is the cheapest of the three.", 1, "6.3", num(str(long711)),
          [r"Find where \(A\) and \(C\) meet.",
           r"\(30+0.5d=51+0.3d\)"],
          [("A", 1, r"\(0.2d<21\), so \(d<105\): the greatest whole number is 104 km.")], "105")],
    [ab711, bc711, fee711, long711])

# ------------------------------------------------- 6.4, d5: lines through a point with whole-number intercepts
def through713(p, q):
    return F(2, p) + F(5, q) == 1


pq713 = [(p, q) for p in range(1, 400) for q in range(1, 400) if through713(p, q)]
p713 = solve(lambda p: through713(p, 15), range(1, 400))
assert sorted(pq713) == [(3, 15), (4, 10), (7, 7), (12, 6)]
min713 = min(F(p * q, 2) for p, q in pq713)
REWRITES["n6-l5-713"] = (
    "Lines with whole-number intercepts",
    r"A straight line passes through \(P(2,\,5)\). It meets the positive \(x\)-axis at \(A(p,\,0)\) and the positive \(y\)-axis at \(B(0,\,q)\). \(O\) is the origin.",
    [part("a", r"When \(q=15\), write \(y\) in terms of \(x\) for the line.", 2, "6.4", ex("-5*x+15", "-5x+15", "x"),
          [r"You know two points on the line: \((0,\,15)\) and \((2,\,5)\).",
           r"Gradient \(=\frac{5-15}{2-0}\)."],
          [("M", 1, r"Gradient \(=\frac{-10}{2}=-5\)."),
           ("A", 1, r"\(y=-5x+15\)")], "5*x+15"),
     part("b", r"When \(q=15\), find \(p\).", 1, "6.4", num(str(p713)),
          [r"Put \(y=0\).",
           r"\(0=-5x+15\)"],
          [("A", 1, r"\(p=3\)")], "5"),
     part("c", r"Both \(p\) and \(q\) are whole numbers. How many such lines are there?", 3, "6.4", num(str(len(pq713))),
          [r"Write the gradient in two ways: from \(B\) to \(P\), and from \(B\) to \(A\).",
           r"\(\frac{q-5}{2}=\frac{q}{p}\) gives \(q=\frac{5p}{p-2}=5+\frac{10}{p-2}\). When is this a whole number?"],
          [("M", 1, r"Equal gradients: \(\frac{q-5}{2}=\frac{q}{p}\), so \(pq-5p=2q\) and \(q=\frac{5p}{p-2}\)."),
           ("M", 1, r"\(\frac{5p}{p-2}=5+\frac{10}{p-2}\), so \(p-2\) must divide 10 (and \(p>2\) for \(q\) to be positive)."),
           ("A", 1, r"\(p-2=1,2,5,10\): \((p,q)=(3,15),(4,10),(7,7),(12,6)\). 4 lines.")], "2"),
     part("d", r"For these lines, find the smallest possible area of triangle \(OAB\), in square units.", 2, "6.4", num(dec(min713)),
          [r"The area is \(\frac{1}{2}pq\).",
           r"Work it out for each line from part (c)."],
          [("M", 1, r"Areas: \(\frac{45}{2},\ 20,\ \frac{49}{2},\ 36\)."),
           ("A", 1, r"Smallest area 20 (when \(p=4\), \(q=10\)).")], "22.5")],
    ["-5*x+15", p713, len(pq713), dec(min713)])
assert min713 == 20

# ------------------------------------------------- 6.5, d4: counting different gradients on a small grid
pts714 = [(p, q) for p in range(1, 7) for q in range(1, 7)]
grads714 = {F(q, p) for p, q in pts714}
half714 = sum(1 for p, q in pts714 if F(q, p) == F(1, 2))
above714 = sum(1 for g in grads714 if g > 1)
assert (len(grads714), half714, above714) == (23, 3, 11)
REWRITES["n6-l5-714"] = (
    "How many different gradients?",
    r"\(O\) is the origin. The point \(P(p,\,q)\) has \(p\) and \(q\) both whole numbers from 1 to 6, so there are 36 possible points \(P\).",
    [part("a", r"How many different values can the gradient of \(OP\) take?", 4, "6.5", num(str(len(grads714))),
          [r"The gradient is \(\frac{q}{p}\). Different points can give the same gradient, such as \((1,\,1)\) and \((2,\,2)\).",
           r"Count the fractions \(\frac{q}{p}\) already in simplest form: for each \(p\), which \(q\) from 1 to 6 have no common factor with \(p\)?"],
          [("M", 1, r"Each gradient is counted once by the point where \(\frac{q}{p}\) is in its simplest form, so count pairs with no common factor."),
           ("M", 1, r"\(p=1\): 6 values of \(q\); \(p=2\): \(q=1,3,5\) (3)."),
           ("M", 1, r"\(p=3\): \(q=1,2,4,5\) (4); \(p=4\): \(q=1,3,5\) (3); \(p=5\): \(q=1,2,3,4,6\) (5); \(p=6\): \(q=1,5\) (2)."),
           ("A", 1, r"\(6+3+4+3+5+2=23\)")], "36"),
     part("b", r"How many of the 36 points \(P\) give a gradient of \(\frac{1}{2}\)?", 1, "6.5", num(str(half714)),
          [r"\(q\) must be half of \(p\).",
           r"\(p\) must be even."],
          [("A", 1, r"\((2,1),(4,2),(6,3)\): 3 points.")], "1"),
     part("c", r"How many of the different gradients in part (a) are greater than 1?", 2, "6.5", num(str(above714)),
          [r"If \(\frac{q}{p}\) is one of the gradients, is \(\frac{p}{q}\) also one?",
           r"Swapping \(p\) and \(q\) pairs each gradient below 1 with one above 1. Which gradient has no partner?"],
          [("M", 1, r"Swapping \(p\) and \(q\) turns each gradient below 1 into one above 1, so there are as many above 1 as below; only the gradient 1 is its own partner."),
           ("A", 1, r"\(\frac{23-1}{2}=11\)")], "12")],
    [len(grads714), half714, above714])

# ------------------------------------------------- 6.3, d4: swapped coordinates force gradient -1
def line_through(p1, p2):
    a = grad(p1, p2)
    return a, p1[1] - a * p1[0]


assert {line_through((p, q), (q, p))[0] for p in range(-9, 10) for q in range(-9, 10) if p != q} == {-1}
pairs717 = [(p, q) for p in range(1, 60) for q in range(p + 1, 60)
            if (lambda a, b: a * 2 + b == 9)(*line_through((p, q), (q, p)))]
assert pairs717 == [(1, 10), (2, 9), (3, 8), (4, 7), (5, 6)]
area717 = area((0, 0), (11, 0), (0, 11))
REWRITES["n6-l5-717"] = (
    "Swapping the coordinates",
    r"\(p\) and \(q\) are different numbers. A straight line \(y=ax+b\) passes through the points \((p,\,q)\) and \((q,\,p)\).",
    [part("a", r"Find \(a\).", 2, "6.3", num("-1"),
          [r"Work out the gradient from the two points.",
           r"\(\frac{p-q}{q-p}\)"],
          [("M", 1, r"Gradient \(=\frac{p-q}{q-p}\)."),
           ("A", 1, r"\(q-p=-(p-q)\), so \(a=-1\) whatever \(p\) and \(q\) are.")], "1"),
     part("b", r"The line also passes through \((2,\,9)\). Given that \(p\) and \(q\) are positive whole numbers with \(p<q\), how many pairs \((p,\,q)\) are possible?", 3, "6.3", num(str(len(pairs717))),
          [r"Find \(b\) using \((2,\,9)\) and part (a).",
           r"\((p,\,q)\) is on \(y=-x+b\), so \(q=-p+b\). What does this say about \(p+q\)?"],
          [("M", 1, r"\(9=-2+b\), so the line is \(y=-x+11\)."),
           ("M", 1, r"\((p,\,q)\) on the line gives \(p+q=11\)."),
           ("A", 1, r"\(p<q\) with \(p\ge1\): \(p=1,2,3,4,5\). 5 pairs.")], "10"),
     part("c", r"Find the area of the triangle formed by this line and the two axes, in square units.", 2, "6.3", num(dec(area717)),
          [r"Where does \(y=-x+11\) meet each axis?",
           r"Both intercepts are 11."],
          [("M", 1, r"The line meets the axes at \((11,\,0)\) and \((0,\,11)\)."),
           ("A", 1, r"Area \(=\frac{1}{2}\times11\times11=60.5\)")], "121")],
    [-1, len(pairs717), dec(area717)])

# ------------------------------------------------- 6.4, d5: counting buses met on a distance-time graph
def bus(s):           # bus leaving P at s minutes after 8:00: d = 0.6 (t - s), on the road s..s+20
    return lambda t: F(3, 5) * (t - s)


def ali(t):           # leaves Q at t = 5, 0.3 km per minute towards P
    return 12 - F(3, 10) * (t - 5)


arrive719 = solve(lambda t: ali(t) == 0, range(0, 200))
meet30 = solve(lambda t: bus(30)(t) == ali(t), range(0, 200))
met719 = []
for s in range(0, 300, 10):
    t = (12 + F(3, 2) + F(3, 5) * s) / (F(3, 5) + F(3, 10))
    if s < t < s + 20 and 5 < t < arrive719 and bus(s)(t) == ali(t):
        met719.append(s)
assert met719 == [0, 10, 20, 30, 40] and (arrive719, meet30) == (45, 35)
REWRITES["n6-l5-719"] = (
    "Buses on the road",
    r"Towns \(P\) and \(Q\) are 12 km apart on a straight road. Buses leave \(P\) for \(Q\) every 10 minutes, at 8:00, 8:10, 8:20, and so on. Each bus travels at 36 km/h (0.6 km per minute), so the trip takes 20 minutes. Ali leaves \(Q\) at 8:05 and cycles along the road towards \(P\) at 18 km/h (0.3 km per minute). Let \(t\) be the number of minutes after 8:00 and \(d\) the distance from \(P\) in km. The graph of the 8:00 bus is \(d=0.6t\) and Ali's graph is \(d=12-0.3(t-5)\).",
    [part("a", r"Write \(d\) in terms of \(t\) for the bus that leaves \(P\) at 8:30.", 2, "6.4", ex("3*t/5-18", r"0.6t-18", "t"),
          [r"This bus starts 30 minutes later than the 8:00 bus.",
           r"Its graph is the 8:00 bus graph moved 30 to the right: replace \(t\) by \(t-30\)."],
          [("M", 1, r"\(d=0.6(t-30)\)"),
           ("A", 1, r"\(d=0.6t-18\)")], "3*t/5-30"),
     part("b", r"Find \(t\) when Ali reaches \(P\).", 1, "6.4", num(str(arrive719)),
          [r"At \(P\), \(d=0\).",
           r"Solve \(12-0.3(t-5)=0\)."],
          [("A", 1, r"\(0.3(t-5)=12\), so \(t-5=40\) and \(t=45\).")], "40"),
     part("c", r"Find \(t\) when Ali meets the bus that left \(P\) at 8:30.", 2, "6.4", num(str(meet30)),
          [r"Set the two expressions for \(d\) equal.",
           r"\(0.6t-18=13.5-0.3t\)"],
          [("M", 1, r"\(0.9t=31.5\)"),
           ("A", 1, r"\(t=35\) (8:35, 3 km from \(P\)).")], "30"),
     part("d", r"How many buses going from \(P\) to \(Q\) does Ali meet on the road, not counting any bus at \(P\) or at \(Q\)?", 3, "6.4", num(str(len(met719))),
          [r"Ali's line crosses the line of every bus that is on the road while he is. Which is the first bus and which is the last?",
           r"The bus leaving at \(s\) minutes is on the road from \(t=s\) to \(t=s+20\). Ali is on the road until \(t=45\). Does he meet the 8:00 bus? A bus that leaves \(P\) at or after 8:45?"],
          [("M", 1, r"The 8:00 bus reaches \(Q\) at 8:20, after Ali has left \(Q\), so they pass on the road (at \(t=15\)). Each later bus is on the road while Ali is, as long as it leaves \(P\) before Ali arrives there."),
           ("M", 1, r"Ali reaches \(P\) at 8:45, so a bus leaving at 8:50 is too late, while the 8:40 bus meets him at \(t=41\frac{2}{3}\)."),
           ("A", 1, r"Buses leaving at 8:00, 8:10, 8:20, 8:30, 8:40: 5 buses.")], "4")],
    ["3*t/5-18", arrive719, meet30, len(met719)])

# ------------------------------------------------- 6.5, d4: a trapezium between parallel lines
A722, B722 = (1, 1), (7, 4)
yc722 = solve(lambda y: grad(B722, (9, y)) == 3, [F(k, 2) for k in range(-80, 81)])
yd722 = solve(lambda y: grad((0, y), (9, yc722)) == grad(A722, B722), [F(k, 2) for k in range(-80, 81)])
area722 = area(A722, B722, (9, yc722), (0, yd722))
assert (yc722, yd722, area722) == (10, F(11, 2), F(75, 2))
REWRITES["n6-l5-722"] = (
    "A trapezium from gradients",
    r"\(A\) is the point \((1,\,1)\) and \(B\) is the point \((7,\,4)\).",
    [part("a", r"Find the gradient of \(AB\). Give your answer as a fraction.", 1, "6.5", fr(grad(A722, B722)),
          [r"Rise over run.",
           r"3 up for 6 across."],
          [("A", 1, r"\(\frac{3}{6}=\frac{1}{2}\)")], "2"),
     part("b", r"The point \(C\) has \(x\)-coordinate 9, and the gradient of \(BC\) is 3. Find the \(y\)-coordinate of \(C\).", 2, "6.5", num(str(yc722)),
          [r"From \(B\) to \(C\) is 2 across.",
           r"A gradient of 3 means 3 up for every 1 across."],
          [("M", 1, r"Rise \(=3\times2=6\)."),
           ("A", 1, r"\(y=4+6=10\)")], "7"),
     part("c", r"The point \(D\) lies on the \(y\)-axis, and \(DC\) has the same gradient as \(AB\). Find the \(y\)-coordinate of \(D\).", 2, "6.5", num(dec(yd722)),
          [r"From \(D\) to \(C\) is 9 across.",
           r"With gradient \(\frac{1}{2}\), going 9 across rises 4.5."],
          [("M", 1, r"From \(D\) to \(C\): 9 across, so 4.5 up."),
           ("A", 1, r"\(y=10-4.5=5.5\)")], "6"),
     part("d", r"Find the area of the quadrilateral \(ABCD\), in square units.", 3, "6.5", num(dec(area722)),
          [r"Draw the smallest rectangle with sides along the grid lines that contains \(ABCD\).",
           r"The rectangle runs from \(x=0\) to 9 and from \(y=1\) to 10. Take away the right-angled triangles and rectangles outside \(ABCD\)."],
          [("M", 1, r"Enclosing rectangle: \(9\times9=81\)."),
           ("M", 1, r"Outside pieces: below-left of \(AD\), \(\frac{1}{2}\times1\times4.5=2.25\); below \(AB\) and right of \(BC\), \(\frac{1}{2}\times6\times3+2\times3+\frac{1}{2}\times2\times6=21\); above \(DC\), \(\frac{1}{2}\times9\times4.5=20.25\). Total 43.5."),
           ("A", 1, r"Area \(=81-43.5=37.5\)")], "40")],
    [fr(grad(A722, B722))["canonical_expression"], yc722, dec(yd722), dec(area722)])


if __name__ == "__main__":
    sys.exit(run(REWRITES, DIFFICULTY, verify_only="--verify" in sys.argv))
