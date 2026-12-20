"""Stage 3 round 2: rewrite overrated Sec 1 N3 (percentage) hard questions (20 December 2026).

Each question keeps its stable key, topic, part outcomes, number of parts and total marks.
Every answer is recomputed below by brute force or exact arithmetic, independently of the
written solutions. The write, metadata, packet and repin steps are shared with
rewrite_stage3_sec1_n1.py.

    python rewrite_stage3_sec1_n3.py            # write, update metadata, packets, verify
    python rewrite_stage3_sec1_n3.py --verify   # verify only
"""
from __future__ import annotations

import sys
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction as F
from itertools import product

import rewrite_stage3_sec1_n1 as base
from lib import frac, num, part
from rewrite_stage3_sec1_n1 import run, solve

base.NOTE = ("Rewritten on 20 Dec 2026 (stage 3, round 2) to be a genuine hard question; "
             "needs re-approval before publishing.")


def fstr(x):
    """Exact decimal string of a Fraction with a terminating decimal."""
    x = F(x)
    d = Decimal(x.numerator) / Decimal(x.denominator)
    assert F(str(d)) == x, x
    s = format(d.normalize(), "f")
    return s


def pct_round(x):
    """Nearest whole percent, a half rounding up."""
    return int((Decimal(x.numerator) * 100 / Decimal(x.denominator)).quantize(Decimal(1), rounding=ROUND_HALF_UP))


REWRITES = {}
DIFFICULTY = {}
DIFFICULTY["n3-l5-710"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["n3-l5-712"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["n3-l5-008"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["n3-l5-708"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["n3-l5-714"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["n3-l5-716"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["n3-l5-718"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["n3-l5-720"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["n3-l4-021"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["n3-l4-711"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["n3-l4-719"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["n3-l4-721"] = 3  # independent audit, 20 Dec 2026
PC = "%"

# ------------------------------------------------- 3.4, d4: up p%, down q%, overall +8% -> factor pairs
pairs020 = [(p, q) for p in range(1, 100) for q in range(1, 100) if (100 + p) * (100 - q) == 10800]
REWRITES["n3-l4-020"] = (
    "Up, then down, but higher overall",
    "",
    [part(None, r"A shop raises the price of a bag by \(p\%\). Later it reduces the new price by \(q\%\). Here \(p\) and \(q\) are whole numbers from 1 to 99. The final price is 8% higher than the original price. How many pairs of values \((p,\,q)\) are possible?", 4, "3.4", num(str(len(pairs020))),
          [r"Write each change as a multiplier. What must the two multipliers multiply to?",
           r"Multiply through by 10 000 to get two whole numbers with a fixed product. Which of them can be between 100 and 199, and which below 100?"],
          [("M", 1, r"\(\left(1+\frac{p}{100}\right)\left(1-\frac{q}{100}\right)=1.08\), so \((100+p)(100-q)=10\,800\)."),
           ("M", 1, r"\(100+p\) is from 101 to 199, so \(100-q\) is a factor of 10 800 between \(10\,800\div199\approx54.3\) and 99."),
           ("M", 1, r"Factors of \(10\,800=2^4\times3^3\times5^2\) from 55 to 99: 60, 72, 75, 80, 90, giving \(100+p=180,150,144,135,120\)."),
           ("A", 1, r"5 pairs: \((80,40),(50,28),(44,25),(35,20),(20,10)\).")], "1")],
    [len(pairs020)])
assert pairs020 == [(20, 10), (35, 20), (44, 25), (50, 28), (80, 40)]

# ------------------------------------------------- 3.5, d4: same selling price, break even overall
S = F(1)
c1 = S / F(3, 2)
c2 = 2 * S - c1
loss021 = (c2 - S) / c2 * 100
REWRITES["n3-l4-021"] = (
    "Two vases at the same price",
    "",
    [part(None, r"A shopkeeper sells two vases for the same price. On the first vase she makes a profit of 50% of its cost price. On the two vases together she makes neither a profit nor a loss. Find her loss on the second vase as a percentage of its cost price.", 4, "3.5", num(fstr(loss021), u=PC),
          [r"The two vases have the same selling price, not the same cost price. Call the selling price 3 units.",
           r"Find the cost of the first vase from its selling price. The two costs together must equal the two selling prices together."],
          [("M", 1, r"Let each vase sell for 3 units. The first cost \(3\div1.5=2\) units."),
           ("M", 1, r"Break-even: total cost \(=\) total selling price \(=6\) units, so the second vase cost 4 units."),
           ("M", 1, r"It sold for 3 units, a loss of 1 unit."),
           ("A", 1, r"Loss \(=\frac{1}{4}\times100\%=25\%\) of its cost price.")], "50")],
    [fstr(loss021)])
assert loss021 == 25

# ------------------------------------------------- 3.1, d4: overall % against the mean of the two paper %s
def overall(m1, m2):
    return F(m1 + m2, 125) * 100


def mean_pct(m1, m2):
    return (F(m1, 50) * 100 + F(m2, 75) * 100) / 2


ben = solve(lambda m1: mean_pct(m1, 39) - overall(m1, 39) == 4, range(51))
mei = [(m1, m2) for m1 in range(51) for m2 in range(76) if mean_pct(m1, m2) - overall(m1, m2) == 10]
assert len(mei) == 1
REWRITES["n3-l4-707"] = (
    "Two papers, two kinds of average",
    r"An exam has two papers. Paper 1 is marked out of 50 and Paper 2 is marked out of 75. A student's overall percentage is the total of the two marks as a percentage of 125. Every mark is a whole number.",
    [part("a", r"Ben's overall percentage is 4 percentage points lower than the mean of his two paper percentages. He scored 39 marks on Paper 2. How many marks did he score on Paper 1?", 4, "3.1", num(str(ben)),
          [r"Call the two paper percentages \(a\%\) and \(b\%\). Write the overall percentage in terms of \(a\) and \(b\): Paper 1 is \(\frac{50}{125}\) of the exam.",
           r"Subtract the overall percentage from the mean \(\frac{a+b}{2}\). What is left?"],
          [("M", 1, r"Overall \(=\frac{50}{125}a+\frac{75}{125}b=0.4a+0.6b\); mean \(=0.5a+0.5b\)."),
           ("M", 1, r"Mean \(-\) overall \(=0.1(a-b)=4\), so \(a-b=40\)."),
           ("M", 1, r"\(b=\frac{39}{75}\times100=52\), so \(a=92\)."),
           ("A", 1, r"\(92\%\) of 50 \(=46\) marks.")], "36"),
     part("b", r"Mei's overall percentage is 10 percentage points lower than the mean of her two paper percentages. How many marks did she score on Paper 1?", 2, "3.1", num(str(mei[0][0])),
          [r"Use the same subtraction as in part (a).",
           r"How far apart can two percentages be?"],
          [("M", 1, r"\(0.1(a-b)=10\) gives \(a-b=100\)."),
           ("A", 1, r"This needs \(a=100\) and \(b=0\): she scored 50 marks on Paper 1 (and 0 on Paper 2).")], "0")],
    [ben, mei[0][0]])
assert ben == 46 and mei == [(50, 0)]

# ------------------------------------------------- 3.5, d4: a cheaper cost price, 30 percentage points more profit
rs = [F(k, 2) for k in range(0, 400)]
r711 = solve(lambda r: (1 + r / 100) / F(8, 10) - 1 == r / 100 + F(30, 100), rs)
cut711 = solve(lambda c: (1 + r711 / 100) / (1 - c / 100) == F(160, 100), [F(k, 2) for k in range(0, 200)])
REWRITES["n3-l4-711"] = (
    "A cheaper supplier",
    r"A shop sells a lamp at a fixed price and makes a profit. If the shop's cost price for the lamp were 20% lower, with the same selling price, its profit as a percentage of the cost price would be 30 percentage points higher.",
    [part("a", r"Find the shop's actual profit as a percentage of the cost price.", 3, "3.5", num(fstr(r711), u=PC),
          [r"The selling price stays the same. Write it as a multiple of the actual cost price, and also as a multiple of the lower cost price.",
           r"If the actual profit is \(r\%\), the selling price is \((1+\frac{r}{100})\) times the cost. With the lower cost it is \((1+\frac{r+30}{100})\) times 0.8 of the cost."],
          [("M", 1, r"Let the actual cost be 100 and the profit \(r\%\): selling price \(=100+r\)."),
           ("M", 1, r"With cost 80 the profit is \((r+30)\%\): selling price \(=80\times\frac{130+r}{100}=104+0.8r\)."),
           ("A", 1, r"\(100+r=104+0.8r\), so \(0.2r=4\) and \(r=20\): a 20% profit (it would be 50%).")], "30"),
     part("b", r"By what percentage would the cost price have to fall, with the same selling price, for the profit to be 60% of the new cost price?", 2, "3.5", num(fstr(cut711), u=PC),
          [r"Use your answer to (a) to write the selling price in terms of the actual cost.",
           r"The selling price must be 160% of the new cost."],
          [("M", 1, r"Selling price \(=1.2\times\) cost \(=1.6\times\) new cost, so new cost \(=\frac{1.2}{1.6}=0.75\) of the cost."),
           ("A", 1, r"A fall of 25%.")], "40")],
    [fstr(r711), fstr(cut711)])
assert (r711, cut711) == (20, 25)

# ------------------------------------------------- 3.6, d4: counting failures (fewest passing all three)
# Count students by the set of subjects they failed (M, S, E), in steps of 10 students.
fail_sets = [s for s in product((0, 1), repeat=3)]
need = (40, 60, 20)  # numbers failing Maths, Science, English out of 200


def splits(total, k):
    if k == 1:
        yield (total,)
        return
    for i in range(total + 1):
        for rest in splits(total - i, k - 1):
            yield (i,) + rest


least_all = 200
for counts in splits(20, 8):
    if all(sum(c * 10 for c, s in zip(counts, fail_sets) if s[j]) == need[j] for j in range(3)):
        least_all = min(least_all, counts[fail_sets.index((0, 0, 0))] * 10)
least713 = F(least_all, 200) * 100
# Part (b): nobody failed all three, 110 passed all three. Every split gives the same number failing two.
two713 = set()
for f1 in range(0, 91):
    for f2 in range(0, 91 - f1):
        if f1 + f2 == 90 and f1 + 2 * f2 == sum(need):
            two713.add(f2)
assert len(two713) == 1
two713 = two713.pop()
REWRITES["n3-l4-713"] = (
    "Passing three subjects",
    r"All 200 students in a year group sat exams in Maths, Science and English. 80% passed Maths, 70% passed Science and 90% passed English.",
    [part("a", r"Find the least possible percentage of the students who passed all three subjects.", 3, "3.6", num(fstr(least713), u=PC),
          [r"Think about the students who failed instead of those who passed.",
           r"Count the failures in each subject. When are the fewest students left who failed nothing?"],
          [("M", 1, r"Failures: \(20\%+30\%+10\%=60\%\) of the students, counted subject by subject."),
           ("M", 1, r"Students who failed at least one subject make up at most 60%, and exactly 60% when nobody failed two subjects."),
           ("A", 1, r"So at least \(100\%-60\%=40\%\) passed all three.")], "50"),
     part("b", r"In fact, nobody failed all three subjects, and 55% of the students passed all three. How many students failed exactly two subjects?", 2, "3.6", num(str(two713)),
          [r"Count the failures in two ways: subject by subject, and student by student.",
           r"A student who failed two subjects is counted twice in the subject-by-subject total."],
          [("M", 1, r"Subject failures: \(40+60+20=120\). Students who failed something: \(45\%\) of 200 \(=90\)."),
           ("A", 1, r"Each student who failed two subjects adds one extra failure, so \(120-90=30\) students.")], "60")],
    [fstr(least713), two713])
assert least_all == 80 and two713 == 30

# ------------------------------------------------- 3.1, d4: buddy pairs, so the two counts are equal
s1, s4 = 200, 300  # any numbers in the ratio found below give the same percentage
assert F(30, 100) * s1 == F(20, 100) * s4
pct715 = (F(30, 100) * s1 + F(20, 100) * s4) / (s1 + s4) * 100
sec1 = solve(lambda n: F(30, 100) * n == F(20, 100) * (n + 80), range(1, 2000))
pairs715 = F(30, 100) * sec1
REWRITES["n3-l4-715"] = (
    "A buddy scheme",
    r"In a school buddy scheme, every Secondary 1 student in the scheme is paired with exactly one Secondary 4 student, and every Secondary 4 student in the scheme is paired with exactly one Secondary 1 student. 30% of the Secondary 1 students and 20% of the Secondary 4 students are in the scheme.",
    [part("a", r"What percentage of the Secondary 1 and Secondary 4 students together are in the scheme?", 3, "3.1", num(fstr(pct715), u=PC),
          [r"The answer is not the mean of 30% and 20%. What do you know about the number of each level in the scheme?",
           r"Pairs are one-to-one, so 30% of the Secondary 1 students is the same number as 20% of the Secondary 4 students."],
          [("M", 1, r"Both percentages count the same pairs: \(0.3\times\) Sec 1 \(=0.2\times\) Sec 4, so Sec 1 : Sec 4 \(=2:3\)."),
           ("M", 1, r"Take 200 and 300 students: \(60+60=120\) are in the scheme."),
           ("A", 1, r"\(\frac{120}{500}\times100\%=24\%\)")], "25"),
     part("b", r"There are 80 more Secondary 4 students than Secondary 1 students. How many pairs are there?", 2, "3.1", num(str(pairs715)),
          [r"Use the ratio of the numbers of students at the two levels.",
           r"The difference of 80 is one part of the ratio."],
          [("M", 1, r"Sec 1 : Sec 4 \(=2:3\), so one part \(=80\) and there are 160 Secondary 1 students."),
           ("A", 1, r"Pairs \(=30\%\) of 160 \(=48\).")], "32")],
    [fstr(pct715), pairs715])
assert (pct715, sec1, pairs715) == (24, 160, 48)

# ------------------------------------------------- 3.3, d4: 125% each hour with whole-number counts
pct719 = F(5, 4) ** 2 * 100


def chain(start, steps):
    out = [F(start)]
    for _ in range(steps):
        out.append(out[-1] * F(5, 4))
    return out


fifth = min(chain(s, 4)[-1] for s in range(1, 5000) if all(x.denominator == 1 for x in chain(s, 4)))
REWRITES["n3-l4-719"] = (
    "A growing colony",
    r"A scientist counts the cells in a colony once an hour. At each count, the number of cells is exactly 125% of the number at the count before. Every count is a whole number.",
    [part("a", r"The third count is what percentage of the first count?", 2, "3.3", num(fstr(pct719), u=PC),
          [r"Write 125% as a fraction.",
           r"From the first count to the third there are two steps."],
          [("M", 1, r"Each step multiplies by \(\frac{5}{4}\); two steps multiply by \(\frac{25}{16}\)."),
           ("A", 1, r"\(\frac{25}{16}\times100\%=156.25\%\)")], "150"),
     part("b", r"The scientist makes five counts. Find the smallest possible number of cells at the fifth count.", 4, "3.3", num(str(fifth)),
          [r"Write the fifth count in terms of the first count \(n\).",
           r"For \(n\times\frac{5^4}{4^4}\) and every earlier count to be whole numbers, what must \(n\) be a multiple of?"],
          [("M", 1, r"The counts are \(n\), \(\frac{5}{4}n\), \(\frac{25}{16}n\), \(\frac{125}{64}n\), \(\frac{625}{256}n\)."),
           ("M", 1, r"5 and 4 share no factor, so \(\frac{625}{256}n\) is whole only if \(n\) is a multiple of 256."),
           ("M", 1, r"With \(n=256\) the counts are 256, 320, 400, 500, 625, all whole."),
           ("A", 1, r"Smallest fifth count: 625.")], "125")],
    [fstr(pct719), fifth])
assert fifth == 625

# ------------------------------------------------- 3.4, d4: percentage changes of area and volume of a cube
grid721 = [F(k, 10) for k in range(1, 1000)]
k721 = solve(lambda p: (1 + p / 100) ** 3 == F(1728, 1000), grid721)
area721 = ((1 + k721 / 100) ** 2 - 1) * 100
up = solve(lambda p: (1 + p / 100) ** 2 == F(121, 100), grid721)
down = solve(lambda p: (1 - p / 100) ** 3 == F(729, 1000), grid721)
edge721 = (1 - (1 + up / 100) * (1 - down / 100)) * 100
REWRITES["n3-l4-721"] = (
    "Changing the size of a cube",
    "",
    [part("a", r"Each edge of a cube is increased by the same percentage, and its volume increases by 72.8%. Find the percentage increase in its total surface area.", 2, "3.4", num(fstr(area721), u=PC),
          [r"The volume is multiplied by 1.728. What is each edge multiplied by?",
           r"Surface area depends on edge \(\times\) edge."],
          [("M", 1, r"\(1.728=1.2^3\), so each edge is multiplied by 1.2."),
           ("A", 1, r"Surface area is multiplied by \(1.2^2=1.44\): an increase of 44%.")], "48"),
     part("b", r"Another cube's total surface area is increased by 21%. Then the volume of this larger cube is decreased by 27.1%, and it is still a cube. Find the overall percentage decrease in the length of an edge.", 3, "3.4", num(fstr(edge721), u=PC),
          [r"Turn each change into a multiplier for the edge length.",
           r"\(1.21=1.1^2\) and \(0.729=0.9^3\)."],
          [("M", 1, r"Surface area \(\times1.21=1.1^2\), so the edge is multiplied by 1.1."),
           ("M", 1, r"Volume \(\times0.729=0.9^3\), so the edge is then multiplied by 0.9."),
           ("A", 1, r"Overall the edge is multiplied by \(1.1\times0.9=0.99\): a decrease of 1%.")], "6.1")],
    [fstr(area721), fstr(edge721)])
assert (area721, edge721) == (44, 1)

# ------------------------------------------------- 3.6, d4: swapping equal masses until the jars match
def after_swap(x):
    a = F(60) - F(20, 100) * x + F(45, 100) * x
    b = F(90) - F(45, 100) * x + F(20, 100) * x
    return a / 300, b / 200


x008 = solve(lambda x: after_swap(x)[0] == after_swap(x)[1], [F(k, 2) for k in range(0, 401)])
common008 = after_swap(x008)[0] * 100
REWRITES["n3-l5-008"] = (
    "Swapping salt water",
    r"Jar \(A\) holds 300 g of salt water that is 20% salt by mass. Jar \(B\) holds 200 g of salt water that is 45% salt by mass. Mei takes \(x\) g of salt water from each jar at the same time, and pours what she took from \(A\) into \(B\) and what she took from \(B\) into \(A\). Each jar then holds the same mass as before. Afterwards the two jars have the same percentage of salt.",
    [part("a", r"Find this percentage.", 2, "3.6", num(fstr(common008), u=PC),
          [r"Imagine pouring both jars into one large jar afterwards. Would the percentage of salt change?",
           r"The swap does not change the total salt or the total mass."],
          [("M", 1, r"If both jars have the same percentage, mixing them gives that percentage too. Total salt \(=60+90=150\) g in 500 g."),
           ("A", 1, r"\(\frac{150}{500}\times100\%=30\%\)")], "32.5"),
     part("b", r"Find \(x\).", 3, "3.6", num(fstr(x008), u="g"),
          [r"Jar \(A\) must end with 30% of 300 g as salt.",
           r"Jar \(A\) loses \(x\) g of 20% salt water and gains \(x\) g of 45% salt water."],
          [("M", 1, r"Jar \(A\) must end with \(0.3\times300=90\) g of salt, 30 g more than it started with."),
           ("M", 1, r"Each gram swapped adds \(0.45-0.20=0.25\) g of salt to jar \(A\)."),
           ("A", 1, r"\(0.25x=30\), so \(x=120\).")], "100")],
    [fstr(common008), fstr(x008)])
assert (common008, x008) == (30, 120)

# ------------------------------------------------- 3.1, d5: a rounded percentage jumps from 67% to 70%
cases = [(n, k) for n in range(1, 20000) for k in (round(0.67 * n) - 1, round(0.67 * n), round(0.67 * n) + 1)
         if 0 <= k <= n and pct_round(F(k, n)) == 67 and pct_round(F(k + 1, n + 1)) == 70]
assert len(cases) == 1
n708, k708 = cases[0]
now708 = n708 + 1
more708 = min(m for m in range(0, 100) if pct_round(F(k708 + 1 + m, now708 + m)) >= 80)
show708 = pct_round(F(k708 + 1 + 2, now708 + 2))
REWRITES["n3-l5-708"] = (
    "A rounded like rate",
    r"A video shows the percentage of its votes that are likes, rounded to the nearest whole number (a half rounds up). Every vote is either a like or a dislike. The video shows 67%. Then one more person votes, with a like, and the video shows 70%.",
    [part("a", r"How many votes are there now?", 3, "3.1", num(str(now708)),
          [r"One vote moved the percentage by about 3 percentage points. Is that a large or a small number of votes?",
           r"With \(n\) votes before, the like rate was close to \(\frac{2}{3}\) and one like adds roughly \(\frac{1}{3}\div(n+1)\) to it. Use this to narrow down \(n\), then test."],
          [("M", 1, r"Before, the rate was in \([66.5\%,\,67.5\%)\); after, in \([69.5\%,\,70.5\%)\): one like raised it by between 2 and 4 percentage points."),
           ("M", 1, r"One like raises \(\frac{k}{n}\) by \(\frac{n-k}{n(n+1)}\approx\frac{1}{3(n+1)}\), so \(n+1\) is about 8 to 16. Only \(n=9,12,15\) give a rate that rounds to 67% (\(\frac{6}{9},\frac{8}{12},\frac{10}{15}\))."),
           ("A", 1, r"\(\frac{7}{10}=70\%\) works, but \(\frac{9}{13}\approx69.2\%\) and \(\frac{11}{16}\approx68.8\%\) do not. There are 10 votes now.")], "9"),
     part("b", r"After that, every new vote is a like. How many more likes are needed before the video first shows 80% or more?", 3, "3.1", num(str(more708)),
          [r"You now know there are 7 likes out of 10 votes.",
           r"After \(m\) more likes the rate is \(\frac{7+m}{10+m}\). Test values of \(m\), remembering the rounding."],
          [("M", 1, r"After \(m\) more likes the rate is \(\frac{7+m}{10+m}\)."),
           ("M", 1, r"\(m=4\): \(\frac{11}{14}\approx78.6\%\), shown as 79%."),
           ("A", 1, r"\(m=5\): \(\frac{12}{15}=80\%\). 5 more likes.")], "4"),
     part("c", r"What percentage does the video show after the first 2 of these new likes?", 1, "3.1", num(str(show708), u=PC),
          [r"Count the likes and the votes after 2 more likes.",
           r"Write the fraction as a percentage."],
          [("A", 1, r"\(\frac{9}{12}=75\%\)")], "72")],
    [now708, more708, show708])
assert (n708, k708, more708, show708) == (9, 6, 5, 75)

# ------------------------------------------------- 3.4, d4: card payments, percentage points against percent
x710 = solve(lambda x: x * F(150, 125) - x == 4, [F(k, 2) for k in range(1, 200)])
cash_jan, cash_feb = 100 - x710, 125 - F(150, 100) * x710
cash710 = (cash_feb / cash_jan - 1) * 100
card_feb = x710 * F(150, 125)
cust710 = (1 - F(120, 100) * card_feb / (card_feb + 6)) * 100
REWRITES["n3-l5-710"] = (
    "Paying by card",
    r"Every customer at a café pays either by card or by cash. In January, \(x\%\) of the customers paid by card. In February, the number of customers was 25% higher than in January, and the number who paid by card was 50% higher than in January. The percentage of customers who paid by card rose by 4 percentage points.",
    [part("a", r"Find \(x\).", 4, "3.4", num(fstr(x710)),
          [r"What happens to a percentage when the part is multiplied by 1.5 and the whole by 1.25?",
           r"The card percentage is multiplied by \(\frac{1.5}{1.25}\). Compare that increase with the 4 percentage points."],
          [("M", 1, r"The card percentage in February is \(x\times\frac{1.5}{1.25}=1.2x\)."),
           ("M", 1, r"So it rose by \(0.2x\) percentage points."),
           ("M", 1, r"\(0.2x=4\)."),
           ("A", 1, r"\(x=20\)")], "16"),
     part("b", r"Find the percentage increase in the number of customers who paid by cash, from January to February.", 2, "3.4", num(fstr(cash710), u=PC),
          [r"Take 100 customers in January.",
           r"Work out the card and cash numbers for each month."],
          [("M", 1, r"January: 100 customers, 20 card, 80 cash. February: 125 customers, 30 card, 95 cash."),
           ("A", 1, r"\(\frac{15}{80}\times100\%=18.75\%\)")], "25"),
     part("c", r"In March, the percentage who paid by card was 6 percentage points higher than in February, and the number who paid by card was 20% higher than in February. Find the percentage decrease in the number of customers from February to March.", 2, "3.4", num(fstr(cust710), u=PC),
          [r"February's card percentage is 24%. What is March's?",
           r"Write the March card number in two ways: from February's number, and as a percentage of March's customers."],
          [("M", 1, r"With \(C\) customers in February, card users \(=0.24C\). In March, \(1.2\times0.24C=0.288C\) is 30% of the customers."),
           ("A", 1, r"March customers \(=0.288C\div0.3=0.96C\): a decrease of 4%.")], "20")],
    [fstr(x710), fstr(cash710), fstr(cust710)])
assert (x710, cash710, cust710) == (20, F(75, 4), 4)

# ------------------------------------------------- 3.5, d4: tax bands, working backwards
def tax(income):
    income = F(income)
    t = F(0)
    if income > 20000:
        t += F(10, 100) * (min(income, 50000) - 20000)
    if income > 50000:
        t += F(20, 100) * (income - 50000)
    return t


mei712 = solve(lambda i: tax(i) == 5000, range(0, 200001, 100))
rise712 = (tax(F(125, 100) * mei712) / tax(mei712) - 1) * 100
ben712 = solve(lambda i: tax(i) == F(10, 100) * i, range(20100, 200001, 100))
REWRITES["n3-l5-712"] = (
    "Income tax in bands",
    r"In a country, yearly income tax is worked out like this: there is no tax on the first $20 000 of income; the next $30 000 (the part from $20 000 to $50 000) is taxed at 10%; any income above $50 000 is taxed at 20%.",
    [part("a", r"Mei pays $5000 in tax for a year. Find her yearly income, in dollars.", 3, "3.5", num(str(mei712), u="$"),
          [r"What is the most tax anyone with an income of $50 000 or less can pay?",
           r"The rest of her tax comes from the 20% band."],
          [("M", 1, r"The 10% band gives at most \(10\%\times30\,000=\$3000\), so Mei earns more than $50 000."),
           ("M", 1, r"The other $2000 is 20% of her income above $50 000, which is \(2000\div0.2=\$10\,000\)."),
           ("A", 1, r"Income \(=\$60\,000\)")], "50000"),
     part("b", r"Her income then rises by 25%. Find the percentage increase in her tax.", 2, "3.5", num(fstr(rise712), u=PC),
          [r"Find her new income and work out the tax band by band.",
           r"Compare the new tax with $5000."],
          [("M", 1, r"New income \(\$75\,000\): tax \(=3000+20\%\times25\,000=\$8000\)."),
           ("A", 1, r"Increase \(=\frac{3000}{5000}\times100\%=60\%\)")], "25"),
     part("c", r"Ben earns more than $20 000, and his tax is exactly 10% of his whole income. Find his yearly income, in dollars.", 2, "3.5", num(str(ben712), u="$"),
          [r"If Ben earned $50 000 or less, could his tax be 10% of all his income?",
           r"Above $50 000, write his tax with an unknown income and set it equal to 10% of the income."],
          [("M", 1, r"Up to $50 000 the first $20 000 is untaxed, so the tax is less than 10% of the income. Above it: \(3000+0.2(I-50\,000)=0.1I\)."),
           ("A", 1, r"\(0.1I=7000\), so \(I=\$70\,000\).")], "50000")],
    [mei712, fstr(rise712), ben712])
assert (mei712, rise712, ben712) == (60000, 60, 70000)

# ------------------------------------------------- 3.6, d4: one free in every four against 20% off
def pay_p(n):
    return n - n // 4


def pay_q(n, d=20):
    return F(100 - d, 100) * n


cheaper714 = len([n for n in range(1, 21) if pay_p(n) < pay_q(n)])
same714 = len([n for n in range(1, 21) if pay_p(n) == pay_q(n)])
cheaper22 = len([n for n in range(1, 21) if pay_p(n) < pay_q(n, 22)])
REWRITES["n3-l5-714"] = (
    "One free or 20% off",
    r"Two shops sell the same pen at the same full price. Shop \(P\) gives one pen free in every complete group of 4 pens a customer takes, so 9 pens cost the same as 7 at full price. Shop \(Q\) gives 20% off every pen.",
    [part("a", r"For how many whole numbers \(n\) from 1 to 20 is it strictly cheaper to buy \(n\) pens at Shop \(P\) than at Shop \(Q\)?", 4, "3.6", num(str(cheaper714)),
          [r"At Shop \(Q\) you save 20% of the full price of \(n\) pens. At Shop \(P\) you save the price of one pen per complete group of 4.",
           r"Shop \(P\) is cheaper when the number of free pens is more than \(0.2n\). Go through the groups \(n=4\) to 7, 8 to 11, and so on."],
          [("M", 1, r"Saving at \(P\): one pen per complete group of 4. Saving at \(Q\): \(0.2n\) pens. \(P\) is cheaper when free pens \(>0.2n\)."),
           ("M", 1, r"\(n=1\) to 3: no free pen, \(Q\) cheaper. One free pen beats \(0.2n\) only for \(n<5\): \(n=4\)."),
           ("M", 1, r"Two free (\(n=8\) to 11) beats \(0.2n\) for \(n<10\): 8, 9. Three free (12 to 15) for \(n<15\): 12, 13, 14. Four free (16 to 19): all four. Five free at 20: \(5>4\)."),
           ("A", 1, r"\(1+2+3+4+1=11\) values.")], "5"),
     part("b", r"For how many whole numbers \(n\) from 1 to 20 do the two shops charge the same for \(n\) pens?", 1, "3.6", num(str(same714)),
          [r"Look for the boundary cases in part (a).",
           r"The number of free pens must equal \(0.2n\) exactly."],
          [("A", 1, r"\(n=5,10,15\): 3 values.")], "4"),
     part("c", r"Shop \(Q\) changes its offer to 22% off every pen. Now for how many whole numbers \(n\) from 1 to 20 is Shop \(P\) strictly cheaper?", 2, "3.6", num(str(cheaper22)),
          [r"Shop \(P\) is now cheaper when the free pens are more than \(0.22n\).",
           r"Check the values from part (a) again; which of them no longer work?"],
          [("M", 1, r"Of the 11 values from (a), 14 (\(3<3.08\)) and 19 (\(4<4.18\)) fail; the rest still work (for example \(n=9\): \(2>1.98\), \(n=18\): \(4>3.96\))."),
           ("A", 1, r"9 values.")], "11")],
    [cheaper714, same714, cheaper22])
assert (cheaper714, same714, cheaper22) == (11, 3, 9)

# ------------------------------------------------- 3.1, d4: exact percentages force the group sizes
sols716 = [(b, g) for b in range(1, 150) for g in range(1, 150 - b)
           if (35 * b) % 100 == 0 and (60 * g) % 100 == 0 and (45 * (b + g)) % 100 == 0
           and 35 * b + 60 * g == 45 * (b + g)]
assert len(sols716) == 1
b716, g716 = sols716[0]
fans = F(35, 100) * b716 + F(60, 100) * g716
girls_frac = F(60, 100) * g716 / fans
left716 = solve(lambda x: fans == F(1, 2) * (b716 + g716 - x), range(0, b716))
boys_pct = F(35, 100) * b716 / (b716 - left716) * 100
REWRITES["n3-l5-716"] = (
    "Exact percentages in a survey",
    r"Fewer than 150 students took part in a survey. Exactly 35% of the boys, exactly 60% of the girls and exactly 45% of all the students said that they like football.",
    [part("a", r"How many students took part in the survey?", 4, "3.1", num(str(b716 + g716)),
          [r"The numbers of boys and girls are linked by the 45% overall. Find their ratio.",
           r"35% of the boys must be a whole number, and so must 60% of the girls. What must the number of boys be a multiple of?"],
          [("M", 1, r"\(0.35b+0.6g=0.45(b+g)\) gives \(0.15g=0.1b\), so \(b:g=3:2\)."),
           ("M", 1, r"35% of \(b\) is whole only if \(b\) is a multiple of 20; and \(b\) is a multiple of 3, so \(b\) is a multiple of 60."),
           ("M", 1, r"\(b=60\), \(g=40\) gives 100 students; the next case, \(b=120\), gives 200, too many."),
           ("A", 1, r"100 students")], "50"),
     part("b", r"What fraction of the students who like football are girls? Give your answer in its simplest form.", 2, "3.1",
          frac(f"{girls_frac.numerator}/{girls_frac.denominator}", r"\frac{%d}{%d}" % (girls_frac.numerator, girls_frac.denominator)),
          [r"Find the number of boys and the number of girls who like football.",
           r"Divide by the total number who like football."],
          [("M", 1, r"Boys: 35% of 60 \(=21\). Girls: 60% of 40 \(=24\). Total 45."),
           ("A", 1, r"\(\frac{24}{45}=\frac{8}{15}\)")], "24/100"),
     part("c", r"Some boys who do not like football then leave the survey. Now exactly half of the students still in the survey like football. What percentage of the boys still in the survey like football?", 3, "3.1", num(fstr(boys_pct), u=PC),
          [r"The number who like football does not change.",
           r"45 students must now be half of those left."],
          [("M", 1, r"45 is half of those left, so 90 students are left: 10 boys left."),
           ("M", 1, r"50 boys are left, and all 21 boys who like football are still there."),
           ("A", 1, r"\(\frac{21}{50}\times100\%=42\%\)")], "35")],
    [b716 + g716, f"{girls_frac.numerator}/{girls_frac.denominator}", fstr(boys_pct)])
assert (b716, g716, left716, boys_pct) == (60, 40, 10, 42)

# ------------------------------------------------- 3.2, d4: better in each group, worse overall
p_pass = 18 + 15
x718 = min(x for x in range(0, 51) if (80 * x) % 100 == 0 and (40 * (50 - x)) % 100 == 0
           and F(80, 100) * x + F(40, 100) * (50 - x) > p_pass)
rate718 = (F(80, 100) * x718 + F(40, 100) * (50 - x718)) / 50 * 100
q_next = F(80, 100) * 40 + F(40, 100) * 10
y718 = min(y for y in range(0, 51) if (90 * y) % 100 == 0 and (50 * (50 - y)) % 100 == 0
           and F(90, 100) * y + F(50, 100) * (50 - y) >= q_next)
REWRITES["n3-l5-718"] = (
    "Better in each group, worse overall",
    r"Two tuition centres, \(P\) and \(Q\), each have 50 students, all in Secondary 1 or Secondary 2. At \(P\), 18 of its 20 Secondary 1 students and 15 of its 30 Secondary 2 students passed a test. At \(Q\), exactly 80% of the Secondary 1 students and exactly 40% of the Secondary 2 students passed. So \(P\) has the higher pass rate for each level.",
    [part("a", r"\(Q\) has \(x\) Secondary 1 students. Find the smallest value of \(x\) for which \(Q\)'s overall pass rate is higher than \(P\)'s.", 4, "3.2", num(str(x718)),
          [r"Find \(P\)'s overall pass rate. Why can \(Q\) still beat it?",
           r"Write \(Q\)'s number of passes in terms of \(x\). Also, 80% of \(x\) must be a whole number."],
          [("M", 1, r"\(P\): 33 passes out of 50, which is 66%. \(Q\) can beat this by having more of its students in the level with high pass rates."),
           ("M", 1, r"\(Q\)'s passes: \(0.8x+0.4(50-x)=20+0.4x\). Need \(20+0.4x>33\), so \(x>32.5\)."),
           ("M", 1, r"80% of \(x\) is whole only if \(x\) is a multiple of 5 (then 40% of \(50-x\) is whole too)."),
           ("A", 1, r"\(x=35\)")], "33"),
     part("b", r"For this value of \(x\), find \(Q\)'s overall pass rate.", 1, "3.2", num(fstr(rate718), u=PC),
          [r"Count \(Q\)'s passes.",
           r"Write the passes out of 50 as a percentage."],
          [("A", 1, r"\(28+6=34\) passes: \(\frac{34}{50}=68\%\)")], "66"),
     part("c", r"Next year, \(Q\) has 40 Secondary 1 and 10 Secondary 2 students, with the same pass rates of 80% and 40%. \(P\) again has 50 students, with pass rates of exactly 90% for Secondary 1 and exactly 50% for Secondary 2. Find the least number of Secondary 1 students \(P\) must have for its overall pass rate to be at least as high as \(Q\)'s.", 3, "3.2", num(str(y718)),
          [r"Find \(Q\)'s number of passes next year.",
           r"Write \(P\)'s passes in terms of its number of Secondary 1 students \(y\), and remember that 90% of \(y\) must be whole."],
          [("M", 1, r"\(Q\): \(32+4=36\) passes."),
           ("M", 1, r"\(P\): \(0.9y+0.5(50-y)=25+0.4y\ge36\), so \(y\ge27.5\)."),
           ("A", 1, r"90% of \(y\) is whole only if \(y\) is a multiple of 10: \(y=30\) (27 + 10 = 37 passes).")], "28")],
    [x718, fstr(rate718), y718])
assert (x718, rate718, y718) == (35, 68, 30)

# ------------------------------------------------- 3.3, d4: 150% for right, 50% for wrong
def final_score(start, answers):
    s = F(start)
    for right in answers:
        s *= F(3, 2) if right else F(1, 2)
    return s


right720 = {sum(a) for a in product((0, 1), repeat=6) if final_score(64, a) == 27}
assert len(right720) == 1
right720 = right720.pop()
pct720 = {final_score(1, a) * 100 for a in product((0, 1), repeat=4) if sum(a) == 2}
assert len(pct720) == 1
pct720 = pct720.pop()
fewest720 = min(c for c in range(11) if F(3, 2) ** c * F(1, 2) ** (10 - c) >= 1)
REWRITES["n3-l5-720"] = (
    "A quiz where scores multiply",
    r"In a quiz game, each right answer makes a player's score 150% of what it was just before, and each wrong answer makes it 50% of what it was just before.",
    [part("a", r"Ali starts with 64 points and answers 6 questions. He ends with 27 points. How many of the 6 questions did he answer correctly?", 3, "3.3", num(str(right720)),
          [r"Write 150% and 50% as fractions. Does the order of the answers matter?",
           r"With \(r\) right answers, the score is \(64\times\left(\frac{3}{2}\right)^r\times\left(\frac{1}{2}\right)^{6-r}\). Simplify."],
          [("M", 1, r"Each right answer multiplies by \(\frac{3}{2}\) and each wrong one by \(\frac{1}{2}\), in any order."),
           ("M", 1, r"With \(r\) right answers: \(64\times\frac{3^r}{2^6}=3^r\)."),
           ("A", 1, r"\(3^r=27\), so \(r=3\).")], "4"),
     part("b", r"Mei answers 4 questions and gets exactly 2 right. Her final score is what percentage of her starting score?", 2, "3.3", num(fstr(pct720), u=PC),
          [r"Multiply the four multipliers together.",
           r"\(\frac{3}{2}\times\frac{3}{2}\times\frac{1}{2}\times\frac{1}{2}\)"],
          [("M", 1, r"\(\left(\frac{3}{2}\right)^2\left(\frac{1}{2}\right)^2=\frac{9}{16}\)"),
           ("A", 1, r"\(56.25\%\): getting half right still loses points.")], "100"),
     part("c", r"A player answers 10 questions. What is the least number of right answers needed for the final score to be at least as large as the starting score?", 3, "3.3", num(str(fewest720)),
          [r"With \(r\) right answers out of 10, write the overall multiplier as one fraction.",
           r"You need \(3^r\) to be at least \(2^{10}\)."],
          [("M", 1, r"The overall multiplier is \(\frac{3^r}{2^{10}}=\frac{3^r}{1024}\)."),
           ("M", 1, r"\(3^6=729<1024\)"),
           ("A", 1, r"\(3^7=2187\ge1024\): at least 7 right answers.")], "5")],
    [right720, fstr(pct720), fewest720])
assert (right720, pct720, fewest720) == (3, F(225, 4), 7)


if __name__ == "__main__":
    sys.exit(run(REWRITES, DIFFICULTY, verify_only="--verify" in sys.argv))
