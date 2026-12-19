# ruff: noqa: F403, F405
"""Sec 2 N5 Algebraic expressions and formulae: second hard extension (19 December 2026).

12 difficulty-4 and 8 difficulty-5 questions on the scale benchmarked against s2-l4-518. Four
single-part questions end lesson practice pools (challenge-b002); 16 are mock-only
(mock-b002 and mock-b003).

    python sec2_n5_b2.py            # plan (first run only), write, pools, packets, verify
    python sec2_n5_b2.py --verify   # verify only
"""
from __future__ import annotations

import sys

from batch2 import run, solve
from h import *

LEVEL, TOPIC = "secondary_2", "n5"
SPECS = []
CH, MA, MB = "challenge-b002", "mock-b002", "mock-b003"
INT = range(-100, 101)
HALF = [F(i, 2) for i in range(-200, 201)]


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


def form(e, latex, var, kind):
    return alg("symbolic_equivalence", e, latex, variables=[var], config={"form": kind})


def dec(v):
    v = F(v)
    return str(v.numerator) if v.denominator == 1 else str(v.numerator / v.denominator)


def text(values):
    return "[" + ",".join(dec(v) for v in values) + "]"


def dlst(values):
    return lst([dec(v) for v in values])


def evaluate(f, x):
    return f(F(x))


# ============================================================ practice (challenge, one part each)
pairs = [(a, 7 - a) for a in HALF if a * (7 - a) == 10]
assert {p[0] ** 2 + p[1] ** 2 for p in pairs} == {29}
add(CH, spec("challenge", 4, "5.12", "Sum and product", "", single(
    r"\(a+b=7\) and \(ab=10\). Without finding \(a\) and \(b\), find the value of \(a^2+b^2\).",
    4, "5.12", num("29"),
    [r"Use the identity \((a+b)^2=a^2+2ab+b^2\).",
     r"So \(a^2+b^2=(a+b)^2-2ab\)."],
    [("M", 1, r"$$(a+b)^2=a^2+2ab+b^2$$"), ("M", 1, r"$$a^2+b^2=(a+b)^2-2ab$$"), ("M", 1, r"$$=49-20$$"), ("A", 1, r"$$29$$")], "49"),
    check=[29]))

pq = [(p, q) for p in range(1, 25) for q in range(1, 25) if p * q == 24 and q - p == 2]
assert pq == [(4, 6)]
add(CH, spec("challenge", 4, "5.14", "Factors two apart", "", single(
    r"The expression \(x^2+kx+24\) can be factorised as \((x+p)(x+q)\), where \(p\) and \(q\) are positive whole numbers and \(q\) is 2 more than \(p\). Find \(k\).",
    4, "5.14", num(str(sum(pq[0]))),
    [r"Expanding \((x+p)(x+q)\) gives \(x^2+(p+q)x+pq\), so \(pq=24\) and \(k=p+q\).",
     r"Find two factors of 24 that differ by 2."],
    [("M", 1, r"$$pq=24,\quad k=p+q$$"), ("M", 1, r"Factor pairs of 24: \(1\times24\), \(2\times12\), \(3\times8\), \(4\times6\)."),
     ("M", 1, r"\(4\) and \(6\) differ by 2."), ("A", 1, r"$$k=10$$")], "24"),
    check=[sum(pq[0])]))

acc = F(7**2 - 3**2, 2 * 10)
u3 = solve(lambda u: u >= 0 and u * u + 2 * acc * 30 == 13**2, INT)
add(CH, spec("challenge", 4, "5.11", "Using a formula twice", "", single(
    r"The formula \(v^2=u^2+2as\) is used for a cart rolling down a slope. When \(u=3\), \(v=7\) and \(s=10\). For the same value of \(a\), find the positive value of \(u\) when \(v=13\) and \(s=30\).",
    4, "5.11", num(str(u3)),
    [r"Substitute the first set of values to find \(a\).",
     r"Then substitute \(a\), \(v=13\) and \(s=30\), and solve for \(u^2\)."],
    [("M", 1, r"$$49=9+20a,\quad a=2$$"), ("M", 1, r"$$169=u^2+2(2)(30)$$"), ("M", 1, r"$$u^2=49$$"), ("A", 1, r"$$u=7$$")], "11"),
    check=[u3]))

AB = [(a, b) for a in INT for b in INT if a + b == 5 and b - a == 1]
add(CH, spec("challenge", 5, "5.16", "Splitting a fraction", "", single(
    r"Find the value of \(B\) such that \(\frac{A}{x+1}+\frac{B}{x-1}=\frac{5x+1}{(x+1)(x-1)}\) for every value of \(x\) other than \(1\) and \(-1\).",
    5, "5.16", num(str(AB[0][1])),
    [r"Add the two fractions on the left over the common denominator \((x+1)(x-1)\).",
     r"The numerators must match: \(A(x-1)+B(x+1)=5x+1\). Compare the coefficients of \(x\) and the constant terms."],
    [("M", 1, r"$$\frac{A(x-1)+B(x+1)}{(x+1)(x-1)}$$"), ("M", 1, r"$$(A+B)x+(B-A)=5x+1$$"), ("M", 1, r"$$A+B=5,\quad B-A=1$$"),
     ("M", 1, r"$$2B=6$$"), ("A", 1, r"$$B=3$$")], "2"),
    check=[AB[0][1]]))

# ============================================================ mock-only: batch b002
pq1 = [(p, q) for p in range(1, 30) for q in range(1, 30) if p - 2 * q == -1 and p * q == 15]
p1, q1 = pq1[0]
add(MA, spec("mock", 4, "5.9", "Matching an expansion", r"\((2x+p)(x-q)=2x^2-x-15\) for all values of \(x\), where \(p\) and \(q\) are positive whole numbers.", [
    part("a", r"Find \(q\).", 3, "5.9", num(str(q1)),
         [r"Expand the left side: \(2x^2+(p-2q)x-pq\).",
          r"So \(p-2q=-1\) and \(pq=15\). Substitute \(p=2q-1\)."],
         [("M", 1, r"$$p-2q=-1,\quad pq=15$$"), ("M", 1, r"$$q(2q-1)=15,\quad 2q^2-q-15=0$$"), ("A", 1, r"\((2q+5)(q-3)=0\), so \(q=3\).")], "5"),
    part("b", r"Hence solve \(2x^2-x-15=0\).", 2, "5.14", dlst([F(-p1, 2), q1]),
         [r"\(2x^2-x-15=(2x+5)(x-3)\).",
          r"Set each factor equal to zero."],
         [("M", 1, r"$$(2x+5)(x-3)=0$$"), ("A", 1, r"$$x=-2.5\text{ or }x=3$$")], "[3]"),
], check=[q1, text([F(-p1, 2), q1])]))

add(MA, spec("mock", 4, "5.10", "Making x the subject", r"\(y=\frac{3x+2}{x-1}\), where \(x\neq1\).", [
    part("a", r"Make \(x\) the subject of the formula.", 3, "5.10", expr("(y+2)/(y-3)", r"\frac{y+2}{y-3}", "y"),
         [r"Multiply both sides by \(x-1\), then collect the terms in \(x\) on one side.",
          r"\(xy-y=3x+2\) gives \(xy-3x=y+2\). Factorise the left side."],
         [("M", 1, r"$$xy-y=3x+2$$"), ("M", 1, r"$$x(y-3)=y+2$$"), ("A", 1, r"$$x=\frac{y+2}{y-3}$$")], "(y-2)/(y+3)"),
    part("b", r"Find \(x\) when \(y=5\).", 2, "5.11", num("3.5"),
         [r"Substitute \(y=5\) into your formula.",
          r"Check by putting the value of \(x\) back into the original formula."],
         [("M", 1, r"$$x=\frac{5+2}{5-3}$$"), ("A", 1, r"$$x=3.5$$")], "1.4"),
], check=["(y+2)/(y-3)", F(7, 2)]))


n3 = solve(lambda n: F(n, 2) * (6 + (n - 1) * 4) == 210, range(1, 100))
add(MA, spec("mock", 4, "5.11", "A sum formula", r"The sum, \(S\), of the first \(n\) numbers in the list 3, 7, 11, 15, … is given by \(S=\frac{n}{2}\big(6+4(n-1)\big)\).", [
    part("a", r"Find \(S\) when \(n=6\).", 1, "5.11", num(str(3 * (6 + 20))),
         [r"Substitute \(n=6\).",
          r"\(\frac{6}{2}(6+20)\)."],
         [("B", 1, r"$$3\times26=78$$")], "36"),
    part("b", r"Find \(n\) when \(S=210\).", 4, "5.11", num(str(n3)),
         [r"Simplify the formula first: \(S=\frac{n}{2}(4n+2)=n(2n+1)\).",
          r"Solve \(2n^2+n-210=0\) by factorising. \(n\) is a positive whole number."],
         [("M", 1, r"$$S=n(2n+1)$$"), ("M", 1, r"$$2n^2+n-210=0$$"), ("M", 1, r"$$(2n+21)(n-10)=0$$"), ("A", 1, r"$$n=10$$")], "21"),
], check=[3 * (6 + 20), n3]))

xy = [(y + 4, y) for y in HALF if (y + 4) * y == 21 and y + 4 + y > 0]
assert len(xy) == 1
add(MA, spec("mock", 4, "5.12", "Difference and product", r"\(x-y=4\) and \(xy=21\).", [
    part("a", r"Find the value of \(x^2+y^2\).", 2, "5.12", num("58"),
         [r"Use \((x-y)^2=x^2-2xy+y^2\).",
          r"\(x^2+y^2=(x-y)^2+2xy\)."],
         [("M", 1, r"$$16+2(21)$$"), ("A", 1, r"$$58$$")], "16"),
    part("b", r"Find the value of \((x+y)^2\).", 2, "5.12", num("100"),
         [r"\((x+y)^2=x^2+2xy+y^2\).",
          r"Use your answer to part (a)."],
         [("M", 1, r"$$58+2(21)$$"), ("A", 1, r"$$100$$")], "58"),
    part("c", r"Given also that \(x+y\) is positive, find \(x\).", 1, "5.12", num(str(xy[0][0])),
         [r"\(x+y=10\) and \(x-y=4\).",
          r"Add the two equations."],
         [("B", 1, r"$$2x=14,\quad x=7$$")], "3"),
], check=[58, 100, xy[0][0]]))

a5 = solve(lambda a: (a + 3) * 7 == 56, INT)
add(MA, spec("mock", 4, "5.13", "Grouping terms", r"Consider the expression \(ax+ay+3x+3y\).", [
    part("a", r"\(x+y=7\) and the value of the expression is 56. Find \(a\).", 3, "5.13", num(str(a5)),
         [r"Factorise by grouping: \(a(x+y)+3(x+y)\).",
          r"This is \((a+3)(x+y)\)."],
         [("M", 1, r"$$(a+3)(x+y)$$"), ("M", 1, r"$$7(a+3)=56$$"), ("A", 1, r"$$a=5$$")], "8"),
    part("b", r"Use the same grouping to work out \(37\times23+37\times17+63\times23+63\times17\).", 2, "5.13", num(str(37 * 23 + 37 * 17 + 63 * 23 + 63 * 17), r"4\,000"),
         [r"Group the first two terms and the last two terms.",
          r"\(37(23+17)+63(23+17)=(37+63)(23+17)\)."],
         [("M", 1, r"$$(37+63)(23+17)$$"), ("A", 1, r"$$100\times40=4\,000$$")], "3600"),
], check=[a5, 37 * 23 + 37 * 17 + 63 * 23 + 63 * 17]))

x6 = solve(lambda x: x * x + 7 * x + 12 == 30 and x > -3, HALF)
add(MA, spec("mock", 4, "5.14", "A rectangle's sides", r"A rectangle has area \((x^2+7x+12)\) cm², and one of its sides is \((x+3)\) cm.", [
    part("a", r"Find an expression for the other side, in cm.", 2, "5.14", expr("x+4", r"x+4", "x"),
         [r"Factorise \(x^2+7x+12\).",
          r"Find two numbers that multiply to 12 and add to 7."],
         [("M", 1, r"$$x^2+7x+12=(x+3)(x+4)$$"), ("A", 1, r"$$x+4$$")], "x+9"),
    part("b", r"The area of the rectangle is 30 cm². Find its perimeter, in cm.", 3, "5.14", num(str(2 * (2 * x6 + 7)), u="cm"),
         [r"Solve \(x^2+7x+12=30\), which is \(x^2+7x-18=0\).",
          r"Lengths must be positive. Then add the four sides."],
         [("M", 1, r"$$(x+9)(x-2)=0$$"), ("M", 1, r"\(x=2\), so the sides are 5 cm and 6 cm."), ("A", 1, r"$$2(5+6)=22$$")], "30"),
], check=["x+4", 2 * (2 * x6 + 7)]))


def frac7(x):
    return (x * x - 9) / (x * x + 5 * x + 6) / ((x - 3) / (x + 2))


assert all(frac7(F(v)) == 1 for v in (1, 4, 7, F(1, 2)))
add(MA, spec("mock", 4, "5.15", "A surprising simplification", r"Consider \(\frac{x^2-9}{x^2+5x+6}\div\frac{x-3}{x+2}\).", [
    part("a", r"Simplify the expression completely.", 4, "5.15", num("1"),
         [r"Factorise: \(x^2-9=(x-3)(x+3)\) and \(x^2+5x+6=(x+2)(x+3)\).",
          r"Dividing by a fraction is multiplying by its reciprocal. Then cancel common factors."],
         [("M", 1, r"$$\frac{(x-3)(x+3)}{(x+2)(x+3)}$$"), ("M", 1, r"$$\times\frac{x+2}{x-3}$$"), ("M", 1, r"Every factor cancels."),
          ("A", 1, r"$$1$$")], "x+3"),
    part("b", r"The expression has no value for some values of \(x\). Find the positive one.", 1, "5.15", num("3"),
         [r"A fraction has no value when its denominator is zero, and you cannot divide by zero.",
          r"Look at \(x^2+5x+6\), \(x+2\) and \(x-3\)."],
         [("B", 1, r"\(x-3=0\) when \(x=3\); the other values, \(-2\) and \(-3\), are negative.")], "-3"),
], check=[1, 3]))

sol8 = [x for x in HALF if x not in (0, -2) and F(1, x) + F(1, x + 2) == F(4, 3)]
add(MA, spec("mock", 4, "5.16", "An equation with fractions", r"Consider \(\frac{1}{x}+\frac{1}{x+2}\).", [
    part("a", r"Write the expression as a single fraction.", 2, "5.16", form("(2*x+2)/(x*(x+2))", r"\frac{2x+2}{x(x+2)}", "x", "any"),
         [r"The common denominator is \(x(x+2)\).",
          r"\(\frac{x+2}{x(x+2)}+\frac{x}{x(x+2)}\)."],
         [("M", 1, r"$$\frac{(x+2)+x}{x(x+2)}$$"), ("A", 1, r"$$\frac{2x+2}{x(x+2)}$$")], "2/(2*x+2)"),
    part("b", r"Solve \(\frac{1}{x}+\frac{1}{x+2}=\frac{4}{3}\).", 4, "5.16", dlst(sol8),
         [r"Use part (a) and cross-multiply: \(3(2x+2)=4x(x+2)\).",
          r"Rearrange to \(2x^2+x-3=0\) and factorise."],
         [("M", 1, r"$$3(2x+2)=4x(x+2)$$"), ("M", 1, r"$$4x^2+2x-6=0,\quad 2x^2+x-3=0$$"), ("M", 1, r"$$(2x+3)(x-1)=0$$"),
          ("A", 1, r"$$x=-1.5\text{ or }x=1$$")], "[1]"),
], check=["(2*x+2)/(x*(x+2))", text(sol8)]))

k9 = solve(lambda k: 8 * k + 8 == 64, INT)
assert all((2 * k + 3) ** 2 - (2 * k + 1) ** 2 == 8 * k + 8 for k in range(10))
add(MB, spec("mock", 4, "5.9", "Squares of odd numbers", r"\(2k+1\) and \(2k+3\) are two consecutive odd numbers.", [
    part("a", r"Expand and simplify \((2k+3)^2-(2k+1)^2\).", 2, "5.9", form("8*k+8", r"8k+8", "k", "expanded"),
         [r"\((2k+3)^2=4k^2+12k+9\).",
          r"Expand the second square and subtract."],
         [("M", 1, r"$$(4k^2+12k+9)-(4k^2+4k+1)$$"), ("A", 1, r"$$8k+8$$")], "8*k+10"),
    part("b", r"The squares of two consecutive odd numbers differ by 64. Find the larger number.", 3, "5.9", num(str(2 * k9 + 3)),
         [r"Use part (a): \(8k+8=64\).",
          r"The larger number is \(2k+3\)."],
         [("M", 1, r"$$8k+8=64$$"), ("M", 1, r"$$k=7$$"), ("A", 1, r"$$2(7)+3=17$$")], "15"),
], check=["8*k+8", 2 * k9 + 3]))

# ============================================================ mock-only: batch b003 (difficulty 5)
s2 = 5**2 - 2
add(MB, spec("mock", 5, "5.12", "A number and its reciprocal", r"A number \(x\) satisfies \(x+\frac{1}{x}=5\).", [
    part("a", r"Find the value of \(x^2+\frac{1}{x^2}\).", 3, "5.12", num(str(s2)),
         [r"Square both sides of \(x+\frac{1}{x}=5\).",
          r"\(\left(x+\frac{1}{x}\right)^2=x^2+2+\frac{1}{x^2}\), because \(x\times\frac{1}{x}=1\)."],
         [("M", 1, r"$$\left(x+\frac{1}{x}\right)^2=25$$"), ("M", 1, r"$$x^2+2+\frac{1}{x^2}=25$$"), ("A", 1, r"$$x^2+\frac{1}{x^2}=23$$")], "25"),
    part("b", r"Find the value of \(\left(x-\frac{1}{x}\right)^2\).", 2, "5.12", num(str(s2 - 2)),
         [r"\(\left(x-\frac{1}{x}\right)^2=x^2-2+\frac{1}{x^2}\).",
          r"Use part (a)."],
         [("M", 1, r"$$x^2-2+\frac{1}{x^2}$$"), ("A", 1, r"$$23-2=21$$")], "23"),
    part("c", r"Find the value of \(x^4+\frac{1}{x^4}\).", 2, "5.12", num(str(s2 * s2 - 2)),
         [r"Square your answer to part (a) in the same way.",
          r"\(\left(x^2+\frac{1}{x^2}\right)^2=x^4+2+\frac{1}{x^4}\)."],
         [("M", 1, r"$$23^2=529$$"), ("A", 1, r"$$529-2=527$$")], "529"),
], check=[s2, s2 - 2, s2 * s2 - 2]))
# check numerically with a root of x^2-5x+1=0
_r = (5 + 21**0.5) / 2
assert abs(_r**2 + _r**-2 - 23) < 1e-9 and abs(_r**4 + _r**-4 - 527) < 1e-6

ks = sorted({p + q for p in INT for q in INT if p * q == -12})
add(MB, spec("mock", 5, "5.14", "Which values of k?", r"The expression \(x^2+kx-12\) can be factorised as \((x+p)(x+q)\), where \(p\) and \(q\) are whole numbers (positive or negative).", [
    part("a", r"Find the largest possible value of \(k\).", 3, "5.14", num(str(max(ks))),
         [r"Expanding gives \(pq=-12\) and \(k=p+q\).",
          r"List the pairs of whole numbers with product \(-12\): one is positive and one is negative."],
         [("M", 1, r"$$pq=-12,\quad k=p+q$$"), ("M", 1, r"Pairs: \(12,-1\); \(6,-2\); \(4,-3\); and the same with signs swapped."),
          ("A", 1, r"$$k=12+(-1)=11$$")], "13"),
    part("b", r"How many different values can \(k\) take?", 2, "5.14", num(str(len(ks))),
         [r"Each pair gives a value of \(k\); swapping the signs gives its negative.",
          r"The values are \(\pm11\), \(\pm4\) and \(\pm1\)."],
         [("M", 1, r"$$k=\pm11,\ \pm4,\ \pm1$$"), ("A", 1, r"$$6$$")], "3"),
    part("c", r"For the value \(k=4\), solve \(x^2+4x-12=0\).", 2, "5.14", lst(roots := [x for x in INT if x * x + 4 * x - 12 == 0]),
         [r"Use the pair with product \(-12\) and sum 4.",
          r"\((x+6)(x-2)=0\)."],
         [("M", 1, r"$$(x+6)(x-2)=0$$"), ("A", 1, r"$$x=-6\text{ or }x=2$$")], "[2,6]"),
], check=[max(ks), len(ks), text(roots)]))


def lens_v(u, f):
    return F(u * f, u - f)


assert F(1, lens_v(30, 20)) + F(1, 30) == F(1, 20)
add(MB, spec("mock", 5, "5.10", "The lens formula", r"For a lens, \(\frac{1}{f}=\frac{1}{u}+\frac{1}{v}\), where \(u\), \(v\) and \(f\) are positive.", [
    part("a", r"Make \(v\) the subject of the formula.", 3, "5.10", alg("symbolic_equivalence", "u*f/(u-f)", r"\frac{uf}{u-f}", variables=["u", "f"], config={"form": "any"}),
         [r"Subtract \(\frac{1}{u}\) from both sides, then write the right side as a single fraction.",
          r"\(\frac{1}{v}=\frac{1}{f}-\frac{1}{u}=\frac{u-f}{uf}\). Turn both sides upside down."],
         [("M", 1, r"$$\frac{1}{v}=\frac{1}{f}-\frac{1}{u}$$"), ("M", 1, r"$$\frac{1}{v}=\frac{u-f}{uf}$$"), ("A", 1, r"$$v=\frac{uf}{u-f}$$")], "u*f/(f-u)"),
    part("b", r"Find \(v\) when \(u=30\) and \(f=20\).", 1, "5.11", num(str(lens_v(30, 20))),
         [r"Substitute into your formula from part (a).",
          r"\(\frac{30\times20}{30-20}\)."],
         [("B", 1, r"$$\frac{600}{10}=60$$")], "12"),
    part("c", r"With \(f=20\), find the value of \(u\) for which \(v=u\).", 2, "5.11", num("40"),
         [r"Put \(v=u\) in the original formula: \(\frac{1}{20}=\frac{2}{u}\).",
          r"Solve for \(u\)."],
         [("M", 1, r"$$\frac{1}{20}=\frac{1}{u}+\frac{1}{u}=\frac{2}{u}$$"), ("A", 1, r"$$u=40$$")], "10"),
    part("d", r"With \(f=20\), \(u\) is increased from 30 to 60. By how much does \(v\) decrease?", 2, "5.11", num(str(lens_v(30, 20) - lens_v(60, 20))),
         [r"Find \(v\) when \(u=60\).",
          r"Subtract it from your answer to part (b)."],
         [("M", 1, r"$$v=\frac{60\times20}{40}=30$$"), ("A", 1, r"$$60-30=30$$")], "40"),
], check=["u*f/(u-f)", lens_v(30, 20), solve(lambda u: F(1, 20) == F(2, u), range(1, 200)), lens_v(30, 20) - lens_v(60, 20)]))


def cubic(x):
    return x**3 + 2 * x**2 - 9 * x - 18


r4 = [x for x in INT if cubic(x) == 0]
add(MB, spec("mock", 5, "5.13", "Grouping a cubic", r"Consider \(x^3+2x^2-9x-18\).", [
    part("a", r"Factorise \(x^3+2x^2-9x-18\) completely.", 3, "5.13", form("(x+2)*(x-3)*(x+3)", r"(x+2)(x-3)(x+3)", "x", "factorised_completely"),
         [r"Group the first two terms and the last two terms: \(x^2(x+2)-9(x+2)\).",
          r"Take out \((x+2)\), then factorise the difference of two squares."],
         [("M", 1, r"$$x^2(x+2)-9(x+2)$$"), ("M", 1, r"$$(x+2)(x^2-9)$$"), ("A", 1, r"$$(x+2)(x-3)(x+3)$$")], "(x+2)*(x^2-9)"),
    part("b", r"Solve \(x^3+2x^2-9x-18=0\).", 2, "5.13", lst(r4),
         [r"Use your factorisation from part (a).",
          r"Set each factor equal to zero."],
         [("M", 1, r"$$(x+2)(x-3)(x+3)=0$$"), ("A", 1, r"$$x=-3,\ -2\text{ or }3$$")], "[-2,3]"),
    part("c", r"Use part (a) to find the value of \(98^3+2\times98^2-9\times98-18\) without a calculator.", 2, "5.13", num(str(cubic(98)), r"959\,500"),
         [r"Put \(x=98\) into the factorised form.",
          r"\((98+2)(98-3)(98+3)=100\times95\times101\)."],
         [("M", 1, r"$$100\times95\times101$$"), ("A", 1, r"$$9\,500\times101=959\,500$$")], "960000"),
], check=["(x+2)*(x-3)*(x+3)", text(r4), cubic(98)]))

tele = F(2, 3) + F(2, 15) + F(2, 35)
assert tele == (1 - F(1, 3)) + (F(1, 3) - F(1, 5)) + (F(1, 5) - F(1, 7))
r5 = [x for x in INT if x * x != 1 and F(2, x * x - 1) == F(1, 12)]
add(MB, spec("mock", 5, "5.16", "A sum that collapses", r"Consider \(\frac{1}{x-1}-\frac{1}{x+1}\), where \(x\neq1\) and \(x\neq-1\).", [
    part("a", r"Write the expression as a single fraction in its simplest form.", 2, "5.16", form("2/(x^2-1)", r"\frac{2}{x^2-1}", "x", "any"),
         [r"The common denominator is \((x-1)(x+1)=x^2-1\).",
          r"\(\frac{(x+1)-(x-1)}{x^2-1}\)."],
         [("M", 1, r"$$\frac{(x+1)-(x-1)}{(x-1)(x+1)}$$"), ("A", 1, r"$$\frac{2}{x^2-1}$$")], "2*x/(x^2-1)"),
    part("b", r"Use part (a) with \(x=2\), \(x=4\) and \(x=6\) to find \(\frac{2}{3}+\frac{2}{15}+\frac{2}{35}\) as a fraction in its simplest form.", 3, "5.16", frac("6/7", r"\frac{6}{7}"),
         [r"\(\frac{2}{3}=\frac{1}{1}-\frac{1}{3}\), \(\frac{2}{15}=\frac{1}{3}-\frac{1}{5}\), \(\frac{2}{35}=\frac{1}{5}-\frac{1}{7}\).",
          r"Add them: most terms cancel."],
         [("M", 1, r"$$\left(1-\frac{1}{3}\right)+\left(\frac{1}{3}-\frac{1}{5}\right)+\left(\frac{1}{5}-\frac{1}{7}\right)$$"), ("M", 1, r"The middle terms cancel."),
          ("A", 1, r"$$1-\frac{1}{7}=\frac{6}{7}$$")], "2/53"),
    part("c", r"Solve \(\frac{1}{x-1}-\frac{1}{x+1}=\frac{1}{12}\).", 2, "5.16", lst(r5),
         [r"Use part (a): \(\frac{2}{x^2-1}=\frac{1}{12}\).",
          r"So \(x^2-1=24\)."],
         [("M", 1, r"$$x^2=25$$"), ("A", 1, r"$$x=-5\text{ or }x=5$$")], "[5]"),
], check=["2/(x^2-1)", tele, text(r5)]))

x6b = solve(lambda x: (x + 3) * (x - 2) == x * x, INT)
x6c = solve(lambda x: (x + 3) * (x - 2) == x * x + 10, INT)
a6 = solve(lambda a: (6 + a) * (6 - a) == 36 - 9 and a > 0, INT)
add(MB, spec("mock", 5, "5.12", "Reshaping a square plot", r"A square plot of land has sides of \(x\) m.", [
    part("a", r"The plot is changed into a rectangle by making one pair of sides 3 m longer and the other pair 2 m shorter. The area does not change. Find \(x\).", 3, "5.9", num(str(x6b)),
         [r"The rectangle measures \((x+3)\) m by \((x-2)\) m.",
          r"Expand \((x+3)(x-2)\) and set it equal to \(x^2\). The \(x^2\) terms cancel."],
         [("M", 1, r"$$(x+3)(x-2)=x^2$$"), ("M", 1, r"$$x^2+x-6=x^2$$"), ("A", 1, r"$$x=6$$")], "2"),
    part("b", r"For a different square, the same change makes the area 10 m² larger. Find the side of this square, in m.", 2, "5.9", num(str(x6c), u="m"),
         [r"Solve \((x+3)(x-2)=x^2+10\).",
          r"\(x-6=10\)."],
         [("M", 1, r"$$x^2+x-6=x^2+10$$"), ("A", 1, r"$$x=16$$")], "10"),
    part("c", r"The square in part (a) is changed instead by making one pair of sides \(a\) m longer and the other pair \(a\) m shorter. The area decreases by 9 m². Find \(a\).", 2, "5.12", num(str(a6)),
         [r"The new area is \((6+a)(6-a)\).",
          r"Use \((6+a)(6-a)=36-a^2\)."],
         [("M", 1, r"$$36-a^2=36-9$$"), ("A", 1, r"$$a=3$$")], "9"),
], check=[x6b, x6c, a6]))


def diag(n):
    return F(n * (n - 3), 2)


add(MB, spec("mock", 5, "5.11", "Diagonals of polygons", r"A polygon with \(n\) sides has \(d\) diagonals, where \(d=\frac{n(n-3)}{2}\).", [
    part("a", r"Find \(d\) when \(n=8\).", 1, "5.11", num(str(diag(8)))
         , [r"Substitute \(n=8\).", r"\(\frac{8\times5}{2}\)."],
         [("B", 1, r"$$\frac{8\times5}{2}=20$$")], "40"),
    part("b", r"A polygon has 35 diagonals. Find the number of its sides.", 3, "5.11", num(str(solve(lambda n: diag(n) == 35, range(3, 100)))),
         [r"Solve \(\frac{n(n-3)}{2}=35\), which is \(n^2-3n-70=0\).",
          r"Factorise; \(n\) is a positive whole number."],
         [("M", 1, r"$$n^2-3n-70=0$$"), ("M", 1, r"$$(n-10)(n+7)=0$$"), ("A", 1, r"$$n=10$$")], "7"),
    part("c", r"A polygon has 3 times as many diagonals as sides. Find the number of its sides.", 2, "5.11", num(str(solve(lambda n: diag(n) == 3 * n, range(3, 100)))),
         [r"Solve \(\frac{n(n-3)}{2}=3n\).",
          r"Divide both sides by \(n\), which is not zero."],
         [("M", 1, r"$$\frac{n-3}{2}=3$$"), ("A", 1, r"$$n=9$$")], "6"),
    part("d", r"One polygon has one more side than another. It has 8 more diagonals. Find the number of sides of the smaller polygon.", 2, "5.9", num(str(solve(lambda n: diag(n + 1) - diag(n) == 8, range(3, 100)))),
         [r"Find \(\frac{(n+1)(n-2)}{2}-\frac{n(n-3)}{2}\) and simplify.",
          r"The difference simplifies to \(n-1\)."],
         [("M", 1, r"$$\frac{(n^2-n-2)-(n^2-3n)}{2}=n-1$$"), ("A", 1, r"$$n-1=8,\quad n=9$$")], "10"),
], check=[diag(8), solve(lambda n: diag(n) == 35, range(3, 100)), solve(lambda n: diag(n) == 3 * n, range(3, 100)),
          solve(lambda n: diag(n + 1) - diag(n) == 8, range(3, 100))]))


if __name__ == "__main__":
    sys.exit(run(LEVEL, TOPIC, SPECS, "--verify" in sys.argv))
