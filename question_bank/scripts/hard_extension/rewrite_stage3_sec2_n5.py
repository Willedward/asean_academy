"""Stage 3 round 3: rewrite overrated Secondary 2 N5 hard questions (20 December 2026).

Every answer below is recomputed by brute force or exact arithmetic, independently of the
worked solutions. Keys, outcomes, marks and number of parts are kept. No question has a figure.

    python rewrite_stage3_sec2_n5.py            # verify, write, metadata, packets, mock pins
    python rewrite_stage3_sec2_n5.py --verify   # verify only
"""
from __future__ import annotations

import sys
from fractions import Fraction as F
from itertools import product

from h import lst
from lib import alg, frac, num, part, ratio
import stage3_sec2_common
from stage3_sec2_common import one, run

stage3_sec2_common.NOTE = stage3_sec2_common.AUDITED_NOTE  # labels follow the 20 Dec 2026 audit

REWRITES = []  # (key, difficulty, title, stem, parts, check)
TOPICS_OVERRIDE = {}


def fs(x):
    x = F(x)
    return str(x.numerator) if x.denominator == 1 else f"{x.numerator}/{x.denominator}"


def ex(e, latex, variables, form):
    return alg("symbolic_equivalence", e, latex, variables=list(variables), config={"form": form})


# ------------------------------------------------------------------ n5-l4-519 (d3): speed halfway
mids = set()
for a in range(1, 13):
    s = F(48, 2 * a)                                     # 7^2 = 1^2 + 2as
    mids.add(1 + 2 * a * (s / 2))                        # v^2 halfway
v519 = one(v for v in range(1, 50) if v * v == one(mids))
assert v519 == 5
REWRITES.append(("n5-l4-519", 3, "Speed at the halfway point",
    None,
    [part(None, r"A cart rolls down a straight track with constant acceleration \(a\) m/s². If its speed is \(u\) m/s at one point and \(v\) m/s after it has travelled a further \(s\) m, then \(v^2=u^2+2as\). On one section of the track, the cart's speed is 1 m/s at the start of the section and 7 m/s at the end. Find its speed, in m/s, when it has travelled exactly half of the length of the section.", 4, "5.11",
          num(str(v519), u="m/s"),
          [r"Let the section be \(s\) m long. Use the formula once for the whole section and once for the first half.",
           r"You cannot find \(a\) or \(s\) on their own, and you do not need to: look for the product \(as\) in both equations."],
          [("M", 1, r"Whole section: \(7^2=1^2+2as\), so \(as=24\)."),
           ("M", 1, r"First half: \(v^2=1^2+2a\times\frac{s}{2}=1+as\)."),
           ("M", 1, r"$$v^2=1+24=25$$"),
           ("A", 1, r"$$v=5$$")], "4")],
    [v519]))

# ------------------------------------------------------------------ n5-l4-520 (d4): alternating squares
n520 = one(n for n in range(1, 200) if sum((-1) ** (k + 1) * k * k for k in range(1, 2 * n + 1)) == -820)
assert n520 == 20
REWRITES.append(("n5-l4-520", 4, "Squares with alternating signs",
    None,
    [part(None, [r"The positive whole number \(n\) is such that", r"$$1^2-2^2+3^2-4^2+5^2-6^2+\cdots+(2n-1)^2-(2n)^2=-820.$$", r"Without a calculator, find \(n\)."], 4, "5.12",
          num(str(n520)),
          [r"Group the terms in pairs: \(1^2-2^2\), \(3^2-4^2\), and so on. Use the difference of two squares on each pair.",
           r"\((2k-1)^2-(2k)^2=\big((2k-1)-2k\big)\big((2k-1)+2k\big)\). What do all the pairs add up to?"],
          [("M", 1, r"Each pair is a difference of two squares: \((2k-1)^2-(2k)^2=-1\times\big((2k-1)+2k\big)\)."),
           ("M", 1, r"So the whole sum is \(-(1+2+3+\cdots+2n)=-\frac{2n(2n+1)}{2}=-n(2n+1)\)."),
           ("M", 1, r"$$n(2n+1)=820=20\times41$$"),
           ("A", 1, r"$$n=20$$")], "40")],
    [n520]))

# ------------------------------------------------------------------ n5-l4-521 (d4): a prime from a quadratic
def is_prime(m):
    return m > 1 and all(m % d for d in range(2, int(m ** 0.5) + 1))


ns521 = [n for n in range(1, 5000) if is_prime(n * n - 10 * n + 21)]
assert ns521 == [2, 8]
REWRITES.append(("n5-l4-521", 4, "When is it prime?",
    None,
    [part(None, r"For some positive whole numbers \(n\), the value of \(n^2-10n+21\) is a prime number. Find the sum of all such values of \(n\).", 4, "5.14",
          num(str(sum(ns521))),
          [r"Factorise \(n^2-10n+21\). A prime number has only one way of being written as a product of two whole numbers.",
           r"One of the two factors must be \(1\) or \(-1\). Do not forget that two negative factors give a positive product."],
          [("M", 1, r"$$n^2-10n+21=(n-3)(n-7)$$"),
           ("M", 1, r"For a positive prime, one factor must be 1 or \(-1\), and both factors must have the same sign."),
           ("M", 1, r"\(n=8\) gives \(5\times1=5\); \(n=2\) gives \((-1)\times(-5)=5\). The values \(n=4\) and \(n=6\) give \(-3\), which is not prime."),
           ("A", 1, r"$$2+8=10$$")], "8")],
    [sum(ns521)]))

# ------------------------------------------------------------------ n5-l4-756 (d4): four consecutive numbers
for x in range(-20, 21):
    assert (x + 1) * (x + 2) * (x + 3) * (x + 4) + 1 == (x * x + 5 * x + 5) ** 2
m756 = one(m for m in [2023 ** 2 + 5 * 2023 + 5] if m * m == 2024 * 2025 * 2026 * 2027 + 1)
assert m756 == 4102649
REWRITES.append(("n5-l4-756", 4, "Four in a row, plus one",
    r"This question is about \((x+1)(x+2)(x+3)(x+4)\), the product of four consecutive numbers.",
    [part("a", r"Expand and simplify \((x+1)(x+2)(x+3)(x+4)\).", 2, "5.9",
          ex("x^4+10*x^3+35*x^2+50*x+24", r"x^4+10x^3+35x^2+50x+24", "x", "expanded"),
          [r"Multiply two pairs of brackets first, then multiply the two results.",
           r"Pairing \((x+1)(x+4)\) and \((x+2)(x+3)\) gives two results that both begin \(x^2+5x\)."],
          [("M", 1, r"\((x+1)(x+4)=x^2+5x+4\) and \((x+2)(x+3)=x^2+5x+6\)."),
           ("A", 1, r"$$(x^2+5x+4)(x^2+5x+6)=x^4+10x^3+35x^2+50x+24$$")],
          "x^4+10*x^3+35*x^2+50*x+10"),
     part("b", r"\((x+1)(x+2)(x+3)(x+4)+1=(x^2+bx+c)^2\) for every value of \(x\), where \(b\) and \(c\) are positive whole numbers. Find the expression \(x^2+bx+c\).", 2, "5.12",
          ex("x^2+5*x+5", r"x^2+5x+5", "x", "expanded"),
          [r"Use the pairing from part (a) and let \(t=x^2+5x\).",
           r"The product plus 1 is \((t+4)(t+6)+1\). Expand it and compare with \((t+5)^2\)."],
          [("M", 1, r"With \(t=x^2+5x\): \((t+4)(t+6)+1=t^2+10t+25=(t+5)^2\)."),
           ("A", 1, r"$$x^2+5x+5$$")], "x^2+5*x+4"),
     part("c", r"Hence, without a calculator, find the positive whole number \(m\) such that \(2024\times2025\times2026\times2027+1=m^2\).", 2, "5.12",
          num(str(m756)),
          [r"Choose the value of \(x\) that makes \(x+1=2024\).",
           r"With \(x=2023\), \(m=2023^2+5\times2023+5=2023\times2028+5\)."],
          [("M", 1, r"Put \(x=2023\): \(m=2023^2+5\times2023+5=2023\times2028+5\)."),
           ("A", 1, r"$$2023\times2028=4\,102\,644,\qquad m=4\,102\,649$$")], "4102645")],
    ["x^4+10*x^3+35*x^2+50*x+24", "x^2+5*x+5", m756]))

# ------------------------------------------------------------------ n5-l4-757 (d4): a button that undoes itself
def key(x):
    return (3 * x + 7) / (x - 3)


def press(x, times):
    for _ in range(times):
        if x == 3:
            return None
        x = key(x)
    return x


start757 = one(s for s in (F(n, 4) for n in range(-400, 401)) if press(s, 25) == 4)
assert start757 == 19
REWRITES.append(("n5-l4-757", 4, "A button that undoes itself",
    r"A machine has a special button. When the button is pressed, the number \(x\) on the display (where \(x\neq3\)) is replaced by \(y=\dfrac{3x+7}{x-3}\).",
    [part("a", r"Make \(x\) the subject of the formula \(y=\dfrac{3x+7}{x-3}\).", 3, "5.10",
          ex("(3*y+7)/(y-3)", r"\frac{3y+7}{y-3}", "y", "any"),
          [r"Multiply both sides by \(x-3\), then collect the terms in \(x\) on one side.",
           r"\(xy-3y=3x+7\). Take \(x\) out as a common factor."],
          [("M", 1, r"$$xy-3y=3x+7$$"),
           ("M", 1, r"$$xy-3x=3y+7\;\Rightarrow\;x(y-3)=3y+7$$"),
           ("A", 1, r"$$x=\frac{3y+7}{y-3}$$")], "(3*y-7)/(y+3)"),
     part("b", r"Starting from some number, the button is pressed 25 times in a row, and the display then shows 4. Find the starting number.", 2, "5.11",
          num(str(start757)),
          [r"Compare your answer to part (a) with the rule for the button. What happens when the button is pressed twice?",
           r"Pressing the button twice brings back the number you started with, so 25 presses do the same as 1 press."],
          [("M", 1, r"Part (a) has the same form as the button's rule, so each press undoes the previous press. 25 presses have the same effect as 1 press."),
           ("A", 1, r"The starting number \(s\) has \(\frac{3s+7}{s-3}=4\), so \(s=\frac{3\times4+7}{4-3}=19\).")], "4")],
    ["(3*y+7)/(y-3)", start757]))

# ------------------------------------------------------------------ n5-l4-758 (d5): a run of terms adding to 1000
def S(n):
    return F(n, 2) * (6 + 4 * (n - 1))


runs758 = [(m + 1, n) for n in range(1, 400) for m in range(1, n) if S(n) - S(m) == 1000]
assert runs758 == [(28, 35)] and all(S(n) != 1000 for n in range(1, 400))
len758 = runs758[0][1] - runs758[0][0] + 1
assert sum(4 * k - 1 for k in range(28, 36)) == 1000
REWRITES.append(("n5-l4-758", 5, "A run of terms adding to 1000",
    r"The sum, \(S\), of the first \(n\) numbers in the list \(3,\;7,\;11,\;15,\;\ldots\) is given by \(S=\frac{n}{2}\big(6+4(n-1)\big)\).",
    [part("a", r"Find \(S\) when \(n=10\).", 1, "5.11", num(fs(S(10))),
          [r"Substitute \(n=10\).", r"\(5\times(6+36)\)"],
          [("A", 1, r"$$S=5\times42=210$$")], "42"),
     part("b", r"A run of consecutive numbers in the list, which does not start at 3, adds up to exactly 1000. How many numbers are in the run?", 4, "5.11",
          num(str(len758)),
          [r"Simplify the formula for \(S\) first. A run from the \((m+1)\)th number to the \(n\)th number adds up to \(S_n-S_m\).",
           r"\(S=n(2n+1)\). Write \(n(2n+1)-m(2m+1)\) as a product of two brackets. One bracket is always odd."],
          [("M", 1, r"\(S=\frac{n}{2}(4n+2)=n(2n+1)\)."),
           ("M", 1, r"$$n(2n+1)-m(2m+1)=2(n^2-m^2)+(n-m)=(n-m)(2n+2m+1)=1000$$"),
           ("M", 1, r"\(2n+2m+1\) is odd and larger than \(n-m\). The odd factors of 1000 are 1, 5, 25 and 125, and only \(2n+2m+1=125\), \(n-m=8\) works (\(n=35\), \(m=27\))."),
           ("A", 1, r"The run is the 28th to the 35th numbers: 8 numbers.")], "125")],
    [S(10), len758]))

# ------------------------------------------------------------------ n5-l4-759 (d4): sum 50
def pair(s, p):
    return [(x, s - x) for x in (F(n, 2) for n in range(0, 2 * s + 1)) if x * (s - x) == p and x <= s - x]


d759a = one(b - a for a, b in pair(50, 589))
d759b = one(F(d) for d in range(0, 51) if F(50 + d, 2) ** 2 + F(50 - d, 2) ** 2 == 1378)
count759 = sum(1 for d in range(0, 51) if F(50 + d, 2) != F(50 - d, 2) and F(50 + d, 2) * F(50 - d, 2) > 600)
assert sum(1 for d in range(0, 51) if F(50 + d, 2) * F(50 - d, 2) > 600) == 10    # d = 0 is excluded by 'different'
assert (d759a, d759b, count759) == (12, 16, 9)
REWRITES.append(("n5-l4-759", 4, "Two numbers with sum 50",
    r"In each part of this question, two numbers add up to 50.",
    [part("a", r"The product of the two numbers is 589. Without solving a quadratic equation, find the positive difference between them.", 2, "5.12",
          num(fs(d759a)),
          [r"The numbers are the same distance either side of 25. Write them as \(25+k\) and \(25-k\).",
           r"\((25+k)(25-k)=625-k^2\)."],
          [("M", 1, r"Let the numbers be \(25+k\) and \(25-k\): \(625-k^2=589\), so \(k^2=36\) and \(k=6\)."),
           ("A", 1, r"The difference is \(2k=12\).")], "6"),
     part("b", r"The squares of the two numbers add up to 1378. Find the positive difference between them.", 2, "5.12",
          num(fs(d759b)),
          [r"Expand \((25+k)^2+(25-k)^2\).", r"The terms in \(50k\) cancel."],
          [("M", 1, r"$$(25+k)^2+(25-k)^2=1250+2k^2=1378\;\Rightarrow\;k^2=64$$"),
           ("A", 1, r"\(k=8\), so the difference is 16.")], "8"),
     part("c", r"Two different numbers add up to 50. Their product is greater than 600, and their positive difference is a whole number. How many different values can the difference take?", 1, "5.12",
          num(str(count759)),
          [r"If the difference is \(d\), the numbers are \(25\pm\frac{d}{2}\).", r"The product is \(625-\frac{d^2}{4}\)."],
          [("A", 1, r"\(625-\frac{d^2}{4}>600\) gives \(d^2<100\); the numbers are different, so \(d\neq0\). So \(d=1,2,\ldots,9\): 9 values.")], "10")],
    [d759a, d759b, count759]))

# ------------------------------------------------------------------ n5-l4-761 (d4): an area that is a multiple of 100
x761 = min(x for x in range(1, 10000) if (x * x + 10 * x + 24) % 100 == 0)
assert x761 == 44
REWRITES.append(("n5-l4-761", 4, "An area that is a multiple of 100",
    r"A rectangle has area \((x^2+10x+24)\) cm², where \(x\) is a positive whole number. Its length and width, in cm, are the two factors when \(x^2+10x+24\) is factorised.",
    [part("a", r"Factorise \(x^2+10x+24\).", 2, "5.14",
          ex("(x+4)*(x+6)", r"(x+4)(x+6)", "x", "factorised_completely"),
          [r"Find two numbers that multiply to 24 and add to 10.", r"4 and 6."],
          [("M", 1, r"\(4\times6=24\) and \(4+6=10\)."),
           ("A", 1, r"$$(x+4)(x+6)$$")], "(x+2)*(x+12)"),
     part("b", r"Find the smallest value of \(x\) for which the area of the rectangle, in cm², is a multiple of 100.", 3, "5.14",
          num(str(x761)),
          [r"\(100=4\times25\). The two sides differ by 2, so they cannot both be multiples of 5.",
           r"One side must be a multiple of 25, and the product must also be a multiple of 4. When is \((x+4)(x+6)\) even?"],
          [("M", 1, r"\(x+4\) and \(x+6\) differ by 2, so at most one of them is a multiple of 5; that one must be a multiple of 25."),
           ("M", 1, r"If \(x\) is odd, both sides are odd and the area is odd. So \(x\) is even, both sides are even, and the area is a multiple of 4."),
           ("A", 1, r"The smallest even \(x\) with \(x+4\) or \(x+6\) a multiple of 25 is \(x=44\) (\(x+6=50\)); then the area is \(48\times50=2400\).")], "19")],
    ["(x+4)*(x+6)", x761]))

# ------------------------------------------------------------------ n5-l4-762 (d4): a product that collapses
def prod762(n):
    p = F(1)
    for k in range(2, n + 1):
        p *= 1 - F(1, k * k)
    return p


p762 = prod762(20)
n762 = one(n for n in range(2, 500) if prod762(n) == F(26, 51))
assert (p762, n762) == (F(21, 40), 51)
REWRITES.append(("n5-l4-762", 4, "A product that collapses",
    r"Each bracket in this question has the form \(\left(1-\dfrac{1}{k^2}\right)\), where \(k\) is a whole number greater than 1.",
    [part("a", [r"Without a calculator, find the value of", r"$$\left(1-\frac{1}{2^2}\right)\left(1-\frac{1}{3^2}\right)\left(1-\frac{1}{4^2}\right)\cdots\left(1-\frac{1}{20^2}\right).$$", r"Give your answer as a fraction in its simplest form."], 4, "5.15",
          frac(fs(p762), r"\frac{21}{40}"),
          [r"Write \(1-\frac{1}{k^2}\) as a single fraction and factorise its numerator.",
           r"\(1-\frac{1}{k^2}=\frac{(k-1)(k+1)}{k\times k}\). Write the first few brackets this way and look for cancelling."],
          [("M", 1, r"$$1-\frac{1}{k^2}=\frac{k^2-1}{k^2}=\frac{k-1}{k}\times\frac{k+1}{k}$$"),
           ("M", 1, r"The product is \(\left(\frac{1}{2}\times\frac{3}{2}\right)\left(\frac{2}{3}\times\frac{4}{3}\right)\left(\frac{3}{4}\times\frac{5}{4}\right)\cdots\left(\frac{19}{20}\times\frac{21}{20}\right)\)."),
           ("M", 1, r"The fractions \(\frac{1}{2}\times\frac{2}{3}\times\cdots\times\frac{19}{20}=\frac{1}{20}\) and \(\frac{3}{2}\times\frac{4}{3}\times\cdots\times\frac{21}{20}=\frac{21}{2}\)."),
           ("A", 1, r"$$\frac{1}{20}\times\frac{21}{2}=\frac{21}{40}$$")], "19/20"),
     part("b", r"The product \(\left(1-\frac{1}{2^2}\right)\left(1-\frac{1}{3^2}\right)\cdots\left(1-\frac{1}{n^2}\right)\) is equal to \(\frac{26}{51}\). Find \(n\).", 1, "5.15",
          num(str(n762)),
          [r"Repeat part (a) with \(n\) in place of 20.", r"The product is \(\frac{1}{n}\times\frac{n+1}{2}\)."],
          [("A", 1, r"\(\frac{n+1}{2n}=\frac{26}{51}\) gives \(51n+51=52n\), so \(n=51\).")], "50")],
    [fs(p762), n762]))

# ------------------------------------------------------------------ n5-l4-763 (d4): when there is no solution
def solutions763(k):
    """Every x (other than 2 and -2) solving 3/(x-2) + k/(x+2) = 8/(x^2-4); 'all' if every x works."""
    a, b = 3 + k, 8 - (6 - 2 * k)                        # (3+k)x + 6 - 2k = 8 after clearing
    if a == 0:
        return "all" if b == 0 else []
    x = F(b, 1) / a
    if x in (2, -2):
        return []
    assert F(3) / (x - 2) + F(k) / (x + 2) == F(8) / (x * x - 4)
    return [x]


none763 = [k for k in (F(n, 6) for n in range(-300, 301)) if solutions763(k) == []]
assert none763 == [-3, -2]
REWRITES.append(("n5-l4-763", 4, "When there is no solution",
    r"In this question \(k\) is a constant and \(x\neq2\), \(x\neq-2\).",
    [part("a", r"Write \(\dfrac{3}{x-2}+\dfrac{k}{x+2}\) as a single fraction.", 2, "5.16",
          ex("((3+k)*x+6-2*k)/((x-2)*(x+2))", r"\frac{(3+k)x+6-2k}{(x-2)(x+2)}", "xk", "any"),
          [r"The common denominator is \((x-2)(x+2)\).", r"The numerator is \(3(x+2)+k(x-2)\)."],
          [("M", 1, r"$$\frac{3(x+2)+k(x-2)}{(x-2)(x+2)}$$"),
           ("A", 1, r"$$\frac{(3+k)x+6-2k}{(x-2)(x+2)}$$")], "(3+k)/(2*x)"),
     part("b", r"Find all the values of \(k\) for which the equation \(\dfrac{3}{x-2}+\dfrac{k}{x+2}=\dfrac{8}{x^2-4}\) has no solution. Give them in increasing order.", 4, "5.16",
          lst([-3, -2]),
          [r"Use part (a) and \(x^2-4=(x-2)(x+2)\) to turn the equation into a linear equation in \(x\). There is more than one way for it to have no solution.",
           r"The linear equation may have no \(x\) at all, or its only solution may be a value that \(x\) is not allowed to take."],
          [("M", 1, r"Multiplying by \((x-2)(x+2)\): \((3+k)x+6-2k=8\), so \((3+k)x=2+2k\)."),
           ("M", 1, r"If \(k=-3\): \(0=-4\), which is impossible, so there is no solution."),
           ("M", 1, r"Otherwise \(x=\frac{2+2k}{3+k}\). This is not allowed if \(x=2\) (then \(2+2k=6+2k\), impossible) or \(x=-2\) (then \(2+2k=-6-2k\), so \(k=-2\))."),
           ("A", 1, r"\(k=-3\) or \(k=-2\)")], "[-3]")],
    ["((3+k)*x+6-2*k)/((x-2)*(x+2))", "[-3,-2]"]))

# ------------------------------------------------------------------ n5-l4-764 (d3): a multiplication shortcut
for a, b in product(range(1, 10), range(0, 11)):
    assert (10 * a + b) * (10 * a + 10 - b) == 100 * a * a + 100 * a + 10 * b - b * b
pairs764 = [(p, q) for p in range(10, 100) for q in range(p, 100)
            if p // 10 == q // 10 and p % 10 + q % 10 == 10 and p * q == 3021]
assert pairs764 == [(53, 57)]
REWRITES.append(("n5-l4-764", 3, "A multiplication shortcut",
    r"Two whole numbers between 10 and 99 have the same tens digit, \(a\). Their units digits add up to 10, so the units digits are \(b\) and \(10-b\).",
    [part("a", r"Expand and simplify \((10a+b)(10a+10-b)\).", 3, "5.9",
          ex("100*a^2+100*a+10*b-b^2", r"100a^2+100a+10b-b^2", "ab", "expanded"),
          [r"Multiply every term in the first bracket by every term in the second.",
           r"The terms in \(ab\) cancel."],
          [("M", 1, r"$$100a^2+100a-10ab+10ab+10b-b^2$$"),
           ("M", 1, r"The \(ab\) terms cancel."),
           ("A", 1, r"$$100a^2+100a+10b-b^2$$")], "100*a^2+b^2"),
     part("b", r"Two such numbers have product 3021. Find the larger of the two numbers.", 2, "5.14",
          num(str(pairs764[0][1])),
          [r"Write part (a) as \(100a(a+1)+b(10-b)\). Since \(b(10-b)\le25\), the last two digits of 3021 come from \(b(10-b)\).",
           r"Solve \(a(a+1)=30\) and \(b(10-b)=21\) by factorising."],
          [("M", 1, r"\(100a(a+1)+b(10-b)=3021\) with \(b(10-b)\le25\), so \(a(a+1)=30\) and \(b(10-b)=21\): \(a^2+a-30=(a+6)(a-5)=0\) and \(b^2-10b+21=(b-3)(b-7)=0\)."),
           ("A", 1, r"\(a=5\), \(b=3\) or 7: the numbers are 53 and 57, so the larger is 57.")], "53")],
    ["100*a^2+100*a+10*b-b^2", 57]))

# ------------------------------------------------------------------ n5-l4-772 (d4): corners of a block
def diff772(n, k, w=9):
    tl, tr, bl, br = n, n + k - 1, n + w * (k - 1), n + w * (k - 1) + k - 1
    return tr * bl - tl * br


assert {diff772(n, 3) for n in range(1, 8)} == {36}
k772 = one(k for k in range(2, 10) if {diff772(n, k) for n in range(1, 11 - k)} == {576})
assert k772 == 9
REWRITES.append(("n5-l4-772", 4, "Corners of a block of numbers",
    r"The whole numbers from 1 to 99 are written in order in a grid with 9 numbers in each row: 1 to 9 in the first row, 10 to 18 in the second row, and so on. A square block of numbers is chosen from the grid. The number in the top-right corner is multiplied by the number in the bottom-left corner, and from this the product of the numbers in the top-left and bottom-right corners is subtracted.",
    [part("a", r"For a 3 by 3 block whose top-left number is \(n\), expand and simplify the result of the calculation.", 2, "5.9",
          num("36"),
          [r"Write the four corner numbers in terms of \(n\). Moving down one row adds 9.",
           r"The corners are \(n\), \(n+2\), \(n+18\) and \(n+20\)."],
          [("M", 1, r"$$(n+2)(n+18)-n(n+20)=n^2+20n+36-n^2-20n$$"),
           ("A", 1, r"$$36$$")], "-36"),
     part("b", r"For a \(k\) by \(k\) block, the result of the calculation is 576. Find \(k\).", 3, "5.9",
          num(str(k772)),
          [r"Write the corners of a \(k\) by \(k\) block. Moving across the block adds \(k-1\); moving down it adds \(9(k-1)\).",
           r"Let \(j=k-1\). The corners are \(n\), \(n+j\), \(n+9j\) and \(n+10j\)."],
          [("M", 1, r"With \(j=k-1\), the corners are \(n\), \(n+j\) (top right), \(n+9j\) (bottom left) and \(n+10j\)."),
           ("M", 1, r"$$(n+j)(n+9j)-n(n+10j)=9j^2$$"),
           ("A", 1, r"\(9j^2=576\), so \(j=8\) and \(k=9\).")], "8")],
    [36, k772]))

# ------------------------------------------------------------------ n5-l5-502 (d4): x^4 + 4
for x in range(-30, 31):
    assert x ** 4 + 4 == (x * x + 2 * x + 2) * (x * x - 2 * x + 2)
big502 = max(p for p in range(2, 10005) if 10004 % p == 0 and is_prime(p))
assert big502 == 61 and 10004 == 2 * 41 * 2 * 61
REWRITES.append(("n5-l5-502", 4, "Factorising x to the power 4, plus 4",
    None,
    [part("a", r"By first adding and subtracting \(4x^2\), factorise \(x^4+4\) into two quadratic factors.", 5, "5.14",
          ex("(x^2+2*x+2)*(x^2-2*x+2)", r"(x^2+2x+2)(x^2-2x+2)", "x", "factorised"),
          [r"\(x^4+4x^2+4\) is a perfect square. Which one?",
           r"\(x^4+4=(x^2+2)^2-4x^2\), and \(4x^2=(2x)^2\). Use the difference of two squares."],
          [("M", 1, r"$$x^4+4=x^4+4x^2+4-4x^2$$"),
           ("M", 1, r"$$x^4+4x^2+4=(x^2+2)^2$$"),
           ("M", 1, r"$$x^4+4=(x^2+2)^2-(2x)^2$$"),
           ("M", 1, r"Difference of two squares: \(\big((x^2+2)+2x\big)\big((x^2+2)-2x\big)\)."),
           ("A", 1, r"$$(x^2+2x+2)(x^2-2x+2)$$")], "(x^2+2)^2"),
     part("b", r"Hence, without a calculator, find the largest prime factor of 10 004.", 2, "5.14",
          num(str(big502)),
          [r"\(10\,004=10^4+4\). Use part (a) with \(x=10\).",
           r"The two factors are \(10^2+20+2\) and \(10^2-20+2\)."],
          [("M", 1, r"\(10\,004=(100+20+2)(100-20+2)=122\times82\)."),
           ("A", 1, r"\(122\times82=2\times61\times2\times41\), so the largest prime factor is 61.")], "41")],
    ["(x^2+2*x+2)*(x^2-2*x+2)", big502]))

# ------------------------------------------------------------------ n5-l5-508 (d4): three equal fractions
values508 = set()
for x, y, z in product(range(-6, 7), repeat=3):
    if 0 in (y + z, z + x, x + y):
        continue
    f1, f2, f3 = F(x, y + z), F(y, z + x), F(z, x + y)
    if f1 == f2 == f3:
        values508.add(f1)
assert sorted(values508) == [-1, F(1, 2)]
REWRITES.append(("n5-l5-508", 4, "Three equal fractions",
    None,
    [part(None, [r"The numbers \(x\), \(y\) and \(z\) are such that \(y+z\), \(z+x\) and \(x+y\) are all non-zero, and", r"$$\frac{x}{y+z}=\frac{y}{z+x}=\frac{z}{x+y}.$$", r"Find all the possible values of this common value. Give them in increasing order."], 5, "5.16",
          lst(["-1", "0.5"], r"-1,\;\frac{1}{2}"),
          [r"Call the common value \(k\), so \(x=k(y+z)\), \(y=k(z+x)\) and \(z=k(x+y)\). Add the three equations.",
           r"You get \(x+y+z=2k(x+y+z)\). There are two cases: \(x+y+z\neq0\), and \(x+y+z=0\)."],
          [("M", 1, r"Let the common value be \(k\): \(x=k(y+z)\), \(y=k(z+x)\), \(z=k(x+y)\)."),
           ("M", 1, r"Adding: \(x+y+z=2k(x+y+z)\)."),
           ("M", 1, r"If \(x+y+z\neq0\), then \(k=\frac{1}{2}\) (for example \(x=y=z=1\))."),
           ("M", 1, r"If \(x+y+z=0\), then \(y+z=-x\), so \(k=\frac{x}{-x}=-1\) (\(x\neq0\) because \(y+z\neq0\)); for example \(x=1\), \(y=1\), \(z=-2\)."),
           ("A", 1, r"\(k=-1\) or \(k=\frac{1}{2}\)")], "[0.5]")],
    ["[-1,0.5]"]))

# ------------------------------------------------------------------ n5-l5-754 (d4): whole-number values
ints754 = [x for x in range(-1000, 1001) if x * x != 16 and (2 * x * x - 5 * x - 12) % (x * x - 16) == 0]
x754 = one(x for x in (F(n, 6) for n in range(-600, 601)) if x * x != 16 and F(2 * x * x - 5 * x - 12) / (x * x - 16) == 1)
assert sorted(ints754) == [-9, -5, -3, 1] and x754 == 1
REWRITES.append(("n5-l5-754", 4, "When is it a whole number?",
    r"This question is about the expression \(\dfrac{2x^2-5x-12}{x^2-16}\), where \(x\neq4\) and \(x\neq-4\).",
    [part("a", r"Factorise \(2x^2-5x-12\).", 2, "5.14",
          ex("(2*x+3)*(x-4)", r"(2x+3)(x-4)", "x", "factorised_completely"),
          [r"Look for two numbers that multiply to \(2\times(-12)=-24\) and add to \(-5\).", r"\(-8\) and \(3\)."],
          [("M", 1, r"$$2x^2-8x+3x-12=2x(x-4)+3(x-4)$$"),
           ("A", 1, r"$$(2x+3)(x-4)$$")], "(2*x-3)*(x+4)"),
     part("b", r"Factorise \(x^2-16\).", 1, "5.14",
          ex("(x+4)*(x-4)", r"(x+4)(x-4)", "x", "factorised_completely"),
          [r"This is a difference of two squares.", r"\(16=4^2\)."],
          [("A", 1, r"$$(x+4)(x-4)$$")], "(x-4)^2"),
     part("c", r"Simplify \(\dfrac{2x^2-5x-12}{x^2-16}\).", 2, "5.15",
          ex("(2*x+3)/(x+4)", r"\frac{2x+3}{x+4}", "x", "simplified_fraction"),
          [r"Use parts (a) and (b).", r"Cancel the common factor \(x-4\)."],
          [("M", 1, r"$$\frac{(2x+3)(x-4)}{(x+4)(x-4)}$$"),
           ("A", 1, r"$$\frac{2x+3}{x+4}$$")], "(2*x+3)/(x-4)"),
     part("d", r"Find the value of \(x\) for which the expression is equal to 1.", 1, "5.11",
          num(str(x754)),
          [r"Use part (c).", r"\(2x+3=x+4\)."],
          [("A", 1, r"\(2x+3=x+4\), so \(x=1\).")], "-1"),
     part("e", r"Find the sum of all the integers \(x\) for which the value of the expression is an integer.", 2, "5.11",
          num(str(sum(ints754))),
          [r"Write \(\frac{2x+3}{x+4}\) as a whole number plus a fraction with a constant numerator.",
           r"\(2x+3=2(x+4)-5\), so the expression is \(2-\frac{5}{x+4}\). When is \(\frac{5}{x+4}\) an integer?"],
          [("M", 1, r"\(\frac{2x+3}{x+4}=2-\frac{5}{x+4}\), so \(x+4\) must be \(1\), \(-1\), \(5\) or \(-5\) (none of these gives \(x=\pm4\))."),
           ("A", 1, r"\(x=-3,\,-5,\,1,\,-9\); their sum is \(-16\).")], "-4")],
    ["(2*x+3)*(x-4)", "(x+4)*(x-4)", "(2*x+3)/(x+4)", x754, sum(ints754)]))

# ------------------------------------------------------------------ n5-l5-755 (d3): a boat on a river
def times755(v, c):
    return F(12, v - c), F(12, v + c)


up, down = times755(10, 2)
ratios755 = {(F(v, c)) for v in range(2, 60) for c in range(1, v)
             if sum(times755(v, c)) == F(4, 3) * F(24, v)}
assert ratios755 == {2} and up + down == F(5, 2)
REWRITES.append(("n5-l5-755", 3, "A boat on a river",
    r"A boat travels 12 km up a river, against the current, and then 12 km back down the river, with the current. In still water the boat's speed is \(v\) km/h. The current flows at \(c\) km/h, where \(0<c<v\).",
    [part("a", r"Find (time to go up the river) \(\div\) (time to come back down), as a single fraction in its simplest form, in terms of \(v\) and \(c\).", 3, "5.15",
          ex("(v+c)/(v-c)", r"\frac{v+c}{v-c}", "vc", "simplified_fraction"),
          [r"Going up, the boat's speed is \(v-c\); coming down, it is \(v+c\).",
           r"Divide \(\frac{12}{v-c}\) by \(\frac{12}{v+c}\): multiply by the reciprocal."],
          [("M", 1, r"Time up \(=\frac{12}{v-c}\) h; time down \(=\frac{12}{v+c}\) h."),
           ("M", 1, r"$$\frac{12}{v-c}\div\frac{12}{v+c}=\frac{12}{v-c}\times\frac{v+c}{12}$$"),
           ("A", 1, r"$$\frac{v+c}{v-c}$$")], "(v-c)/(v+c)"),
     part("b", r"Write the total time for the two trips, in hours, as a single fraction in terms of \(v\) and \(c\).", 2, "5.16",
          ex("24*v/((v-c)*(v+c))", r"\frac{24v}{(v-c)(v+c)}", "vc", "any"),
          [r"Add \(\frac{12}{v-c}\) and \(\frac{12}{v+c}\).", r"The common denominator is \((v-c)(v+c)\)."],
          [("M", 1, r"$$\frac{12(v+c)+12(v-c)}{(v-c)(v+c)}$$"),
           ("A", 1, r"$$\frac{24v}{(v-c)(v+c)}=\frac{24v}{v^2-c^2}$$")], "24/v"),
     part("c", r"Find the total time when \(v=10\) and \(c=2\). Give your answer as a fraction.", 1, "5.16",
          frac(fs(up + down), r"\frac{5}{2}"),
          [r"Substitute into part (b).", r"\(\frac{240}{96}\)"],
          [("A", 1, r"$$\frac{240}{100-4}=\frac{5}{2}$$")], "12/5"),
     part("d", r"On another day the current is different. The two trips together take one third longer than they would take in still water. Find the ratio \(v:c\) in its simplest form.", 2, "5.11",
          ratio("2:1"),
          [r"In still water the two trips take \(\frac{24}{v}\) h. Divide part (b) by this.",
           r"The ratio of the times is \(\frac{v^2}{v^2-c^2}\); the distance has cancelled."],
          [("M", 1, r"$$\frac{24v}{v^2-c^2}\div\frac{24}{v}=\frac{v^2}{v^2-c^2}=\frac{4}{3}$$"),
           ("A", 1, r"\(3v^2=4v^2-4c^2\), so \(v^2=4c^2\) and \(v=2c\): \(v:c=2:1\).")], "4:1")],
    ["(v+c)/(v-c)", "24*v/((v-c)*(v+c))", fs(up + down), "2:1"]))

# ------------------------------------------------------------------ n5-l5-765 (d3): average speed for a round trip
def avg(u, v):
    return F(2 * u * v, u + v)


v765 = one(v for v in range(1, 500) if avg(12, v) == 15)
assert all(avg(12, v) < 24 for v in range(1, 10 ** 4)) and 24 - avg(12, 10 ** 6) < F(1, 1000)
cap765 = 24
ratio765 = {F(v, u) for u in range(1, 40) for v in range(1, 200) if avg(u, v) == F(3, 2) * u}
assert v765 == 20 and ratio765 == {3}
REWRITES.append(("n5-l5-765", 3, "Average speed there and back",
    r"Ali cycles from home to the library at \(u\) km/h and back home along the same road at \(v\) km/h. His average speed for the whole journey is \(A\) km/h, where \(A=\dfrac{2uv}{u+v}\).",
    [part("a", r"Make \(v\) the subject of the formula.", 3, "5.10",
          ex("A*u/(2*u-A)", r"\frac{Au}{2u-A}", "Au", "any"),
          [r"Multiply both sides by \(u+v\) and collect the terms in \(v\) on one side.",
           r"\(Au+Av=2uv\), so \(Au=2uv-Av\). Take out the common factor \(v\)."],
          [("M", 1, r"$$Au+Av=2uv$$"),
           ("M", 1, r"$$Au=v(2u-A)$$"),
           ("A", 1, r"$$v=\frac{Au}{2u-A}$$")], "A*u/(2*u+A)"),
     part("b", r"Find \(v\) when \(u=12\) and \(A=15\).", 1, "5.11", num(str(v765)),
          [r"Substitute into part (a).", r"\(\frac{15\times12}{24-15}\)"],
          [("A", 1, r"$$v=\frac{180}{9}=20$$")], "18"),
     part("c", r"On another day \(u=12\). However fast Ali rides back, his average speed \(A\) is always less than a certain whole number \(N\), but by riding back fast enough he can make \(A\) as close to \(N\) as he likes. Find \(N\).", 2, "5.11",
          num(str(cap765)),
          [r"Use part (a) with \(u=12\): \(v=\frac{12A}{24-A}\). What must be true of the denominator for \(v\) to be positive?",
           r"As \(A\) gets close to 24, \(v\) becomes very large."],
          [("M", 1, r"With \(u=12\), \(v=\frac{12A}{24-A}\). For \(v\) to be positive, \(A<24\)."),
           ("A", 1, r"As \(A\) approaches 24, \(v\) grows without limit, so any \(A\) below 24 can be reached: \(N=24\).")], "20"),
     part("d", r"On a third day, Ali's average speed for the whole journey was 50% more than his speed on the way to the library. Find \(v\div u\).", 2, "5.11",
          num(fs(one(ratio765))),
          [r"Put \(A=1.5u\) into part (a).", r"\(u\) cancels."],
          [("M", 1, r"$$v=\frac{1.5u\times u}{2u-1.5u}=\frac{1.5u^2}{0.5u}=3u$$"),
           ("A", 1, r"$$v\div u=3$$")], "2")],
    ["A*u/(2*u-A)", v765, cap765, one(ratio765)]))

# ------------------------------------------------------------------ n5-l5-766 (d4): round-robin tournaments
def G(n):
    return n * (n - 1) // 2


n766b = one(n for n in range(2, 200) if G(n) == 190)
n766c = one(n for n in range(2, 200) if G(n) == 7 * n)
small766 = one(a for a in range(1, 16) for b in [16 - a] if a < b and G(a + b) - G(a) - G(b) == 60)
assert (G(12), n766b, n766c, small766) == (66, 20, 15, 6)
REWRITES.append(("n5-l5-766", 4, "Joining two tournaments",
    r"In a round-robin tournament, each of the \(n\) players plays every other player exactly once, so the number of games is \(G=\frac{n(n-1)}{2}\).",
    [part("a", r"Find \(G\) when \(n=12\).", 1, "5.11", num(str(G(12))),
          [r"Substitute \(n=12\).", r"\(\frac{12\times11}{2}\)"],
          [("A", 1, r"$$G=66$$")], "132"),
     part("b", r"A tournament has 190 games. Find the number of players.", 3, "5.11", num(str(n766b)),
          [r"\(n(n-1)=380\).", r"Factorise \(n^2-n-380\), or look for two consecutive numbers with product 380."],
          [("M", 1, r"$$n(n-1)=380\;\Rightarrow\;n^2-n-380=0$$"),
           ("M", 1, r"$$(n-20)(n+19)=0$$"),
           ("A", 1, r"\(n>0\), so \(n=20\)")], "19"),
     part("c", r"In another tournament, the number of games is 7 times the number of players. Find the number of players.", 2, "5.11",
          num(str(n766c)),
          [r"\(\frac{n(n-1)}{2}=7n\). You may divide by \(n\), as \(n\neq0\).", r"\(\frac{n-1}{2}=7\)."],
          [("M", 1, r"Dividing \(\frac{n(n-1)}{2}=7n\) by \(n\): \(n-1=14\)."),
           ("A", 1, r"$$n=15$$")], "14"),
     part("d", r"Two separate tournaments, with \(a\) players and \(b\) players, where \(a<b\), are replaced by one tournament with all \(a+b\) players. The new tournament has 60 more games than the two old ones together, and \(a+b=16\). Find \(a\).", 2, "5.9",
          num(str(small766)),
          [r"Expand and simplify \(\frac{(a+b)(a+b-1)}{2}-\frac{a(a-1)}{2}-\frac{b(b-1)}{2}\).",
           r"The extra games are exactly the games between a player from one group and a player from the other."],
          [("M", 1, r"$$\frac{(a+b)^2-(a+b)-a^2+a-b^2+b}{2}=\frac{2ab}{2}=ab=60$$"),
           ("A", 1, r"\(ab=60\) and \(a+b=16\): the numbers are 6 and 10, so \(a=6\).")], "10")],
    [G(12), n766b, n766c, small766]))

# ------------------------------------------------------------------ n5-l5-767 (d4): squares that cannot be negative
grid = [F(n, 4) for n in range(-80, 81)]
for x in grid:
    assert x * x - 6 * x + 13 == (x - 3) ** 2 + 4 and x * x + 4 * x + 7 == (x + 2) ** 2 + 3
sols767 = {(x, y) for x in grid for y in grid if (x * x - 6 * x + 13) * (y * y + 4 * y + 7) == 12}
sum767 = one(x + y for x, y in sols767)
max767 = max(F(60) / (x * x - 6 * x + 13) for x in grid)
ratio767 = {F(a, b) for a in range(-30, 31) for b in range(-30, 31) if b and a * a + 9 * b * b == 6 * a * b}
assert sum767 == 1 and max767 == 15 and ratio767 == {3}
assert min((x * x - 6 * x + 13) * (y * y + 4 * y + 7) for x in grid for y in grid) == 12
REWRITES.append(("n5-l5-767", 4, "Squares that cannot be negative",
    r"In this question all the letters stand for numbers (not necessarily whole numbers). The square of a number is never negative. You may use the identities \(x^2-6x+13=(x-3)^2+4\) and \(y^2+4y+7=(y+2)^2+3\), which are true for all values of \(x\) and \(y\).",
    [part("a", r"\(x\) and \(y\) satisfy \((x^2-6x+13)(y^2+4y+7)=12\). Find the value of \(x+y\).", 3, "5.12",
          num(fs(sum767)),
          [r"Use the identities to find the smallest value each bracket can take.",
           r"The first bracket is at least 4 and the second is at least 3. When is their product exactly 12?"],
          [("M", 1, r"\((x-3)^2\ge0\), so \(x^2-6x+13\ge4\), with equality only when \(x=3\)."),
           ("M", 1, r"Similarly \(y^2+4y+7\ge3\), with equality only when \(y=-2\). Both brackets are positive, so the product is at least \(4\times3=12\)."),
           ("A", 1, r"The product is exactly 12 only when \(x=3\) and \(y=-2\), so \(x+y=1\).")], "5"),
     part("b", r"Find the largest possible value of \(\dfrac{60}{x^2-6x+13}\).", 2, "5.12",
          num(fs(max767)),
          [r"A fraction with a fixed positive numerator is largest when its denominator is smallest.",
           r"Use the identity: what is the smallest value of \(x^2-6x+13\)?"],
          [("M", 1, r"\(x^2-6x+13=(x-3)^2+4\ge4\), with equality when \(x=3\)."),
           ("A", 1, r"$$\frac{60}{4}=15$$")], "60/13"),
     part("c", r"\(a\) and \(b\) are numbers, with \(b\neq0\), such that \(a^2+9b^2=6ab\). Find \(a\div b\).", 2, "5.12",
          num(fs(one(ratio767))),
          [r"Move \(6ab\) to the left-hand side.", r"\(a^2-6ab+9b^2\) is a perfect square."],
          [("M", 1, r"$$a^2-6ab+9b^2=(a-3b)^2=0$$"),
           ("A", 1, r"\(a=3b\), so \(a\div b=3\)")], "6")],
    [sum767, max767, one(ratio767)]))

# ------------------------------------------------------------------ n5-l5-768 (d4): reversing the digits
for a, b in product(range(10), repeat=2):
    assert (10 * a + b) ** 2 - (10 * b + a) ** 2 == 99 * a * a - 99 * b * b


def reverse(n):
    return int(str(n)[::-1])


n768b = one(n for n in range(10, 100) if n * n - reverse(n) ** 2 == 1188)
ns768c = [n for n in range(10, 100) if n * n - reverse(n) ** 2 == 3168]
assert n768b == 42 and ns768c == [62, 97]
REWRITES.append(("n5-l5-768", 4, "Reversing the digits",
    r"A two-digit whole number has tens digit \(a\) and units digit \(b\), so it is \(10a+b\). Reversing its digits gives the number \(10b+a\).",
    [part("a", r"Expand and simplify \((10a+b)^2-(10b+a)^2\).", 3, "5.9",
          ex("99*a^2-99*b^2", r"99a^2-99b^2", "ab", "expanded"),
          [r"Expand each square separately.", r"The terms in \(ab\) cancel."],
          [("M", 1, r"$$(10a+b)^2=100a^2+20ab+b^2$$"),
           ("M", 1, r"$$(10b+a)^2=100b^2+20ab+a^2$$"),
           ("A", 1, r"$$99a^2-99b^2$$")], "81*a^2-81*b^2"),
     part("b", r"The square of a two-digit number is 1188 more than the square of the number formed by reversing its digits. Find the number.", 2, "5.9",
          num(str(n768b)),
          [r"Use part (a): \(99(a^2-b^2)=1188\).", r"\(a^2-b^2=12\). Factorise it as \((a-b)(a+b)\)."],
          [("M", 1, r"\(a^2-b^2=12\), so \((a-b)(a+b)=12\); the two brackets are both odd or both even, so they are 2 and 6."),
           ("A", 1, r"\(a=4\), \(b=2\): the number is 42.")], "24"),
     part("c", r"Find all the two-digit numbers whose square is 3168 more than the square of the number formed by reversing their digits. Give them in increasing order.", 2, "5.12",
          lst(ns768c),
          [r"\((a-b)(a+b)=32\).", r"\(a-b\) and \(a+b\) are both even. Try each such factor pair of 32."],
          [("M", 1, r"\((a-b)(a+b)=32\) with both brackets even: \(2\times16\) or \(4\times8\)."),
           ("A", 1, r"\(a=9,b=7\) or \(a=6,b=2\): the numbers are 62 and 97.")], "[97]")],
    ["99*a^2-99*b^2", n768b, "[62,97]"]))

# ------------------------------------------------------------------ n5-l5-769 (d4): grouping
for x, y in product(range(-10, 11), repeat=2):
    assert x * x - y * y + 4 * x + 4 * y == (x + y) * (x - y + 4)
val769 = 57 ** 2 - 43 ** 2 + 4 * 57 + 4 * 43
sums769 = sorted({x + y for x in range(1, 100) for y in range(1, 100) if x * x - y * y + 4 * x + 4 * y == 35})
assert val769 == 1800 and sums769 == [5, 7, 35]
REWRITES.append(("n5-l5-769", 4, "Grouping to factorise",
    r"Consider the expression \(x^2-y^2+4x+4y\).",
    [part("a", r"Factorise \(x^2-y^2+4x+4y\) completely.", 3, "5.13",
          ex("(x+y)*(x-y+4)", r"(x+y)(x-y+4)", "xy", "factorised_completely"),
          [r"Group the first two terms and the last two terms.",
           r"\(x^2-y^2=(x+y)(x-y)\) and \(4x+4y=4(x+y)\)."],
          [("M", 1, r"$$x^2-y^2=(x+y)(x-y)$$"),
           ("M", 1, r"$$4x+4y=4(x+y)$$"),
           ("A", 1, r"$$(x+y)(x-y)+4(x+y)=(x+y)(x-y+4)$$")], "(x-y)*(x+y+4)"),
     part("b", r"Hence, without a calculator, find the value of \(57^2-43^2+4\times57+4\times43\).", 2, "5.13",
          num(str(val769)),
          [r"Use part (a) with \(x=57\) and \(y=43\).", r"\((57+43)(57-43+4)\)"],
          [("M", 1, r"$$(57+43)(57-43+4)=100\times18$$"),
           ("A", 1, r"$$1800$$")], "1600"),
     part("c", r"\(x\) and \(y\) are positive whole numbers such that \(x^2-y^2+4x+4y=35\). Find all the possible values of \(x+y\). Give them in increasing order.", 2, "5.13",
          lst(sums769),
          [r"By part (a), \((x+y)(x-y+4)=35\). Both brackets are whole numbers.",
           r"Try each factor pair of 35, and check that \(x\) and \(y\) come out as positive whole numbers."],
          [("M", 1, r"\(x+y\ge2\), so \((x+y,\,x-y+4)=(5,7),(7,5)\) or \((35,1)\), giving \((x,y)=(4,1),(4,3),(16,19)\)."),
           ("A", 1, r"\(x+y=5,\;7,\;35\)")], "[5,7]")],
    ["(x+y)*(x-y+4)", val769, "[5,7,35]"]))

# ------------------------------------------------------------------ n5-l5-771 (d3): three pipes
rates = one((a, b, c) for a, b, c in product([F(n, 120) for n in range(1, 121)], repeat=3)
            if a + b == F(1, 2) and b + c == F(1, 3) and a + c == F(1, 4))
all771, a771 = 1 / sum(rates), 1 / rates[0]
assert (all771, a771) == (F(24, 13), F(24, 5))
REWRITES.append(("n5-l5-771", 3, "Three pipes",
    r"Pipes fill a tank at steady rates. A pipe that fills the tank in \(t\) hours fills \(\frac{1}{t}\) of the tank in one hour.",
    [part("a", r"Pipe \(P\) alone fills the tank in \(p\) hours and pipe \(Q\) alone fills it in \(q\) hours. Write, as a single fraction, the fraction of the tank that \(P\) and \(Q\) together fill in one hour.", 2, "5.16",
          ex("(p+q)/(p*q)", r"\frac{p+q}{pq}", "pq", "any"),
          [r"Add \(\frac{1}{p}\) and \(\frac{1}{q}\).", r"The common denominator is \(pq\)."],
          [("M", 1, r"$$\frac{1}{p}+\frac{1}{q}=\frac{q}{pq}+\frac{p}{pq}$$"),
           ("A", 1, r"$$\frac{p+q}{pq}$$")], "2/(p+q)"),
     part("b", r"Three other pipes, \(A\), \(B\) and \(C\), each fill the tank at their own steady rate. \(A\) and \(B\) together fill the tank in 2 hours, \(B\) and \(C\) together fill it in 3 hours, and \(A\) and \(C\) together fill it in 4 hours. How long, in hours, do all three pipes together take to fill the tank? Give your answer as a fraction.", 3, "5.16",
          frac(fs(all771), r"\frac{24}{13}"),
          [r"Let the pipes fill \(\frac{1}{a}\), \(\frac{1}{b}\) and \(\frac{1}{c}\) of the tank in one hour, and write three equations.",
           r"Add all three equations. Each pipe appears twice."],
          [("M", 1, r"$$\frac{1}{a}+\frac{1}{b}=\frac{1}{2},\quad\frac{1}{b}+\frac{1}{c}=\frac{1}{3},\quad\frac{1}{a}+\frac{1}{c}=\frac{1}{4}$$"),
           ("M", 1, r"Adding: \(2\left(\frac{1}{a}+\frac{1}{b}+\frac{1}{c}\right)=\frac{6+4+3}{12}=\frac{13}{12}\), so together they fill \(\frac{13}{24}\) of the tank in an hour."),
           ("A", 1, r"$$\frac{24}{13}\text{ hours}$$")], "13/24"),
     part("c", r"How long, in hours, does pipe \(A\) alone take to fill the tank? Give your answer as a fraction.", 2, "5.16",
          frac(fs(a771), r"\frac{24}{5}"),
          [r"Take away the rate of \(B\) and \(C\) together from the rate of all three.", r"\(\frac{13}{24}-\frac{1}{3}\)"],
          [("M", 1, r"$$\frac{1}{a}=\frac{13}{24}-\frac{8}{24}=\frac{5}{24}$$"),
           ("A", 1, r"$$\frac{24}{5}\text{ hours}$$")], "5/24")],
    ["(p+q)/(p*q)", fs(all771), fs(a771)]))


if __name__ == "__main__":
    sys.exit(run("n5", REWRITES, TOPICS_OVERRIDE, sys.argv))
