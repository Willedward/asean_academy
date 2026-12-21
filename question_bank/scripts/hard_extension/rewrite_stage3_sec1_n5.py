"""Stage 3 round 4: rewrite overrated Sec 1 N5 (algebraic expressions) hard questions (21 December 2026).

Each question keeps its stable key, topic, part outcomes, number of parts and total marks.
Every answer is recomputed below by brute force or exact arithmetic, independently of the
written solutions, and each search also checks that no other value fits the wording. The
write, metadata, packet and repin steps are shared with rewrite_stage3_sec1_n1.py.

    python rewrite_stage3_sec1_n5.py            # write, update metadata, packets, verify
    python rewrite_stage3_sec1_n5.py --verify   # verify only
"""
from __future__ import annotations

import sys
from fractions import Fraction as F
from itertools import permutations
from math import gcd

import rewrite_stage3_sec1_n1 as base
from lib import alg, frac, num, part
from rewrite_stage3_sec1_n1 import run, solve

base.NOTE = ("Rewritten on 21 Dec 2026 (stage 3, round 4) to be a genuine hard question; "
             "needs re-approval before publishing.")

REWRITES = {}
# Honest labels: one key idea each is d4; two linked ideas or a real search is d5.
DIFFICULTY = {  # honest labels from the independent audit, 21 Dec 2026
    "n5-l4-019": 3,
    "n5-l4-020": 3,
    "n5-l4-021": 3,
    "n5-l4-707": 4,
    "n5-l4-708": 4,
    "n5-l4-709": 4,
    "n5-l4-711": 4,
    "n5-l4-716": 4,
    "n5-l4-718": 3,
    "n5-l4-719": 4,
    "n5-l4-720": 3,
    "n5-l4-721": 4,
    "n5-l5-008": 4,
    "n5-l5-712": 4,
    "n5-l5-713": 4,
    "n5-l5-714": 4,
    "n5-l5-715": 4,
    "n5-l5-717": 3,
    "n5-l5-722": 4,
}


def ex(e, latex, *variables, form="any"):
    return alg("symbolic_equivalence", e, latex, variables=variables, config={"form": form})


def md(text):
    """Split 'words $$display$$ words' into the list form blocks() turns into separate blocks."""
    out = []
    for i, piece in enumerate(text.split("$$")):
        if i % 2:
            out.append("$$" + piece + "$$")
        elif piece.strip():
            out.append(piece)
    return out


def digits(n):
    return [int(c) for c in str(n)]


# ------------------------------------------------- 5.3, d4: Pick's formula, boundary dots on the slope
def inside_dots(w, h):
    return sum(1 for x in range(1, w) for y in range(1, h) if h * x + w * y < w * h)


def boundary_dots(w, h):
    return sum(1 for x in range(0, w + 1) for y in range(0, h + 1)
               if x == 0 or y == 0 or h * x + w * y == w * h)


B019 = boundary_dots(12, 8)
I019 = solve(lambda i: F(12 * 8, 2) == i + F(B019, 2) - 1, range(0, 200))
assert I019 == inside_dots(12, 8) == 37 and B019 == 24
REWRITES["n5-l4-019"] = (
    "Dots inside a triangle",
    "",
    [part(None, md(r"On a grid of dots 1 cm apart, a triangle is drawn with its corners at the dots \((0,\,0)\), \((12,\,0)\) and \((0,\,8)\). For any shape like this, with straight sides and its corners on dots, Pick's formula says $$A=I+\frac{B}{2}-1,$$ where \(A\) is the area in cm², \(B\) is the number of dots on the edges of the shape (corners included) and \(I\) is the number of dots inside it. Use the formula to find \(I\) for this triangle."), 4, "5.3", num(str(I019)),
          [r"\(A\) is easy to find. The hard part is \(B\): which dots lie exactly on the sloping side?",
           r"Along the sloping side, \(x\) goes up by 12 while \(y\) goes down by 8. What are the smallest whole-number steps that keep you on the line?"],
          [("M", 1, r"\(A=\frac{1}{2}\times12\times8=48\)."),
           ("M", 1, r"The sloping side moves in steps of 3 across and 2 down (\(12:8=3:2\)), so it passes through 5 dots including its two ends."),
           ("M", 1, r"\(B=13+8+3=24\): 13 dots along the bottom, 8 more up the left side and 3 more between the ends of the slope."),
           ("A", 1, r"\(48=I+12-1\), so \(I=37\).")], "39")],
    [I019])

# ------------------------------------------------- 5.4, d4: the last share is a hidden inequality
def pens_ok(n, s):
    last = n - 5 * (s - 1)
    return n == 3 * s + 8 and 1 <= last < 3


pens = [n for n in range(1, 2000) for s in range(1, 700) if pens_ok(n, s)]
assert pens == [26]
REWRITES["n5-l4-020"] = (
    "Sharing out pens",
    "",
    [part(None, r"A teacher has some pens to share among the students in her class. If she gives every student 3 pens, she has 8 pens left over. If instead she tries to give every student 5 pens, she can give 5 pens to every student except the last one, and the last student gets at least 1 pen but fewer than 3 pens. How many pens does she have?", 5, "5.4", num(str(pens[0])),
          [r"Let the class have \(s\) students. Write the number of pens in terms of \(s\) from the first sentence.",
           r"The second way gives \(5(s-1)\) pens to the others. The pens left for the last student are between 1 and 2. Write this as two inequalities in \(s\)."],
          [("M", 1, r"With \(s\) students there are \(3s+8\) pens."),
           ("M", 1, r"The last student gets \((3s+8)-5(s-1)=13-2s\) pens."),
           ("M", 1, r"\(1\le13-2s\le2\), so \(11\le2s\le12\)."),
           ("M", 1, r"\(s\) is a whole number, so \(2s=12\) and \(s=6\)."),
           ("A", 1, r"\(3\times6+8=26\) pens (check: five students get 25, the last gets 1).")], "31")],
    [pens[0]])

# ------------------------------------------------- 5.5, d4: numbers in both sequences
P021 = {7 * n - 3 for n in range(1, 2000)}
Q021 = {5 * n + 1 for n in range(1, 3000)}
common021 = sorted(P021 & Q021)
assert common021[:3] == [11, 46, 81]
REWRITES["n5-l4-021"] = (
    "Numbers in both sequences",
    "",
    [part(None, r"Sequence \(P\) is 4, 11, 18, 25, … and sequence \(Q\) is 6, 11, 16, 21, … Both sequences go on in the same way for ever. The numbers that appear in both sequences, written in increasing order, form a new sequence. Find the 20th number of the new sequence.", 5, "5.5", num(str(common021[19])),
          [r"Find the first number that is in both sequences. Then ask: how far must you go to reach the next one?",
           r"From one common number, \(P\) moves in steps of 7 and \(Q\) in steps of 5. When do both land on the same number again?"],
          [("M", 1, r"\(P\): \(7n-3\). \(Q\): \(5n+1\)."),
           ("M", 1, r"The first number in both is 11."),
           ("M", 1, r"From a common number, the next common number is the smallest step that is a multiple of both 7 and 5, which is 35."),
           ("M", 1, r"So the new sequence is \(11,46,81,\ldots\), with \(n\)th term \(35n-24\)."),
           ("A", 1, r"20th number \(=35\times20-24=676\)")], "711")],
    [common021[19]])

# ------------------------------------------------- 5.1, d4: two facts, three unknowns, positive counts
jar = [(x, t, f) for x in range(1, 21) for t in range(1, 21) for f in range(1, 21)
       if x + t + f == 20 and 10 * x + 20 * t + 50 * f == 500]
assert all(x == 3 * f - 10 for x, t, f in jar)
fs707 = sorted(f for _, _, f in jar)
c707 = [x for x, t, f in jar if x > t and 10 * x < 20 * t]
assert fs707 == [4, 5, 6, 7] and c707 == [8]
REWRITES["n5-l4-707"] = (
    "Coins in a jar",
    r"A jar holds only 10-cent, 20-cent and 50-cent coins. There are 20 coins altogether, with a total value of $5.00, and there is at least one coin of each kind. Let the jar hold \(f\) fifty-cent coins.",
    [part("a", r"Find an expression, in terms of \(f\) only, for the number of 10-cent coins.", 2, "5.1", ex("3*f-10", "3f-10", "f"),
          [r"Use letters for the numbers of 10-cent and 20-cent coins too, and write the two facts as equations.",
           r"Write the value fact in 10-cent units. Subtracting the count equation gets rid of one letter."],
          [("M", 1, r"With \(x\) ten-cent and \(t\) twenty-cent coins: \(x+t+f=20\) and \(x+2t+5f=50\). Subtracting: \(t+4f=30\), so \(t=30-4f\)."),
           ("A", 1, r"\(x=20-t-f=20-(30-4f)-f=3f-10\)")], "30-4*f"),
     part("b", r"How many different values can \(f\) have?", 2, "5.1", num(str(len(fs707))),
          [r"Both other counts must be at least 1.",
           r"Use \(3f-10\ge1\) and \(30-4f\ge1\)."],
          [("M", 1, r"\(3f-10\ge1\) gives \(f\ge4\); \(30-4f\ge1\) gives \(f\le7\)."),
           ("A", 1, r"\(f=4,5,6,7\): 4 values.")], "7"),
     part("c", r"The jar has more 10-cent coins than 20-cent coins, but the 10-cent coins are worth less than the 20-cent coins. How many 10-cent coins are there?", 1, "5.1", num(str(c707[0])),
          [r"List the four possible jars.",
           r"Compare both the numbers and the values of the 10-cent and 20-cent coins."],
          [("A", 1, r"The jars \((x,t)\) are \((2,14),(5,10),(8,6),(11,2)\). Only \((8,6)\) works: \(8>6\) and \(80<120\). So 8 coins.")], "11")],
    ["3*f-10", len(fs707), c707[0]])

# ------------------------------------------------- 5.2, d4: a star operation hiding a product
def op(a, b):
    return a * b + a + b


grid708 = [F(n, 4) for n in range(-80, 81)]
k708 = solve(lambda k: len({op(x, k) for x in grid708}) == 1, grid708)
pairs708 = [(a, b) for a in range(1, 60) for b in range(a + 1, 60) if op(a, b) == 59]
nums708 = [10 * a + b for a in range(1, 10) for b in range(0, 10) if op(a, b) == 10 * a + b]
assert k708 == -1 and len(pairs708) == 5 and nums708 == [19, 29, 39, 49, 59, 69, 79, 89, 99]
REWRITES["n5-l4-708"] = (
    "A new operation",
    r"For any numbers \(a\) and \(b\), the operation \(\circ\) is defined by \(a\circ b=ab+a+b\). For example, \(2\circ5=10+2+5=17\).",
    [part("a", r"There is one number \(k\) for which \(x\circ k\) has the same value whatever the number \(x\) is. Find \(k\).", 2, "5.2", num(str(k708)),
          [r"Write \(x\circ k\) in full. Which terms contain \(x\)?",
           r"Take out \(x\) as a common factor from the terms that contain it."],
          [("M", 1, r"\(x\circ k=xk+x+k=x(k+1)+k\)."),
           ("A", 1, r"This does not depend on \(x\) only when \(k+1=0\), so \(k=-1\) (and then \(x\circ k=-1\)).")], "0"),
     part("b", r"How many pairs of positive whole numbers \(a\) and \(b\), with \(a<b\), have \(a\circ b=59\)?", 1, "5.2", num(str(len(pairs708))),
          [r"Add 1 to both sides of \(ab+a+b=59\).",
           r"\(ab+a+b+1=(a+1)(b+1)\)."],
          [("A", 1, r"\((a+1)(b+1)=60\) with \(2\le a+1<b+1\): \(2\times30,3\times20,4\times15,5\times12,6\times10\). So 5 pairs.")], "6"),
     part("c", r"Some two-digit numbers are equal to \(a\circ b\), where \(a\) is the tens digit and \(b\) is the units digit of the number. For example, if 47 were one of them, then \(4\circ7\) would equal 47. Find the sum of all such two-digit numbers.", 2, "5.2", num(str(sum(nums708))),
          [r"The two-digit number with tens digit \(a\) and units digit \(b\) is \(10a+b\).",
           r"Set \(ab+a+b=10a+b\) and simplify. What must \(b\) be?"],
          [("M", 1, r"\(ab+a+b=10a+b\) gives \(ab=9a\), and \(a\ne0\), so \(b=9\) and \(a\) can be any digit from 1 to 9."),
           ("A", 1, r"\(19+29+\cdots+99=531\)")], "99")],
    [k708, len(pairs708), sum(nums708)])

# ------------------------------------------------- 5.3, d4: Euler's formula fixes the pentagons
def ball_ok(p, h):
    faces = p + h
    if (5 * p + 6 * h) % 2:
        return False
    edges = (5 * p + 6 * h) // 2
    if (2 * edges) % 3:
        return False
    return 2 * edges // 3 - edges + faces == 2


p709 = solve(lambda p: ball_ok(p, 20), range(0, 500))
assert [p for p in range(0, 500) if ball_ok(p, 30)] == [12]
V709 = (5 * 12 + 6 * 30) // 2 * 2 // 3
REWRITES["n5-l4-709"] = (
    "Pentagons and hexagons on a ball",
    md(r"A ball is made of \(p\) pentagons and \(h\) hexagons, stitched together edge to edge. Every edge is shared by exactly two faces, and exactly three edges meet at every corner. For any such shape, Euler's formula says $$V-E+F=2,$$ where \(V\) is the number of corners, \(E\) the number of edges and \(F\) the number of faces."),
    [part("a", r"The ball has 20 hexagons. Find \(p\).", 3, "5.3", num(str(p709)),
          [r"Count the edges from the faces: each pentagon has 5 edges and each hexagon 6, but every edge is counted twice.",
           r"Count the corners from the edges: each edge has 2 ends, and each corner is the end of 3 edges. Write \(V\), \(E\) and \(F\) in terms of \(p\) and \(h\)."],
          [("M", 1, r"\(F=p+h\) and \(E=\frac{5p+6h}{2}\)."),
           ("M", 1, r"Each corner is the end of 3 edges, so \(V=\frac{2E}{3}=\frac{5p+6h}{3}\)."),
           ("A", 1, r"\(\frac{5p+6h}{3}-\frac{5p+6h}{2}+p+h=2\) simplifies to \(\frac{p}{6}=2\), so \(p=12\). (The number of hexagons cancels.)")], "10"),
     part("b", r"Another ball is made in the same way with 30 hexagons. How many corners does it have?", 2, "5.3", num(str(V709)),
          [r"Look at what happened to \(h\) in part (a).",
           r"The number of pentagons is the same. Now use \(V=\frac{5p+6h}{3}\)."],
          [("M", 1, r"\(h\) cancelled in part (a), so again \(p=12\)."),
           ("A", 1, r"\(V=\frac{5\times12+6\times30}{3}=80\)")], "60")],
    [p709, V709])

# ------------------------------------------------- 5.4, d4: a plan with a free allowance, two cut-offs
def plan_a(m):
    return F(m, 10)


def plan_b(m):
    return F(9) + (F(m - 120, 4) if m > 120 else 0)


cheaper711 = [m for m in range(0, 5000) if plan_b(m) < plan_a(m)]
assert cheaper711 == list(range(91, 140))
assert all(plan_b(m) == F(m, 4) - 21 for m in range(121, 400))
REWRITES["n5-l4-711"] = (
    "A plan with free minutes",
    r"Plan \(A\) charges $0.10 for each minute of calls, with no monthly fee. Plan \(B\) charges $9 a month, which includes the first 120 minutes of calls; each minute after that costs $0.25. In one month, \(m\) minutes of calls are made, where \(m\) is a whole number.",
    [part("a", r"Find an expression, in terms of \(m\), for the cost of plan \(A\) in that month, in dollars.", 1, "5.4", ex("m/10", r"\frac{m}{10}", "m"),
          [r"Each minute costs $0.10.",
           r"Multiply."],
          [("A", 1, r"\(\frac{m}{10}\) dollars (or \(0.1m\)).")], "10*m"),
     part("b", r"Given that \(m>120\), find an expression, in terms of \(m\), for the cost of plan \(B\) in that month, in dollars. Simplify your answer.", 2, "5.4", ex("m/4-21", r"\frac{m}{4}-21", "m"),
          [r"Only the minutes after the first 120 are charged.",
           r"There are \(m-120\) such minutes."],
          [("M", 1, r"\(9+0.25(m-120)\)"),
           ("A", 1, r"\(=0.25m-21\) dollars.")], "m/4+9"),
     part("c", r"For how many whole numbers of minutes \(m\) is plan \(B\) cheaper than plan \(A\)?", 3, "5.4", num(str(len(cheaper711))),
          [r"Plan \(B\) has one rule up to 120 minutes and another after that. Look at each range separately.",
           r"Up to 120 minutes, plan \(B\) costs $9. After that, compare \(0.25m-21\) with \(0.1m\)."],
          [("M", 1, r"For \(m\le120\): \(B\) is cheaper when \(0.1m>9\), so \(m=91\) to 120: 30 values."),
           ("M", 1, r"For \(m>120\): \(0.25m-21<0.1m\) gives \(0.15m<21\), so \(m<140\): \(m=121\) to 139, 19 values."),
           ("A", 1, r"\(30+19=49\)")], "30")],
    ["m/10", "m/4-21", len(cheaper711)])

# ------------------------------------------------- 5.2, d4: where one pair of brackets can go
NUMS716 = [30, 9, 7, 5, 3, 1]


def bracket_values(nums):
    """Every value of 30-9-7-5-3-1 with one pair of brackets round numbers i..j (i < j)."""
    out = set()
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            tokens = [str(x) for x in nums]
            tokens[i] = "(" + tokens[i]
            tokens[j] = tokens[j] + ")"
            out.add(eval("-".join(tokens)))  # noqa: S307 - our own fixed numbers and brackets
    return out


vals716 = bracket_values(NUMS716)
REWRITES["n5-l4-716"] = (
    "Where the brackets go",
    r"Brackets change what a minus sign applies to: \(10-(4-1)\) means \(10-3=7\), but \(10-4-1=5\).",
    [part("a", r"Simplify \(w-(x-y-z)\).", 2, "5.2", ex("w-x+y+z", "w-x+y+z", "w", "x", "y", "z"),
          [r"The minus sign in front of the bracket applies to everything inside it.",
           r"Subtracting \(-y\) is the same as adding \(y\)."],
          [("M", 1, r"\(w-(x-y-z)=w-x-(-y)-(-z)\)"),
           ("A", 1, r"\(=w-x+y+z\)")], "w-x-y-z"),
     part("b", md(r"Exactly one pair of brackets is put into $$30-9-7-5-3-1$$ around two or more of the numbers next to each other. Find the greatest value the expression can then have."), 2, "5.2", num(str(max(vals716))),
          [r"Use part (a): which numbers change sign when a bracket opens just before one of them?",
           r"The number straight after the opening bracket keeps its minus sign. Every other number inside the bracket becomes plus."],
          [("M", 1, r"A bracket that starts at 9 turns every later number inside it into a plus. The first number in the bracket is still subtracted, so start the bracket at 9 and close it at the end."),
           ("A", 1, r"\(30-(9-7-5-3-1)=30-9+7+5+3+1=37\)")], "43"),
     part("c", r"How many different values can the expression have when exactly one pair of brackets is put in as in part (b)?", 1, "5.2", num(str(len(vals716))),
          [r"A bracket that starts at the 30 changes nothing. For a bracket that starts at the 9, which numbers become positive?",
           r"The 30 is always added and the 9 always subtracted. The bracket makes a run of the numbers 7, 5, 3, 1 next to each other positive (or none of them)."],
          [("A", 1, r"The numbers made positive are none, or a run of 7, 5, 3, 1 next to each other: \(1+4+3+2+1=11\) choices, and their totals 0, 7, 5, 3, 1, 12, 8, 4, 15, 9, 16 are all different, so 11 values.")], "15")],
    ["w-x+y+z", max(vals716), len(vals716)])
assert max(vals716) == 37 and len(vals716) == 11

# ------------------------------------------------- 5.5, d4: back-and-forth columns repeat every 6
def column(n):
    return "ABCDCB"[(n - 1) % 6]


inA = [n for n in range(1, 200) if column(n) == "A"]
assert all(inA[i] == 6 * (i + 1) - 5 for i in range(len(inA)))
inB = sum(1 for n in range(1, 501) if column(n) == "B")
REWRITES["n5-l4-718"] = (
    "Numbers going back and forth",
    r"The whole numbers 1, 2, 3, … are written in order in four columns \(A\), \(B\), \(C\) and \(D\), going back and forth: 1 is in \(A\), 2 in \(B\), 3 in \(C\), 4 in \(D\), then 5 in \(C\), 6 in \(B\), 7 in \(A\), 8 in \(B\), 9 in \(C\), 10 in \(D\), 11 in \(C\), and so on.",
    [part("a", r"Find an expression, in terms of \(n\), for the \(n\)th number in column \(A\).", 2, "5.5", ex("6*n-5", "6n-5", "n"),
          [r"Write down the first three numbers in column \(A\).",
           r"How many numbers are written between one visit to column \(A\) and the next?"],
          [("M", 1, r"Column \(A\) holds 1, 7, 13, …: the pattern \(A,B,C,D,C,B\) repeats every 6 numbers."),
           ("A", 1, r"\(6n-5\)")], "4*n-3"),
     part("b", r"How many of the numbers from 1 to 500 are written in column \(B\)?", 3, "5.5", num(str(inB)),
          [r"In each block of 6 numbers, how many go into column \(B\), and which ones?",
           r"Column \(B\) gets the numbers that leave remainder 2 or 0 when divided by 6."],
          [("M", 1, r"In each block of 6, column \(B\) gets 2 numbers: those of the form \(6k+2\) and \(6k\)."),
           ("M", 1, r"\(6k+2\le500\): \(2,8,\ldots,500\), which is 84 numbers. \(6k\le500\): \(6,\ldots,498\), which is 83 numbers."),
           ("A", 1, r"\(84+83=167\)")], "125")],
    ["6*n-5", inB])
assert inB == 167

# ------------------------------------------------- 5.6, d4: a number wall weights the middle bricks 3 times
def wall_top(row):
    while len(row) > 1:
        row = [row[i] + row[i + 1] for i in range(len(row) - 1)]
    return row[0]


def lin(c, k):
    return (F(c), F(k))


bottom719 = [lin(1, 0), lin(2, -1), lin(0, 5), lin(1, 3)]
coef = sum(w * b[0] for w, b in zip((1, 3, 3, 1), bottom719))
const = sum(w * b[1] for w, b in zip((1, 3, 3, 1), bottom719))
for x in range(-5, 6):
    assert wall_top([b[0] * x + b[1] for b in bottom719]) == coef * x + const
assert (coef, const) == (8, 15)
bricks = [4, 2 * 4 - 1, 5, 4 + 3]
tops719 = {wall_top(list(p)) for p in permutations(bricks)}
REWRITES["n5-l4-719"] = (
    "A number wall",
    r"In a number wall, each brick holds the sum of the two bricks directly below it. A wall has 4 bricks in its bottom row, then 3, then 2, then 1 brick at the top. The bottom row is, from left to right, \(x\), \(2x-1\), 5 and \(x+3\).",
    [part("a", r"Find an expression, in terms of \(x\), for the number in the top brick. Simplify your answer.", 2, "5.6", ex("8*x+15", "8x+15", "x"),
          [r"Fill in the second row first.",
           r"The second row is \(3x-1\), \(2x+4\) and \(x+8\)."],
          [("M", 1, r"Rows: \(3x-1,\ 2x+4,\ x+8\); then \(5x+3,\ 3x+12\)."),
           ("A", 1, r"Top: \(8x+15\)")], "5*x+7"),
     part("b", r"Now \(x=4\). The four bricks of the bottom row may be put in any order. Find the greatest possible number in the top brick.", 2, "5.6", num(str(max(tops719))),
          [r"With bottom row \(p,q,r,s\), write the top brick in terms of \(p,q,r,s\).",
           r"The top is \(p+3q+3r+s\). Which bricks should go in the middle?"],
          [("M", 1, r"With bottom row \(p,q,r,s\) the top is \(p+3q+3r+s\): the two middle bricks count 3 times."),
           ("A", 1, r"The bricks are 4, 7, 5, 7. Put the two 7s in the middle: \(4+21+21+5=51\).")], "47"),
     part("c", r"With \(x=4\), how many different numbers can appear in the top brick when the bottom row is put in every possible order?", 1, "5.6", num(str(len(tops719))),
          [r"Only the choice of the two middle bricks matters.",
           r"The total of all four bricks is 23. The top is \(23+2\times\)(sum of the middle two)."],
          [("A", 1, r"The middle pair can be \(\{7,7\},\{4,7\},\{5,7\},\{4,5\}\), with different sums, so 4 different numbers.")], "6")],
    ["8*x+15", max(tops719), len(tops719)])
assert max(tops719) == 51 and len(tops719) == 4

# ------------------------------------------------- 5.7, d4: alternating signs pair off, parity decides
def alt(x, n):
    return sum((-1) ** k * (x + k) for k in range(0, n + 1))


for x in range(-5, 6):
    assert alt(x, 100) == x + 50
n720 = solve(lambda n: alt(7, n) == -43, range(1, 2000))
REWRITES["n5-l4-720"] = (
    "Signs that take turns",
    md(r"In the expression $$x-(x+1)+(x+2)-(x+3)+\cdots$$ the signs take turns: plus, minus, plus, minus, and so on."),
    [part("a", r"The expression stops at the term \((x+100)\), so it has 101 terms. Simplify it.", 3, "5.7", ex("x+50", "x+50", "x"),
          [r"Do not expand all 101 terms. Group them in pairs.",
           r"What is \(x-(x+1)\)? What is \((x+2)-(x+3)\)?"],
          [("M", 1, r"Each pair \((x+2k)-(x+2k+1)=-1\)."),
           ("M", 1, r"The terms up to \((x+99)\) make 50 pairs, giving \(-50\)."),
           ("A", 1, r"The last term \(+(x+100)\) is left over: \(x+100-50=x+50\).")], "x"),
     part("b", r"The expression stops instead at the term \((x+n)\), with the sign that the pattern gives it. When \(x=7\), the value of the expression is \(-43\). Find \(n\).", 2, "5.7", num(str(n720)),
          [r"Part (a) covers the case when the last term has a plus sign. Can that give \(-43\) when \(x=7\)?",
           r"If the last term has a minus sign, every term is in a pair."],
          [("M", 1, r"If \(n\) is even, the value is \(x+\frac{n}{2}>0\) when \(x=7\). So \(n\) is odd and all \(n+1\) terms pair off, each pair giving \(-1\): the value is \(-\frac{n+1}{2}\)."),
           ("A", 1, r"\(\frac{n+1}{2}=43\), so \(n=85\).")], "86")],
    ["x+50", n720])
assert n720 == 85

# ------------------------------------------------- 5.8, d4: subtract the digit sum, always a multiple of 9
def minus_digit_sum(n):
    return n - sum(digits(n))


starts721 = [n for n in range(100, 1000) if minus_digit_sum(n) in {400 + 10 * d + 7 for d in range(10)}]
assert {minus_digit_sum(n) for n in starts721} == {477}
REWRITES["n5-l4-721"] = (
    "Take away the digit sum",
    r"A three-digit number has hundreds digit \(a\), tens digit \(b\) and units digit \(c\), so its value is \(100a+10b+c\). Mei takes such a number and subtracts the sum of its digits.",
    [part("a", r"Write Mei's result in terms of \(a\) and \(b\), in fully factorised form.", 2, "5.8", ex("9*(11*a+b)", "9(11a+b)", "a", "b", form="factorised_completely"),
          [r"Subtract \(a+b+c\) from \(100a+10b+c\).",
           r"Take out the largest common factor of the coefficients."],
          [("M", 1, r"\(100a+10b+c-(a+b+c)=99a+9b\)"),
           ("A", 1, r"\(=9(11a+b)\)")], "99*a+9*b"),
     part("b", r"Mei's result is a three-digit number of the form \(4\square7\): its hundreds digit is 4, its units digit is 7, and its tens digit is hidden. How many different three-digit numbers could Mei have started with?", 3, "5.8", num(str(len(starts721))),
          [r"Part (a) tells you something about every possible result. Use it to find the hidden digit.",
           r"The result is a multiple of 9, so its digits add to a multiple of 9. Then find \(a\) and \(b\); what about \(c\)?"],
          [("M", 1, r"The result is a multiple of 9, so \(4+\square+7\) is a multiple of 9: the result is 477."),
           ("M", 1, r"\(9(11a+b)=477\) gives \(11a+b=53\). As \(b\le9\), \(a=4\) and \(b=9\)."),
           ("A", 1, r"\(c\) can be any digit from 0 to 9, so 10 numbers (490 to 499).")], "1")],
    ["9*(11*a+b)", len(starts721)])
assert len(starts721) == 10

# ------------------------------------------------- 5.8, d5: sums of 3, 4 and 5 consecutive numbers
def sums_of_run(k, limit):
    return {sum(range(s, s + k)) for s in range(1, limit) if sum(range(s, s + k)) < limit}


S3, S4, S5 = (sums_of_run(k, 2000) for k in (3, 4, 5))
first008 = min(n for n in S3 & S4 if n > 100)
both008 = sorted(n for n in S3 & S4 & S5 if n < 1000)
REWRITES["n5-l5-008"] = (
    "Sums of consecutive numbers",
    r"In this question, consecutive numbers are positive whole numbers that follow one another, such as 6, 7, 8.",
    [part("a", r"Find, in fully factorised form, the sum of the four consecutive numbers that start with \(n\).", 2, "5.8", ex("2*(2*n+3)", "2(2n+3)", "n", form="factorised_completely"),
          [r"The numbers are \(n,\ n+1,\ n+2,\ n+3\).",
           r"Add them, then take out the common factor."],
          [("M", 1, r"\(n+(n+1)+(n+2)+(n+3)=4n+6\)"),
           ("A", 1, r"\(=2(2n+3)\)")], "4*n+6"),
     part("b", r"Find the smallest number greater than 100 that is the sum of three consecutive numbers and is also the sum of four consecutive numbers.", 1, "5.8", num(str(first008)),
          [r"Write the sum of three consecutive numbers in factorised form too.",
           r"A sum of four is \(2\times\)(an odd number). A sum of three is a multiple of 3."],
          [("A", 1, r"Three: \(3(n+1)\), a multiple of 3. Four: twice an odd number, so even but not a multiple of 4. The first number above 100 that is a multiple of 6 but not of 4 is 102 \((33+34+35=24+25+26+27)\).")], "108"),
     part("c", r"How many numbers less than 1000 are the sum of three consecutive numbers, and also the sum of four consecutive numbers, and also the sum of five consecutive numbers?", 2, "5.8", num(str(len(both008))),
          [r"A sum of five consecutive numbers is \(5(n+2)\). Combine this with what you found in part (b).",
           r"The number must be a multiple of 30 but not a multiple of 4. Which multiples of 30 are not multiples of 4?"],
          [("M", 1, r"It must be a multiple of 3, 2 and 5, so a multiple of 30, and not a multiple of 4. These are \(30,90,150,\ldots\): every second multiple of 30, so \(60k+30\)."),
           ("A", 1, r"\(60k+30<1000\) for \(k=0\) to 16: 17 numbers (30 is \(9+10+11=6+7+8+9=4+5+6+7+8\)).")], "33")],
    ["2*(2*n+3)", first008, len(both008)])
assert first008 == 102 and len(both008) == 17 and both008[0] == 30

# ------------------------------------------------- 5.4, d5: the loser doubles the others, work backwards
def play(start):
    money = list(start)
    for loser in range(3):
        for other in range(3):
            if other != loser:
                money[loser] -= money[other]
                money[other] *= 2
        if money[loser] < 0:
            return None
    return tuple(money)


ends712 = {s: play(s) for s in ((a, b, c) for a in range(0, 160) for b in range(0, 160) for c in range(0, 160) if a + b + c <= 160)}
equal32 = [s for s, e in ends712.items() if e == (32, 32, 32)]
ben35 = [e[0] for s, e in ends712.items() if e and s[1] == 35 and e[0] == e[1] == e[2]]
assert equal32 == [(52, 28, 16)] and ben35 == [40]
REWRITES["n5-l5-712"] = (
    "The loser pays double",
    r"Ali, Ben and Chen play a game in three rounds. In each round one player loses, and the loser gives each of the other two players as much money as that player already has (so each of the others doubles their money). Ali loses round 1, Ben loses round 2 and Chen loses round 3. Ali starts with \(a\) dollars, Ben with \(b\) dollars and Chen with \(c\) dollars.",
    [part("a", r"Find an expression, in terms of \(a\), \(b\) and \(c\), for the amount Ali has after round 1, in dollars.", 2, "5.4", ex("a-b-c", "a-b-c", "a", "b", "c"),
          [r"Ali gives Ben \(b\) dollars. What does he give Chen?",
           r"Subtract both gifts from \(a\)."],
          [("M", 1, r"Ali gives \(b\) dollars to Ben and \(c\) dollars to Chen."),
           ("A", 1, r"\(a-b-c\)")], "a-2*b-2*c"),
     part("b", r"At the end of the game each player has $32. How much did Ali start with, in dollars?", 3, "5.4", num(str(equal32[0][0])),
          [r"Work backwards from the end, one round at a time.",
           r"Before round 3, Ali and Ben each had half of what they ended with; Chen had paid them both."],
          [("M", 1, r"Before round 3: Ali 16, Ben 16, Chen \(32+16+16=64\)."),
           ("M", 1, r"Before round 2: Ali 8, Chen 32, Ben \(16+8+32=56\)."),
           ("A", 1, r"Before round 1: Ben 28, Chen 16, Ali \(8+28+16=52\). Ali started with $52.")], "64"),
     part("c", r"In another game with the same rules and the same order of losers, all three players again end with equal amounts of money. This time Ben starts with $35. How much does each player end with, in dollars?", 3, "5.4", num(str(ben35[0])),
          [r"In part (b), compare Ben's starting amount with the final amount.",
           r"Halving and adding are both fair to scaling: if every final amount is multiplied by the same number, so is every starting amount."],
          [("M", 1, r"Working backwards uses only halving and adding, so the starting amounts are always in the ratio \(52:28:16=13:7:4\) of the final amounts \(32:32:32\)."),
           ("M", 1, r"Ben's start is \(\frac{28}{32}=\frac{7}{8}\) of the final amount."),
           ("A", 1, r"Final amount \(=35\times\frac{8}{7}=40\) dollars each.")], "35")],
    ["a-b-c", equal32[0][0], ben35[0]])

# ------------------------------------------------- 5.5, d5: which terms of a fraction sequence simplify
def term(n):
    return F(3 * n - 1, 4 * n + 1)


n713 = solve(lambda n: term(n) == F(2, 3), range(1, 10000))
assert all(4 * (3 * n - 1) - 3 * (4 * n + 1) == -7 for n in range(1, 500))
simp713 = [n for n in range(1, 101) if gcd(3 * n - 1, 4 * n + 1) > 1]
REWRITES["n5-l5-713"] = (
    "A sequence of fractions",
    md(r"A sequence of fractions begins $$\frac{2}{5},\ \frac{5}{9},\ \frac{8}{13},\ \frac{11}{17},\ \ldots$$ The numerators and the denominators each follow a linear pattern. The fractions are written exactly as the patterns give them, even if they could be simplified."),
    [part("a", r"Find an expression, in terms of \(n\), for the \(n\)th fraction.", 2, "5.5", ex("(3*n-1)/(4*n+1)", r"\frac{3n-1}{4n+1}", "n"),
          [r"Find the \(n\)th term of 2, 5, 8, 11, … and of 5, 9, 13, 17, … separately.",
           r"Numerators go up by 3, denominators by 4."],
          [("M", 1, r"Numerators \(3n-1\), denominators \(4n+1\)."),
           ("A", 1, r"\(\frac{3n-1}{4n+1}\)")], "(3*n+2)/(4*n+5)"),
     part("b", r"Which term of the sequence is equal to \(\frac{2}{3}\)?", 2, "5.5", num(str(n713)),
          [r"Set the \(n\)th term equal to \(\frac{2}{3}\).",
           r"Cross-multiply: \(3(3n-1)=2(4n+1)\)."],
          [("M", 1, r"\(9n-3=8n+2\)"),
           ("A", 1, r"\(n=5\): the 5th term is \(\frac{14}{21}=\frac{2}{3}\).")], "2"),
     part("c", r"For each term, work out \(4\times\)(numerator) \(-\ 3\times\)(denominator). Show that the answer is the same for every term, and find it.", 2, "5.5", num("-7"),
          [r"Use your expressions from part (a).",
           r"Expand \(4(3n-1)-3(4n+1)\)."],
          [("M", 1, r"\(4(3n-1)-3(4n+1)=12n-4-12n-3\)"),
           ("A", 1, r"\(=-7\) for every \(n\).")], "7"),
     part("d", r"How many of the first 100 terms can be simplified?", 2, "5.5", num(str(len(simp713))),
          [r"If a whole number divides both the numerator and the denominator, what must it also divide, by part (c)?",
           r"Any common factor divides 7, so it is 7. When is \(3n-1\) a multiple of 7?"],
          [("M", 1, r"A common factor divides \(4(3n-1)-3(4n+1)=-7\), so it must be 7. The 5th term \(\frac{14}{21}\) works, and then every 7th term after it: \(n=5,12,19,\ldots\)"),
           ("A", 1, r"\(n=7k+5\le100\) for \(k=0\) to 13: 14 terms.")], "1")],
    ["(3*n-1)/(4*n+1)", n713, -7, len(simp713)])
assert n713 == 5 and len(simp713) == 14

# ------------------------------------------------- 5.6, d5: a magic square through its centre
def magic(c, a, b):
    return [[c + a, c - a - b, c + b], [c - a + b, c, c + a - b], [c - b, c + a + b, c - a]]


def is_magic(sq):
    lines = sq + [list(col) for col in zip(*sq)] + [[sq[i][i] for i in range(3)], [sq[i][2 - i] for i in range(3)]]
    return len({sum(line) for line in lines}) == 1


fits714 = []
for x in range(-30, 31):
    for c in range(-60, 61):
        for a in range(-60, 61):
            if c + a != x + 5 or c - a != x - 1:
                continue
            for b in range(-60, 61):
                sq = magic(c, a, b)
                if sq[0][1] == 2 * x - 5 and sq[2][1] == 3 * x:
                    assert is_magic(sq)
                    fits714.append((x, sq))
assert len(fits714) == 1
x714, sq714 = fits714[0]
REWRITES["n5-l5-714"] = (
    "Four numbers in a magic square",
    md(r"In a magic square, every row, every column and both diagonals have the same sum. Four of the numbers in a \(3\times3\) magic square are shown below; the other five squares are empty.$$\begin{array}{|c|c|c|}\hline x+5 & 2x-5 & \phantom{00}\\ \hline \phantom{00} & \phantom{00} & \phantom{00} \\ \hline \phantom{00} & 3x & x-1 \\ \hline\end{array}$$"),
    [part("a", r"Find an expression, in terms of \(x\), for the sum of the top-left and bottom-right numbers. Simplify your answer.", 1, "5.6", ex("2*x+4", "2x+4", "x"),
          [r"Add the two expressions.",
           r"\((x+5)+(x-1)\)"],
          [("A", 1, r"\(2x+4\)")], "2*x+6"),
     part("b", r"Find \(x\).", 3, "5.6", num(str(x714)),
          [r"The diagonal and the middle column both pass through the centre square.",
           r"Both lines have the same sum and share the centre, so the other two numbers in each line have the same total."],
          [("M", 1, r"Diagonal and middle column have the same sum and share the centre."),
           ("M", 1, r"So \((x+5)+(x-1)=(2x-5)+3x\), that is \(2x+4=5x-5\)."),
           ("A", 1, r"\(x=3\)")], "4"),
     part("c", r"Find the number in the top right corner.", 2, "5.6", num(str(sq714[0][2])),
          [r"Add the middle row, the middle column and both diagonals. Each of these four lines goes through the centre.",
           r"These four lines together cover every square once and the centre four times. So 4 times the line sum equals 3 times the line sum plus 3 times the centre."],
          [("M", 1, r"Four lines through the centre: \(4S=3S+3\times\)centre, so the line sum \(S\) is 3 times the centre. The diagonal \(8,\ \text{centre},\ 2\) gives \(10+\text{centre}=3\times\text{centre}\), so the centre is 5 and \(S=15\)."),
           ("A", 1, r"Top row: \(15-8-1=6\)")], "9"),
     part("d", r"Find the number in the bottom left corner.", 1, "5.6", num(str(sq714[2][0])),
          [r"Use the bottom row.",
           r"The line sum is 15."],
          [("A", 1, r"\(15-9-2=4\)")], "2")],
    ["2*x+4", x714, sq714[0][2], sq714[2][0]])
assert (x714, sq714[0][2], sq714[2][0], sq714[1][1]) == (3, 6, 4, 5)

# ------------------------------------------------- 5.1, d5: three-at-a-time sums, then pair sums
four715 = [(a, b, c, d) for a in range(-40, 41) for b in range(-40, 41) for c in range(-40, 41)
           for d in [20 - b - c] if a + c + d == 22 and a + b + d == 24 and a + b + c == 27]
assert four715 == [(11, 9, 7, 4)]
target715 = sorted([11, 13, 14, 15, 16, 18])
sets715 = [s for s in ((a, b, c, d) for a in range(0, 19) for b in range(a + 1, 19) for c in range(b + 1, 19) for d in range(c + 1, 19))
           if sorted(s[i] + s[j] for i in range(4) for j in range(i + 1, 4)) == target715]
assert sets715 == [(5, 6, 8, 10)]
REWRITES["n5-l5-715"] = (
    "Sums with one number left out",
    md(r"Letters stand for unknown numbers. In parts (a) and (b), \(a\), \(b\), \(c\) and \(d\) are four numbers such that $$b+c+d=20,\quad a+c+d=22,\quad a+b+d=24,\quad a+b+c=27.$$"),
    [part("a", r"Find the value of \(a+b+c+d\).", 2, "5.1", num(str(sum(four715[0]))),
          [r"Add all four equations. How many times does each letter appear?",
           r"Each letter is left out once, so it appears 3 times."],
          [("M", 1, r"Adding: \(3(a+b+c+d)=93\)."),
           ("A", 1, r"\(a+b+c+d=31\)")], "93"),
     part("b", r"Find the largest of the four numbers.", 2, "5.1", num(str(max(four715[0]))),
          [r"Which equation leaves out the largest number?",
           r"Subtract each equation from your answer to part (a)."],
          [("M", 1, r"\(a=31-20=11,\ b=9,\ c=7,\ d=4\)."),
           ("A", 1, r"The largest is 11.")], "27"),
     part("c", r"Four different whole numbers \(p<q<r<s\) are added in pairs, in all six possible ways. The six totals are 11, 13, 14, 15, 16 and 18. Find \(s\).", 3, "5.1", num(str(sets715[0][3])),
          [r"As in part (a), add all six totals. Also: which pair gives the smallest total, and which gives the largest?",
           r"\(p+q=11\) and \(r+s=18\); the second smallest total is \(p+r\). Then \(p+s\) and \(q+r\) are 14 and 15 in some order."],
          [("M", 1, r"Each number is in 3 pairs, so \(3(p+q+r+s)=87\) and the total is 29. The smallest is \(p+q=11\), the largest \(r+s=18\), and the second smallest is \(p+r=13\)."),
           ("M", 1, r"Then \(q-r=-2\) and \(q+r\) is 14 or 15. As \(q\) and \(r\) are whole numbers, \(q+r\) is even: \(q+r=14\), so \(q=6\), \(r=8\)."),
           ("A", 1, r"\(s=18-8=10\) (and \(p=5\); check \(p+s=15\)).")], "9")],
    [sum(four715[0]), max(four715[0]), sets715[0][3]])

# ------------------------------------------------- 5.4, d5: clock hands gain 5.5 degrees a minute
def hour_angle(t):     # t minutes after 12:00
    return F(t, 2) % 360


def minute_angle(t):
    return (6 * F(t)) % 360


together717 = min(j for j in range(0, 60 * 11) if minute_angle(180 + F(j, 11)) == hour_angle(180 + F(j, 11)))
opp717 = [j for j in range(0, 720 * 11) if (minute_angle(F(j, 11)) - hour_angle(F(j, 11))) % 360 == 180]
assert F(together717, 11) == F(180, 11) and len(opp717) == 11
REWRITES["n5-l5-717"] = (
    "The hands of a clock",
    r"An ordinary clock has an hour hand and a minute hand that both move smoothly. The minute hand turns \(360^\circ\) every 60 minutes and the hour hand turns \(360^\circ\) every 12 hours. Angles are measured clockwise from the 12 o'clock direction. Consider the time \(m\) minutes after 3 o'clock, where \(0\le m<60\).",
    [part("a", r"Find an expression, in terms of \(m\), for the angle of the hour hand, in degrees.", 2, "5.4", ex("90+m/2", r"90+\frac{m}{2}", "m"),
          [r"Where is the hour hand at exactly 3 o'clock?",
           r"How many degrees does the hour hand turn in one minute?"],
          [("M", 1, r"At 3 o'clock the hour hand is at \(90^\circ\); it turns \(\frac{360}{12\times60}=\frac{1}{2}\) degree a minute."),
           ("A", 1, r"\(90+\frac{m}{2}\)")], "90+6*m"),
     part("b", r"Find an expression, in terms of \(m\), for the angle of the minute hand minus the angle of the hour hand. Simplify your answer.", 2, "5.4", ex("11*m/2-90", r"\frac{11m}{2}-90", "m"),
          [r"The minute hand turns 6 degrees a minute.",
           r"Subtract your answer to part (a) from \(6m\)."],
          [("M", 1, r"\(6m-\left(90+\frac{m}{2}\right)\)"),
           ("A", 1, r"\(=\frac{11m}{2}-90\)")], "13*m/2-90"),
     part("c", r"Find the number of minutes after 3 o'clock at which the two hands first point in exactly the same direction. Give your answer as a fraction.", 2, "5.4", frac(f"{F(together717, 11).numerator}/{F(together717, 11).denominator}", r"\frac{180}{11}"),
          [r"Use part (b).",
           r"The hands point the same way when the difference is 0."],
          [("M", 1, r"\(\frac{11m}{2}-90=0\)"),
           ("A", 1, r"\(m=\frac{180}{11}\) (about 16.4 minutes).")], "15"),
     part("d", r"How many times from 12 noon to 12 midnight do the two hands point in exactly opposite directions?", 2, "5.4", num(str(len(opp717))),
          [r"The minute hand gains a fixed number of degrees on the hour hand every minute. How many degrees does it gain in 12 hours?",
           r"It gains \(5.5^\circ\) a minute, so \(5.5\times720=3960^\circ\) in 12 hours, starting from \(0^\circ\) at noon. The hands are opposite when the gain is \(180^\circ\), \(540^\circ\), …"],
          [("M", 1, r"The minute hand gains \(6-\frac{1}{2}=5.5^\circ\) a minute: \(3960^\circ\) from noon to midnight. They are opposite when the gain is \(180+360k\) degrees."),
           ("A", 1, r"\(180+360k<3960\) for \(k=0\) to 10: 11 times.")], "12")],
    ["90+m/2", "11*m/2-90", f"{F(together717, 11).numerator}/{F(together717, 11).denominator}", len(opp717)])

# ------------------------------------------------- 5.8, d4: a common bracket and the HCF
def T(n):
    return 12 * n + 18


def U(n):
    return 20 * n + 30


n722 = solve(lambda n: gcd(T(n), U(n)) == 58, range(1, 5000))
count722 = sum(1 for n in range(1, 101) if T(n) % 45 == 0)
REWRITES["n5-l5-722"] = (
    "A common bracket",
    r"For a positive whole number \(n\), let \(T=12n+18\) and \(U=20n+30\).",
    [part("a", r"Factorise \(T\) completely.", 2, "5.8", ex("6*(2*n+3)", "6(2n+3)", "n", form="factorised_completely"),
          [r"Find the HCF of 12 and 18.",
           r"Take 6 outside a bracket."],
          [("M", 1, r"The HCF of 12 and 18 is 6."),
           ("A", 1, r"\(T=6(2n+3)\)")], "3*(4*n+6)"),
     part("b", r"The highest common factor of \(T\) and \(U\) is 58. Find \(n\).", 4, "5.8", num(str(n722)),
          [r"Factorise \(U\) as well. What do \(T\) and \(U\) have in common?",
           r"\(T=6(2n+3)\) and \(U=10(2n+3)\). What is the HCF of \(6k\) and \(10k\)?"],
          [("M", 1, r"\(U=10(2n+3)\)."),
           ("M", 1, r"Both are multiples of \(2n+3\), and the HCF of 6 and 10 is 2."),
           ("M", 1, r"So the HCF of \(T\) and \(U\) is \(2(2n+3)\)."),
           ("A", 1, r"\(2(2n+3)=58\) gives \(2n+3=29\), so \(n=13\).")], "14"),
     part("c", r"For how many values of \(n\) from 1 to 100 is \(T\) a multiple of 45?", 2, "5.8", num(str(count722)),
          [r"\(T=6(2n+3)\) and \(45=9\times5\). What must \(2n+3\) be a multiple of?",
           r"6 supplies one factor 3, so \(2n+3\) must supply 3 and 5."],
          [("M", 1, r"\(6(2n+3)\) is a multiple of 45 when \(2(2n+3)\) is a multiple of 15, so when \(2n+3\) is a multiple of 15: \(2n+3=15,45,75,\ldots\)"),
           ("A", 1, r"\(2n+3\) is odd, so \(2n+3=15,45,\ldots,195\) (odd multiples of 15 up to 203): \(n=6,21,\ldots,96\), which is 7 values.")], "13")],
    ["6*(2*n+3)", n722, count722])
assert n722 == 13 and count722 == 7


if __name__ == "__main__":
    sys.exit(run(REWRITES, DIFFICULTY, verify_only="--verify" in sys.argv))
