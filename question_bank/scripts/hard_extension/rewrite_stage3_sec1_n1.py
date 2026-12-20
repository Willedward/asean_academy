"""Stage 3: rewrite overrated Sec 1 N1 hard questions (20 December 2026).

Each question keeps its stable key, topic, part outcomes, number of parts and total marks.
Every answer is recomputed below by brute force or exact arithmetic, independently of the
written solutions. ``DIFFICULTY`` holds the honest label where it changes.

    python rewrite_stage3_sec1_n1.py            # write, update metadata, packets, verify
    python rewrite_stage3_sec1_n1.py --verify   # verify only
"""
from __future__ import annotations

import json
import re
import sys
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction as F
from itertools import combinations
from math import gcd, isqrt

from lib import blocks, frac, num, part
from pipeline import META_ROOT, ROOT, SYLLABUS, answer_of, bank_root

from question_bank.authoring import export_reviewer_batch
from question_bank.checking import check_answer
from question_bank.content_lint import lint_question
from question_bank.models import Question
from question_bank.repository import content_hash

NOTE = ("Rewritten on 20 Dec 2026 (stage 3) and relabelled after an independent audit; "
        "needs re-approval before publishing.")


def solve(pred, values):
    found = [v for v in values if pred(v)]
    assert len(found) == 1, found
    return found[0]


def lcm(*xs):
    out = 1
    for x in xs:
        out = out * x // gcd(out, x)
    return out


def factors(n):
    return [d for d in range(1, n + 1) if n % d == 0]


def is_square(n):
    return n >= 0 and isqrt(n) ** 2 == n


def is_cube(n):
    r = round(n ** (1 / 3))
    return any((r + e) ** 3 == n for e in (-1, 0, 1))


def is_prime(n):
    return n > 1 and all(n % d for d in range(2, isqrt(n) + 1))


def rnd(x, step):
    """Round half up to a multiple of ``step`` (Decimal-exact)."""
    x, step = Decimal(str(x)), Decimal(str(step))
    return (x / step).quantize(Decimal(1), rounding=ROUND_HALF_UP) * step


REWRITES = {}
DIFFICULTY = {}

# ------------------------------------------------- 1.2, d4: the LCM is known, the third light is not
values020 = [n for n in range(1, 1000) if lcm(12, 18, n) == 180]
REWRITES["n1-l4-020"] = (
    "A third light",
    "",
    [part(None, r"Three lights flash together at the same moment. The first light flashes every 12 seconds, the second every 18 seconds and the third every \(n\) seconds, where \(n\) is a whole number. All three lights next flash together exactly 180 seconds later. How many possible values of \(n\) are there?", 4, "1.2", num(str(len(values020))),
          [r"Write 12, 18 and 180 as products of primes. What does 180 have that 12 and 18 do not?",
           r"\(n\) must be a factor of 180, and it must supply the missing prime. Count the choices for the other powers."],
          [("M", 1, r"\(12=2^2\times3\), \(18=2\times3^2\), so \(\text{LCM}(12,18)=2^2\times3^2=36\); and \(180=2^2\times3^2\times5\)."),
           ("M", 1, r"\(n\) divides 180 and must contain the factor 5, or the LCM would stay 36."),
           ("M", 1, r"So \(n=2^a\times3^b\times5\) with \(a=0,1,2\) and \(b=0,1,2\)."),
           ("A", 1, r"\(3\times3=9\) values.")], "18")],
    [len(values020)])

# ------------------------------------------------- 1.2, d4: remainders one short of the divisor
eggs = solve(lambda n: n % 4 == 3 and n % 5 == 4 and n % 6 == 5 and n % 7 == 0, range(1, 500))
REWRITES["n1-l4-708"] = (
    "Counting eggs",
    r"A farmer has fewer than 500 eggs. When she counts them in 4s, 3 are left over. In 5s, 4 are left over. In 6s, 5 are left over.",
    [part("a", r"Find the LCM of 4, 5 and 6.", 1, "1.2", num(str(lcm(4, 5, 6))),
          [r"Write each number as a product of primes.",
           r"Take the highest power of each prime."],
          [("A", 1, r"\(2^2\times3\times5=60\)")], "120"),
     part("b", r"When she counts the eggs in 7s, none are left over. How many eggs does she have?", 4, "1.2", num(str(eggs)),
          [r"Each remainder is one less than the number she counts in. What if she had one more egg?",
           r"One more egg would make every count exact. Use part (a), then test for 7."],
          [("M", 1, r"With one more egg each count would be exact, so the number of eggs plus 1 is a common multiple of 4, 5 and 6."),
           ("M", 1, r"So the number of eggs is \(60k-1\): 59, 119, 179, …"),
           ("M", 1, r"59 is not a multiple of 7, but \(119=7\times17\)."),
           ("A", 1, r"119 eggs (the next one that works, \(119+420=539\), is too many).")], "301")],
    [lcm(4, 5, 6), eggs])

# ------------------------------------------------- 1.3, d4: five different integers with a given product
def sums_with_product(target, count=5, size=30):
    pool = [x for x in range(-size, size + 1) if x != 0]
    out = set()
    for c in combinations(pool, count):
        p = 1
        for x in c:
            p *= x
        if p == target:
            out.add(sum(c))
    return out


s12 = sums_with_product(12)
assert len(s12) == 1
s12 = s12.pop()
best24 = max(sums_with_product(-24))
REWRITES["n1-l4-711"] = (
    "Five different integers",
    r"In this question the integers in each list are all different. Some of them may be negative.",
    [part("a", r"Five different integers have a product of 12. Find their sum.", 3, "1.3", num(str(s12)),
          [r"If every integer had size 2 or more, the product would be far too big. How many of them can have size 1?",
           r"Each size can be used at most twice, as \(k\) and \(-k\). Which five sizes multiply to 12?"],
          [("M", 1, r"Only 1 and \(-1\) have size 1, and any other size can appear at most twice (as \(k\) and \(-k\))."),
           ("M", 1, r"The five sizes multiply to 12, so they are 1, 1, 2, 2, 3: the integers are \(1,-1,2,-2\) and \(\pm3\)."),
           ("A", 1, r"\(-1\) and \(-2\) already make the product positive, so the last integer is 3. Sum \(=3\).")], "6"),
     part("b", r"Five different integers have a product of \(-24\). Find the greatest possible value of their sum.", 2, "1.3", num(str(best24)),
          [r"List the ways to write 24 as a product of five sizes, using each size at most twice.",
           r"For each list, choose the signs so that the product is negative and the sum is as large as possible."],
          [("M", 1, r"The sizes are 1, 1, 2, 2, 6 or 1, 1, 2, 3, 4."),
           ("A", 1, r"\(1,-1,2,-2,-6\) has sum \(-6\); \(1,-1,2,3,4\) has product \(-24\) and sum 9. Greatest sum 9.")], "-6")],
    [s12, best24])

# ------------------------------------------------- 1.5, d4: twice as far from A as from B
grid = [F(k, 10) for k in range(-500, 501)]
far = [x for x in grid if abs(x + 4) == 2 * abs(x - 5)]
count713 = len([n for n in range(-200, 201) if abs(n + 4) >= 2 * abs(n - 5)])
REWRITES["n1-l4-713"] = (
    "Twice as far on the number line",
    r"On a number line, \(A\) is at \(-4\) and \(B\) is at 5. A point \(P\) is twice as far from \(A\) as it is from \(B\).",
    [part("a", r"Find the greatest possible number at \(P\).", 3, "1.5", num(str(max(far))),
          [r"There is more than one place where \(P\) could be. Sketch the number line.",
           r"If \(P\) is to the right of \(B\), at \(x\), its distances from \(A\) and \(B\) are \(x+4\) and \(x-5\)."],
          [("M", 1, r"\(P\) is nearer to \(B\), so it is either between \(A\) and \(B\) or to the right of \(B\)."),
           ("M", 1, r"To the right of \(B\): \(x+4=2(x-5)\)."),
           ("A", 1, r"\(x=14\) (the point between \(A\) and \(B\) is 2).")], "2"),
     part("b", r"How many integers \(n\) are there for which the distance from \(n\) to \(A\) is at least twice the distance from \(n\) to \(B\)?", 2, "1.5", num(str(count713)),
          [r"Use the two points you found where the distances are exactly in the ratio \(2:1\).",
           r"Test a point between them, such as 5, and a point outside them."],
          [("M", 1, r"The distances are exactly \(2:1\) at 2 and at 14; between these points \(n\) is relatively closer to \(B\), outside them it is not."),
           ("A", 1, r"The integers 2 to 14: 13 integers.")], "12")],
    [max(far), count713])
assert sorted(far) == [2, 14]

# ------------------------------------------------- 1.1, d4: a sum of primes that is odd or even
q715 = solve(lambda q: is_prime(q) and is_prime(85 - q) and 85 - q < q, range(2, 86))
triples = [(p, q, 50 - p - q) for p in range(2, 50) for q in range(p + 1, 50)
           if 50 - p - q > q and is_prime(p) and is_prime(q) and is_prime(50 - p - q)]
best715 = max(p * q * r for p, q, r in triples)
REWRITES["n1-l4-715"] = (
    "Primes with a given sum",
    r"In this question \(p\), \(q\) and \(r\) are prime numbers.",
    [part("a", r"\(p+q=85\) and \(p<q\). Find \(q\).", 2, "1.1", num(str(q715)),
          [r"Is the sum of two odd numbers odd or even?",
           r"85 is odd, so one of the primes is not odd."],
          [("M", 1, r"Two odd primes have an even sum, so one prime is 2: \(p=2\)."),
           ("A", 1, r"\(q=83\), which is prime.")], "43"),
     part("b", r"\(p<q<r\) and \(p+q+r=50\). Find the greatest possible value of \(p\times q\times r\).", 3, "1.1", num(str(best715)),
          [r"Can all three primes be odd if their sum is 50?",
           r"Once you know \(p\), list the pairs of primes \(q<r\) with the right sum."],
          [("M", 1, r"Three odd primes have an odd sum, so \(p=2\) and \(q+r=48\)."),
           ("M", 1, r"Pairs: \(5+43\), \(7+41\), \(11+37\), \(17+31\), \(19+29\)."),
           ("A", 1, r"With a fixed sum the product is largest when \(q\) and \(r\) are closest: \(2\times19\times29=1102\).")], "551")],
    [q715, best715])

# ------------------------------------------------- 1.6, d4: inequalities with 1/n when n can be negative
ns = [n for n in range(-10, 11) if n]
a719 = max(n for n in ns if n < 0 and F(1, n) > F(-1, 5))
b719 = len([n for n in ns if F(1, n) < F(1, 4)])
c719 = len([n for n in ns if F(-1, 2) < F(1, n) < F(1, 3)])
REWRITES["n1-l4-719"] = (
    "Reciprocals of negative numbers",
    r"\(n\) is an integer with \(-10\le n\le10\) and \(n\ne0\).",
    [part("a", r"Find the greatest negative value of \(n\) for which \(\frac{1}{n}>-\frac{1}{5}\).", 1, "1.6", num(str(a719)),
          [r"Try \(n=-4\), \(-5\) and \(-6\), and compare each \(\frac{1}{n}\) with \(-0.2\).",
           r"For negative \(n\), \(\frac{1}{n}\) gets closer to 0 as \(n\) gets further from 0."],
          [("A", 1, r"\(-\frac{1}{4}<-\frac{1}{5}\) and \(-\frac{1}{5}\) is not greater than itself, but \(-\frac{1}{6}>-\frac{1}{5}\): \(n=-6\).")], "-4"),
     part("b", r"How many values of \(n\) satisfy \(\frac{1}{n}<\frac{1}{4}\)?", 2, "1.6", num(str(b719)),
          [r"Deal with positive and negative values of \(n\) separately.",
           r"Is \(\frac{1}{n}<\frac{1}{4}\) true when \(n\) is negative?"],
          [("M", 1, r"Every negative \(n\) works, because \(\frac{1}{n}\) is then negative: 10 values."),
           ("A", 1, r"Positive \(n\) must be more than 4: 5 to 10, 6 values. Total 16.")], "6"),
     part("c", r"How many values of \(n\) satisfy \(-\frac{1}{2}<\frac{1}{n}<\frac{1}{3}\)?", 2, "1.6", num(str(c719)),
          [r"For positive \(n\), one of the two conditions is true automatically. Which one?",
           r"Do the same for negative \(n\)."],
          [("M", 1, r"Positive \(n\): only \(\frac{1}{n}<\frac{1}{3}\) matters, so \(n=4\) to 10: 7 values."),
           ("A", 1, r"Negative \(n\): only \(\frac{1}{n}>-\frac{1}{2}\) matters, so \(n=-3\) to \(-10\): 8 values. Total 15.")], "7")],
    [a719, b719, c719])

# ------------------------------------------------- 1.6, d4: the fraction with the smallest denominator in a gap
lo, hi = F(5, 8), F(2, 3)
den = min(d for d in range(1, 100) if any(lo < F(k, d) < hi for k in range(d + 1)))
inside = solve(lambda f: lo < f < hi, [F(k, den) for k in range(den + 1)])
x720 = solve(lambda x: lo < F(9, x) < hi, range(1, 100))
REWRITES["n1-l4-720"] = (
    "A narrow gap between two fractions",
    r"This question is about numbers that lie strictly between \(\frac{5}{8}\) and \(\frac{2}{3}\).",
    [part("a", r"Find the fraction with the smallest possible denominator that lies strictly between \(\frac{5}{8}\) and \(\frac{2}{3}\).", 3, "1.6",
          frac(f"{inside.numerator}/{inside.denominator}", r"\frac{%d}{%d}" % (inside.numerator, inside.denominator)),
          [r"Write both fractions as decimals and try denominators 2, 3, 4, … in turn.",
           r"For a denominator \(d\) you need a whole number strictly between \(0.625d\) and \(0.666\ldots d\)."],
          [("M", 1, r"For denominator \(d\) we need a whole number \(k\) with \(0.625d<k<0.666\ldots d\)."),
           ("M", 1, r"\(d=2\) to 10 give none (for example \(d=8\): between 5 and 5.33; \(d=9\): between 5.625 and 6)."),
           ("A", 1, r"\(d=11\): between 6.875 and 7.33, so \(k=7\). The fraction is \(\frac{7}{11}\).")], "11/18"),
     part("b", r"\(x\) is a whole number and \(\frac{5}{8}<\frac{9}{x}<\frac{2}{3}\). Find \(x\).", 2, "1.6", num(str(x720)),
          [r"Write both fractions with numerator 9.",
           r"With the same numerator, a larger denominator means a smaller fraction."],
          [("M", 1, r"\(\frac{5}{8}=\frac{9}{14.4}\) and \(\frac{2}{3}=\frac{9}{13.5}\), so \(13.5<x<14.4\)."),
           ("A", 1, r"\(x=14\)")], "13")],
    [f"{inside.numerator}/{inside.denominator}", x720])
assert den == 11

# ------------------------------------------------- 1.7, d4: rounding in two steps
twice = [n for n in range(0, 2000) if rnd(rnd(n, 10), 100) == 500 and rnd(n, 100) == 400]
three_dp = [Decimal(k) / 1000 for k in range(2000, 3000)
            if rnd(rnd(Decimal(k) / 1000, "0.01"), "0.1") == Decimal("2.5")
            and rnd(Decimal(k) / 1000, "0.1") == Decimal("2.4")]
big722 = max(n for n in range(1000, 10000) if rnd(n, 100) == 3500 and rnd(n, 10) == 3460)
REWRITES["n1-l4-722"] = (
    "Rounding twice",
    r"Rounding a number in two steps can give a different answer from rounding it once. In this question, a digit 5 is always rounded up.",
    [part("a", r"A whole number is rounded to the nearest 10, and that answer is then rounded to the nearest 100. The result is 500. When the same number is rounded straight to the nearest 100, the result is 400. How many such whole numbers are there?", 2, "1.7", num(str(len(twice))),
          [r"Rounded straight to the nearest 100 it is 400. What range does that give?",
           r"Which multiple of 10 rounds up to 500 while the number itself is below 450?"],
          [("M", 1, r"Straight rounding: the number is from 350 to 449. Two-step rounding: the nearest 10 must be 450, so the number is from 445 to 454."),
           ("A", 1, r"Both hold for 445 to 449: 5 numbers.")], "50"),
     part("b", r"A number with 3 decimal places is rounded to 2 decimal places, and that answer is then rounded to 1 decimal place, giving 2.5. Rounded straight to 1 decimal place, the number gives 2.4. Find the smallest such number.", 2, "1.7", num(str(min(three_dp))),
          [r"What must the number be after rounding to 2 decimal places?",
           r"It must round up to 2.5, but the number itself is less than 2.45."],
          [("M", 1, r"After rounding to 2 decimal places it must be 2.45."),
           ("A", 1, r"The smallest number with 3 decimal places that rounds to 2.45 is 2.445.")], "2.45"),
     part("c", r"A whole number is 3500 when rounded to 2 significant figures and 3460 when rounded to 3 significant figures. Find the largest possible value of the number.", 1, "1.7", num(str(big722)),
          [r"Write down the range for each rounding.",
           r"The number must be in both ranges."],
          [("A", 1, r"3 s.f.: 3455 to 3464; 2 s.f.: 3450 to 3549. Largest: 3464.")], "3549")],
    [len(twice), str(min(three_dp)), big722])
assert min(three_dp) == Decimal("2.445") and len(twice) == 5

# ------------------------------------------------- 1.2, d5: half a square and a third of a cube
n008 = min(n for n in range(6, 100000, 6) if is_square(n // 2) and is_cube(n // 3))
REWRITES["n1-l5-008"] = (
    "Half a square, a third of a cube",
    "",
    [part(None, r"\(n\) is the smallest positive whole number for which \(\frac{n}{2}\) is a perfect square and \(\frac{n}{3}\) is a perfect cube. Find \(n\).", 5, "1.2", num(str(n008)),
          [r"Write \(n=2^a\times3^b\). What must be true of \(a\) and \(b\) for \(\frac{n}{2}\) to be a perfect square?",
           r"Write the conditions on \(a\) separately from those on \(b\), then find the smallest of each."],
          [("M", 1, r"Any prime other than 2 and 3 would only make \(n\) larger, so \(n=2^a\times3^b\)."),
           ("M", 1, r"\(\frac{n}{2}=2^{a-1}\times3^b\) is a square: \(a-1\) and \(b\) are even."),
           ("M", 1, r"\(\frac{n}{3}=2^a\times3^{b-1}\) is a cube: \(a\) and \(b-1\) are multiples of 3."),
           ("M", 1, r"\(a\) is odd and a multiple of 3, so \(a=3\); \(b\) is even and one more than a multiple of 3, so \(b=4\)."),
           ("A", 1, r"\(n=2^3\times3^4=648\) (check: \(324=18^2\), \(216=6^3\)).")], "72")],
    [n008])

# ------------------------------------------------- 1.3, d4: a list that repeats
def seq(a, b, count):
    out = [a, b]
    while len(out) < count:
        out.append(out[-1] - out[-2])
    return out


s704 = seq(4, -1, 100)
first704 = solve(lambda a: any(seq(a, b, 50)[49] == 3 and seq(a, b, 3)[2] == 7 for b in range(-50, 51)), range(-50, 51))
REWRITES["n1-l5-704"] = (
    "A list that repeats",
    r"A list of integers starts with 4 and \(-1\). Each term after that is the term before it minus the term before that. For example, the third term is \(-1-4=-5\).",
    [part("a", r"Find the sixth term.", 1, "1.3", num(str(s704[5])),
          [r"Work out the terms one at a time, taking care with the signs.",
           r"The fourth term is \(-5-(-1)\)."],
          [("A", 1, r"The terms are \(4,\,-1,\,-5,\,-4,\,1,\,5\). The sixth term is 5.")], "1"),
     part("b", r"Find the 100th term.", 2, "1.3", num(str(s704[99])),
          [r"Work out a few more terms after the sixth. What do you notice?",
           r"Find where the 100th term falls in the part that repeats."],
          [("M", 1, r"The 7th and 8th terms are 4 and \(-1\) again, so the list repeats every 6 terms."),
           ("A", 1, r"\(100=6\times16+4\), so the 100th term is the 4th term: \(-4\).")], "4"),
     part("c", r"Find the sum of the first 100 terms.", 2, "1.3", num(str(sum(s704))),
          [r"Add the six terms that repeat.",
           r"Only the terms after the last complete block of six matter."],
          [("M", 1, r"Each block of six adds to \(4-1-5-4+1+5=0\), so the first 96 terms add to 0."),
           ("A", 1, r"Terms 97 to 100: \(4+(-1)+(-5)+(-4)=-6\).")], "0"),
     part("d", r"How many of the first 100 terms are negative?", 1, "1.3", num(str(len([t for t in s704 if t < 0]))),
          [r"Count the negative terms in one block of six.",
           r"Then deal with terms 97 to 100."],
          [("A", 1, r"3 in each block: \(16\times3=48\), plus \(-1\), \(-5\), \(-4\) in terms 97 to 100: 51.")], "50"),
     part("e", r"Another list follows the same rule. Its 3rd term is 7 and its 50th term is 3. Find its first term.", 1, "1.3", num(str(first704)),
          [r"Does a list with any two starting numbers repeat in the same way?",
           r"Which early term is equal to the 50th term?"],
          [("A", 1, r"Any such list repeats every 6 terms, so the 50th term equals the 2nd: 3. Then \(7=3-(\text{first term})\), so the first term is \(-4\).")], "4")],
    [s704[5], s704[99], sum(s704), len([t for t in s704 if t < 0]), first704])

# ------------------------------------------------- 1.1/1.2, d5: squares, cubes and sixth powers from 1440
# (Part (d) used to need the number-of-factors formula, which is outside the Sec 1 syllabus.)
sq707 = max(d for d in factors(1440) if is_square(d))
k707 = min(k for k in range(1, 10000) if is_square(1440 * k))
n707 = min(n for n in range(1, 1000000) if is_square(1440 * n) and is_cube(1440 * n))
root707 = isqrt(1440 * n707)
REWRITES["n1-l5-707"] = (
    "Squares and cubes from 1440",
    r"This question is about the number 1440.",
    [part("a", r"Write 1440 as a product of its prime factors, in index notation.", 2, "1.1",
          {"type": "algebraic_expression", "comparison_mode": "prime_factorisation", "canonical_expression": "1440",
           "canonical_latex": r"2^5 \times 3^2 \times 5", "variables": [], "domain_constraints": [], "accepted_equivalents": [],
           "checker_config": {"require_prime_bases": True, "allow_factor_reordering": True}},
          [r"Divide by 2 as many times as you can, then by 3, and so on.",
           r"\(1440=144\times10\)."],
          [("M", 1, r"\(1440=144\times10=2^4\times3^2\times2\times5\)."),
           ("A", 1, r"$$1440=2^5\times3^2\times5$$")], "2^4*3^2*10"),
     part("b", r"Find the largest perfect square that is a factor of 1440.", 2, "1.2", num(str(sq707)),
          [r"In a perfect square, every power in the prime factorisation is even.",
           r"Use the largest even power of each prime that 1440 allows."],
          [("M", 1, r"Even powers no bigger than those in \(2^5\times3^2\times5\): \(2^4\), \(3^2\) and \(5^0\)."),
           ("A", 1, r"\(2^4\times3^2=144\)")], "36"),
     part("c", r"Find the smallest whole number \(k\) for which \(1440k\) is a perfect square.", 1, "1.2", num(str(k707)),
          [r"Which powers in \(2^5\times3^2\times5\) are odd?",
           r"Multiply by one more of each prime with an odd power."],
          [("A", 1, r"The powers of 2 and 5 are odd, so \(k=2\times5=10\).")], "2"),
     part("d", r"\(n\) is the smallest whole number for which \(1440n\) is both a perfect square and a perfect cube. Find the square root of \(1440n\).", 3, "1.2", num(str(root707)),
          [r"For a number to be both a square and a cube, what must be true of every power in its prime factorisation?",
           r"Each power must be a multiple of both 2 and 3."],
          [("M", 1, r"Every power must be a multiple of 2 and of 3, so a multiple of 6."),
           ("M", 1, r"Raise each power of \(2^5\times3^2\times5\) to 6: \(1440n=2^6\times3^6\times5^6\) (so \(n=2\times3^4\times5^5\))."),
           ("A", 1, r"Square root \(=2^3\times3^3\times5^3=30^3=27000\).")], "30")],
    ["2^5*3^2*5", sq707, k707, root707])
assert (sq707, k707, root707) == (144, 10, 27000)

# ------------------------------------------------- 1.2, d5: three numbers with equal remainders
ds = [d for d in range(2, 600) if 398 % d == 437 % d == 554 % d]
n710 = solve(lambda n: all(n % d == 398 % d for d in ds), range(1001, 1050))
REWRITES["n1-l5-710"] = (
    "Equal remainders",
    r"When each of the numbers 398, 437 and 554 is divided by the same whole number \(d\), where \(d>1\), the three remainders are equal.",
    [part("a", r"Find the largest possible value of \(d\).", 2, "1.2", num(str(max(ds))),
          [r"If two numbers leave the same remainder when divided by \(d\), what can you say about their difference?",
           r"Find the HCF of the differences using prime factors."],
          [("M", 1, r"\(d\) divides each difference: \(437-398=39\) and \(554-437=117\)."),
           ("A", 1, r"\(\text{HCF}(39,117)=39\), and \(d=39\) works (each remainder is 8).")], "13"),
     part("b", r"Find the sum of all the possible values of \(d\).", 3, "1.2", num(str(sum(ds))),
          [r"Any common factor of the differences, other than 1, works.",
           r"List the factors of 39."],
          [("M", 1, r"\(d\) must be a factor of 39 that is greater than 1."),
           ("M", 1, r"These are 3, 13 and 39; each divides both differences, so each works."),
           ("A", 1, r"\(3+13+39=55\)")], "56"),
     part("c", r"A whole number \(N\) is between 1000 and 1050. For every possible value of \(d\), \(N\) leaves the same remainder as 398 when divided by \(d\). Find \(N\).", 3, "1.2", num(str(n710)),
          [r"\(N\) and 398 leave the same remainder, so what is true of \(N-398\)?",
           r"\(N-398\) is a multiple of every possible \(d\). What is their LCM?"],
          [("M", 1, r"\(N-398\) is divisible by 3, by 13 and by 39."),
           ("M", 1, r"Their LCM is 39, so \(N=398+39k\): \(398+39\times15=983\), \(398+39\times16=1022\)."),
           ("A", 1, r"\(N=1022\)")], "1061")],
    [max(ds), sum(ds), n710])
assert ds == [3, 13, 39]

# ------------------------------------------------- 1.7, d5: a rectangle known only by its roundings
rects = [(L, W) for L in range(1, 100) for W in range(1, 100)
         if rnd(L, 10) == 40 and rnd(W, 10) == 30 and rnd(L * W, 100) == 1000]
least_area = min(L * W for L in range(1, 100) for W in range(1, 100) if rnd(L, 10) == 40 and rnd(W, 10) == 30)
REWRITES["n1-l5-714"] = (
    "A rectangle from its roundings",
    r"A rectangle has sides that are whole numbers of centimetres. Its length, rounded to the nearest 10 cm, is 40 cm. Its width, rounded to the nearest 10 cm, is 30 cm. Its area, rounded to the nearest 100 cm², is 1000 cm². A digit 5 is always rounded up.",
    [part("a", r"Ignoring the fact about the area, find the smallest area the rectangle could have.", 1, "1.7", num(str(least_area), u="cm²"),
          [r"What is the smallest whole-number length that rounds to 40?",
           r"Do the same for the width."],
          [("A", 1, r"\(35\times25=875\) cm²")], "1200"),
     part("b", r"Find the greatest possible length of the rectangle.", 3, "1.7", num(str(max(L for L, W in rects)), u="cm"),
          [r"Write down the possible lengths, widths and areas. Take care with an area of exactly 1050 cm².",
           r"A long rectangle needs the shortest possible width to keep its area small enough."],
          [("M", 1, r"Length 35 to 44 cm, width 25 to 34 cm, area 950 to 1049 cm²."),
           ("M", 1, r"Use the smallest width, 25 cm: the length must satisfy \(25L\le1049\)."),
           ("A", 1, r"\(42\times25=1050\) rounds to 1100, but \(41\times25=1025\): greatest length 41 cm.")], "44"),
     part("c", r"Find the greatest possible perimeter of the rectangle.", 3, "1.7", num(str(max(2 * (L + W) for L, W in rects)), u="cm"),
          [r"For each possible length, how wide can the rectangle be?",
           r"Make a short table of each length, its largest width, and their sum."],
          [("M", 1, r"For each length take the largest width keeping the area at most 1049 cm²."),
           ("M", 1, r"\(41\times25\) (sum 66), \(40\times26\) (66), \(39\times26\) (65), \(38\times27\) (65), \(37\times28\) (65), \(36\times29\) (65), \(35\times29\) (64)."),
           ("A", 1, r"Greatest perimeter \(2\times66=132\) cm.")], "156")],
    [least_area, max(L for L, W in rects), max(2 * (L + W) for L, W in rects)])

# ------------------------------------------------- 1.1, d5: lockers (kept; part (c) now asks for prime squares)
state = [False] * 101
changes = [0] * 101
for s in range(1, 101):
    for k in range(s, 101, s):
        state[k] = not state[k]
        changes[k] += 1
REWRITES["n1-l5-716"] = (
    "Lockers in a corridor",
    r"A corridor has 100 closed lockers, numbered 1 to 100. Student 1 opens every locker. Student 2 changes every 2nd locker (closing it if it is open, opening it if it is closed). Student 3 changes every 3rd locker, and so on, until student 100 changes locker 100.",
    [part("a", r"How many times is locker 36 changed?", 2, "1.1", num(str(changes[36])),
          [r"Which students change locker 36?",
           r"Student \(k\) changes locker 36 exactly when \(k\) is a factor of 36."],
          [("M", 1, r"Locker 36 is changed by each student whose number is a factor of 36."),
           ("A", 1, r"1, 2, 3, 4, 6, 9, 12, 18, 36: 9 times.")], "6"),
     part("b", r"After all 100 students have passed, how many lockers are open?", 3, "1.1", num(str(sum(state[1:]))),
          [r"A locker ends open when it has been changed an odd number of times.",
           r"Factors come in pairs \(k\) and \(\frac{n}{k}\). When can the number of factors be odd?"],
          [("M", 1, r"A locker ends open when it has an odd number of factors."),
           ("M", 1, r"Factors pair up as \(k\) and \(\frac{n}{k}\); the count is odd only if one pair is a repeat, \(k=\frac{n}{k}\), so \(n\) is a perfect square."),
           ("A", 1, r"1, 4, 9, …, 100: 10 lockers.")], "50"),
     part("c", r"How many lockers are changed exactly 3 times?", 2, "1.1", num(str(changes.count(3))),
          [r"From part (b), a number with an odd number of factors is a perfect square.",
           r"If \(n=m^2\) has exactly three factors 1, \(m\) and \(n\), what must \(m\) be?"],
          [("M", 1, r"Exactly 3 factors means 1, \(m\) and \(m^2\) only, so \(m\) is prime."),
           ("A", 1, r"\(2^2,3^2,5^2,7^2\): 4 lockers.")], "10")],
    [changes[36], sum(state[1:]), changes.count(3)])

# ------------------------------------------------- 1.3, d4: a machine that doubles the distance from 1
machine = lambda x: -2 * x + 3


def run_machine(v, times):
    for _ in range(times):
        v = machine(v)
    return v


out718 = run_machine(F(4), 10)
in718 = solve(lambda v: run_machine(v, 5) == 49, [F(k, 2) for k in range(-40, 41)])
REWRITES["n1-l5-718"] = (
    "Multiply by minus two, add three",
    r"A number machine multiplies its input by \(-2\) and then adds 3. Its output can be put back in as the next input.",
    [part("a", r"Find the input that gives an output equal to itself.", 2, "1.3", num(str(solve(lambda v: machine(v) == v, [F(k, 2) for k in range(-40, 41)]))),
          [r"Call the input \(x\). The output is \(-2x+3\).",
           r"Solve \(-2x+3=x\)."],
          [("M", 1, r"$$-2x+3=x$$"),
           ("A", 1, r"$$x=1$$")], "-3"),
     part("b", r"The number 4 is put in, and the machine is used 10 times in a row. Find the final output.", 3, "1.3", num(str(out718)),
          [r"Work out the first few outputs, and subtract 1 (your answer to part (a)) from each.",
           r"Each time, the gap from 1 is multiplied by the same number."],
          [("M", 1, r"Output \(-1=-2x+2=-2\times(\text{input}-1)\): the gap from 1 is multiplied by \(-2\) each time."),
           ("M", 1, r"4 is 3 above 1; after 10 uses the gap is \(3\times(-2)^{10}=3\times1024=3072\)."),
           ("A", 1, r"Final output \(=1+3072=3073\).")], "3072"),
     part("c", r"A different number is put in, and the machine is used 5 times in a row. The final output is 49. Find the number that was put in.", 2, "1.3", num(str(float(in718))),
          [r"Use the gap from 1 again.",
           r"After 5 uses the gap has been multiplied by \((-2)^5\)."],
          [("M", 1, r"\(49-1=48=(-2)^5\times(x-1)=-32(x-1)\)."),
           ("A", 1, r"\(x-1=-1.5\), so \(x=-0.5\).")], "2.5")],
    [1, out718, in718])
DIFFICULTY["n1-l5-718"] = 3
DIFFICULTY["n1-l5-707"] = 4

# ------------------------------------------------- 1.6, d4: a negative product and a sum above 1
pairs721 = [(x, y) for x in range(-4, 5) for y in range(-4, 5) if x * y < 0 and x + y > 1]
REWRITES["n1-l5-721"] = (
    "A negative product, a positive sum",
    r"\(x\) and \(y\) are integers with \(-4\le x\le4\) and \(-4\le y\le4\). Their product is negative, \(xy<0\), and their sum is greater than 1, \(x+y>1\).",
    [part("a", r"Find the greatest possible value of \(x-y\).", 2, "1.6", num(str(max(x - y for x, y in pairs721))),
          [r"What does \(xy<0\) tell you about the signs of \(x\) and \(y\)?",
           r"How negative can the negative number be, if the sum must be at least 2?"],
          [("M", 1, r"One number is positive and the other negative; for \(x-y\) to be large, \(x>0>y\)."),
           ("A", 1, r"\(x+y\ge2\) and \(x\le4\) give \(y\ge-2\): \(x-y=4-(-2)=6\).")], "8"),
     part("b", r"Find the least possible value of \(xy\).", 2, "1.6", num(str(min(x * y for x, y in pairs721))),
          [r"The sum condition limits the size of the negative number.",
           r"The negative number is at least \(2-4\)."],
          [("M", 1, r"The negative number is at least \(2-4=-2\), and the positive one is at most 4."),
           ("A", 1, r"Least product \(4\times(-2)=-8\).")], "-16"),
     part("c", r"How many pairs \((x,\,y)\) satisfy all the conditions?", 3, "1.6", num(str(len(pairs721))),
          [r"Take \(x\) positive first and list the possible negative \(y\) for each \(x\).",
           r"The conditions treat \(x\) and \(y\) in the same way."],
          [("M", 1, r"\(x=3\): \(y=-1\). \(x=4\): \(y=-1\) or \(-2\). (\(x=1\) or 2 is too small.)"),
           ("M", 1, r"That is 3 pairs with \(x\) positive."),
           ("A", 1, r"Swapping \(x\) and \(y\) gives 3 more: 6 pairs.")], "3")],
    [max(x - y for x, y in pairs721), min(x * y for x, y in pairs721), len(pairs721)])
DIFFICULTY["n1-l5-721"] = 3

# Honest labels after the independent audit (20 Dec 2026), applied with relabel_difficulty.py.
DIFFICULTY.update({k: 4 for k in ("n1-l5-008", "n1-l5-710", "n1-l5-714", "n1-l5-716")})
DIFFICULTY.update({k: 3 for k in ("n1-l4-708", "n1-l4-719", "n1-l4-720", "n1-l5-718", "n1-l5-721")})


# ================================================= mechanics (pattern of rewrite_sec1.py)
def rewrite(level, key, title, stem, parts, difficulty):
    topic = key.split("-")[0]
    path = bank_root(level, topic) / "questions" / f"{key}.json"
    q = json.loads(path.read_text())
    parts = [dict(p) for p in parts]
    for i, p in enumerate(parts, 1):
        p["position"] = i
    wrong = {p["label"]: p.pop("_wrong") for p in parts}
    assert [p["primary_outcome"] for p in parts] == [p["primary_outcome"] for p in q["parts"]], key
    assert [p["marks"] for p in parts] == [p["marks"] for p in q["parts"]], key
    assert [p["label"] for p in parts] == [p["label"] for p in q["parts"]], key
    total = sum(p["marks"] for p in parts)
    assert total == q["total_marks"], (key, total, q["total_marks"])
    old = q["difficulty"]
    q.update(title=title, stem=blocks(stem) if stem else [], parts=parts, status="draft", assets=[],
             total_marks=total, difficulty=difficulty.get(key, old))
    q["provenance"].update(reviewed_at=None, reviewed_by=None, review_notes=NOTE)
    return path, q, wrong, old


def move_count(counts, old, new):
    counts[str(old)] -= 1
    counts[str(new)] = counts.get(str(new), 0) + 1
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


def batch_of(level, key):
    topic = key.split("-")[0]
    for path in sorted((bank_root(level, topic) / "batches").glob("*.json")):
        if key in json.loads(path.read_text())["question_keys"]:
            return path
    raise KeyError(key)


def repin(hashes):
    """Point any mock paper pin at the rewritten content (none of these keys is pinned today)."""
    for path in sorted((ROOT / "backend_resources/courses/g3_math/mocks").glob("sec3-entry-*.json")):
        text = original = path.read_text()
        for key, digest in hashes.items():
            pattern = re.compile(r'("key": "%s",\s*"revision": \d+,\s*"sha256": ")[0-9a-f]{64}"' % re.escape(key))
            text = pattern.sub(lambda m: m.group(1) + digest + '"', text)
        if text != original:
            path.write_text(text)
            print("repinned", path.name)


def run(rewrites, difficulty, level="secondary_1", verify_only=False):
    bad, done = 0, []
    for key, (title, stem, parts, check) in rewrites.items():
        raw = [dict(p) for p in parts]
        path, q, wrong, old = rewrite(level, key, title, stem, parts, difficulty)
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
        batch = batch_of(level, q["stable_key"])
        if q["difficulty"] != old:
            relabel(batch, q, old)
            print("relabelled", q["stable_key"], old, "->", q["difficulty"])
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
    sys.exit(run(REWRITES, DIFFICULTY, verify_only="--verify" in sys.argv))
