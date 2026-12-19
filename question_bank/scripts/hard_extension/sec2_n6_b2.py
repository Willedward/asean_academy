# ruff: noqa: F403, F405
"""Sec 2 N6 Quadratic functions and their graphs: second hard extension (18 December 2026).

12 difficulty-4 and 8 difficulty-5 questions on the scale benchmarked against s2-l4-518. Four
single-part questions end the two lesson practice pools (challenge-b002); 16 are mock-only
(mock-b002 and mock-b003).

    python sec2_n6_b2.py            # plan (first run only), write, pools, packets, verify
    python sec2_n6_b2.py --verify   # verify only
"""
from __future__ import annotations

import sys

from batch2 import run, solve
from h import *

LEVEL, TOPIC = "secondary_2", "n6"
SPECS = []
CH, MA, MB = "challenge-b002", "mock-b002", "mock-b003"
HALF = [F(i, 2) for i in range(-100, 101)]
INT = range(-100, 101)


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


def text(values):
    return "[" + ",".join(str(v) for v in values) + "]"


def roots(a, b, c, values=HALF):
    """The rational roots of ax^2+bx+c among ``values``, ascending."""
    return [x for x in values if a * x * x + b * x + c == 0]


# ============================================================ practice (challenge, one part each)
bc = [(b, c) for b in INT for c in INT if 1 + b + c == 2 and 9 + 3 * b + c == 6]
assert len(bc) == 1
add(CH, spec("challenge", 4, "6.6", "Through two points", "", single(
    r"The graph of \(y=x^2+bx+c\) passes through the points \((1,2)\) and \((3,6)\). Find \(c\).",
    4, "6.6", num(str(bc[0][1])),
    [r"Substitute each point into the equation to get two equations in \(b\) and \(c\).",
     r"You should get \(b+c=1\) and \(3b+c=-3\). Subtract to find \(b\) first."],
    [("M", 1, r"$$1+b+c=2,\quad b+c=1$$"), ("M", 1, r"$$9+3b+c=6,\quad 3b+c=-3$$"), ("M", 1, r"$$2b=-4,\quad b=-2$$"),
     ("A", 1, r"$$c=3$$")], "-2"),
    check=[bc[0][1]]))

b2 = solve(lambda b: F(-b, 4) == 3, INT)
add(CH, spec("challenge", 4, "6.7", "From the line of symmetry to the minimum", "", single(
    r"The graph of \(y=2x^2+bx+7\) has the line \(x=3\) as its line of symmetry. Find the minimum value of \(y\).",
    4, "6.7", num(str(2 * 9 + b2 * 3 + 7)),
    [r"The line of symmetry of \(y=ax^2+bx+c\) is \(x=-\frac{b}{2a}\).",
     r"Find \(b\), then substitute \(x=3\) to find the minimum value."],
    [("M", 1, r"$$-\frac{b}{4}=3$$"), ("M", 1, r"$$b=-12$$"), ("M", 1, r"$$y=2(3)^2-12(3)+7$$"), ("A", 1, r"$$-11$$")], "7"),
    check=[2 * 9 + b2 * 3 + 7]))

p3 = [p for p in INT if 9 - F(p * p, 4) == 0 and F(-p, 2) > 0]
assert p3 == [-6]
add(CH, spec("challenge", 5, "6.7", "Touching the x-axis", "", single(
    r"The graph of \(y=x^2+px+q\) passes through \((0,9)\) and touches the \(x\)-axis at exactly one point. Its line of symmetry is to the right of the \(y\)-axis. Find \(p\).",
    5, "6.7", num("-6"),
    [r"The point \((0,9)\) gives \(q\). A graph that touches the \(x\)-axis at one point has its minimum point on the \(x\)-axis.",
     r"Complete the square: \(y=\left(x+\frac{p}{2}\right)^2+9-\frac{p^2}{4}\). The minimum value must be 0."],
    [("M", 1, r"$$q=9$$"), ("M", 1, r"Minimum value: \(9-\frac{p^2}{4}=0\)."), ("M", 1, r"$$p^2=36,\quad p=\pm6$$"),
     ("M", 1, r"The line of symmetry is \(x=-\frac{p}{2}\), which must be positive."), ("A", 1, r"$$p=-6$$")], "6"),
    check=[p3[0]]))

sides = roots(1, -18, 77, INT)
add(CH, spec("challenge", 4, "6.6", "A rectangle of given area", "", single(
    r"A rectangle has a perimeter of 36 cm. One side is \(x\) cm long, so its area is \(y=x(18-x)\) cm². Find the two possible values of \(x\) when the area is 77 cm².",
    4, "6.6", lst(sides),
    [r"Set \(x(18-x)=77\) and rearrange into the form \(x^2+bx+c=0\).",
     r"Factorise \(x^2-18x+77\): find two numbers that multiply to 77 and add to 18."],
    [("M", 1, r"$$18x-x^2=77$$"), ("M", 1, r"$$x^2-18x+77=0$$"), ("M", 1, r"$$(x-7)(x-11)=0$$"), ("A", 1, r"$$x=7\text{ or }x=11$$")], "[7]"),
    check=[text(sides)]))

# ============================================================ mock-only: batch b002
abc = [(a, b) for a in INT for b in INT if a + b - 3 == 0 and a - b - 3 == -4]
a1, b1 = abc[0]
add(MA, spec("mock", 4, "6.6", "A curve through three points", r"The graph of \(y=ax^2+bx+c\) passes through the points \((0,-3)\), \((1,0)\) and \((-1,-4)\).", [
    part("a", r"Find \(a\).", 3, "6.6", num(str(a1)),
         [r"The point \((0,-3)\) gives \(c\) at once.",
          r"The other two points give \(a+b=3\) and \(a-b=-1\)."],
         [("M", 1, r"$$c=-3$$"), ("M", 1, r"$$a+b=3,\quad a-b=-1$$"), ("A", 1, r"$$a=1\quad(b=2)$$")], "2"),
    part("b", r"The graph crosses the \(x\)-axis at \((1,0)\) and at one other point. Find the \(x\)-coordinate of the other point.", 2, "6.6", num("-3"),
         [r"The equation is \(y=x^2+2x-3\). Set \(y=0\).",
          r"\(x-1\) is one factor."],
         [("M", 1, r"$$x^2+2x-3=(x-1)(x+3)$$"), ("A", 1, r"$$x=-3$$")], "3"),
], check=[a1, [r for r in roots(a1, b1, -3) if r != 1][0]]))

k2 = solve(lambda k: -F((3 + k) ** 2, 4) == -16, range(1, 100))
add(MA, spec("mock", 4, "6.7", "A minimum from the roots", r"The graph of \(y=(x-3)(x+k)\), where \(k\) is positive, has a minimum value of \(-16\).", [
    part("a", r"Find \(k\).", 4, "6.7", num(str(k2)),
         [r"The roots are 3 and \(-k\), so the line of symmetry is halfway between them: \(x=\frac{3-k}{2}\).",
          r"Substitute this value of \(x\). The two brackets become \(-\frac{3+k}{2}\) and \(\frac{3+k}{2}\)."],
         [("M", 1, r"Line of symmetry: \(x=\frac{3-k}{2}\)."), ("M", 1, r"$$y=-\frac{(3+k)^2}{4}=-16$$"),
          ("M", 1, r"$$(3+k)^2=64,\quad 3+k=8$$"), ("A", 1, r"\(k\) is positive, so \(k=5\).")], "-11"),
    part("b", r"Find the \(x\)-coordinate of the minimum point.", 1, "6.7", num("-1"),
         [r"Use the line of symmetry from part (a).",
          r"\(x=\frac{3-k}{2}\)."],
         [("B", 1, r"$$\frac{3-5}{2}=-1$$")], "1"),
], check=[k2, F(3 - k2, 2)]))

times = roots(-5, 30, F(3, 2) - F(53, 2), [F(i, 2) for i in range(0, 40)])
add(MA, spec("mock", 4, "6.6", "A ball in the air", r"A ball is thrown upwards. Its height, \(h\) m, after \(t\) seconds is \(h=1.5+30t-5t^2\).", [
    part("a", r"Find the two times at which the ball is \(26.5\) m above the ground, in seconds.", 3, "6.6", lst(times),
         [r"Set \(1.5+30t-5t^2=26.5\) and rearrange.",
          r"Divide by 5 to get \(t^2-6t+5=0\), then factorise."],
         [("M", 1, r"$$5t^2-30t+25=0$$"), ("M", 1, r"$$t^2-6t+5=(t-1)(t-5)=0$$"), ("A", 1, r"$$t=1\text{ or }t=5$$")], "[5]"),
    part("b", r"Find the greatest height of the ball, in m.", 2, "6.7", num("46.5", u="m"),
         [r"The greatest height is on the line of symmetry, halfway between the two times in part (a).",
          r"Substitute \(t=3\)."],
         [("M", 1, r"$$t=\frac{1+5}{2}=3$$"), ("A", 1, r"$$1.5+90-45=46.5$$")], "26.5"),
], check=[text(times), F(3, 2) + 30 * 3 - 5 * 9]))

c4 = solve(lambda c: c - 16 == 2 * 4, INT)
add(MA, spec("mock", 4, "6.7", "A turning point on a line", r"The graph of \(y=x^2-8x+c\) has its turning point on the line \(y=2x\).", [
    part("a", r"Find \(c\).", 4, "6.7", num(str(c4)),
         [r"Complete the square: \(x^2-8x+c=(x-4)^2+c-16\).",
          r"The turning point is \((4,\;c-16)\). It lies on \(y=2x\)."],
         [("M", 1, r"$$y=(x-4)^2+c-16$$"), ("M", 1, r"Turning point \((4,\;c-16)\)."), ("M", 1, r"$$c-16=2(4)$$"),
          ("A", 1, r"$$c=24$$")], "8"),
    part("b", r"The point with \(x=1\) on the graph has the same \(y\)-value as one other point on the graph. Find the \(x\)-coordinate of that other point.", 1, "6.7", num("7"),
         [r"Points with equal \(y\)-values are reflections of each other in the line of symmetry.",
          r"The line of symmetry is \(x=4\)."],
         [("B", 1, r"\(1\) is 3 to the left of 4, so the other point is at \(4+3=7\).")], "-1"),
], check=[c4, 7]))

xw = solve(lambda x: (20 + 2 * x) * (12 + 2 * x) - 240 == 68, [F(i, 2) for i in range(1, 40)])
add(MA, spec("mock", 4, "6.6", "A path round a garden", r"A rectangular garden is 20 m long and 12 m wide. A path of width \(x\) m is laid all the way round the outside of the garden.", [
    part("a", r"Find the area of the path when \(x=2\), in m².", 2, "6.6", num("144", u="m²"),
         [r"The garden and path together form a rectangle \((20+2x)\) m by \((12+2x)\) m.",
          r"Subtract the area of the garden."],
         [("M", 1, r"$$24\times16=384$$"), ("A", 1, r"$$384-240=144$$")], "96"),
    part("b", r"The area of the path is 68 m². Find \(x\).", 3, "6.6", num(str(xw), u="m"),
         [r"The area of the path is \((20+2x)(12+2x)-240=4x^2+64x\).",
          r"Solve \(4x^2+64x=68\). Divide by 4 and factorise."],
         [("M", 1, r"$$4x^2+64x=68$$"), ("M", 1, r"$$x^2+16x-17=(x+17)(x-1)=0$$"), ("A", 1, r"\(x>0\), so \(x=1\).")], "17"),
], check=[(20 + 4) * (12 + 4) - 240, xw]))

L1 = roots(-1, 7, 30 - 40, INT)
add(MA, spec("mock", 5, "6.6", "A rectangle with a fixed perimeter", r"A rectangle has length \((x+3)\) cm and width \((10-x)\) cm, where \(0<x<10\). Its area is \(A\) cm².", [
    part("a", r"Find the greatest possible value of \(A\).", 3, "6.6", num("42.25", u="cm²"),
         [r"Expand: \(A=(x+3)(10-x)=-x^2+7x+30\).",
          r"The greatest value is on the line of symmetry, \(x=3.5\), halfway between the roots \(-3\) and 10."],
         [("M", 1, r"$$A=-x^2+7x+30$$"), ("M", 1, r"Line of symmetry: \(x=\frac{-3+10}{2}=3.5\)."), ("A", 1, r"$$A=6.5\times6.5=42.25$$")], "30"),
    part("b", r"Find the two values of \(x\) for which the area is 40 cm².", 3, "6.6", lst(L1),
         [r"Set \(-x^2+7x+30=40\) and rearrange.",
          r"Factorise \(x^2-7x+10\)."],
         [("M", 1, r"$$x^2-7x+10=0$$"), ("M", 1, r"$$(x-2)(x-5)=0$$"), ("A", 1, r"$$x=2\text{ or }x=5$$")], "[2]"),
    part("c", r"When the area is greatest, the rectangle is a square. Find the length of its side, in cm.", 1, "6.7", num("6.5", u="cm"),
         [r"Use the value of \(x\) from part (a).",
          r"Work out \(x+3\)."],
         [("B", 1, r"$$3.5+3=6.5$$")], "3.5"),
], check=[(F(7, 2) + 3) * (10 - F(7, 2)), text(roots(-1, 7, -10, INT)), F(7, 2) + 3]))

u = solve(lambda u: F(u, 10) == F(16, 10), INT)
hmax = -5 * F(16, 10) ** 2 + u * F(16, 10) + 2
t5 = roots(-5, u, 2 - 5, [F(i, 10) for i in range(0, 100)])
add(MA, spec("mock", 5, "6.6", "Above five metres", r"A ball is kicked upwards. Its height, \(h\) m, after \(t\) seconds is \(h=-5t^2+ut+2\), where \(u\) is a constant. The ball reaches its greatest height when \(t=1.6\).", [
    part("a", r"Find \(u\).", 2, "6.7", num(str(u)),
         [r"The greatest height is on the line of symmetry \(t=-\frac{b}{2a}\).",
          r"Here \(a=-5\) and \(b=u\), so \(\frac{u}{10}=1.6\)."],
         [("M", 1, r"$$\frac{u}{10}=1.6$$"), ("A", 1, r"$$u=16$$")], "8"),
    part("b", r"Find the greatest height of the ball, in m.", 2, "6.6", num(str(hmax), u="m"),
         [r"Substitute \(t=1.6\) into \(h=-5t^2+16t+2\).",
          r"\(1.6^2=2.56\)."],
         [("M", 1, r"$$-5(2.56)+16(1.6)+2$$"), ("A", 1, r"$$-12.8+25.6+2=14.8$$")], "25.6"),
    part("c", r"For how many seconds is the ball more than 5 m above the ground?", 3, "6.6", num(str(t5[1] - t5[0]), u="s"),
         [r"Solve \(-5t^2+16t+2=5\), which is \(5t^2-16t+3=0\).",
          r"Factorise: \((5t-1)(t-3)=0\). The ball is above 5 m between the two times."],
         [("M", 1, r"$$5t^2-16t+3=0$$"), ("M", 1, r"$$(5t-1)(t-3)=0,\quad t=0.2\text{ or }3$$"), ("A", 1, r"$$3-0.2=2.8$$")], "3"),
], check=[u, hmax, t5[1] - t5[0]]))

x5 = solve(lambda x: x * (30 - F(3, 2) * x) == 144 and x < 10, [F(i, 2) for i in range(1, 40)])
add(MA, spec("mock", 5, "6.6", "A pen with a divider", r"A farmer has 60 m of fencing to make a rectangular pen. The pen is \(x\) m wide. It is split into two parts by one more fence of length \(x\) m, parallel to the two sides of length \(x\) m. All 60 m of fencing are used.", [
    part("a", r"Find the greatest possible area of the pen, in m².", 3, "6.6", num("150", u="m²"),
         [r"There are three fences of length \(x\) m, so the length of the pen is \(\frac{60-3x}{2}=30-1.5x\) m.",
          r"Area \(=x(30-1.5x)\). Its greatest value is halfway between its roots, 0 and 20."],
         [("M", 1, r"Area \(=x(30-1.5x)\)."), ("M", 1, r"Greatest at \(x=10\)."), ("A", 1, r"$$10\times15=150$$")], "225"),
    part("b", r"Find the two values of \(x\) for which the area of the pen is 144 m².", 3, "6.6", lst(roots(F(3, 2), -30, 144, INT)),
         [r"Solve \(x(30-1.5x)=144\). Multiply through by \(\frac{2}{3}\) to tidy the equation.",
          r"\(x^2-20x+96=0\). Find two numbers that multiply to 96 and add to 20."],
         [("M", 1, r"$$1.5x^2-30x+144=0$$"), ("M", 1, r"$$x^2-20x+96=(x-8)(x-12)=0$$"), ("A", 1, r"$$x=8\text{ or }x=12$$")], "[8]"),
    part("c", r"For one of the values in part (b), the pen is a square. Which value of \(x\) is it?", 1, "6.6", num("12"),
         [r"Work out the length \(30-1.5x\) for each value.",
          r"The pen is a square when the length equals \(x\)."],
         [("B", 1, r"\(x=12\) gives length \(30-18=12\), so the pen is a 12 m square.")], "8"),
], check=[10 * (30 - 15), text(roots(F(3, 2), -30, 144, INT)), [x for x in (8, 12) if 30 - F(3, 2) * x == x][0]]))
assert x5 == 8

# ============================================================ mock-only: batch b003
a6 = solve(lambda a: 9 * a - 2 == 7, INT)
add(MB, spec("mock", 4, "6.7", "Two points at the same height", r"The graph of a quadratic function passes through \((-1,7)\) and \((5,7)\). Its minimum value is \(-2\).", [
    part("a", r"Find the equation of the line of symmetry. Give the value of \(x\).", 1, "6.7", num("2"),
         [r"Two points with the same \(y\)-value are reflections of each other.",
          r"The line of symmetry is halfway between \(x=-1\) and \(x=5\)."],
         [("B", 1, r"$$x=\frac{-1+5}{2}=2$$")], "3"),
    part("b", r"Find the \(y\)-coordinate of the point where the graph crosses the \(y\)-axis.", 4, "6.7", num(str(a6 * 4 - 2)),
         [r"The minimum point lies on the line of symmetry from part (a). Write the function as \(y=a(x-h)^2+k\).",
          r"Use the point \((5,7)\) to find \(a\), then put \(x=0\)."],
         [("M", 1, r"$$y=a(x-2)^2-2$$"), ("M", 1, r"$$7=9a-2$$"), ("M", 1, r"$$a=1$$"), ("A", 1, r"$$y=(0-2)^2-2=2$$")], "-2"),
], check=[2, a6 * 4 - 2]))

price = roots(-20, 600, -4000, INT)
add(MB, spec("mock", 4, "6.6", "Ticket prices", r"A theatre charges \(\$x\) for a ticket. At this price it sells \((600-20x)\) tickets, so its takings are \(\$R\), where \(R=x(600-20x)\).", [
    part("a", r"Find the two ticket prices for which the takings are \$4000.", 3, "6.6", lst(price),
         [r"Set \(x(600-20x)=4\,000\) and rearrange.",
          r"Divide by 20 to get \(x^2-30x+200=0\), then factorise."],
         [("M", 1, r"$$20x^2-600x+4\,000=0$$"), ("M", 1, r"$$x^2-30x+200=(x-10)(x-20)=0$$"), ("A", 1, r"$$x=10\text{ or }x=20$$")], "[10]"),
    part("b", r"Find the greatest possible takings, in dollars.", 2, "6.7", num("4500", r"4\,500", u="$"),
         [r"The greatest value is on the line of symmetry, halfway between the two prices in part (a).",
          r"Substitute \(x=15\)."],
         [("M", 1, r"$$x=15$$"), ("A", 1, r"$$15\times(600-300)=4\,500$$")], "4000"),
], check=[text(price), 15 * (600 - 300)]))

bcs = [(b, c) for b in INT for c in INT if F(b, 2) == 2 and -4 + 2 * b + c == 9]
b8, c8 = bcs[0]
add(MB, spec("mock", 4, "6.7", "A maximum point", r"The graph of \(y=-x^2+bx+c\) has its maximum point at \((2,9)\).", [
    part("a", r"Find \(c\).", 3, "6.7", num(str(c8)),
         [r"The line of symmetry of \(y=-x^2+bx+c\) is \(x=\frac{b}{2}\), so find \(b\) first.",
          r"Then substitute the point \((2,9)\)."],
         [("M", 1, r"$$\frac{b}{2}=2,\quad b=4$$"), ("M", 1, r"$$9=-4+8+c$$"), ("A", 1, r"$$c=5$$")], "9"),
    part("b", r"Find the \(x\)-coordinates of the points where the graph crosses the \(x\)-axis.", 2, "6.6", lst(roots(-1, b8, c8, INT)),
         [r"Solve \(-x^2+4x+5=0\), which is \(x^2-4x-5=0\).",
          r"Factorise."],
         [("M", 1, r"$$(x-5)(x+1)=0$$"), ("A", 1, r"$$x=-1\text{ or }x=5$$")], "[1,5]"),
], check=[c8, text(roots(-1, b8, c8, INT))]))

b9 = solve(lambda b: F(-b, 2) == 4, INT)
add(MB, spec("mock", 4, "6.7", "Equal values", r"For the function \(y=x^2+bx+c\), the value of \(y\) when \(x=2\) is the same as the value of \(y\) when \(x=6\). When \(x=0\), \(y=11\).", [
    part("a", r"Find \(b\).", 2, "6.7", num(str(b9)),
         [r"Equal \(y\)-values at \(x=2\) and \(x=6\) mean the line of symmetry is halfway between them.",
          r"The line of symmetry is \(x=-\frac{b}{2}\)."],
         [("M", 1, r"Line of symmetry \(x=4\), so \(-\frac{b}{2}=4\)."), ("A", 1, r"$$b=-8$$")], "8"),
    part("b", r"Find the minimum value of \(y\).", 3, "6.7", num(str(16 + b9 * 4 + 11)),
         [r"\(c=11\), from \(x=0\).",
          r"Substitute \(x=4\) into \(y=x^2-8x+11\)."],
         [("M", 1, r"$$c=11$$"), ("M", 1, r"$$y=16-32+11$$"), ("A", 1, r"$$-5$$")], "11"),
], check=[b9, 16 + b9 * 4 + 11]))

ak = [(a, k) for a in INT for k in INT if 9 * a + k == 5 and a + k == -3]
a10, k10 = ak[0]
add(MB, spec("mock", 5, "6.7", "Three points on a parabola", r"The graph of \(y=a(x-h)^2+k\) passes through the points \((0,5)\), \((2,-3)\) and \((6,5)\).", [
    part("a", r"Find \(h\).", 1, "6.7", num("3"),
         [r"\((0,5)\) and \((6,5)\) have the same \(y\)-value.",
          r"The line of symmetry \(x=h\) is halfway between them."],
         [("B", 1, r"$$h=\frac{0+6}{2}=3$$")], "2"),
    part("b", r"Find \(k\).", 3, "6.7", num(str(k10)),
         [r"Substitute \((0,5)\) and \((2,-3)\) into \(y=a(x-3)^2+k\).",
          r"You get \(9a+k=5\) and \(a+k=-3\). Subtract."],
         [("M", 1, r"$$9a+k=5,\quad a+k=-3$$"), ("M", 1, r"$$8a=8,\quad a=1$$"), ("A", 1, r"$$k=-4$$")], "5"),
    part("c", r"Find the \(x\)-coordinates of the points where the graph crosses the \(x\)-axis.", 2, "6.6", lst(roots(a10, -6 * a10, 9 * a10 + k10, INT)),
         [r"Solve \((x-3)^2-4=0\).",
          r"\(x-3=\pm2\)."],
         [("M", 1, r"$$(x-3)^2=4$$"), ("A", 1, r"$$x=1\text{ or }x=5$$")], "[3,5]"),
    part("d", r"Find the greatest value of \(y\) for \(0\le x\le4\).", 1, "6.7", num("5"),
         [r"The graph has a minimum at \(x=3\), so on \(0\le x\le4\) the greatest value is at an end.",
          r"Compare \(x=0\) and \(x=4\): which is further from \(x=3\)?"],
         [("B", 1, r"\(x=0\) is further from the line of symmetry, so the greatest value is \(y=5\).")], "-4"),
], check=[3, k10, text(roots(a10, -6 * a10, 9 * a10 + k10, INT)), max(a10 * (F(x, 10) - 3) ** 2 + k10 for x in range(0, 41))]))

k11 = [k for k in INT if k > 0 and k + 6 - k * k == 0]
assert k11 == [3]
K = k11[0]
add(MB, spec("mock", 5, "6.7", "A minimum on the x-axis", r"The minimum point of the graph of \(y=x^2-2kx+k+6\), where \(k\) is positive, lies on the \(x\)-axis.", [
    part("a", r"Find \(k\).", 4, "6.7", num(str(K)),
         [r"Complete the square: \(y=(x-k)^2-k^2+k+6\).",
          r"The minimum value is \(-k^2+k+6\), and it must be 0."],
         [("M", 1, r"$$y=(x-k)^2-k^2+k+6$$"), ("M", 1, r"$$-k^2+k+6=0,\quad k^2-k-6=0$$"), ("M", 1, r"$$(k-3)(k+2)=0$$"),
          ("A", 1, r"\(k\) is positive, so \(k=3\).")], "-2"),
    part("b", r"Find the \(x\)-coordinate of the minimum point.", 1, "6.7", num(str(K)),
         [r"The minimum point is \((k,0)\).",
          r"Use your value of \(k\)."],
         [("B", 1, r"$$x=3$$")], "-3"),
    part("c", r"Find the \(y\)-coordinate of the point where the graph crosses the \(y\)-axis.", 1, "6.6", num(str(K + 6)),
         [r"The equation is \(y=x^2-6x+9\).",
          r"Put \(x=0\)."],
         [("B", 1, r"$$y=9$$")], "6"),
    part("d", r"One other point on the graph has the same \(y\)-value as the point in part (c). Find its \(x\)-coordinate.", 1, "6.7", num(str(2 * K)),
         [r"Reflect the point \((0,9)\) in the line of symmetry.",
          r"The line of symmetry is \(x=3\)."],
         [("B", 1, r"$$x=6$$")], "-6"),
], check=[K, K, K + 6, 2 * K]))

pq = [(p, q) for p in INT for q in INT if roots(1, p, q, INT) == [-3, 5]]
assert pq == [(-2, -15)]
p13, q13 = pq[0]
k13 = solve(lambda k: roots(1, p13, q13 + k, HALF) and len(roots(1, p13, q13 + k, HALF)) == 1, INT)
add(MB, spec("mock", 5, "6.7", "Moving a parabola up", r"The graph of \(y=x^2+px+q\) crosses the \(x\)-axis at \(A\) and \(B\). The distance \(AB\) is 8 units, and the line of symmetry of the graph is \(x=1\).", [
    part("a", r"Find the \(x\)-coordinates of \(A\) and \(B\).", 2, "6.7", lst([-3, 5]),
         [r"\(A\) and \(B\) are reflections of each other in the line \(x=1\).",
          r"Each is 4 units from the line of symmetry."],
         [("M", 1, r"$$1-4\text{ and }1+4$$"), ("A", 1, r"$$x=-3\text{ or }x=5$$")], "[-4,4]"),
    part("b", r"Find \(q\).", 2, "6.6", num(str(q13)),
         [r"Write the function in factorised form using the roots from part (a).",
          r"\(y=(x+3)(x-5)\). Expand it."],
         [("M", 1, r"$$y=(x+3)(x-5)=x^2-2x-15$$"), ("A", 1, r"$$q=-15$$")], "15"),
    part("c", r"The graph is moved up by \(k\) units so that it touches the \(x\)-axis at one point. Find \(k\).", 2, "6.7", num(str(k13)),
         [r"Find the minimum value of \(y=x^2-2x-15\), at \(x=1\).",
          r"Moving the graph up by \(k\) raises the minimum by \(k\); it must become 0."],
         [("M", 1, r"Minimum value: \(1-2-15=-16\)."), ("A", 1, r"$$k=16$$")], "15"),
    part("d", r"Instead, the original graph is moved up by 7 units. Find the \(x\)-coordinates of the points where the new graph crosses the \(x\)-axis.", 2, "6.6", lst(roots(1, p13, q13 + 7, INT)),
         [r"The new function is \(y=x^2-2x-15+7=x^2-2x-8\).",
          r"Factorise."],
         [("M", 1, r"$$x^2-2x-8=(x-4)(x+2)$$"), ("A", 1, r"$$x=-2\text{ or }x=4$$")], "[-3,5]"),
], check=[text([-3, 5]), q13, k13, text(roots(1, p13, q13 + 7, INT))]))


xs12 = [x for x in INT if x * x - 6 * x + 8 == -x * x + 2 * x + 8]
gap = max(-2 * F(x, 10) ** 2 + 8 * F(x, 10) for x in range(0, 41))
assert (3 - 1) ** 2 + (-1 - 9) ** 2 == 104 == 4 * 26
add(MB, spec("mock", 5, "6.7", "Two parabolas", r"The graphs of \(y=x^2-6x+8\) and \(y=-x^2+2x+8\) are drawn on the same axes.", [
    part("a", r"Find the \(x\)-coordinates of the points where the two graphs meet.", 3, "6.6", lst(xs12),
         [r"Set the two expressions equal.",
          r"\(2x^2-8x=0\). Factorise."],
         [("M", 1, r"$$x^2-6x+8=-x^2+2x+8$$"), ("M", 1, r"$$2x^2-8x=2x(x-4)=0$$"), ("A", 1, r"$$x=0\text{ or }x=4$$")], "[4]"),
    part("b", r"Find the distance between the turning points of the two graphs. Give your answer in the form \(a\sqrt{b}\).", 3, "6.7", surd("2\\sqrt{26}", "2\\sqrt{26}"),
         [r"Complete the square for each: \(y=(x-3)^2-1\) and \(y=-(x-1)^2+9\).",
          r"Use Pythagoras' theorem with the differences in \(x\) and \(y\)."],
         [("M", 1, r"Turning points \((3,-1)\) and \((1,9)\)."), ("M", 1, r"$$\sqrt{2^2+10^2}=\sqrt{104}$$"), ("A", 1, r"$$\sqrt{104}=2\sqrt{26}$$")], "\\sqrt{26}"),
    part("c", r"For \(0\le x\le4\), find the greatest vertical distance between the two graphs.", 2, "6.7", num(str(gap)),
         [r"For \(0\le x\le4\) the second graph is above the first. The distance is \((-x^2+2x+8)-(x^2-6x+8)=-2x^2+8x\).",
          r"Its greatest value is halfway between its roots 0 and 4."],
         [("M", 1, r"Distance \(=-2x^2+8x\), greatest at \(x=2\)."), ("A", 1, r"$$-8+16=8$$")], "9"),
], topics=[("N6", "6.7"), ("G4", "4.1")], check=[text(xs12), "2\\sqrt{26}", gap]))


if __name__ == "__main__":
    sys.exit(run(LEVEL, TOPIC, SPECS, "--verify" in sys.argv))
