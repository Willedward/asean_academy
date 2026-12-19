# ruff: noqa: F403, F405
"""Sec 2 N7 Equations and inequalities: second hard extension (19 December 2026).

12 difficulty-4 and 8 difficulty-5 questions on the scale benchmarked against s2-l4-518. Four
single-part questions end lesson practice pools (challenge-b002); 16 are mock-only
(mock-b002 and mock-b003).

    python sec2_n7_b2.py            # plan (first run only), write, pools, packets, verify
    python sec2_n7_b2.py --verify   # verify only
"""
from __future__ import annotations

import sys

from batch2 import run, solve
from h import *

LEVEL, TOPIC = "secondary_2", "n7"
SPECS = []
CH, MA, MB = "challenge-b002", "mock-b002", "mock-b003"
INT = range(-200, 201)
HALF = [F(i, 2) for i in range(-400, 401)]


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


def text(values):
    return "[" + ",".join(str(v) for v in values) + "]"


def pairs(eq1, eq2, values=INT):
    found = [(x, y) for x in values for y in values if eq1(x, y) and eq2(x, y)]
    assert len(found) == 1, found
    return found[0]


# ============================================================ practice (challenge, one part each)
both = [x for x in INT if 2 * x + 5 > 11 and 3 * (x - 2) < x + 7]
add(CH, spec("challenge", 4, "7.6", "Integers that satisfy two inequalities", "", single(
    r"How many integers \(x\) satisfy both \(2x+5>11\) and \(3(x-2)<x+7\)?",
    4, "7.6", num(str(len(both))),
    [r"Solve each inequality separately.",
     r"\(x>3\) and \(x<6.5\). List the integers in between."],
    [("M", 1, r"$$2x>6,\quad x>3$$"), ("M", 1, r"$$3x-6<x+7,\quad 2x<13,\quad x<6.5$$"), ("M", 1, r"The integers are 4, 5 and 6."),
     ("A", 1, r"$$3$$")], "4"),
    check=[len(both)]))

ac = pairs(lambda a, c: a + c == 30, lambda a, c: 12 * a + 7 * c == 295)
add(CH, spec("challenge", 4, "7.10", "Tickets for a show", "", single(
    r"Adult tickets for a show cost \$12 and child tickets cost \$7. A group buys 30 tickets for \$295 in total. How many child tickets do they buy?",
    4, "7.10", num(str(ac[1])),
    [r"Let there be \(a\) adult and \(c\) child tickets. Write one equation for the number of tickets and one for the cost.",
     r"\(a+c=30\) and \(12a+7c=295\). Substitute \(a=30-c\)."],
    [("M", 1, r"$$a+c=30,\quad 12a+7c=295$$"), ("M", 1, r"$$12(30-c)+7c=295$$"), ("M", 1, r"$$360-5c=295$$"), ("A", 1, r"$$c=13$$")], "17"),
    check=[ac[1]]))

w = solve(lambda w: w > 0 and w * w + (w + 4) ** 2 == 400, INT)
add(CH, spec("challenge", 4, "7.9", "A rectangle from its diagonal", "", single(
    r"A rectangle is 4 cm longer than it is wide, and its diagonal is 20 cm long. Find the area of the rectangle, in cm².",
    5, "7.9", num(str(w * (w + 4)), u="cm²"),
    [r"Let the width be \(w\) cm. Use Pythagoras' theorem: \(w^2+(w+4)^2=20^2\).",
     r"Simplify to \(w^2+4w-192=0\) and factorise."],
    [("M", 1, r"$$w^2+(w+4)^2=400$$"), ("M", 1, r"$$2w^2+8w-384=0,\quad w^2+4w-192=0$$"), ("M", 1, r"$$(w+16)(w-12)=0$$"),
     ("M", 1, r"\(w>0\), so \(w=12\) and the length is 16."), ("A", 1, r"$$12\times16=192$$")], "240"),
    check=[w * (w + 4)]))

uv = pairs(lambda u, v: 2 * u + 3 * v == 2, lambda u, v: 4 * u - 3 * v == 1, [F(i, 6) for i in range(-60, 61)])
add(CH, spec("challenge", 5, "7.8", "Equations with reciprocals", "", single(
    r"Solve the simultaneous equations \(\frac{2}{x}+\frac{3}{y}=2\) and \(\frac{4}{x}-\frac{3}{y}=1\). Find the value of \(x+y\).",
    5, "7.8", num(str(1 / uv[0] + 1 / uv[1])),
    [r"Treat \(\frac{1}{x}\) and \(\frac{1}{y}\) as the unknowns: let \(u=\frac{1}{x}\) and \(v=\frac{1}{y}\).",
     r"Then \(2u+3v=2\) and \(4u-3v=1\). Add the equations."],
    [("M", 1, r"$$2u+3v=2,\quad 4u-3v=1$$"), ("M", 1, r"$$6u=3,\quad u=\frac{1}{2}$$"), ("M", 1, r"$$3v=1,\quad v=\frac{1}{3}$$"),
     ("M", 1, r"$$x=2,\quad y=3$$"), ("A", 1, r"$$x+y=5$$")], "0.83"),
    check=[1 / uv[0] + 1 / uv[1]]))

# ============================================================ mock-only: batch b002
m1 = F(11 - 5, 4 - 1)
c1 = 5 - m1
mx = solve(lambda x: m1 * x + c1 == 9 - x, HALF)
add(MA, spec("mock", 4, "7.7", "A line through two points", r"A straight line passes through the points \((1,5)\) and \((4,11)\).", [
    part("a", r"The equation of the line is \(y=mx+c\). Find \(c\).", 2, "7.7", num(str(c1)),
         [r"The gradient is \(\frac{11-5}{4-1}\).",
          r"Substitute \((1,5)\) into \(y=mx+c\)."],
         [("M", 1, r"$$m=\frac{6}{3}=2$$"), ("A", 1, r"$$5=2+c,\quad c=3$$")], "5"),
    part("b", r"The line meets the line \(x+y=9\) at \(P\). Find the \(x\)-coordinate of \(P\).", 3, "7.8", num(str(mx)),
         [r"Solve \(y=2x+3\) and \(x+y=9\) together.",
          r"Substitute: \(x+2x+3=9\)."],
         [("M", 1, r"$$x+(2x+3)=9$$"), ("M", 1, r"$$3x=6$$"), ("A", 1, r"$$x=2$$")], "3"),
], check=[c1, mx]))

xy2 = pairs(lambda x, y: 3 * x + 2 * y == 17, lambda x, y: 5 * x - 3 * y == 3)
k2 = solve(lambda k: k * xy2[0] + xy2[1] == 19, INT)
add(MA, spec("mock", 4, "7.8", "A third line through the point", r"Consider the simultaneous equations \(3x+2y=17\) and \(5x-3y=3\).", [
    part("a", r"Find \(x\).", 3, "7.8", num(str(xy2[0])),
         [r"Make the \(y\)-coefficients equal: multiply the first equation by 3 and the second by 2.",
          r"\(9x+6y=51\) and \(10x-6y=6\). Add."],
         [("M", 1, r"$$9x+6y=51,\quad 10x-6y=6$$"), ("M", 1, r"$$19x=57$$"), ("A", 1, r"$$x=3$$")], "4"),
    part("b", r"The line \(kx+y=19\) passes through the point where the two lines meet. Find \(k\).", 2, "7.7", num(str(k2)),
         [r"Find \(y\) using \(x=3\).",
          r"Substitute both values into \(kx+y=19\)."],
         [("M", 1, r"\(y=4\), so \(3k+4=19\)."), ("A", 1, r"$$k=5$$")], "3"),
], check=[xy2[0], k2]))

ab = pairs(lambda a, b: a + b == 11, lambda a, b: (10 * b + a) - (10 * a + b) == 27, range(1, 10))
add(MA, spec("mock", 4, "7.10", "Reversing the digits", r"The digits of a two-digit number add up to 11. When the digits are reversed, the new number is 27 more than the original number.", [
    part("a", r"Find the original number.", 4, "7.10", num(str(10 * ab[0] + ab[1])),
         [r"Let the tens digit be \(a\) and the units digit be \(b\). The number is \(10a+b\).",
          r"\(a+b=11\) and \((10b+a)-(10a+b)=27\), which simplifies to \(b-a=3\)."],
         [("M", 1, r"$$a+b=11$$"), ("M", 1, r"$$9b-9a=27,\quad b-a=3$$"), ("M", 1, r"$$a=4,\quad b=7$$"), ("A", 1, r"$$47$$")], "74"),
    part("b", r"Find the number formed by reversing the digits.", 1, "7.10", num(str(10 * ab[1] + ab[0])),
         [r"Swap the two digits.",
          r"Check: it should be 27 more."],
         [("B", 1, r"$$74$$")], "47"),
], check=[10 * ab[0] + ab[1], 10 * ab[1] + ab[0]]))

ev = solve(lambda n: n > 0 and n % 2 == 0 and n * (n + 2) == 168, INT)
sq = solve(lambda x: x > 0 and x * x + (x + 1) ** 2 + (x + 2) ** 2 == 110, INT)
add(MA, spec("mock", 4, "7.9", "Consecutive numbers", r"This question is about consecutive whole numbers.", [
    part("a", r"Two consecutive positive even numbers have a product of 168. Find the larger number.", 3, "7.9", num(str(ev + 2)),
         [r"Let the numbers be \(n\) and \(n+2\). Solve \(n(n+2)=168\).",
          r"\(n^2+2n-168=0\). Find two numbers that multiply to \(-168\) and add to 2."],
         [("M", 1, r"$$n^2+2n-168=0$$"), ("M", 1, r"$$(n+14)(n-12)=0$$"), ("A", 1, r"\(n=12\), so the larger number is 14.")], "12"),
    part("b", r"The squares of three consecutive positive whole numbers add up to 110. Find the smallest of the three numbers.", 3, "7.9", num(str(sq)),
         [r"Let the numbers be \(x\), \(x+1\) and \(x+2\).",
          r"\(3x^2+6x+5=110\) simplifies to \(x^2+2x-35=0\)."],
         [("M", 1, r"$$x^2+(x+1)^2+(x+2)^2=110$$"), ("M", 1, r"$$x^2+2x-35=(x+7)(x-5)=0$$"), ("A", 1, r"$$x=5$$")], "7"),
], check=[ev + 2, sq]))

mA = solve(lambda m: 20 + F(1, 10) * m < 5 + F(1, 4) * m and not 20 + F(1, 10) * (m - 1) < 5 + F(1, 4) * (m - 1), range(0, 1000))
mC = solve(lambda m: 35 < 20 + F(1, 10) * m and not 35 < 20 + F(1, 10) * (m - 1), range(0, 1000))
add(MA, spec("mock", 4, "7.6", "Choosing a phone plan", r"Plan \(A\) costs \$20 a month plus \$0.10 per minute of calls. Plan \(B\) costs \$5 a month plus \$0.25 per minute. Plan \(C\) costs \$35 a month with free calls.", [
    part("a", r"Find the smallest whole number of minutes in a month for which plan \(A\) is cheaper than plan \(B\).", 3, "7.6", num(str(mA)),
         [r"Let \(m\) be the number of minutes. Solve \(20+0.1m<5+0.25m\).",
          r"\(15<0.15m\). Take care: the answer must make the inequality strictly true."],
         [("M", 1, r"$$20+0.1m<5+0.25m$$"), ("M", 1, r"$$15<0.15m,\quad m>100$$"), ("A", 1, r"$$m=101$$")], "100"),
    part("b", r"Find the smallest whole number of minutes for which plan \(C\) is cheaper than plan \(A\).", 2, "7.6", num(str(mC)),
         [r"Solve \(35<20+0.1m\).",
          r"\(m>150\)."],
         [("M", 1, r"$$0.1m>15,\quad m>150$$"), ("A", 1, r"$$m=151$$")], "150"),
], check=[mA, mC]))

ints = [x for x in INT if -7 < 3 * x - 1 <= 11]
both6 = [x for x in ints if 5 - 2 * x > -1]
add(MA, spec("mock", 4, "7.6", "Integers in a range", r"\(x\) is an integer such that \(-7<3x-1\le11\).", [
    part("a", r"Find the sum of all the possible values of \(x\).", 3, "7.6", num(str(sum(ints))),
         [r"Add 1 throughout, then divide throughout by 3.",
          r"\(-2<x\le4\). List the integers."],
         [("M", 1, r"$$-6<3x\le12$$"), ("M", 1, r"\(-2<x\le4\), so \(x=-1,0,1,2,3,4\)."), ("A", 1, r"$$9$$")], "7"),
    part("b", r"How many of these values also satisfy \(5-2x>-1\)?", 2, "7.6", num(str(len(both6))),
         [r"Solve \(5-2x>-1\). Dividing by a negative number reverses the inequality sign.",
          r"\(x<3\)."],
         [("M", 1, r"$$-2x>-6,\quad x<3$$"), ("A", 1, r"\(-1,0,1,2\): 4 values.")], "3"),
], check=[sum(ints), len(both6)]))

meet = pairs(lambda x, y: y == 2 * x + 4, lambda x, y: y == -x + 7)
area7 = F(1, 2) * (7 - (-2)) * meet[1]
add(MA, spec("mock", 4, "7.7", "A triangle between two lines", r"The lines \(y=2x+4\) and \(y=-x+7\) and the \(x\)-axis enclose a triangle.", [
    part("a", r"Find the \(y\)-coordinate of the point where the two lines meet.", 2, "7.8", num(str(meet[1])),
         [r"Solve \(2x+4=-x+7\).",
          r"Then substitute \(x\) into either equation."],
         [("M", 1, r"$$3x=3,\quad x=1$$"), ("A", 1, r"$$y=6$$")], "1"),
    part("b", r"Find the area of the triangle.", 3, "7.7", num(str(area7)),
         [r"Find where each line crosses the \(x\)-axis by putting \(y=0\).",
          r"The base is on the \(x\)-axis and the height is the \(y\)-coordinate from part (a)."],
         [("M", 1, r"The lines cross the \(x\)-axis at \(x=-2\) and \(x=7\)."), ("M", 1, r"Base \(=9\), height \(=6\)."),
          ("A", 1, r"$$\frac{1}{2}\times9\times6=27$$")], "54"),
], check=[meet[1], area7]))

coins = pairs(lambda x, y: x + y == 40, lambda x, y: 20 * x + 50 * y == 1430, range(0, 41))
swap = solve(lambda s: 1430 + 30 * s == 1580, range(0, 41))
add(MA, spec("mock", 4, "7.10", "A bag of coins", r"A bag holds 40 coins. Some are 20-cent coins and the rest are 50-cent coins. Their total value is \$14.30.", [
    part("a", r"How many 50-cent coins are in the bag?", 3, "7.10", num(str(coins[1])),
         [r"Let there be \(x\) 20-cent coins and \(y\) 50-cent coins. Work in cents.",
          r"\(x+y=40\) and \(20x+50y=1\,430\)."],
         [("M", 1, r"$$x+y=40,\quad 20x+50y=1\,430$$"), ("M", 1, r"$$20(40-y)+50y=1\,430,\quad 30y=630$$"), ("A", 1, r"$$y=21$$")], "19"),
    part("b", r"Some 20-cent coins are swapped for the same number of 50-cent coins, so the total becomes \$15.80. How many coins are swapped?", 2, "7.10", num(str(swap)),
         [r"Each swap adds 30 cents.",
          r"The total must rise by 150 cents."],
         [("M", 1, r"$$1\,580-1\,430=150$$"), ("A", 1, r"$$150\div30=5$$")], "3"),
], check=[coins[1], swap]))

# ============================================================ mock-only: batch b003
r9 = [x for x in INT if (x - 3) * (x + 2) == 14]
add(MB, spec("mock", 4, "7.9", "Using one equation to solve another", r"This question is about the equation \((x-3)(x+2)=14\).", [
    part("a", r"Solve \((x-3)(x+2)=14\).", 3, "7.9", lst(r9),
         [r"Expand and bring everything to one side. Do not set each bracket equal to 14.",
          r"\(x^2-x-20=0\). Factorise."],
         [("M", 1, r"$$x^2-x-6=14,\quad x^2-x-20=0$$"), ("M", 1, r"$$(x-5)(x+4)=0$$"), ("A", 1, r"$$x=-4\text{ or }x=5$$")], "[-2,3]"),
    part("b", r"Hence find the positive value of \(y\) for which \((y^2-3)(y^2+2)=14\). Give your answer as a surd.", 2, "7.9", surd("\\sqrt{5}", "\\sqrt{5}"),
         [r"Compare with part (a): \(y^2\) plays the part of \(x\).",
          r"\(y^2=5\) or \(y^2=-4\). A square cannot be negative."],
         [("M", 1, r"$$y^2=5\text{ or }y^2=-4$$"), ("A", 1, r"$$y=\sqrt{5}$$")], "5"),
], check=[text(r9), "\\sqrt{5}"]))

bc = pairs(lambda b, c: b + c == 18, lambda b, c: b - c == 12)
nb = solve(lambda b: b - bc[1] == 18, INT)
add(MB, spec("mock", 5, "7.10", "A boat on a river", r"A boat travels 36 km downstream in 2 hours and returns the same 36 km upstream in 3 hours. The boat's speed in still water and the speed of the current stay the same.", [
    part("a", r"Find the speed of the boat in still water, in km/h.", 3, "7.10", num(str(bc[0]), u="km/h"),
         [r"Downstream speed \(=b+c\) and upstream speed \(=b-c\).",
          r"\(b+c=18\) and \(b-c=12\)."],
         [("M", 1, r"$$b+c=\frac{36}{2}=18$$"), ("M", 1, r"$$b-c=\frac{36}{3}=12$$"), ("A", 1, r"$$b=15$$")], "18"),
    part("b", r"Find the speed of the current, in km/h.", 1, "7.10", num(str(bc[1]), u="km/h"),
         [r"Use \(b+c=18\).",
          r"Or halve the difference of the two speeds."],
         [("B", 1, r"$$c=3$$")], "6"),
    part("c", r"A faster boat makes the upstream trip of 36 km in 2 hours on the same river. How long does it take to travel the 36 km downstream, in hours?", 3, "7.10", num(str(F(36, nb + bc[1])), u="h"),
         [r"Its upstream speed is 18 km/h. Find its speed in still water using the current from part (b).",
          r"Its downstream speed is its still-water speed plus the current."],
         [("M", 1, r"Still-water speed \(=18+3=21\) km/h."), ("M", 1, r"Downstream speed \(=21+3=24\) km/h."),
          ("A", 1, r"$$36\div24=1.5$$")], "2"),
], check=[bc[0], bc[1], F(36, nb + bc[1])]))

xb = solve(lambda x: 0 < x < F(15, 2) and (20 - 2 * x) * (15 - 2 * x) == 126, HALF)
x2b = solve(lambda x: 20 - 2 * x == 2 * (15 - 2 * x), HALF)
add(MB, spec("mock", 5, "7.9", "Folding a box", r"A rectangular sheet of card measures 20 cm by 15 cm. A square of side \(x\) cm is cut from each corner, and the sides are folded up to make an open box.", [
    part("a", r"The base of the box has area 126 cm². Find \(x\).", 4, "7.9", num(str(xb)),
         [r"The base measures \((20-2x)\) cm by \((15-2x)\) cm.",
          r"Expand \((20-2x)(15-2x)=126\) to get \(2x^2-35x+87=0\). Factorise, and remember \(15-2x\) must be positive."],
         [("M", 1, r"$$(20-2x)(15-2x)=126$$"), ("M", 1, r"$$4x^2-70x+174=0,\quad 2x^2-35x+87=0$$"), ("M", 1, r"$$(2x-29)(x-3)=0$$"),
          ("A", 1, r"\(x=14.5\) makes \(15-2x\) negative, so \(x=3\).")], "14.5"),
    part("b", r"Find the volume of this box, in cm³.", 1, "7.9", num(str(126 * xb), u="cm³"),
         [r"Volume = base area \(\times\) height.",
          r"The height is \(x\) cm."],
         [("B", 1, r"$$126\times3=378$$")], "126"),
    part("c", r"For a different value of \(x\), the base of the box is twice as long as it is wide. Find this value of \(x\).", 2, "7.5", num(str(x2b)),
         [r"The length of the base is \(20-2x\) and its width is \(15-2x\).",
          r"Solve \(20-2x=2(15-2x)\)."],
         [("M", 1, r"$$20-2x=30-4x$$"), ("A", 1, r"$$x=5$$")], "2.5"),
], check=[xb, 126 * xb, x2b]))

kpar = solve(lambda k: F(k, 3) == F(2, 6), HALF)
xy3 = pairs(lambda x, y: 2 * x + 2 * y == 7, lambda x, y: 3 * x + 6 * y == 9, HALF)
add(MB, spec("mock", 5, "7.8", "When there is no solution", r"Consider the simultaneous equations \(kx+2y=7\) and \(3x+6y=9\).", [
    part("a", r"Find the value of \(k\) for which the equations have no solution.", 3, "7.7", num(str(kpar)),
         [r"There is no solution when the two lines are parallel but different.",
          r"Write each line as \(y=mx+c\) and set the gradients equal: \(-\frac{k}{2}=-\frac{3}{6}\)."],
         [("M", 1, r"Gradients: \(-\frac{k}{2}\) and \(-\frac{1}{2}\)."), ("M", 1, r"$$\frac{k}{2}=\frac{1}{2}$$"),
          ("A", 1, r"\(k=1\); then the lines \(y=-\frac{1}{2}x+3.5\) and \(y=-\frac{1}{2}x+1.5\) never meet.")], "2"),
    part("b", r"Now take \(k=2\). Solve the equations and give the value of \(x\).", 3, "7.8", num(str(xy3[0])),
         [r"Multiply \(2x+2y=7\) by 3 to get \(6x+6y=21\).",
          r"Subtract \(3x+6y=9\)."],
         [("M", 1, r"$$6x+6y=21$$"), ("M", 1, r"$$3x=12$$"), ("A", 1, r"$$x=4$$")], "3"),
    part("c", r"Find the value of \(y\).", 1, "7.8", num(str(xy3[1])),
         [r"Substitute \(x=4\) into \(2x+2y=7\).",
          r"\(2y=-1\)."],
         [("B", 1, r"$$y=-0.5$$")], "0.5"),
], check=[kpar, xy3[0], xy3[1]]))

valid = [x for x in range(1, 100) if 4 * x + 2 < 40 and x + (x + 3) > 2 * x - 1 and x + 2 * x - 1 > x + 3 and (x + 3) + 2 * x - 1 > x]
iso = [x for x in valid if len({x, x + 3, 2 * x - 1}) < 3]
add(MB, spec("mock", 5, "7.6", "Possible triangles", r"A triangle has sides \(x\) cm, \((x+3)\) cm and \((2x-1)\) cm, where \(x\) is a whole number. Its perimeter is less than 40 cm. In any triangle, the two shorter sides together are longer than the third side.", [
    part("a", r"Find the largest possible value of \(x\).", 2, "7.6", num(str(max(valid))),
         [r"The perimeter is \(4x+2\).",
          r"Solve \(4x+2<40\)."],
         [("M", 1, r"$$4x+2<40,\quad x<9.5$$"), ("A", 1, r"$$x=9$$")], "10"),
    part("b", r"Find the smallest possible value of \(x\).", 3, "7.6", num(str(min(valid))),
         [r"Check each side against the sum of the other two.",
          r"\(x+(2x-1)>x+3\) gives \(x>2\). The other two conditions always hold for \(x\ge1\)."],
         [("M", 1, r"$$x+(x+3)>2x-1\text{ is always true.}$$"), ("M", 1, r"$$x+2x-1>x+3,\quad x>2$$"), ("A", 1, r"$$x=3$$")], "1"),
    part("c", r"How many different triangles are possible?", 1, "7.6", num(str(len(valid))),
         [r"Count the whole numbers from your answer to part (b) to your answer to part (a).",
          r"From 3 to 9."],
         [("B", 1, r"$$7$$")], "6"),
    part("d", r"One of these triangles is isosceles. Find its perimeter, in cm.", 2, "7.5", num(str(4 * iso[0] + 2), u="cm"),
         [r"Two of the sides must be equal. Try \(x+3=2x-1\).",
          r"The other pairs give no allowed value of \(x\)."],
         [("M", 1, r"$$x+3=2x-1,\quad x=4$$"), ("A", 1, r"Sides 4, 7 and 7: perimeter \(18\).")], "14"),
], check=[max(valid), min(valid), len(valid), 4 * iso[0] + 2]))

gr = F(4 - 1, 4 - (-2))
c5 = 1 - gr * (-2)
xint = solve(lambda x: gr * x + c5 == 0, HALF)
q5 = solve(lambda q: 3 * xint + q == 0, HALF)
area5 = F(1, 2) * (q5 - c5) * (0 - xint)
add(MB, spec("mock", 5, "7.7", "Two lines and the y-axis", r"Line \(L_1\) passes through \(A(-2,1)\) and \(B(4,4)\).", [
    part("a", r"Find the gradient of \(L_1\). Give your answer as a fraction.", 1, "7.7", frac("1/2", r"\frac{1}{2}"),
         [r"Gradient \(=\frac{\text{change in }y}{\text{change in }x}\).",
          r"\(\frac{4-1}{4-(-2)}\)."],
         [("B", 1, r"$$\frac{3}{6}=\frac{1}{2}$$")], "2"),
    part("b", r"The equation of \(L_1\) is \(y=\frac{1}{2}x+c\). Find \(c\).", 2, "7.7", num(str(c5)),
         [r"Substitute the point \(B(4,4)\).",
          r"\(4=2+c\)."],
         [("M", 1, r"$$4=\frac{1}{2}(4)+c$$"), ("A", 1, r"$$c=2$$")], "4"),
    part("c", r"Line \(L_2\), \(y=3x+q\), meets \(L_1\) on the \(x\)-axis. Find \(q\).", 3, "7.7", num(str(q5)),
         [r"Find where \(L_1\) crosses the \(x\)-axis: put \(y=0\).",
          r"\(L_2\) passes through the same point."],
         [("M", 1, r"$$0=\frac{1}{2}x+2,\quad x=-4$$"), ("M", 1, r"$$0=3(-4)+q$$"), ("A", 1, r"$$q=12$$")], "-12"),
    part("d", r"Find the area of the triangle enclosed by \(L_1\), \(L_2\) and the \(y\)-axis.", 2, "7.7", num(str(area5)),
         [r"The lines cross the \(y\)-axis at \((0,2)\) and \((0,12)\), and meet each other at \((-4,0)\).",
          r"Take the side on the \(y\)-axis as the base; the height is the distance from the \(y\)-axis to \((-4,0)\)."],
         [("M", 1, r"Base \(=10\), height \(=4\)."), ("A", 1, r"$$\frac{1}{2}\times10\times4=20$$")], "40"),
], check=[gr, c5, q5, area5]))

bage = solve(lambda b: b > 0 and (b + 7) * (b + 3) == 221, INT)
ago = solve(lambda t: bage + 4 - t == 2 * (bage - t), range(0, 50))
later = solve(lambda t: 2 * bage + 4 + 2 * t == 50, range(0, 50))
add(MB, spec("mock", 5, "7.9", "Two ages", r"Ali is 4 years older than Ben. In 3 years' time, the product of their ages will be 221.", [
    part("a", r"Find Ben's age now.", 4, "7.9", num(str(bage), u="years"),
         [r"Let Ben be \(b\) years old now. In 3 years their ages are \(b+3\) and \(b+7\).",
          r"Solve \((b+3)(b+7)=221\), which is \(b^2+10b-200=0\)."],
         [("M", 1, r"$$(b+3)(b+7)=221$$"), ("M", 1, r"$$b^2+10b-200=0$$"), ("M", 1, r"$$(b+20)(b-10)=0$$"), ("A", 1, r"$$b=10$$")], "13"),
    part("b", r"How many years ago was Ali's age twice Ben's age?", 2, "7.10", num(str(ago), u="years"),
         [r"Ali is now 14. Let it be \(t\) years ago.",
          r"Solve \(14-t=2(10-t)\)."],
         [("M", 1, r"$$14-t=20-2t$$"), ("A", 1, r"$$t=6$$")], "4"),
    part("c", r"In how many years will their ages add up to 50?", 1, "7.10", num(str(later), u="years"),
         [r"Their ages add up to 24 now, and the total grows by 2 each year.",
          r"Solve \(24+2t=50\)."],
         [("B", 1, r"$$t=13$$")], "26"),
], check=[bage, ago, later]))

nd = pairs(lambda n, d: 3 * (n + 1) == 2 * (d + 1), lambda n, d: 2 * (n - 1) == d - 1, range(1, 50))
kf = solve(lambda k: F(nd[0] + k, nd[1] + k) == F(5, 6), range(0, 100))
sub = solve(lambda s: F(nd[0] - s, nd[1]) == F(1, 5), range(0, 10))
add(MB, spec("mock", 5, "7.10", "A mystery fraction", r"When 1 is added to both the numerator and the denominator of a fraction, it becomes \(\frac{2}{3}\). When 1 is subtracted from both the numerator and the denominator, it becomes \(\frac{1}{2}\).", [
    part("a", r"Find the fraction.", 4, "7.10", frac(f"{nd[0]}/{nd[1]}", rf"\frac{{{nd[0]}}}{{{nd[1]}}}"),
         [r"Let the fraction be \(\frac{n}{d}\). Write \(\frac{n+1}{d+1}=\frac{2}{3}\) and \(\frac{n-1}{d-1}=\frac{1}{2}\).",
          r"Cross-multiply: \(3n+1=2d\) and \(d=2n-1\)."],
         [("M", 1, r"$$3(n+1)=2(d+1),\quad 3n+1=2d$$"), ("M", 1, r"$$2(n-1)=d-1,\quad d=2n-1$$"), ("M", 1, r"$$3n+1=4n-2,\quad n=3,\ d=5$$"),
          ("A", 1, r"$$\frac{3}{5}$$")], "2/3"),
    part("b", r"What number must be added to both the numerator and the denominator to make the fraction \(\frac{5}{6}\)?", 2, "7.10", num(str(kf)),
         [r"Solve \(\frac{3+k}{5+k}=\frac{5}{6}\).",
          r"\(18+6k=25+5k\)."],
         [("M", 1, r"$$18+6k=25+5k$$"), ("A", 1, r"$$k=7$$")], "2"),
    part("c", r"What number must be subtracted from the numerator only to make the fraction \(\frac{1}{5}\)?", 1, "7.10", num(str(sub)),
         [r"The denominator stays 5.",
          r"The numerator must become 1."],
         [("B", 1, r"$$3-2=1,\text{ so subtract }2$$")], "1"),
], check=[F(nd[0], nd[1]), kf, sub]))


if __name__ == "__main__":
    sys.exit(run(LEVEL, TOPIC, SPECS, "--verify" in sys.argv))
