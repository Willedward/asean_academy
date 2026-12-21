"""Stage 3 round 4: rewrite overrated Secondary 2 N7 hard questions (21 December 2026).

Every answer below is recomputed by brute force or exact arithmetic, independently of the
worked solutions, and each search also checks that no other value fits the wording. Keys,
outcomes, total marks and number of parts are kept. n7-l5-505 keeps its number-line figure:
the new question still describes the solution set -3 <= x < 8 that the figure shows.

    python rewrite_stage3_sec2_n7.py            # verify, write, metadata, packets, mock pins
    python rewrite_stage3_sec2_n7.py --verify   # verify only
"""
from __future__ import annotations

import math
import sys
from fractions import Fraction as F

from lib import frac, num, part
import stage3_assets
import stage3_sec2_common
from stage3_sec2_common import one, run

REWRITES = []  # (key, difficulty, title, stem, parts, check)
TOPICS_OVERRIDE = {}
DIFFICULTY = {  # audited labels (independent audit, 21 Dec 2026)
    "n7-l4-501": 4,
    "n7-l4-519": 4,
    "n7-l4-520": 3,
    "n7-l4-521": 4,
    "n7-l4-757": 3,
    "n7-l4-758": 4,
    "n7-l4-759": 3,
    "n7-l4-760": 3,
    "n7-l4-761": 4,
    "n7-l4-762": 3,
    "n7-l4-763": 4,
    "n7-l4-764": 3,
    "n7-l4-770": 3,
    "n7-l5-503": 3,
    "n7-l5-504": 4,
    "n7-l5-505": 4,
    "n7-l5-508": 4,
    "n7-l5-765": 3,
    "n7-l5-766": 4,
    "n7-l5-767": 3,
    "n7-l5-768": 3,
    "n7-l5-771": 4,
    "n7-l5-772": 4,
}
ASSETS = {"n7-l5-505": True}


def fs(x):
    x = F(x)
    return str(x.numerator) if x.denominator == 1 else f"{x.numerator}/{x.denominator}"


def ds(x):
    """A terminating decimal as text, e.g. 14.2."""
    x = F(x)
    if x.denominator == 1:
        return str(x.numerator)
    s = f"{float(x):.6f}".rstrip("0")
    assert F(s) == x, x
    return s


GRID = sorted({F(p, q) for p in range(1, 121) for q in range(1, 13)})   # positive rationals

# ------------------------------------------------------------------ n7-l4-501 (d4): the escalator
# N steps visible; r = (escalator speed)/(Ann's stepping rate). Ann: N = 30 + 30r. Ben (twice Ann's rate): N = 40 + 20r.
n501 = one({N for N in range(1, 500) for r in GRID if N == 30 + 30 * r and N == 40 + 20 * r})
assert n501 == 60
REWRITES.append(("n7-l4-501", 4, "Walking down a moving escalator",
    None,
    [part(None, r"An escalator moves downwards at a steady speed. Ann walks down the moving escalator, stepping at a steady rate, and steps on exactly 30 steps on her way from the top to the bottom. Ben walks down the same moving escalator, stepping at twice Ann's rate, and steps on exactly 40 steps. How many steps of the escalator are visible between the top and the bottom?", 4, "7.10",
          num(str(n501)),
          [r"While Ann walks, the escalator also carries her down. Let \(N\) be the number of visible steps and compare how far the escalator moves while Ann takes 30 steps.",
           r"Let the escalator move \(r\) steps in the time Ann takes one step. Ben takes one step in half that time, so the escalator moves \(\frac{r}{2}\) steps per step of Ben's. Write \(N\) in two ways."],
          [("M", 1, r"Let the escalator move \(r\) steps while Ann takes one step. Then \(N=30+30r\)."),
           ("M", 1, r"Ben steps twice as fast, so the escalator moves \(\frac{r}{2}\) steps per step of Ben's: \(N=40+40\times\frac{r}{2}=40+20r\)."),
           ("M", 1, r"$$30+30r=40+20r\;\Rightarrow\;r=1$$"),
           ("A", 1, r"$$N=30+30=60$$")], "35")],
    [n501]))

# ------------------------------------------------------------------ n7-l4-519 (d4): pumps against an inflow
# V = full tank, w = inflow per hour, both in "pump-hours". 4*15 = V + 15w, 7*6 = V + 6w.
pairs519 = {(V, w) for V in range(1, 200) for w in (F(k, 4) for k in range(0, 200))
            if 4 * 15 == V + 15 * w and 7 * 6 == V + 6 * w}
V519, w519 = one(pairs519)
pumps519 = one(n for n in range(1, 500) if 3 * n == V519 + 3 * w519)
assert (V519, w519, pumps519) == (30, 2, 12)
REWRITES.append(("n7-l4-519", 4, "Pumping out a tank that is still filling",
    None,
    [part(None, r"A tank is full of water. A pipe keeps pouring water into the tank at a steady rate, and is never turned off. Some identical pumps, each removing water at the same steady rate, are switched on together to empty the tank. With 4 pumps the tank is empty after exactly 15 hours. With 7 pumps it is empty after exactly 6 hours. How many pumps are needed to empty the full tank in exactly 3 hours?", 4, "7.10",
          num(str(pumps519)),
          [r"Measure water in pump-hours (the amount one pump removes in one hour). There are two unknowns: the water in the full tank and the water the pipe adds each hour.",
           r"In 15 hours, 4 pumps remove the full tank plus 15 hours of inflow. Write a similar equation for 7 pumps, then subtract."],
          [("M", 1, r"Let the full tank hold \(V\) and the pipe add \(w\) each hour (in pump-hours). \(60=V+15w\) and \(42=V+6w\)."),
           ("M", 1, r"Subtracting: \(18=9w\), so \(w=2\) and \(V=30\)."),
           ("M", 1, r"With \(n\) pumps for 3 hours: \(3n=30+3\times2=36\)."),
           ("A", 1, r"$$n=12$$")], "14")],
    [pumps519]))

# ------------------------------------------------------------------ n7-l4-520 (d4): exactly three integer solutions
def sols520(a):
    return [x for x in range(-100, 101) if 3 * x - a > 0 and 5 - 2 * x >= -7]


as520 = [a for a in range(0, 400) if len(sols520(a)) == 3]
assert as520 == [9, 10, 11]
REWRITES.append(("n7-l4-520", 4, "Exactly three integer solutions",
    None,
    [part(None, r"\(a\) is a whole number. Exactly three integers \(x\) satisfy both of the inequalities \(3x-a>0\) and \(5-2x\ge-7\). How many possible values of \(a\) are there?", 4, "7.6",
          num(str(len(as520))),
          [r"Solve each inequality for \(x\). One gives a fixed upper limit; the other has a lower limit that depends on \(a\).",
           r"The three integers must be the three largest ones allowed by the upper limit. Where can \(\frac{a}{3}\) lie? Be careful with \(>\) and \(\ge\) at the ends."],
          [("M", 1, r"\(5-2x\ge-7\) gives \(x\le6\); \(3x-a>0\) gives \(x>\frac{a}{3}\)."),
           ("M", 1, r"The three integers must be \(4,5,6\): so 4 must be allowed and 3 must not be."),
           ("M", 1, r"\(3\le\frac{a}{3}<4\), so \(9\le a<12\)."),
           ("A", 1, r"\(a=9,10,11\): 3 values")], "2")],
    [len(as520)]))

# ------------------------------------------------------------------ n7-l4-521 (d4): two cars passing
# u, v speeds, t meeting time. After meeting, P-car covers v*t in 4 h: 4u = v t; Q-car covers u*t in 9 h: 9v = u t.
ts521 = {t for t in (F(k, 4) for k in range(1, 400)) for s in GRID if 4 == s * t and 9 * s == t}   # s = v/u
assert one(ts521) == 6
REWRITES.append(("n7-l4-521", 4, "Two cars passing on a road",
    None,
    [part(None, r"Two cars set off at the same time, one from town \(P\) towards town \(Q\), and the other from \(Q\) towards \(P\), along the same road. Each car travels at its own steady speed. After the cars pass each other, the car from \(P\) takes another 4 hours to reach \(Q\), and the car from \(Q\) takes another 9 hours to reach \(P\). How many hours after setting off did the cars pass each other?", 5, "7.9",
          num(str(one(ts521)), u="hours"),
          [r"Let the cars pass after \(t\) hours, with speeds \(u\) km/h (from \(P\)) and \(v\) km/h (from \(Q\)). After passing, each car covers the distance the other car covered before passing.",
           r"This gives \(4u=vt\) and \(9v=ut\). Eliminate the speeds by dividing one equation by the other."],
          [("M", 1, r"After passing, the car from \(P\) covers what the car from \(Q\) covered in \(t\) hours: \(4u=vt\)."),
           ("M", 1, r"Similarly, the car from \(Q\) covers what the car from \(P\) covered: \(9v=ut\)."),
           ("M", 1, r"Dividing: \(\frac{u}{v}=\frac{t}{4}\) and \(\frac{u}{v}=\frac{9}{t}\), so \(\frac{t}{4}=\frac{9}{t}\) and \(t^2=36\)."),
           ("M", 1, r"$$t^2-36=0\;\Rightarrow\;(t-6)(t+6)=0$$"),
           ("A", 1, r"\(t>0\), so \(t=6\) hours.")], "6.5")],
    [one(ts521)]))

# ------------------------------------------------------------------ n7-l4-757 (d4): an age riddle
ages757 = [(A, B) for A in range(1, 121) for B in range(1, 121)
           if A > B and 2 * B - A > 0 and A == 2 * (2 * B - A) and A + B == 63]
A757, B757 = one(ages757)
assert (A757, B757, 2 * B757 - A757) == (36, 27, 18)
REWRITES.append(("n7-l4-757", 4, "When Ali was as old as Ben is now",
    r"Ali is older than Ben. Ali is now twice as old as Ben was when Ali was as old as Ben is now. The sum of their present ages is 63 years.",
    [part("a", r"Find Ali's present age, in years.", 4, "7.10",
          num(str(A757), u="years"),
          [r"Let their present ages be \(a\) and \(b\). How many years ago was Ali \(b\) years old, and how old was Ben then?",
           r"Ali was \(b\) years old \(a-b\) years ago. Ben was then \(b-(a-b)=2b-a\) years old."],
          [("M", 1, r"Ali was \(b\) years old \(a-b\) years ago, when Ben was \(b-(a-b)=2b-a\)."),
           ("M", 1, r"$$a=2(2b-a)\;\Rightarrow\;3a=4b$$"),
           ("M", 1, r"With \(a+b=63\): \(a+\frac{3a}{4}=63\), so \(7a=252\)."),
           ("A", 1, r"$$a=36$$")], "42"),
     part("b", r"How old was Ben when Ali was as old as Ben is now?", 1, "7.10",
          num(str(2 * B757 - A757), u="years"),
          [r"Ben is now 27. How many years ago was Ali 27?", r"\(2b-a\)"],
          [("A", 1, r"\(36-27=9\) years ago, Ben was \(27-9=18\).")], "27")],
    [A757, 2 * B757 - A757]))

# ------------------------------------------------------------------ n7-l4-758 (d4): a quiz with penalties
unans758 = sorted({25 - c - w for c in range(26) for w in range(26 - c) if 4 * c - w == 62})
scores758 = {4 * c - w for c in range(26) for w in range(26 - c)}
missing758 = [s for s in range(80, 101) if s not in scores758]
assert unans758 == [2, 7] and missing758 == [89, 93, 94, 97, 98, 99]
REWRITES.append(("n7-l4-758", 4, "Scores in a quiz with penalties",
    r"A quiz has 25 questions. Each correct answer scores 4 marks, each wrong answer loses 1 mark, and a question left unanswered scores 0.",
    [part("a", r"Ali's total score is 62. What is the greatest number of questions he could have left unanswered?", 3, "7.10",
          num(str(max(unans758))),
          [r"Let Ali have \(c\) correct and \(w\) wrong answers. Write one equation for the score and one inequality for the number of questions.",
           r"\(w=4c-62\) must be 0 or more, and \(c+w\le25\). Which values of \(c\) are possible?"],
          [("M", 1, r"\(4c-w=62\), so \(w=4c-62\ge0\), giving \(c\ge16\)."),
           ("M", 1, r"\(c+w=5c-62\le25\) gives \(c\le17\). \(c=16\): \(w=2\), unanswered \(7\). \(c=17\): \(w=6\), unanswered \(2\)."),
           ("A", 1, r"The greatest number left unanswered is 7.")], "9"),
     part("b", r"How many of the whole-number scores from 80 to 100 (inclusive) are impossible to get?", 2, "7.10",
          num(str(len(missing758))),
          [r"For a fixed number of correct answers \(c\), what is the highest and the lowest score possible?",
           r"With \(c\) correct, the score runs from \(4c-(25-c)=5c-25\) up to \(4c\). List these ranges for \(c=21,22,23,24,25\)."],
          [("M", 1, r"With \(c\) correct the score is from \(5c-25\) to \(4c\): \(c=25\): 100; \(c=24\): 95 to 96; \(c=23\): 90 to 92; \(c=22\): 85 to 88; \(c=21\): 80 to 84. Fewer correct answers give at most 80."),
           ("A", 1, r"Impossible: 89, 93, 94, 97, 98, 99, so 6 scores.")], "4")],
    [max(unans758), len(missing758)]))

# ------------------------------------------------------------------ n7-l4-759 (d4): sharing pencils
ns759 = [n for n in range(1, 1000) if 5 * (n - 1) + 1 <= 3 * n + 20 <= 5 * (n - 1) + 4]
assert ns759 == [11, 12]
REWRITES.append(("n7-l4-759", 4, "Sharing out pencils",
    r"A teacher shares a box of pencils among some pupils. If each pupil gets 3 pencils, there are 20 pencils left over. If instead she gives 5 pencils to each pupil in turn, every pupil gets 5 pencils except the last pupil, who gets at least one pencil but fewer than 5.",
    [part("a", r"Find the greatest possible number of pupils.", 3, "7.6",
          num(str(max(ns759))),
          [r"Let there be \(n\) pupils, so there are \(3n+20\) pencils. In the second sharing, how many pencils do the first \(n-1\) pupils get?",
           r"The last pupil gets \(3n+20-5(n-1)\) pencils, which is at least 1 and at most 4."],
          [("M", 1, r"The last pupil gets \(3n+20-5(n-1)=25-2n\) pencils."),
           ("M", 1, r"$$1\le25-2n\le4\;\Rightarrow\;10.5\le n\le12$$"),
           ("A", 1, r"\(n=11\) or \(12\); the greatest is 12.")], "13"),
     part("b", r"Find the smallest possible number of pencils in the box.", 2, "7.6",
          num(str(3 * min(ns759) + 20)),
          [r"Use the smallest possible number of pupils from part (a).", r"\(3\times11+20\)"],
          [("M", 1, r"The smallest possible number of pupils is 11."),
           ("A", 1, r"$$3\times11+20=53$$")], "56")],
    [max(ns759), 3 * min(ns759) + 20]))

# ------------------------------------------------------------------ n7-l4-760 (d4): a taxi fare
def fare760(d):                                    # d in km, d > 1
    return F(3) + F(1, 4) * math.ceil((d - 1) / F(2, 5))


ali760 = [F(m, 1000) for m in range(1001, 30001) if fare760(F(m, 1000)) == F(45, 4)]
ben760 = {fare760(d + 2) for d in ali760}
assert max(ali760) == F(71, 5) and min(ali760) == F(13801, 1000) and ben760 == {F(25, 2)}
REWRITES.append(("n7-l4-760", 4, "A taxi fare",
    r"A taxi charges \$3.00 for the first kilometre. After the first kilometre, it charges \$0.25 for every 400 m, or part of 400 m, that it travels. For example, a journey of 1.5 km costs \$3.50.",
    [part("a", r"Ali's taxi fare is \$11.25. Find the greatest possible length of his journey, in km.", 3, "7.6",
          num(ds(max(ali760)), u="km"),
          [r"How many charges of \$0.25 make up the fare after the first \$3.00?",
           r"There are 33 charges, so the distance after the first kilometre is more than \(32\times0.4\) km but at most \(33\times0.4\) km."],
          [("M", 1, r"\(11.25-3=8.25=33\times0.25\), so there are 33 charges of \$0.25."),
           ("M", 1, r"If the journey is \(d\) km, then \(32\times0.4<d-1\le33\times0.4\), so \(13.8<d\le14.2\)."),
           ("A", 1, r"The greatest possible length is 14.2 km.")], "14.6"),
     part("b", r"Ben's journey is exactly 2 km longer than Ali's. Find Ben's taxi fare, in dollars.", 2, "7.6",
          num(ds(one(ben760))),
          [r"Use the range of Ali's journey from part (a) to find the range of Ben's journey.",
           r"\(15.8<\) Ben's distance \(\le16.2\). How many lots of 400 m is that after the first kilometre?"],
          [("M", 1, r"\(15.8<\) Ben's distance \(\le16.2\), so after the first kilometre he travels more than \(14.8=37\times0.4\) km but at most \(15.2=38\times0.4\) km: always 38 charges."),
           ("A", 1, r"$$3+38\times0.25=\$12.50$$")], "11.75")],
    [ds(max(ali760)), ds(one(ben760))]))

# ------------------------------------------------------------------ n7-l4-761 (d4): one point on every line
def line761(k):                                     # (k+2)x + (1-k)y = 3k + 9
    return (k + 2, 1 - k, 3 * k + 9)


assert all(a * 4 + b * 1 == c for a, b, c in map(line761, range(-20, 21)))
(a0, b0, c0), (a1, b1, c1) = line761(0), line761(1)
det = a0 * b1 - a1 * b0
P761 = (F(c0 * b1 - c1 * b0, det), F(a0 * c1 - a1 * c0, det))
k761 = one(k for k in range(-50, 51) if line761(k)[0] == 0)
assert P761 == (4, 1) and k761 == -2 and line761(k761)[1] != 0
REWRITES.append(("n7-l4-761", 4, "One point on every line",
    r"For each value of the constant \(k\), the equation \((k+2)x+(1-k)y=3k+9\) is the equation of a straight line.",
    [part("a", r"Find the value of \(k\) for which the line is parallel to the \(x\)-axis.", 2, "7.7",
          num(str(k761)),
          [r"A line parallel to the \(x\)-axis has an equation of the form \(y=\text{constant}\).",
           r"The \(x\)-term must disappear."],
          [("M", 1, r"The line is parallel to the \(x\)-axis when the coefficient of \(x\) is 0: \(k+2=0\)."),
           ("A", 1, r"\(k=-2\) (the line is then \(3y=3\), that is, \(y=1\)).")], "1"),
     part("b", r"All of these lines pass through the same point \(P\). Find the \(x\)-coordinate of \(P\).", 3, "7.8",
          num(str(P761[0])),
          [r"Any two of the lines meet at \(P\). Choose two values of \(k\) that make the equations simple.",
           r"Try \(k=1\) (the \(y\)-term disappears) together with the line from part (a)."],
          [("M", 1, r"\(k=1\) gives \(3x=12\), so \(x=4\)."),
           ("M", 1, r"\(k=-2\) gives \(y=1\). Both lines pass through \(P\), so \(P=(4,1)\)."),
           ("A", 1, r"Check: \((k+2)\times4+(1-k)\times1=3k+9\) for every \(k\). The \(x\)-coordinate is 4.")], "3")],
    [k761, P761[0]]))

# ------------------------------------------------------------------ n7-l4-762 (d4): cutting a triangle in half
C762 = (F(4), F(6))                                  # x + y = 10 meets y = 2x - 2
assert C762[0] + C762[1] == 10 and C762[1] == 2 * C762[0] - 2
A762, B762 = F(1), F(10)                             # x-intercepts of y = 2x - 2 and x + y = 10
total762 = (B762 - A762) * C762[1] / 2
ms762 = set()
for m in (F(k, 8) for k in range(-400, 401) if k):
    p = C762[0] - C762[1] / m                        # where the line through C with gradient m meets y = 0
    if A762 < p < B762 and (p - A762) * C762[1] / 2 == total762 / 2:
        ms762.add(m)
assert total762 == 27 and one(ms762) == -4
REWRITES.append(("n7-l4-762", 4, "Cutting a triangle in half",
    r"The lines \(x+y=10\) and \(y=2x-2\) and the \(x\)-axis enclose a triangle.",
    [part("a", r"Find the \(y\)-coordinate of the point where the lines \(x+y=10\) and \(y=2x-2\) meet.", 2, "7.8",
          num(str(C762[1])),
          [r"Substitute \(y=2x-2\) into \(x+y=10\).", r"\(x+2x-2=10\)"],
          [("M", 1, r"$$x+2x-2=10\;\Rightarrow\;x=4$$"),
           ("A", 1, r"$$y=2\times4-2=6$$")], "4"),
     part("b", r"A straight line passes through the point found in part (a) and divides the triangle into two parts of equal area. Find the gradient of this line.", 3, "7.7",
          num(str(one(ms762))),
          [r"The line cuts the triangle into two smaller triangles with the same height. What must be true about their bases on the \(x\)-axis?",
           r"The two bases must be equal, so the line passes through the midpoint of the side on the \(x\)-axis."],
          [("M", 1, r"The triangle's base on the \(x\)-axis runs from \((1,0)\) to \((10,0)\)."),
           ("M", 1, r"Both parts are triangles with the same height 6, so their bases are equal: the line passes through the midpoint \((5.5,0)\)."),
           ("A", 1, r"$$\text{gradient}=\frac{6-0}{4-5.5}=-4$$")], "4")],
    [C762[1], one(ms762)]))

# ------------------------------------------------------------------ n7-l4-763 (d4): two copying mistakes
# Correct system: a x + 5y = 15, 4x - b y = -2. Ali (wrong a) got (7, 10); Ben (wrong b) got (2, 1).
b763 = one(b for b in range(-50, 51) if 4 * 7 - b * 10 == -2)
a763 = one(a for a in range(-50, 51) if a * 2 + 5 * 1 == 15)
sol763 = [(x, y) for x in (F(k, 2) for k in range(-60, 61)) for y in (F(k, 10) for k in range(-200, 201))
          if a763 * x + 5 * y == 15 and 4 * x - b763 * y == -2]
x763, y763 = one(sol763)
area763 = (F(15, 5) - F(2, b763)) * x763 / 2       # y-intercepts 3 and 2/3, meeting point at x = 1
assert (a763, b763, x763, y763, area763) == (5, 3, 1, 2, F(7, 6))
assert a763 * 7 + 5 * 10 != 15 and 4 * 2 - b763 * 1 != -2   # neither wrong answer solves the correct system
REWRITES.append(("n7-l4-763", 4, "Two copying mistakes",
    r"Ali and Ben try to solve the simultaneous equations \(ax+5y=15\) and \(4x-by=-2\), where \(a\) and \(b\) are constants. Ali copies the value of \(a\) wrongly but everything else correctly, and he correctly solves the equations he wrote down, getting \(x=7,\;y=10\). Ben copies the value of \(b\) wrongly but everything else correctly, and he correctly solves the equations he wrote down, getting \(x=2,\;y=1\).",
    [part("a", r"Find the correct value of \(x\).", 3, "7.8",
          num(str(x763)),
          [r"Ali copied the second equation correctly. Which equation must his answer satisfy?",
           r"Ali's answer satisfies \(4x-by=-2\), which gives \(b\). Ben's answer satisfies \(ax+5y=15\), which gives \(a\)."],
          [("M", 1, r"Ali's answer fits \(4x-by=-2\): \(28-10b=-2\), so \(b=3\)."),
           ("M", 1, r"Ben's answer fits \(ax+5y=15\): \(2a+5=15\), so \(a=5\)."),
           ("A", 1, r"\(5x+5y=15\) and \(4x-3y=-2\): from \(y=3-x\), \(4x-9+3x=-2\), so \(x=1\) (and \(y=2\)).")], "7"),
     part("b", r"The two correct lines \(ax+5y=15\) and \(4x-by=-2\) and the \(y\)-axis enclose a triangle. Find its area, in square units. Give your answer as a fraction.", 2, "7.7",
          frac(fs(area763), r"\frac{7}{6}"),
          [r"Find where each line crosses the \(y\)-axis.", r"The base is on the \(y\)-axis and the height is the \(x\)-coordinate from part (a)."],
          [("M", 1, r"The lines cross the \(y\)-axis at \(y=3\) and \(y=\frac{2}{3}\), so the base is \(3-\frac{2}{3}=\frac{7}{3}\)."),
           ("A", 1, r"$$\frac{1}{2}\times\frac{7}{3}\times1=\frac{7}{6}$$")], "7/3")],
    [x763, fs(area763)]))

# ------------------------------------------------------------------ n7-l4-764 (d4): a sliding ladder
ds764a = [d for d in (F(k, 4) for k in range(0, 97)) if (24 - d) ** 2 + 15 ** 2 == 25 ** 2]
ds764b = [d for d in (F(k, 4) for k in range(1, 97)) if (24 - d) ** 2 + (7 + d) ** 2 == 25 ** 2]
assert 7 ** 2 + 24 ** 2 == 25 ** 2 and ds764a == [4] and ds764b == [17]
REWRITES.append(("n7-l4-764", 4, "A sliding ladder",
    r"A ladder 25 m long leans against a vertical wall on level ground. Its foot is 7 m from the wall and its top is 24 m above the ground. The ladder starts to slide: its top moves down the wall and its foot moves away from the wall.",
    [part("a", r"How far, in m, has the top slid down when the foot is 15 m from the wall?", 3, "7.9",
          num(str(one(ds764a)), u="m"),
          [r"Let the top slide down \(d\) m. Use Pythagoras' theorem with the new height \(24-d\).",
           r"\((24-d)^2=625-225=400\). Write \(400\) as \(20^2\) and factorise."],
          [("M", 1, r"$$(24-d)^2+15^2=25^2\;\Rightarrow\;(24-d)^2=400$$"),
           ("M", 1, r"$$(24-d)^2-20^2=0\;\Rightarrow\;(4-d)(44-d)=0$$"),
           ("A", 1, r"\(d=4\) (\(d=44\) is impossible, as the top is only 24 m high).")], "8"),
     part("b", r"At one moment, the top has slid down exactly as far as the foot has moved out. How far, in m, has the top slid down at that moment?", 3, "7.9",
          num(str(one(ds764b)), u="m"),
          [r"Let both distances be \(d\) m. The top is at \(24-d\) and the foot at \(7+d\).",
           r"Expand \((24-d)^2+(7+d)^2=625\); the constant terms cancel."],
          [("M", 1, r"$$(24-d)^2+(7+d)^2=625$$"),
           ("M", 1, r"$$576-48d+d^2+49+14d+d^2=625\;\Rightarrow\;2d^2-34d=0\;\Rightarrow\;2d(d-17)=0$$"),
           ("A", 1, r"\(d\neq0\), so \(d=17\) m (the top is then 7 m high and the foot 24 m out).")], "8.5")],
    [one(ds764a), one(ds764b)]))

# ------------------------------------------------------------------ n7-l4-770 (d4): a quartic in disguise
roots770 = [x for x in range(-100, 101) if (x * x - 2 * x) ** 2 - 11 * (x * x - 2 * x) + 24 == 0]
assert roots770 == [-2, -1, 3, 4]                    # a quartic has at most four roots, so these are all
REWRITES.append(("n7-l4-770", 4, "A quadratic in disguise",
    r"This question is about the equation \((x^2-2x)^2-11(x^2-2x)+24=0\).",
    [part("a", r"Find the largest solution of the equation.", 3, "7.9",
          num(str(max(roots770))),
          [r"Do not expand. The expression \(x^2-2x\) appears twice.",
           r"Let \(u=x^2-2x\). Solve the quadratic in \(u\), then solve two quadratics in \(x\)."],
          [("M", 1, r"With \(u=x^2-2x\): \(u^2-11u+24=0\), so \((u-3)(u-8)=0\)."),
           ("M", 1, r"\(x^2-2x-3=0\): \((x-3)(x+1)=0\). \(x^2-2x-8=0\): \((x-4)(x+2)=0\)."),
           ("A", 1, r"The solutions are \(-2,-1,3,4\); the largest is 4.")], "8"),
     part("b", r"Find the sum of the squares of all the solutions of the equation.", 2, "7.9",
          num(str(sum(x * x for x in roots770))),
          [r"Use all four solutions from part (a).", r"\((-2)^2+(-1)^2+3^2+4^2\)"],
          [("M", 1, r"The four solutions are \(-2,-1,3,4\)."),
           ("A", 1, r"$$4+1+9+16=30$$")], "25")],
    [max(roots770), sum(x * x for x in roots770)]))

# ------------------------------------------------------------------ n7-l5-503 (d4): sharing a bill
n503 = one(n for n in range(1, 361) if (n + 2) * (F(360, n) - 6) == 360)
assert n503 == 10
REWRITES.append(("n7-l5-503", 4, "Sharing a bill",
    None,
    [part(None, r"A group of friends share a restaurant bill of \$360 equally. If there had been 2 more friends in the group, each person would have paid \$6 less. How many friends are in the group?", 5, "7.9",
          num(str(n503)),
          [r"Let there be \(n\) friends, each paying \(p\) dollars. Write two equations, one for each situation.",
           r"\(np=360\) and \((n+2)(p-6)=360\). Expand the second and use the first to find \(p\) in terms of \(n\)."],
          [("M", 1, r"$$np=360,\qquad(n+2)(p-6)=360$$"),
           ("M", 1, r"Expanding: \(np-6n+2p-12=360\). Since \(np=360\), \(2p=6n+12\), so \(p=3n+6\)."),
           ("M", 1, r"$$n(3n+6)=360\;\Rightarrow\;n^2+2n-120=0$$"),
           ("M", 1, r"$$(n+12)(n-10)=0$$"),
           ("A", 1, r"\(n>0\), so \(n=10\) friends.")], "12")],
    [n503]))

# ------------------------------------------------------------------ n7-l5-504 (d5): buses and a walker
# walker speed 1, bus speed b, buses every T minutes from each end, gap b*T. Overtaken every 12, met every 4.
Ts504 = {T for T in (F(k, 4) for k in range(1, 400)) for b in GRID
         if b > 1 and b * T / (b - 1) == 12 and b * T / (b + 1) == 4}
assert one(Ts504) == 6
REWRITES.append(("n7-l5-504", 5, "Buses passing a walker",
    None,
    [part(None, r"A man walks along a straight road at a steady speed. Buses run along the road in both directions. All the buses travel at the same steady speed, and in each direction a bus sets off from the terminus at regular intervals of \(T\) minutes, so the buses are equally spaced. Every 12 minutes a bus overtakes the man from behind, and every 4 minutes he meets a bus coming towards him. Find \(T\).", 5, "7.10",
          num(str(one(Ts504)), u="minutes"),
          [r"Let the man's speed be \(w\) and a bus's speed be \(b\) (in metres per minute). The gap between two buses going the same way is \(bT\).",
           r"A bus closes the gap \(bT\) on the man at a speed of \(b-w\) from behind, and at \(b+w\) head-on."],
          [("M", 1, r"The gap between buses is \(bT\). From behind, a bus gains on the man at \(b-w\): \(12(b-w)=bT\)."),
           ("M", 1, r"Head-on, the closing speed is \(b+w\): \(4(b+w)=bT\)."),
           ("M", 1, r"$$12b-12w=4b+4w\;\Rightarrow\;b=2w$$"),
           ("M", 1, r"$$bT=4(b+w)=4\times3w=12w=6b$$"),
           ("A", 1, r"$$T=6$$")], "8")],
    [one(Ts504)]))

# ------------------------------------------------------------------ n7-l5-505 (d4, figure kept): which end is closed?
def solution505(a, b):
    """Solution set of -12 < a x + b <= 21 as (low, low_closed, high, high_closed)."""
    if a > 0:
        return (F(-12 - b, 1) / a, False, F(21 - b, 1) / a, True)
    return (F(21 - b, 1) / a, True, F(-12 - b, 1) / a, False)


fits505 = [(a, b) for a in (F(s * p, q) for s in (1, -1) for p in range(1, 61) for q in range(1, 7))
           for b in (F(k, 2) for k in range(-120, 121)) if solution505(a, b) == (-3, True, 8, False)]
a505, b505 = one(set(fits505))
assert (a505, b505) == (-3, 12)
REWRITES.append(("n7-l5-505", 4, "Which end is closed?",
    r"The number line shows all the solutions of the inequality \(-12<ax+b\le21\), where \(a\) and \(b\) are constants and \(a\neq0\).",
    [part(None, r"Find the value of \(ab\).", 5, "7.6",
          num(str(a505 * b505)),
          [r"Look carefully at which end of the solution is included (filled circle) and which is not. Which part of \(-12<ax+b\le21\) can give an included end?",
           r"Only \(ax+b\le21\) can give an included end, and it gives the lower end \(-3\). What does that tell you about the sign of \(a\)?"],
          [("M", 1, r"The filled circle at \(-3\) must come from \(ax+b\le21\), and \(-3\) is the lower end."),
           ("M", 1, r"Solving \(ax+b\le21\) gives \(x\ge\) something only when \(a<0\) (the inequality sign reverses), so \(a<0\)."),
           ("M", 1, r"Then \(x=-3\) gives \(ax+b=21\) and \(x=8\) gives \(ax+b=-12\): \(-3a+b=21\) and \(8a+b=-12\)."),
           ("M", 1, r"Subtracting: \(11a=-33\), so \(a=-3\) and \(b=12\)."),
           ("A", 1, r"$$ab=-36$$")], "-9")],
    [a505 * b505]))

# ------------------------------------------------------------------ n7-l5-508 (d4): whole-number solutions
ks508 = [k for k in range(1, 1000)
         if (F(24, k + 1)).denominator == 1 and 0 < F(24, k + 1) < 10]
for k in ks508:                                      # check against the original pair of equations
    x = F(24, k + 1)
    assert x + (10 - x) == 10 and k * x - (10 - x) == 14
assert ks508 == [2, 3, 5, 7, 11, 23]
REWRITES.append(("n7-l5-508", 4, "Whole-number solutions only",
    None,
    [part(None, r"\(k\) is a positive whole number. The simultaneous equations \(x+y=10\) and \(kx-y=14\) have a solution in which \(x\) and \(y\) are both positive whole numbers. Find the sum of all the possible values of \(k\).", 5, "7.8",
          num(str(sum(ks508))),
          [r"Eliminate \(y\) and write \(x\) in terms of \(k\).",
           r"Adding gives \((k+1)x=24\). So \(k+1\) must divide 24, and \(y=10-x\) must also be positive."],
          [("M", 1, r"Adding the equations: \((k+1)x=24\), so \(x=\frac{24}{k+1}\)."),
           ("M", 1, r"\(x\) is a positive whole number, so \(x\) is a factor of 24: \(1,2,3,4,6,8,12,24\)."),
           ("M", 1, r"\(y=10-x>0\) needs \(x<10\), so \(x=1,2,3,4,6,8\)."),
           ("M", 1, r"Then \(k+1=24,12,8,6,4,3\), so \(k=23,11,7,5,3,2\)."),
           ("A", 1, r"$$23+11+7+5+3+2=51$$")], "52")],
    [sum(ks508)]))

# ------------------------------------------------------------------ n7-l5-765 (d4): trains, platforms and bridges
fits765 = [(v, L) for v in range(1, 101) for L in range(1, 1001) if L + 240 == 20 * v and L + 600 == 32 * v]
v765, L765 = one(fits765)
v2_765 = F(200 + 240, 11)
t765 = (200 + 600) / v2_765
assert (v765, L765, v2_765, t765) == (30, 360, 40, 20)
REWRITES.append(("n7-l5-765", 4, "Trains, a platform and a bridge",
    r"A train travels at a steady speed. It takes 20 seconds to pass completely through a station platform 240 m long, from the moment its front reaches the platform to the moment its back leaves it. At the same speed it takes 32 seconds to pass completely over a bridge 600 m long.",
    [part("a", r"Find the speed of the train, in m/s.", 3, "7.10",
          num(str(v765), u="m/s"),
          [r"While passing the platform, how far does the front of the train travel? Remember the train's own length.",
           r"Let the train be \(L\) m long with speed \(v\) m/s: \(L+240=20v\) and \(L+600=32v\)."],
          [("M", 1, r"The front travels the platform's length plus the train's length: \(L+240=20v\) and \(L+600=32v\)."),
           ("M", 1, r"$$360=12v$$"),
           ("A", 1, r"$$v=30\text{ m/s}$$")], "18.75"),
     part("b", r"Find the length of the train, in m.", 1, "7.10",
          num(str(L765), u="m"),
          [r"Use \(L+240=20v\).", r"\(20\times30-240\)"],
          [("A", 1, r"$$L=600-240=360\text{ m}$$")], "240"),
     part("c", r"A second train, 200 m long, passes completely through the same platform in 11 seconds at its own steady speed. How long, in seconds, does it take to pass completely over the bridge?", 3, "7.10",
          num(str(t765), u="seconds"),
          [r"Use the same idea as in part (a) to find the speed of the second train.",
           r"The second train travels \(200+240\) m in 11 s. Over the bridge, it must travel \(200+600\) m."],
          [("M", 1, r"Speed \(=\frac{200+240}{11}=40\) m/s."),
           ("M", 1, r"Over the bridge, the front travels \(200+600=800\) m."),
           ("A", 1, r"$$\frac{800}{40}=20\text{ s}$$")], "15")],
    [v765, L765, t765]))

# ------------------------------------------------------------------ n7-l5-766 (d5): a hundred birds
ways766 = [(h, d, c) for h in range(1, 101) for d in range(1, 101) for c in range(3, 101, 3)
           if h + d + c == 100 and 3 * (5 * h + 3 * d) + c == 300]
assert ways766 == [(4, 18, 78), (8, 11, 81), (12, 4, 84)]
REWRITES.append(("n7-l5-766", 5, "A hundred birds for a hundred dollars",
    r"A farmer spends exactly \$100 on exactly 100 birds. Hens cost \$5 each and ducks cost \$3 each. Chicks are sold only in groups of 3, and each group of 3 chicks costs \$1. He buys at least one hen, at least one duck and at least one group of chicks.",
    [part("a", r"In how many different ways can he do this?", 4, "7.10",
          num(str(len(ways766))),
          [r"Let him buy \(h\) hens, \(d\) ducks and \(c\) chicks. Write one equation for the number of birds and one for the cost, then eliminate \(c\).",
           r"Eliminating \(c\) gives \(7h+4d=100\). Which values of \(h\) make \(d\) a positive whole number?"],
          [("M", 1, r"$$h+d+c=100,\qquad5h+3d+\frac{c}{3}=100\;\Rightarrow\;15h+9d+c=300$$"),
           ("M", 1, r"Subtracting: \(14h+8d=200\), so \(7h+4d=100\)."),
           ("M", 1, r"\(4d=100-7h\) means \(h\) is a multiple of 4, and \(d>0\) needs \(h<\frac{100}{7}\): \(h=4,8,12\)."),
           ("A", 1, r"\((h,d,c)=(4,18,78),\,(8,11,81),\,(12,4,84)\); \(c\) is a multiple of 3 each time. So there are 3 ways.")], "4"),
     part("b", r"What is the greatest number of ducks he can buy?", 2, "7.10",
          num(str(max(w[1] for w in ways766))),
          [r"Use your list from part (a).", r"Fewer hens means more ducks."],
          [("M", 1, r"\(d=\frac{100-7h}{4}\) is greatest when \(h\) is smallest, \(h=4\)."),
           ("A", 1, r"$$d=\frac{100-28}{4}=18$$")], "25"),
     part("c", r"When he buys as many hens as possible, how many chicks does he buy?", 1, "7.10",
          num(str(max(ways766)[2])),
          [r"The most hens is \(h=12\).", r"\(c=100-h-d\)"],
          [("A", 1, r"\(h=12\), \(d=4\), so \(c=100-12-4=84\).")], "81")],
    [len(ways766), max(w[1] for w in ways766), max(ways766)[2]]))

# ------------------------------------------------------------------ n7-l5-767 (d4): which side is longest?
def triangle767(x):
    s = sorted([7, x + 1, 2 * x - 4])
    return s[0] > 0 and s[0] + s[1] > s[2]


xs767 = [x for x in range(-50, 100) if triangle767(x)]
iso767 = [x for x in xs767 if len({7, x + 1, 2 * x - 4}) < 3]
assert xs767 == list(range(4, 12)) and iso767 == [5, 6]
per767 = sum(7 + (x + 1) + (2 * x - 4) for x in iso767)
assert per767 == 41
REWRITES.append(("n7-l5-767", 4, "Which side is longest?",
    r"A triangle has sides of length 7 cm, \((x+1)\) cm and \((2x-4)\) cm, where \(x\) is a whole number. In any triangle, the sum of the lengths of any two sides is greater than the length of the third side.",
    [part("a", r"Find the largest possible value of \(x\).", 2, "7.6",
          num(str(max(xs767))),
          [r"Write down all three triangle inequalities. For large \(x\), which side is the longest?",
           r"\(7+(x+1)>2x-4\)"],
          [("M", 1, r"$$7+(x+1)>2x-4\;\Rightarrow\;x<12$$"),
           ("A", 1, r"The largest whole number is \(x=11\).")], "12"),
     part("b", r"Find the smallest possible value of \(x\).", 3, "7.6",
          num(str(min(xs767))),
          [r"For small \(x\), the side of 7 cm is the longest. Which inequality matters then?",
           r"\((x+1)+(2x-4)>7\)"],
          [("M", 1, r"\(7+(2x-4)>x+1\) gives \(x>-2\), which always holds here."),
           ("M", 1, r"$$(x+1)+(2x-4)>7\;\Rightarrow\;3x>10$$"),
           ("A", 1, r"\(x>3\tfrac{1}{3}\), so the smallest whole number is \(x=4\).")], "3"),
     part("c", r"How many different triangles are possible?", 1, "7.6",
          num(str(len(xs767))),
          [r"Count the whole numbers from part (b) to part (a).", r"\(x=4,5,\ldots,11\)"],
          [("A", 1, r"\(x=4,5,\ldots,11\): 8 triangles.")], "7"),
     part("d", r"Find the sum of the perimeters of all the possible triangles that are isosceles.", 2, "7.5",
          num(str(per767), u="cm"),
          [r"There are three ways for two sides to be equal. Check each one.",
           r"\(x+1=7\), \(2x-4=7\) or \(x+1=2x-4\). Is each \(x\) a whole number from 4 to 11?"],
          [("M", 1, r"Sides 7 and \(x+1\) equal: \(x=6\), giving sides 7, 7, 8. Sides 7 and \(2x-4\) equal: \(x=5.5\), not a whole number."),
           ("A", 1, r"Sides \(x+1\) and \(2x-4\) equal: \(x=5\), giving sides 7, 6, 6. Total \(22+19=41\) cm.")], "22")],
    [max(xs767), min(xs767), len(xs767), per767]))

# ------------------------------------------------------------------ n7-l5-768 (d4): whole-number points on a line
pts768 = [(x, y) for x in range(1, 31) for y in range(1, 19) if 3 * x + 5 * y == 90]
close768 = min(pts768, key=lambda p: p[0] ** 2 + p[1] ** 2)
assert len(pts768) == 5 and close768 == (10, 12)
assert sorted(p[0] ** 2 + p[1] ** 2 for p in pts768)[:2] == [244, 250]
REWRITES.append(("n7-l5-768", 4, "Whole-number points on a line",
    r"The line \(L\) has equation \(3x+5y=90\).",
    [part("a", r"Find the gradient of \(L\). Give your answer as a fraction.", 1, "7.7",
          frac("-3/5", r"-\frac{3}{5}"),
          [r"Make \(y\) the subject.", r"\(y=-\frac{3}{5}x+18\)"],
          [("A", 1, r"\(y=-\frac{3}{5}x+18\), so the gradient is \(-\frac{3}{5}\).")], "3/5"),
     part("b", r"Find the area of the triangle enclosed by \(L\) and the two axes, in square units.", 2, "7.7",
          num("270"),
          [r"Find where \(L\) crosses each axis.", r"\(L\) crosses the axes at \((30,0)\) and \((0,18)\)."],
          [("M", 1, r"\(L\) crosses the axes at \((30,0)\) and \((0,18)\)."),
           ("A", 1, r"$$\frac{1}{2}\times30\times18=270$$")], "540"),
     part("c", r"How many points on \(L\) have coordinates that are both positive whole numbers?", 3, "7.7",
          num(str(len(pts768))),
          [r"\(5y=90-3x\). For \(y\) to be a whole number, what must be true about \(x\)?",
           r"\(90\) and \(5y\) are multiples of 5, so \(3x\) is a multiple of 5. Then \(x\) is a multiple of 5."],
          [("M", 1, r"\(3x=90-5y\) is a multiple of 5, so \(x\) is a multiple of 5."),
           ("M", 1, r"\(x>0\) and \(y>0\) need \(0<x<30\): \(x=5,10,15,20,25\)."),
           ("A", 1, r"The points are \((5,15),(10,12),(15,9),(20,6),(25,3)\): 5 points.")], "6"),
     part("d", r"Of the points in part (c), which one is closest to the origin? Give its \(x\)-coordinate.", 2, "7.7",
          num(str(close768[0])),
          [r"Compare the squares of the distances, \(x^2+y^2\).", r"\(5^2+15^2\), \(10^2+12^2\), \(15^2+9^2\), ..."],
          [("M", 1, r"\(x^2+y^2\): \(250,\;244,\;306,\;436,\;634\)."),
           ("A", 1, r"The closest point is \((10,12)\); its \(x\)-coordinate is 10.")], "5")],
    ["-3/5", 270, len(pts768), close768[0]]))

# ------------------------------------------------------------------ n7-l5-771 (d4): players who withdrew
n771 = one(n for n in range(4, 300) if (n - 2) * (n - 3) // 2 + 6 == 84 and (n - 2) * (n - 3) % 2 == 0)
max771 = max(n for n in range(2, 300) if n * (n - 1) // 2 <= 120)
assert (n771, n771 * (n771 - 1) // 2, max771) == (15, 105, 16)
REWRITES.append(("n7-l5-771", 4, "Players who withdrew",
    r"In a chess tournament, each player was meant to play every other player exactly once.",
    [part("a", r"Two of the players withdrew after each of them had played exactly 3 games. They had not played each other. All the other planned games were played. Altogether, 84 games were played. How many players were there at the start?", 4, "7.9",
          num(str(n771)),
          [r"Let there be \(n\) players at the start. How many games did the other \(n-2\) players play among themselves?",
           r"The \(n-2\) players played \(\frac{(n-2)(n-3)}{2}\) games among themselves, plus the 6 games of the two who withdrew."],
          [("M", 1, r"The other \(n-2\) players played each other: \(\frac{(n-2)(n-3)}{2}\) games."),
           ("M", 1, r"The two who withdrew played \(3+3=6\) games, none against each other: \(\frac{(n-2)(n-3)}{2}+6=84\)."),
           ("M", 1, r"$$(n-2)(n-3)=156=13\times12$$"),
           ("A", 1, r"\(n-2=13\), so \(n=15\). (Or: \(n^2-5n-150=0\), \((n-15)(n+10)=0\).)")], "14"),
     part("b", r"How many games were planned at the start?", 1, "7.9",
          num(str(n771 * (n771 - 1) // 2)),
          [r"Each of the 15 players was to play 14 games.", r"Each game involves two players."],
          [("A", 1, r"$$\frac{15\times14}{2}=105$$")], "210"),
     part("c", r"Another tournament, where each player plays every other player exactly once, can have at most 120 games. What is the greatest possible number of players?", 2, "7.5",
          num(str(max771)),
          [r"With \(m\) players there are \(\frac{m(m-1)}{2}\) games. Write an inequality.",
           r"\(m(m-1)\le240\). Look for two consecutive whole numbers with product 240."],
          [("M", 1, r"$$\frac{m(m-1)}{2}\le120\;\Rightarrow\;m(m-1)\le240=16\times15$$"),
           ("A", 1, r"\(m=16\) gives exactly 120 games; \(m=17\) gives 136. So 16 players.")], "15")],
    [n771, n771 * (n771 - 1) // 2, max771]))

# ------------------------------------------------------------------ n7-l5-772 (d5): perimeter and area of a right triangle
def right772(perimeter, area):
    out = set()
    for a in (F(k, 4) for k in range(1, 4 * perimeter)):
        b = 2 * F(area) / a
        c = perimeter - a - b
        if c > 0 and a * a + b * b == c * c:
            out.add((min(a, b), max(a, b), c))
    return out


t1_772, t2_772 = one(right772(30, 30)), one(right772(40, 60))
assert t1_772 == (5, 12, 13) and t2_772 == (8, 15, 17)
REWRITES.append(("n7-l5-772", 5, "Perimeter and area of a right-angled triangle",
    r"This question is about right-angled triangles. In each part, the shorter sides are \(a\) cm and \(b\) cm and the longest side is \(c\) cm.",
    [part("a", r"A right-angled triangle has perimeter 30 cm and area 30 cm². Find the length of its shortest side, in cm.", 4, "7.9",
          num(str(t1_772[0]), u="cm"),
          [r"You know \(a+b=30-c\) and \(ab=60\). Which identity connects \((a+b)^2\), \(a^2+b^2\) and \(ab\)?",
           r"\((a+b)^2=a^2+b^2+2ab=c^2+120\). Use it to find \(c\) first, then find \(a\) and \(b\)."],
          [("M", 1, r"\(a+b=30-c\), \(ab=60\) and \(a^2+b^2=c^2\)."),
           ("M", 1, r"$$(30-c)^2=c^2+2\times60\;\Rightarrow\;900-60c=120\;\Rightarrow\;c=13$$"),
           ("M", 1, r"So \(a+b=17\) and \(ab=60\): \(a(17-a)=60\), \(a^2-17a+60=0\), \((a-5)(a-12)=0\)."),
           ("A", 1, r"The sides are 5, 12 and 13; the shortest side is 5 cm.")], "10"),
     part("b", r"Another right-angled triangle has perimeter 40 cm and area 60 cm². Find the length of its longest side, in cm.", 2, "7.10",
          num(str(t2_772[2]), u="cm"),
          [r"Use the same identity as in part (a).", r"\((40-c)^2=c^2+240\)"],
          [("M", 1, r"$$(40-c)^2=c^2+4\times60\;\Rightarrow\;1600-80c=240$$"),
           ("A", 1, r"$$c=17$$")], "20"),
     part("c", r"For the triangle in part (b), find the difference between the lengths of the two shorter sides, in cm.", 1, "7.10",
          num(str(t2_772[1] - t2_772[0]), u="cm"),
          [r"\((b-a)^2=(a+b)^2-4ab\)", r"\(a+b=23\) and \(ab=120\)."],
          [("A", 1, r"\((b-a)^2=23^2-4\times120=49\), so \(b-a=7\) cm (the sides are 8 and 15).")], "23")],
    [t1_772[0], t2_772[2], t2_772[1] - t2_772[0]]))


if __name__ == "__main__":
    stage3_sec2_common.NOTE = stage3_sec2_common.AUDITED_NOTE  # labels follow the audit
    REWRITES[:] = [(k, DIFFICULTY[k], *rest) for k, _, *rest in REWRITES]
    stage3_assets.install(ASSETS)
    sys.exit(run("n7", REWRITES, TOPICS_OVERRIDE, sys.argv))
