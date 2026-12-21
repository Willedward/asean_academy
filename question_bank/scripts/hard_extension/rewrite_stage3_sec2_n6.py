"""Stage 3 round 3: rewrite overrated Secondary 2 N6 hard questions (20 December 2026).

Every answer below is recomputed by brute force or exact arithmetic, independently of the
worked solutions. Keys, outcomes, marks and number of parts are kept. No question has a figure.
Turning points are found from symmetry (equal values or the two x-intercepts), as in the
Secondary 2 syllabus; no completing the square and no quadratic formula is needed.

    python rewrite_stage3_sec2_n6.py            # verify, write, metadata, packets, mock pins
    python rewrite_stage3_sec2_n6.py --verify   # verify only
"""
from __future__ import annotations

import sys
from fractions import Fraction as F
from math import isqrt

from h import lst
from lib import frac, num, part
import stage3_sec2_common
from stage3_sec2_common import one, run

stage3_sec2_common.NOTE = stage3_sec2_common.AUDITED_NOTE  # labels follow the 20 Dec 2026 audit

REWRITES = []  # (key, difficulty, title, stem, parts, check)
TOPICS_OVERRIDE = {}


def fs(x):
    x = F(x)
    return str(x.numerator) if x.denominator == 1 else f"{x.numerator}/{x.denominator}"


def grid(lo, hi, den):
    return [F(n, den) for n in range(lo * den, hi * den + 1)]


def roots(a, b, c):
    """Exact rational roots of ax^2 + bx + c = 0 (asserts they are rational)."""
    a, b, c = F(a), F(b), F(c)
    disc = b * b - 4 * a * c
    if disc < 0:
        return []
    r = F(isqrt(disc.numerator), isqrt(disc.denominator))
    assert r * r == disc, disc
    return sorted({(-b - r) / (2 * a), (-b + r) / (2 * a)})


# ------------------------------------------------------------------ n6-l4-519 (d4): two swapped points
def f519(x):
    return x * x - 4 * x


# q = f(p) and p = f(q): p is a root of f(f(p)) = p; find the real roots numerically.
def g519(p):
    return f519(f519(p)) - p


xs = [i / 1000 for i in range(-5000, 10001)]
found = []
for lo, hi in zip(xs, xs[1:]):
    if g519(lo) == 0 or g519(lo) * g519(hi) < 0:
        a, b = lo, hi
        for _ in range(60):
            m = (a + b) / 2
            a, b = (a, m) if g519(a) * g519(m) <= 0 else (m, b)
        found.append(a)
sums519 = {round(p + f519(p), 9) for p in found if abs(p - f519(p)) > 1e-6}
assert sums519 == {3.0}, sums519
REWRITES.append(("n6-l4-519", 4, "Two points with swapped coordinates",
    None,
    [part(None, r"Two different points, \(P(p,\,q)\) and \(Q(q,\,p)\), both lie on the graph of \(y=x^2-4x\). Find the value of \(p+q\).", 4, "6.6",
          num("3"),
          [r"Write down the two equations that say \(P\) and \(Q\) are on the graph.",
           r"Subtract one equation from the other and factorise. You know that \(p\neq q\)."],
          [("M", 1, r"\(q=p^2-4p\) and \(p=q^2-4q\)."),
           ("M", 1, r"Subtracting: \(q-p=(p^2-q^2)-4(p-q)=(p-q)(p+q-4)\)."),
           ("M", 1, r"\(p\neq q\), so divide by \(p-q\): \(-1=p+q-4\)."),
           ("A", 1, r"$$p+q=3$$")], "5")],
    [3]))

# ------------------------------------------------------------------ n6-l4-520 (d4): the price of a coffee
def takings520(n):                                   # n ten-cent rises (negative: price cuts)
    return (2 + F(n, 10)) * (205 - 5 * n)


best520 = max(takings520(n) for n in range(-20, 42))
assert best520 == 465 and [n for n in range(-20, 42) if takings520(n) == best520] == [10, 11]
REWRITES.append(("n6-l4-520", 4, "The price of a coffee",
    None,
    [part(None, r"A café sells 205 cups of coffee a day at \$2.00 a cup. For every 10 cents it adds to the price, it sells 5 fewer cups a day, and for every 10 cents it takes off the price, it sells 5 more cups a day. The price is always a whole number of 10 cents. Find the greatest possible daily takings from coffee, in dollars.", 4, "6.6",
          num(fs(best520)),
          [r"Let the price be raised by \(n\) lots of 10 cents. Write the takings as a product of two brackets, and find when each bracket is zero.",
           r"The takings are \(0.5(20+n)(41-n)\). The graph is symmetrical about the line halfway between its zeros, but \(n\) must be a whole number."],
          [("M", 1, r"Takings \(=(2+0.1n)(205-5n)=0.5(20+n)(41-n)\) dollars."),
           ("M", 1, r"The takings are zero when \(n=-20\) and \(n=41\), so the graph is symmetrical about \(n=10.5\)."),
           ("M", 1, r"\(n\) must be a whole number, so the best values are \(n=10\) and \(n=11\), which give equal takings."),
           ("A", 1, r"$$0.5\times30\times31=465$$")], "465.125")],
    [best520]))

# ------------------------------------------------------------------ n6-l4-521 (d3): over the wall
k521 = one(k for k in grid(0, 5, 100) if k * 2 * (10 - 2) == F(48, 10))
top521 = max(k521 * x * (10 - x) for x in grid(0, 10, 100))
assert (k521, top521) == (F(3, 10), F(15, 2))
REWRITES.append(("n6-l4-521", 3, "Over the wall",
    None,
    [part(None, r"A ball is thrown from a point \(O\) on level ground and lands on the ground 10 m from \(O\). Its path is part of the graph of \(y=ax^2+bx\), where \(y\) m is its height when it is \(x\) m from \(O\), measured horizontally. On the way, the ball just passes over the top of a vertical wall that is 4.8 m high and stands 2 m from \(O\). Find the greatest height of the ball, in m.", 4, "6.7",
          num(str(float(top521)), u="m"),
          [r"The graph meets the \(x\)-axis at \(x=0\) and \(x=10\), so \(y=kx(10-x)\) for some number \(k\).",
           r"Use the top of the wall to find \(k\). Where is the line of symmetry?"],
          [("M", 1, r"The ball is at height 0 when \(x=0\) and \(x=10\), so \(y=kx(10-x)\)."),
           ("M", 1, r"At the wall, \(k\times2\times8=4.8\), so \(k=0.3\)."),
           ("M", 1, r"By symmetry, the greatest height is halfway between 0 and 10, at \(x=5\)."),
           ("A", 1, r"$$0.3\times5\times5=7.5$$")], "6")],
    [top521]))

# ------------------------------------------------------------------ n6-l4-752 (d4): a pen against a short wall
def area752(x):
    return x * (40 - 2 * x)


a752 = area752(15)
x752 = one(x for x in grid(0, 20, 4) if area752(x) == 192 and 40 - 2 * x <= 18)
best752 = max(area752(x) for x in grid(0, 20, 100) if 40 - 2 * x <= 18)
assert (a752, x752, best752) == (150, 12, 198)
REWRITES.append(("n6-l4-752", 4, "A pen against a short wall",
    r"A farmer uses exactly 40 m of fencing to make three sides of a rectangular pen. The fourth side is part of a straight wall that is only 18 m long, so the side of the pen along the wall is at most 18 m. The two sides at right angles to the wall are each \(x\) m long.",
    [part("a", r"Find the area of the pen when \(x=15\), in m².", 1, "6.6", num(str(a752)),
          [r"The side along the wall is \(40-2x\) m.", r"\(15\times10\)"],
          [("A", 1, r"The side along the wall is \(40-30=10\) m, so the area is \(150\) m².")], "375"),
     part("b", r"The area of the pen is 192 m². Find \(x\).", 2, "6.6", num(str(x752)),
          [r"Solve \(x(40-2x)=192\) by factorising.", r"Check each solution against the length of the wall."],
          [("M", 1, r"\(x(40-2x)=192\) gives \(x^2-20x+96=0\), so \((x-8)(x-12)=0\)."),
           ("A", 1, r"\(x=8\) needs \(24\) m of wall, which is too long, so \(x=12\).")], "8"),
     part("c", r"Find the greatest possible area of the pen, in m².", 2, "6.7", num(str(best752)),
          [r"Without the wall's length limit, where would the greatest area be? Is that allowed here?",
           r"The side along the wall is at most 18 m, so \(x\ge11\). Is the area increasing or decreasing for \(x\ge11\)?"],
          [("M", 1, r"The area \(x(40-2x)\) is zero at \(x=0\) and \(x=20\), so its greatest value is at \(x=10\). That needs 20 m of wall, which is not allowed: \(x\ge11\)."),
           ("A", 1, r"For \(x\ge11\) the area decreases as \(x\) increases, so the greatest area is at \(x=11\): \(11\times18=198\).")], "200")],
    [a752, x752, best752]))

# ------------------------------------------------------------------ n6-l4-758 (d3): a lorry in a tunnel
k758 = one(k for k in grid(0, 2, 100) if k * 6 * 6 == 9)
h758 = k758 * 3 * (12 - 3)
w758 = max(12 - 2 * x for x in grid(0, 6, 100) if k758 * x * (12 - x) >= 5)
assert (h758, w758) == (F(27, 4), 8)
REWRITES.append(("n6-l4-758", 3, "A lorry in a tunnel",
    r"The entrance to a tunnel is in the shape of a parabola standing on level ground. It is 12 m wide at ground level, and its highest point is 9 m above the ground.",
    [part("a", r"Find the height of the entrance at a point 3 m from one end, measured along the ground, in m.", 3, "6.6",
          num(str(float(h758)), u="m"),
          [r"Take one end of the entrance as the origin. The parabola meets the ground at \(x=0\) and \(x=12\), so \(y=kx(12-x)\).",
           r"The highest point is halfway across, at \(x=6\)."],
          [("M", 1, r"\(y=kx(12-x)\), and the highest point is at \(x=6\), by symmetry."),
           ("M", 1, r"\(k\times6\times6=9\), so \(k=\frac{1}{4}\)."),
           ("A", 1, r"$$y=\frac{1}{4}\times3\times9=6.75$$")], "4.5"),
     part("b", r"A lorry has a rectangular cross-section and is 5 m tall. It drives through the middle of the entrance. Find the greatest possible width of the lorry, in m.", 2, "6.7",
          num(str(w758), u="m"),
          [r"The top corners of the lorry touch the arch when the height of the arch is 5 m.",
           r"Solve \(\frac{1}{4}x(12-x)=5\). The two answers are the same distance from the middle."],
          [("M", 1, r"\(\frac{1}{4}x(12-x)=5\) gives \(x^2-12x+20=0\), so \((x-2)(x-10)=0\)."),
           ("A", 1, r"The corners can be at \(x=2\) and \(x=10\): the width is \(8\) m.")], "10")],
    [h758, w758]))

# ------------------------------------------------------------------ n6-l4-759 (d3): whole-number points in a region
meet759 = [x for x in grid(-5, 10, 4) if 6 * x - x * x == x]
inside759 = [(x, y) for x in range(-10, 11) for y in range(-10, 20) if x < y < 6 * x - x * x]
assert meet759 == [0, 5] and len(inside759) == 16
REWRITES.append(("n6-l4-759", 3, "Whole-number points in a region",
    r"The graph of \(y=6x-x^2\) and the line \(y=x\) enclose a region.",
    [part("a", r"Find the \(x\)-coordinates of the points where the line meets the graph. Give them in increasing order.", 2, "6.6",
          lst(meet759),
          [r"Solve \(6x-x^2=x\).", r"Factorise \(5x-x^2\)."],
          [("M", 1, r"$$6x-x^2=x\;\Rightarrow\;x(5-x)=0$$"),
           ("A", 1, r"$$x=0\text{ or }x=5$$")], "[0,6]"),
     part("b", r"How many points with whole-number coordinates lie strictly inside the region (not on the line or the graph)?", 3, "6.6",
          num(str(len(inside759))),
          [r"For each whole number \(x\) between 0 and 5, the points inside have \(x<y<6x-x^2\).",
           r"Count the whole numbers \(y\) for \(x=1,2,3,4\). The graph and the line are both needed."],
          [("M", 1, r"Inside the region, \(0<x<5\) and \(x<y<6x-x^2\)."),
           ("M", 1, r"\(x=1\): \(1<y<5\), 3 values; \(x=2\): \(2<y<8\), 5 values; \(x=3\): \(3<y<9\), 5 values; \(x=4\): \(4<y<8\), 3 values."),
           ("A", 1, r"$$3+5+5+3=16$$")], "24")],
    ["[0,5]", len(inside759)]))

# ------------------------------------------------------------------ n6-l4-764 (d4): a triangle under a parabola
cs764, top764 = set(), None
for a in grid(-5, 5, 20):
    if a == 0:
        continue
    b, c = -6 * a, 6 + 5 * a                          # through (1, 6) and (5, 6)
    assert a + b + c == 6 and 25 * a + 5 * b + c == 6
    vy = a * 9 + b * 3 + c                            # turning point at x = 3, by symmetry
    if F(1, 2) * 4 * abs(vy - 6) == 8:
        cs764.add(c)
        if a < 0:
            top764 = vy
assert sorted(cs764) == [1, 11] and top764 == 10
REWRITES.append(("n6-l4-764", 4, "A triangle under a parabola",
    r"The graph of \(y=ax^2+bx+c\), where \(a\neq0\), passes through the points \(A(1,\,6)\) and \(B(5,\,6)\). Its turning point is \(V\), and the area of triangle \(ABV\) is 8 units².",
    [part("a", r"Find the two possible values of \(c\). Give them in increasing order.", 4, "6.7",
          lst(sorted(cs764)),
          [r"\(y-6\) is zero at \(x=1\) and at \(x=5\), so \(y-6=a(x-1)(x-5)\).",
           r"\(V\) is on the line of symmetry, \(x=3\). The triangle has base \(AB=4\); its height is the vertical distance from \(V\) to \(AB\)."],
          [("M", 1, r"\(y=a(x-1)(x-5)+6\), and the line of symmetry is \(x=3\), halfway between 1 and 5."),
           ("M", 1, r"At \(x=3\): \(y=-4a+6\), so \(V\) is \(4|a|\) units from the line \(AB\)."),
           ("M", 1, r"Area \(=\frac{1}{2}\times4\times4|a|=8|a|=8\), so \(a=1\) or \(a=-1\)."),
           ("A", 1, r"\(c=5a+6\): \(c=1\) or \(c=11\).")], "[11]"),
     part("b", r"For the graph that has a maximum point, find the maximum value of \(y\).", 1, "6.7",
          num(str(top764)),
          [r"The graph has a maximum point when \(a<0\).", r"Use \(a=-1\) and \(x=3\)."],
          [("A", 1, r"\(a=-1\): \(y=-4(-1)+6=10\)")], "2")],
    ["[1,11]", top764]))

# ------------------------------------------------------------------ n6-l4-765 (d3): profit from tickets
def profit765(x):
    return (x - 5) * (600 - 20 * x)


xs765 = [x for x in grid(5, 30, 4) if profit765(x) == 2000]
best765 = max(profit765(x) for x in grid(5, 30, 100))
assert xs765 == [10, 25] and best765 == 3125
REWRITES.append(("n6-l4-765", 3, "Profit from tickets",
    r"A theatre charges \(\$x\) for a ticket, where \(5\le x\le30\). At this price it sells \((600-20x)\) tickets. Each ticket sold costs the theatre \$5 to provide, so its profit is \(\$P\), where \(P=(x-5)(600-20x)\).",
    [part("a", r"Find the two ticket prices for which the profit is \$2000. Give them in increasing order.", 3, "6.6",
          lst(xs765),
          [r"Take out the common factor 20 from the second bracket first.", r"\((x-5)(30-x)=100\). Expand and factorise."],
          [("M", 1, r"$$20(x-5)(30-x)=2000\;\Rightarrow\;(x-5)(30-x)=100$$"),
           ("M", 1, r"$$-x^2+35x-150=100\;\Rightarrow\;x^2-35x+250=0$$"),
           ("A", 1, r"\((x-10)(x-25)=0\), so \(x=10\) or \(x=25\)")], "[10,20]"),
     part("b", r"Find the greatest possible profit, in dollars.", 2, "6.7", num(str(best765)),
          [r"The profit is zero when \(x=5\) and when \(x=30\).", r"The greatest profit is halfway between these prices (not halfway between 0 and 30)."],
          [("M", 1, r"\(P=0\) at \(x=5\) and \(x=30\), so the line of symmetry is \(x=17.5\)."),
           ("A", 1, r"$$P=12.5\times(600-350)=12.5\times250=3125$$")], "3000")],
    ["[10,25]", best765]))

# ------------------------------------------------------------------ n6-l4-766 (d4): the lowest turning point
def low(p, q):
    return min((x - p) * (x - q) for x in grid(min(p, q), max(p, q), 4))


pairs766 = [(p, 12 // p) for p in range(1, 13) if 12 % p == 0 and p < 12 // p]
a766 = low(3, 4)
b766 = min(low(p, q) for p, q in pairs766)
assert pairs766 == [(1, 12), (2, 6), (3, 4)] and (a766, b766) == (F(-1, 4), F(-121, 4))
REWRITES.append(("n6-l4-766", 4, "The lowest turning point",
    r"The graph of \(y=x^2+bx+12\) crosses the \(x\)-axis at two different points, and both of their \(x\)-coordinates are positive whole numbers.",
    [part("a", r"One such graph crosses the \(x\)-axis at \(x=3\) and \(x=4\). Find its minimum value. Give your answer as a fraction.", 1, "6.7",
          frac(fs(a766), r"-\frac{1}{4}"),
          [r"The minimum is halfway between the two crossing points.", r"\(y=(x-3)(x-4)\) at \(x=3.5\)."],
          [("A", 1, r"At \(x=3.5\): \(y=0.5\times(-0.5)=-\frac{1}{4}\)")], "1/4"),
     part("b", r"Find the least possible minimum value of \(y\), over all such graphs. Give your answer as a fraction.", 4, "6.7",
          frac(fs(b766), r"-\frac{121}{4}"),
          [r"If the graph crosses at \(x=p\) and \(x=q\), then \(y=(x-p)(x-q)\), so \(pq=12\).",
           r"At the halfway point, \(y=-\left(\frac{q-p}{2}\right)^2\). Which pair makes this lowest?"],
          [("M", 1, r"\(y=(x-p)(x-q)\), so \(pq=12\): \((p,q)=(1,12),(2,6),(3,4)\)."),
           ("M", 1, r"The minimum is at \(x=\frac{p+q}{2}\), where \(y=\frac{q-p}{2}\times\left(-\frac{q-p}{2}\right)=-\left(\frac{q-p}{2}\right)^2\)."),
           ("M", 1, r"This is lowest when \(q-p\) is largest: \(p=1\), \(q=12\)."),
           ("A", 1, r"$$-\left(\frac{11}{2}\right)^2=-\frac{121}{4}$$")], "-121/2")],
    [fs(a766), fs(b766)]))

# ------------------------------------------------------------------ n6-l4-767 (d3): values on an interval
def f767(x):
    return x * x - 6 * x + 8


least767 = min(f767(x) for x in grid(0, 2, 100))
k767 = max(k for k in grid(0, 20, 4) if max(f767(x) for x in grid(0, int(k) + 1, 4) if x <= k) == 8)
assert (least767, k767) == (0, 6)
REWRITES.append(("n6-l4-767", 3, "Values on an interval",
    r"This question is about \(y=x^2-6x+8\).",
    [part("a", r"Find the least value of \(y\) for \(0\le x\le2\).", 3, "6.7", num(str(least767)),
          [r"Find the line of symmetry of the graph first. Is it inside the interval \(0\le x\le2\)?",
           r"The graph crosses the \(x\)-axis at \(x=2\) and \(x=4\), so the line of symmetry is \(x=3\). To the left of it, \(y\) decreases as \(x\) increases."],
          [("M", 1, r"\(y=(x-2)(x-4)\), so the line of symmetry is \(x=3\)."),
           ("M", 1, r"\(x=3\) is outside \(0\le x\le2\), and for \(x<3\) the value of \(y\) decreases as \(x\) increases."),
           ("A", 1, r"The least value is at \(x=2\): \(y=0\).")], "-1"),
     part("b", r"For \(0\le x\le k\), the greatest value of \(y\) is 8. Find the largest possible value of \(k\).", 2, "6.6",
          num(str(k767)),
          [r"\(y=8\) when \(x=0\). Where else is \(y=8\)?", r"Beyond that point, \(y\) is more than 8."],
          [("M", 1, r"\(x^2-6x+8=8\) gives \(x(x-6)=0\): \(y=8\) at \(x=0\) and \(x=6\), and \(y>8\) for \(x>6\)."),
           ("A", 1, r"$$k=6$$")], "3")],
    [least767, k767]))

# ------------------------------------------------------------------ n6-l4-768 (d3): a reflected parabola
def f768(x):
    return x * x - 4 * x + 7


min768 = min(f768(x) for x in grid(-10, 10, 4))
# image of the graph in x = 5: the point (x, y) goes to (10 - x, y), so the image is y = f(10 - x)
pq768 = [(p, q) for p in range(-40, 41) for q in range(-200, 201)
         if all(f768(10 - x) == x * x + p * x + q for x in range(-3, 4))]
assert min768 == 3 and pq768 == [(-16, 67)]
REWRITES.append(("n6-l4-768", 3, "A reflected parabola",
    r"This question is about the graph of \(y=x^2-4x+7\).",
    [part("a", r"Find the minimum value of \(y\).", 2, "6.7", num(str(min768)),
          [r"Find two values of \(x\) that give the same value of \(y\).", r"\(y=7\) when \(x=0\) and when \(x=4\)."],
          [("M", 1, r"\(y=x(x-4)+7\) is 7 at \(x=0\) and \(x=4\), so the line of symmetry is \(x=2\)."),
           ("A", 1, r"$$y=4-8+7=3$$")], "7"),
     part("b", r"The graph is reflected in the line \(x=5\). The new graph has equation \(y=x^2+px+q\). Find \(q\).", 3, "6.7",
          num(str(pq768[0][1])),
          [r"\(q\) is the value of \(y\) on the new graph when \(x=0\). Which point of the old graph is reflected to the point of the new graph with \(x=0\)?",
           r"Reflecting in \(x=5\) sends \(x=10\) to \(x=0\)."],
          [("M", 1, r"\(q\) is the \(y\)-value of the new graph at \(x=0\)."),
           ("M", 1, r"The reflection in \(x=5\) sends the point of the old graph with \(x=10\) to the point with \(x=0\), keeping its \(y\)-value."),
           ("A", 1, r"$$q=10^2-4\times10+7=67$$")], "7")],
    [min768, 67]))

# ------------------------------------------------------------------ n6-l5-502 (d3): a rectangle in a triangle
best502 = max(x * (6 - F(3, 4) * x) for x in grid(0, 8, 100))
assert best502 == 12
REWRITES.append(("n6-l5-502", 3, "A rectangle in a triangle",
    None,
    [part(None, r"Triangle \(OAB\) has a right angle at \(O\), with \(OA=8\) cm and \(OB=6\) cm. A rectangle is drawn inside the triangle. One corner of the rectangle is at \(O\), two of its sides lie along \(OA\) and \(OB\), and the corner opposite \(O\) lies on \(AB\). Find the greatest possible area of the rectangle, in cm².", 5, "6.6",
          num(str(best502), u="cm²"),
          [r"Put \(O\) at the origin, \(A\) at \((8,0)\) and \(B\) at \((0,6)\). The corner opposite \(O\) is a point \((x,\,y)\) on the line \(AB\).",
           r"The line \(AB\) is \(y=6-\frac{3}{4}x\). Write the area in terms of \(x\) and find where it is zero."],
          [("M", 1, r"With \(O\) at the origin, \(A(8,0)\) and \(B(0,6)\), the line \(AB\) has gradient \(-\frac{6}{8}\): \(y=6-\frac{3}{4}x\)."),
           ("M", 1, r"Area \(=x\left(6-\frac{3}{4}x\right)=\frac{3}{4}x(8-x)\)."),
           ("M", 1, r"The area is zero at \(x=0\) and \(x=8\)."),
           ("M", 1, r"By symmetry, the greatest area is at \(x=4\)."),
           ("A", 1, r"$$\frac{3}{4}\times4\times4=12$$")], "24")],
    [best502]))

# ------------------------------------------------------------------ n6-l5-504 (d4): the longest perimeter
def per504(t):                                        # corners (t, 16 - t^2) and (-t, 16 - t^2)
    return 4 * t + 2 * (16 - t * t)


best504 = max(per504(t) for t in grid(0, 4, 1000) if 0 < t < 4)
assert best504 == 34 and per504(1) == 34
REWRITES.append(("n6-l5-504", 4, "The longest perimeter",
    None,
    [part(None, r"A rectangle has two of its corners on the \(x\)-axis and its other two corners on the graph of \(y=16-x^2\), above the \(x\)-axis. Find the greatest possible perimeter of the rectangle.", 5, "6.6",
          num(str(best504)),
          [r"By symmetry, the top corners are \((t,\,16-t^2)\) and \((-t,\,16-t^2)\). Write the perimeter in terms of \(t\).",
           r"The perimeter \(32+4t-2t^2\) does not factorise nicely. Find two values of \(t\) that give the same perimeter."],
          [("M", 1, r"The graph is symmetrical about the \(y\)-axis, so the rectangle is \(2t\) wide and \(16-t^2\) tall."),
           ("M", 1, r"Perimeter \(=2(2t)+2(16-t^2)=32+4t-2t^2\)."),
           ("M", 1, r"\(32+4t-2t^2=32+2t(2-t)\), which is 32 at \(t=0\) and at \(t=2\)."),
           ("M", 1, r"So the graph of the perimeter is symmetrical about \(t=1\), where it is greatest."),
           ("A", 1, r"$$32+4-2=34$$")], "32")],
    [best504]))

# ------------------------------------------------------------------ n6-l5-508 (d3): exactly nine integers
a508 = one(a for a in range(1, 200) if sum(1 for x in range(-10, 700) if (x - a) * (x - 3 * a) < 0) == 9)
min508 = min((x - a508) * (x - 3 * a508) for x in grid(a508, 3 * a508, 4))
assert (a508, min508) == (5, -25)
REWRITES.append(("n6-l5-508", 3, "Exactly nine integers",
    None,
    [part(None, r"\(a\) is a positive whole number. For exactly 9 integer values of \(x\), the value of \(y=(x-a)(x-3a)\) is negative. Find the minimum value of \(y\).", 5, "6.7",
          num(str(min508)),
          [r"Sketch the graph. It crosses the \(x\)-axis at \(x=a\) and \(x=3a\). Where is \(y\) negative?",
           r"\(y<0\) for the integers strictly between \(a\) and \(3a\). How many are there? Then use the line of symmetry."],
          [("M", 1, r"The graph crosses the \(x\)-axis at \(x=a\) and \(x=3a\) and is below the axis between them."),
           ("M", 1, r"The integers strictly between \(a\) and \(3a\) are \(a+1,\ldots,3a-1\): there are \(2a-1\) of them."),
           ("M", 1, r"\(2a-1=9\), so \(a=5\) and \(y=(x-5)(x-15)\)."),
           ("M", 1, r"The minimum is on the line of symmetry, \(x=10\)."),
           ("A", 1, r"$$y=5\times(-5)=-25$$")], "-16")],
    [min508]))

# ------------------------------------------------------------------ n6-l5-760 (d3): two squares from one wire
def area760(x):
    return (F(x) / 4) ** 2 + (F(40 - x) / 4) ** 2


a760 = area760(8)
xs760 = [x for x in grid(0, 40, 4) if area760(x) == 58]
least760 = min(area760(x) for x in grid(0, 40, 100))
assert (a760, xs760, least760) == (68, [12, 28], 50)
REWRITES.append(("n6-l5-760", 3, "Two squares from one wire",
    r"A piece of wire 40 cm long is cut into two pieces. One piece, \(x\) cm long, is bent to make a square, and the other piece is bent to make another square. The total area of the two squares is \(A\) cm².",
    [part("a", r"Find \(A\) when \(x=8\).", 3, "6.6", num(str(a760)),
          [r"A square made from \(x\) cm of wire has sides of \(\frac{x}{4}\) cm.", r"The other piece is \(40-x\) cm long."],
          [("M", 1, r"$$A=\left(\frac{x}{4}\right)^2+\left(\frac{40-x}{4}\right)^2$$"),
           ("M", 1, r"With \(x=8\): the squares have sides 2 cm and 8 cm."),
           ("A", 1, r"$$A=4+64=68$$")], "80"),
     part("b", r"Find the two values of \(x\) for which \(A=58\). Give them in increasing order.", 3, "6.6",
          lst(xs760),
          [r"Multiply \(A=58\) by 16 first.", r"\(x^2+(40-x)^2=928\). Expand, then factorise."],
          [("M", 1, r"$$x^2+(40-x)^2=928\;\Rightarrow\;2x^2-80x+672=0$$"),
           ("M", 1, r"$$x^2-40x+336=0\;\Rightarrow\;(x-12)(x-28)=0$$"),
           ("A", 1, r"$$x=12\text{ or }x=28$$")], "[12]"),
     part("c", r"Find the least possible value of \(A\).", 1, "6.7", num(str(least760)),
          [r"Swapping the two pieces does not change \(A\), so \(x\) and \(40-x\) give the same value.",
           r"The graph of \(A\) is symmetrical about \(x=20\)."],
          [("A", 1, r"\(A\) has the same value at \(x\) and \(40-x\), so the least value is at \(x=20\): \(25+25=50\).")], "100")],
    [a760, "[12,28]", least760]))

# ------------------------------------------------------------------ n6-l5-761 (d3): two balls passing
def h1(t):
    return 20 * t - 5 * t * t


top761 = max(h1(t) for t in grid(0, 4, 100))
above761 = [t for t in grid(0, 4, 100) if h1(t) > 15]
ends761 = roots(5, -20, 15)
assert above761[0] - F(1, 100) == ends761[0] and above761[-1] + F(1, 100) == ends761[1]
time761 = ends761[1] - ends761[0]
meet761 = one(t for t in grid(1, 4, 100) if 0 < h1(t) and h1(t) == h1(t - 1))
assert (top761, time761, meet761, h1(meet761)) == (20, 2, F(5, 2), F(75, 4))
REWRITES.append(("n6-l5-761", 3, "Two balls passing",
    r"A ball is thrown straight up from the ground. Its height, \(h\) m, \(t\) seconds after it is thrown is \(h=20t-5t^2\). Exactly one second later, a second ball is thrown straight up from the same place in exactly the same way, so for \(t\ge1\) its height is \(20(t-1)-5(t-1)^2\) m until it lands.",
    [part("a", r"Find the greatest height of the first ball, in m.", 2, "6.7", num(str(top761), u="m"),
          [r"The first ball is at ground level when \(t=0\) and \(t=4\).", r"The greatest height is halfway between."],
          [("M", 1, r"\(h=5t(4-t)\) is zero at \(t=0\) and \(t=4\), so the greatest height is at \(t=2\)."),
           ("A", 1, r"$$h=40-20=20$$")], "15"),
     part("b", r"For how many seconds is the first ball more than 15 m above the ground?", 2, "6.6",
          num(str(time761), u="s"),
          [r"Solve \(20t-5t^2=15\).", r"\(t^2-4t+3=0\)."],
          [("M", 1, r"\(20t-5t^2=15\) gives \((t-1)(t-3)=0\), so the ball is at 15 m when \(t=1\) and \(t=3\)."),
           ("A", 1, r"It is above 15 m between these times: 2 seconds.")], "3"),
     part("c", r"The two balls pass each other in the air. Find their height when they pass, in m.", 3, "6.6",
          num(str(float(h1(meet761))), u="m"),
          [r"The second ball's height at time \(t\) equals the first ball's height at time \(t-1\). When does the first ball have the same height at two times that are 1 second apart?",
           r"Equal heights happen at times placed symmetrically about \(t=2\)."],
          [("M", 1, r"They pass when the first ball's height at time \(t\) equals its own height at time \(t-1\)."),
           ("M", 1, r"Equal heights occur at times symmetrical about \(t=2\), so \(\frac{t+(t-1)}{2}=2\) and \(t=2.5\)."),
           ("A", 1, r"$$h=20\times2.5-5\times2.5^2=50-31.25=18.75$$")], "20")],
    [top761, time761, h1(meet761)]))

# ------------------------------------------------------------------ n6-l5-762 (d3): catching up
def lead762(t):
    return 15 + 12 * t - 3 * t * t


catch762 = one(t for t in grid(0, 20, 100) if t > 0 and lead762(t) == 0)
most762 = max(lead762(t) for t in grid(0, 5, 100))
again762 = one(t for t in grid(0, 5, 100) if t > 0 and lead762(t) == 15)
assert (catch762, most762, again762) == (5, 27, 4)
REWRITES.append(("n6-l5-762", 3, "Catching up",
    r"Ali and Ben run in the same direction along a straight track. At the start, Ben is 15 m ahead of Ali. Ben runs at a steady 12 m/s. Ali starts from rest at the same moment and speeds up, so that \(t\) seconds after the start he has run \(3t^2\) m.",
    [part("a", r"Find the time, in seconds, at which Ali catches up with Ben.", 3, "6.6", num(str(catch762), u="s"),
          [r"After \(t\) seconds, Ben is \(15+12t\) m from Ali's starting point.", r"Solve \(3t^2=15+12t\)."],
          [("M", 1, r"$$3t^2=15+12t$$"),
           ("M", 1, r"$$t^2-4t-5=0\;\Rightarrow\;(t-5)(t+1)=0$$"),
           ("A", 1, r"\(t>0\), so \(t=5\)")], "4"),
     part("b", r"Find the greatest distance by which Ben is ahead of Ali, in m.", 3, "6.6", num(str(most762), u="m"),
          [r"Ben's lead is \(15+12t-3t^2\) m. Use part (a) to factorise it.", r"The lead is \(-3(t-5)(t+1)\). Its graph is symmetrical about the line halfway between \(t=-1\) and \(t=5\)."],
          [("M", 1, r"Lead \(=15+12t-3t^2=-3(t-5)(t+1)\)."),
           ("M", 1, r"It is zero at \(t=-1\) and \(t=5\), so it is greatest at \(t=2\)."),
           ("A", 1, r"$$15+24-12=27$$")], "15"),
     part("c", r"Ben is 15 m ahead at the start. At what other time, in seconds, is he exactly 15 m ahead?", 1, "6.6",
          num(str(again762), u="s"),
          [r"Use the symmetry of the graph of the lead.", r"\(t=0\) and the answer are the same distance from \(t=2\)."],
          [("A", 1, r"By symmetry about \(t=2\), the lead is 15 m again at \(t=4\).")], "2")],
    [catch762, most762, again762]))

# ------------------------------------------------------------------ n6-l5-769 (d3): horizontal lines across a parabola
def f769(x):
    return x * x - 6 * x + 5


def safe_both_positive(k):
    disc = 36 - 4 * (5 - k)
    if disc <= 0:
        return False
    r = disc ** 0.5
    return (6 - r) / 2 > 1e-12


count769 = sum(1 for k in range(-50, 51) if safe_both_positive(k))
meet769 = roots(1, -6, 5 - 12)
k769 = one(k for k in range(-50, 51) if (36 - 4 * (5 - k)) > 0 and (36 - 4 * (5 - k)) ** 0.5 == 6)
assert count769 == 8 and meet769 == [-1, 7] and k769 == 5
REWRITES.append(("n6-l5-769", 3, "Horizontal lines across a parabola",
    r"This question is about the graph of \(y=x^2-6x+5\) and horizontal lines \(y=k\).",
    [part("a", r"The line \(x=m\) is the line of symmetry of the graph. Find \(m\).", 1, "6.7", num("3"),
          [r"Factorise \(x^2-6x+5\).", r"The graph crosses the \(x\)-axis at \(x=1\) and \(x=5\)."],
          [("A", 1, r"\(y=(x-1)(x-5)\), so \(m=\frac{1+5}{2}=3\)")], "6"),
     part("b", r"For how many integer values of \(k\) does the line \(y=k\) meet the graph at two points that both have positive \(x\)-coordinates?", 3, "6.7",
          num(str(count769)),
          [r"Find the lowest point of the graph and the point where it crosses the \(y\)-axis.",
           r"Picture a horizontal line moving up from the lowest point. When does the left-hand meeting point stop having a positive \(x\)-coordinate?"],
          [("M", 1, r"The minimum point is \((3,\,-4)\), and the graph crosses the \(y\)-axis at \((0,\,5)\)."),
           ("M", 1, r"The line meets the graph twice only if \(k>-4\). The left-hand point has \(x>0\) only while \(k<5\); at \(k=5\) it is at \(x=0\)."),
           ("A", 1, r"\(-4<k<5\): \(k=-3,-2,\ldots,4\), which is 8 values.")], "9"),
     part("c", r"Find the \(x\)-coordinates of the points where the line \(y=12\) meets the graph. Give them in increasing order.", 2, "6.6",
          lst(meet769),
          [r"Solve \(x^2-6x+5=12\).", r"\(x^2-6x-7=0\)"],
          [("M", 1, r"$$x^2-6x-7=0\;\Rightarrow\;(x+1)(x-7)=0$$"),
           ("A", 1, r"$$x=-1\text{ or }x=7$$")], "[1,5]"),
     part("d", r"The line \(y=k\) meets the graph at two points that are 6 units apart. Find \(k\).", 1, "6.7",
          num(str(k769)),
          [r"The two points are the same distance from the line of symmetry.", r"They are at \(x=3-3\) and \(x=3+3\)."],
          [("A", 1, r"The points are at \(x=0\) and \(x=6\), so \(k=5\).")], "-4")],
    [3, count769, "[-1,7]", k769]))

# ------------------------------------------------------------------ n6-l5-770 (d4): the highest turning point
def f770(k, x):
    return x * x - 2 * k * x + 4 * k - 3


def turning(k):
    xs = grid(-20, 20, 20)
    y = min(f770(k, x) for x in xs)
    x = one(x for x in xs if f770(k, x) == y)
    return x, y


best770 = max((turning(k)[1], k) for k in grid(-5, 8, 4))
y770, k770 = best770
yint770 = f770(k770, 0)
other770 = one(x for x in grid(-20, 20, 4) if x != 0 and f770(k770, x) == yint770)
assert (y770, k770, yint770, other770) == (1, 2, 5, 4)
REWRITES.append(("n6-l5-770", 4, "The highest turning point",
    r"For each value of \(k\), the graph of \(y=x^2-2kx+4k-3\) has a minimum point.",
    [part("a", r"As \(k\) changes, the minimum point moves. Find the greatest possible value of the \(y\)-coordinate of the minimum point.", 4, "6.7",
          num(str(y770)),
          [r"Find two values of \(x\) that always give the same value of \(y\): try \(x=0\) and \(x=2k\).",
           r"The minimum point is at \(x=k\), where \(y=-k^2+4k-3\). This is a quadratic in \(k\); find where it is greatest."],
          [("M", 1, r"\(y=x(x-2k)+4k-3\) takes the same value at \(x=0\) and \(x=2k\), so the line of symmetry is \(x=k\)."),
           ("M", 1, r"At \(x=k\): \(y=k^2-2k^2+4k-3=-k^2+4k-3=-(k-1)(k-3)\)."),
           ("M", 1, r"As a function of \(k\), this is zero at \(k=1\) and \(k=3\), so it is greatest at \(k=2\)."),
           ("A", 1, r"$$-(2-1)(2-3)=1$$")], "-3"),
     part("b", r"Find the value of \(k\) that gives this greatest value.", 1, "6.7", num(str(k770)),
          [r"Use your working for part (a).", r"Halfway between \(k=1\) and \(k=3\)."],
          [("A", 1, r"$$k=2$$")], "1"),
     part("c", r"For this value of \(k\), find the \(y\)-coordinate of the point where the graph crosses the \(y\)-axis.", 1, "6.6",
          num(str(yint770)),
          [r"Put \(x=0\).", r"\(4k-3\)"],
          [("A", 1, r"$$4\times2-3=5$$")], "-3"),
     part("d", r"For this value of \(k\), one other point on the graph has the same \(y\)-coordinate as the point in part (c). Find its \(x\)-coordinate.", 1, "6.7",
          num(str(other770)),
          [r"Use the line of symmetry, \(x=k\).", r"The point is as far to the right of \(x=2\) as \(x=0\) is to the left."],
          [("A", 1, r"$$x=2k=4$$")], "2")],
    [y770, k770, yint770, other770]))

# ------------------------------------------------------------------ n6-l5-771 (d4): parallel chords
def f771(x):
    return x * x - 6 * x + 10


min771 = min(f771(x) for x in grid(-10, 10, 4))
meet771 = roots(1, -8, 7)
mids771 = set()
for c in range(-5, 60):                                    # lines y = 2x + c meeting the curve twice
    disc = 64 - 4 * (10 - c)
    if disc > 0:
        r = disc ** 0.5
        mids771.add(round(((8 - r) / 2 + (8 + r) / 2) / 2, 9))
touch771 = one(c for c in grid(-20, 20, 4) if 64 - 4 * (10 - c) == 0)
assert min771 == 1 and meet771 == [1, 7] and mids771 == {4.0} and touch771 == -6
REWRITES.append(("n6-l5-771", 4, "Parallel chords",
    r"This question is about the graph of \(y=x^2-6x+10\) and straight lines with gradient 2.",
    [part("a", r"Find the minimum value of \(y\).", 2, "6.7", num(str(min771)),
          [r"Find two values of \(x\) that give the same value of \(y\).", r"\(y=10\) at \(x=0\) and \(x=6\)."],
          [("M", 1, r"\(y=x(x-6)+10\) is 10 at \(x=0\) and \(x=6\), so the line of symmetry is \(x=3\)."),
           ("A", 1, r"$$y=9-18+10=1$$")], "10"),
     part("b", r"Find the \(x\)-coordinates of the points where the line \(y=2x+3\) meets the graph. Give them in increasing order.", 2, "6.6",
          lst(meet771),
          [r"Solve \(x^2-6x+10=2x+3\).", r"\(x^2-8x+7=0\)"],
          [("M", 1, r"$$x^2-8x+7=0\;\Rightarrow\;(x-1)(x-7)=0$$"),
           ("A", 1, r"$$x=1\text{ or }x=7$$")], "[2,3]"),
     part("c", r"A line \(y=2x+c\) meets the graph at two points, \(P\) and \(Q\). The \(x\)-coordinate of the midpoint of \(PQ\) is the same for every such line. Find it.", 2, "6.7",
          num(str(int(one(mids771)))),
          [r"The \(x\)-coordinates of \(P\) and \(Q\) are the values of \(x\) where \(x^2-8x+10-c=0\).",
           r"The graph of \(y=x^2-8x+10-c\) is symmetrical about the same line for every \(c\)."],
          [("M", 1, r"\(P\) and \(Q\) are where \(x^2-8x+(10-c)=0\). The graph of \(x^2-8x+(10-c)\) takes equal values at \(x=0\) and \(x=8\), so its line of symmetry is \(x=4\) for every \(c\)."),
           ("A", 1, r"The two roots are symmetrical about \(x=4\), so the midpoint has \(x=4\).")], "3"),
     part("d", r"Find the value of \(c\) for which the line \(y=2x+c\) meets the graph at exactly one point.", 2, "6.6",
          num(str(touch771)),
          [r"As the line moves, the two meeting points stay symmetrical about \(x=4\). What happens when they join up?",
           r"The single meeting point has \(x=4\)."],
          [("M", 1, r"The meeting points are symmetrical about \(x=4\), so they join up at \(x=4\), where \(y=16-24+10=2\)."),
           ("A", 1, r"\(2=2\times4+c\), so \(c=-6\)")], "2")],
    [min771, "[1,7]", one(mids771), touch771]))

# ------------------------------------------------------------------ n6-l5-772 (d4): two ships
def dist2(t):
    t = F(t)
    return (4 * t) ** 2 + (10 - 3 * t) ** 2


ts = grid(0, 3, 100)
again772 = one(t for t in ts if t > 0 and dist2(t) == 100)
close772 = int(min(dist2(t) for t in ts))
same772 = one(t for t in ts if t != F(1, 2) and dist2(t) == dist2(F(1, 2)))
assert all(dist2(t) == 25 * t * t - 60 * t + 100 for t in ts)
assert (again772, close772, same772) == (F(12, 5), 64, F(19, 10))
REWRITES.append(("n6-l5-772", 4, "Two ships",
    r"At noon, ship \(A\) is at a harbour \(O\) and sails due east at 4 km/h. At the same moment, ship \(B\) is 10 km due north of \(O\) and sails due south, towards \(O\), at 3 km/h. Consider the first 3 hours after noon, \(0\le t\le3\), where \(t\) is the time in hours after noon.",
    [part("a", r"Find the time \(t\), other than \(t=0\), at which the ships are exactly 10 km apart.", 3, "6.6",
          num(str(float(again772))),
          [r"After \(t\) hours, \(A\) is \(4t\) km east of \(O\) and \(B\) is \((10-3t)\) km north of \(O\). Use Pythagoras' theorem.",
           r"The square of the distance is \(16t^2+(10-3t)^2=25t^2-60t+100\)."],
          [("M", 1, r"The square of the distance is \(s=(4t)^2+(10-3t)^2=25t^2-60t+100\)."),
           ("M", 1, r"$$25t^2-60t+100=100\;\Rightarrow\;5t(5t-12)=0$$"),
           ("A", 1, r"$$t=\frac{12}{5}=2.4$$")], "2"),
     part("b", r"Find the shortest distance between the ships, in km.", 3, "6.7",
          num(str(isqrt(close772)), u="km"),
          [r"The square of the distance is a quadratic function of \(t\). Part (a) gives two times when it has the same value.",
           r"It is least halfway between \(t=0\) and \(t=2.4\)."],
          [("M", 1, r"\(s=100\) at \(t=0\) and \(t=2.4\), so the graph of \(s\) is symmetrical about \(t=1.2\), where \(s\) is least."),
           ("M", 1, r"$$s=25\times1.44-72+100=64$$"),
           ("A", 1, r"The shortest distance is \(\sqrt{64}=8\) km.")], "10"),
     part("c", r"At what time \(t\), other than \(t=0.5\), is the distance between the ships the same as at \(t=0.5\)?", 2, "6.7",
          num(str(float(same772))),
          [r"Use the line of symmetry from part (b).", r"The two times are the same distance from \(t=1.2\)."],
          [("M", 1, r"\(t=0.5\) is \(0.7\) before \(t=1.2\)."),
           ("A", 1, r"The other time is \(0.7\) after it: \(t=1.9\).")], "1.7")],
    [float(again772), isqrt(close772), float(same772)]))


if __name__ == "__main__":
    sys.exit(run("n6", REWRITES, TOPICS_OVERRIDE, sys.argv))
