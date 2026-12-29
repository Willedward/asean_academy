# ruff: noqa: F403, F405
"""Sec 2 S1 Statistics: second hard extension (18 December 2026).

12 difficulty-4 and 8 difficulty-5 questions on the scale benchmarked against s2-l4-518. Four
single-part questions end the lesson practice pools for 1.7, 1.8 and 1.10 (challenge-b002);
16 are mock-only (mock-b002 and mock-b003).

    python sec2_s1_b2.py            # plan (first run only), write, pools, packets, verify
    python sec2_s1_b2.py --verify   # verify only
"""
from __future__ import annotations

import sys

from batch2 import run, solve
from h import *

LEVEL, TOPIC = "secondary_2", "s1"
SPECS = []
CH, MA, MB = "challenge-b002", "mock-b002", "mock-b003"


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


def median(values):
    v = sorted(F(x) for x in values)
    n = len(v)
    return v[n // 2] if n % 2 else (v[n // 2 - 1] + v[n // 2]) / 2


def mean(values):
    return F(sum(F(x) for x in values), len(values))


def grouped_mean(mids, freqs):
    return F(sum(m * f for m, f in zip(mids, freqs, strict=True)), sum(freqs))


# ============================================================ practice (challenge, one part each)
n1 = solve(lambda n: 15 * n + 27 + 31 == 17 * (n + 2), range(1, 200))
add(CH, spec("challenge", 4, "1.8", "Two more numbers", "", single(
    r"The mean of a set of numbers is 15. When the numbers 27 and 31 are added to the set, the mean becomes 17. How many numbers were in the set at first?",
    4, "1.8", num("12"),
    [r"Let there be \(n\) numbers at first. Their total is \(15n\).",
     r"After the two numbers are added there are \(n+2\) numbers with total \(15n+58\). Use the new mean."],
    [("M", 1, r"New total: \(15n+27+31=15n+58\)."), ("M", 1, r"$$15n+58=17(n+2)$$"), ("M", 1, r"$$2n=24$$"),
     ("A", 1, r"$$n=12$$")], "14"),
    check=[n1]))

x2 = solve(lambda x: grouped_mean([5, 15, 25, 35], [5, 8, x, 11]) == 23, range(0, 200))
add(CH, spec("challenge", 4, "1.10", "A missing frequency", "", single(
    r"The table shows the times, \(t\) minutes, that some people waited at a clinic. Waiting times: \(0<t\le10\): 5 people; \(10<t\le20\): 8 people; \(20<t\le30\): \(x\) people; \(30<t\le40\): 11 people. The estimated mean waiting time is 23 minutes. Find \(x\).",
    5, "1.10", num("11"),
    [r"Use the mid-values 5, 15, 25 and 35. The estimated total time is \(5(5)+15(8)+25x+35(11)\).",
     r"Set the estimated total divided by \(24+x\) equal to 23 and solve."],
    [("M", 1, r"Total: \(25+120+25x+385=530+25x\)."), ("M", 1, r"Number of people: \(24+x\)."),
     ("M", 1, r"$$530+25x=23(24+x)$$"), ("M", 1, r"$$2x=22$$"), ("A", 1, r"$$x=11$$")], "35"),
    check=[x2]))

s3 = solve(lambda s: s + 5 * 20 == F(3, 2) * (s + 2 * 20), range(0, 1000))
add(CH, spec("challenge", 4, "1.7", "Where does the axis start?", "", single(
    r"A bar chart compares the sales of shops \(A\) and \(B\). Its vertical axis does not start at 0: it starts at \(s\), and each 1 cm of height stands for 20 sales. The bar for \(A\) is 2 cm tall and the bar for \(B\) is 5 cm tall. In fact, shop \(B\) made 50% more sales than shop \(A\). Find \(s\).",
    4, "1.7", num("80"),
    [r"The sales of \(A\) are \(s+2\times20\), and the sales of \(B\) are \(s+5\times20\).",
     r"50% more means 1.5 times as many: \(s+100=1.5(s+40)\)."],
    [("M", 1, r"\(A\): \(s+40\). \(B\): \(s+100\)."), ("M", 1, r"$$s+100=1.5(s+40)$$"), ("M", 1, r"$$0.5s=40$$"),
     ("A", 1, r"$$s=80$$")], "40"),
    check=[s3]))

cands = [(x, 17 - x) for x in range(0, 9) if x < 17 - x and median([3, 5, 8, 9, x, 17 - x]) == F(15, 2)]
assert len(cands) == 1
add(CH, spec("challenge", 5, "1.8", "Two hidden numbers", "", single(
    r"The six numbers 3, 5, 8, 9, \(x\) and \(y\) have a mean of 7 and a median of 7.5. \(x\) and \(y\) are whole numbers and \(x<y\). Find \(y\).",
    5, "1.8", num(str(cands[0][1])),
    [r"The mean gives \(x+y=6\times7-25=17\).",
     r"The median is the mean of the 3rd and 4th numbers in order, so they add to 15. Try the pairs that add to 17."],
    [("M", 1, r"$$x+y=42-25=17$$"), ("M", 1, r"The 3rd and 4th numbers in order add up to 15."),
     ("M", 1, r"With \(x\le6\) the middle pair is at most \(6+8\) or \(5+8\), too small; with \(x=8\) it is \(8+8\), too big."),
     ("M", 1, r"\(x=7\), \(y=10\): the order is 3, 5, 7, 8, 9, 10 and the median is \(\frac{7+8}{2}=7.5\)."),
     ("A", 1, r"$$y=10$$")], "9"),
    check=[cands[0][1]]))

# ============================================================ mock-only: batch b002
marks = [48, 52, 55, 57, 59, 61, 63, 66, 68, 70, 72, 74, 79, 81, 85]
k1 = solve(lambda k: mean(marks + [90] * k) == 70, range(0, 50))
rows = {}
for v in marks:
    rows.setdefault(v // 10, []).append(v % 10)
add(MA, spec("mock", 4, "1.5", "Late test scripts", r"The stem-and-leaf diagram shows the test marks of 15 students.", [
    part("a", r"Find the mean mark.", 2, "1.5", num("66"),
         [r"Add the 15 marks.",
          r"Divide the total by 15."],
         [("M", 1, r"The marks add up to 990."), ("A", 1, r"$$990\div15=66$$")], "68"),
    part("b", r"Some more students then take the test, and each of them scores 90. The mean mark of all the students becomes 70. How many more students take the test?", 3, "1.8", num("3"),
         [r"Let \(k\) more students take the test. The new total is \(990+90k\).",
          r"Solve \(\frac{990+90k}{15+k}=70\)."],
         [("M", 1, r"$$990+90k=70(15+k)$$"), ("M", 1, r"$$20k=60$$"), ("A", 1, r"$$k=3$$")], "4"),
], check=[mean(marks), k1],
    diagram=(CHART, "stem_leaf", {
        "rows": [{"stem": s, "leaves": lv} for s, lv in sorted(rows.items())], "key": "4|8 means 48",
        "title": "Test marks"}, "chart")))

goals = [0] * 2 + [1] * 4 + [2] * 4 + [3] * 6 + [4] * 2 + [5] * 2
n2 = solve(lambda n: F(sum(goals), 20 + n) < 2 <= F(sum(goals), 19 + n), range(1, 100))
add(MA, spec("mock", 4, "1.5", "Goals in a season", r"The dot diagram shows the number of goals a team scored in each of its 20 matches.", [
    part("a", r"Find the mean number of goals per match.", 2, "1.5", num("2.4"),
         [r"Multiply each number of goals by its number of dots, then add.",
          r"Divide by 20."],
         [("M", 1, r"$$0(2)+1(4)+2(4)+3(6)+4(2)+5(2)=48$$"), ("A", 1, r"$$48\div20=2.4$$")], "3"),
    part("b", r"The team then scores no goals in each of its next \(n\) matches. Find the smallest value of \(n\) for which the mean for all its matches is less than 2.", 3, "1.8", num("5"),
         [r"The total stays 48, and there are \(20+n\) matches.",
          r"Solve \(\frac{48}{20+n}<2\). \(n\) is a whole number."],
         [("M", 1, r"$$\frac{48}{20+n}<2$$"), ("M", 1, r"$$48<40+2n,\quad n>4$$"), ("A", 1, r"$$n=5$$")], "4"),
], check=[mean(goals), n2],
    diagram=(CHART, "dot_plot", {"values": [float(v) for v in goals]}, "chart")))

u3 = solve(lambda u: 250 + 5 * u == 350, range(1, 100))
s3b = 250 - 2 * u3
add(MA, spec("mock", 4, "1.7", "A stretched bar chart", r"A bar chart shows the sales of two phones. Its vertical axis starts at \(s\), and each 1 cm of height stands for \(u\) phones. The bar for phone \(A\) is 2 cm tall and stands for 250 phones. The bar for phone \(B\) is 7 cm tall and stands for 350 phones.", [
    part("a", r"Find \(s\).", 3, "1.7", num("210"),
         [r"Write two equations: \(s+2u=250\) and \(s+7u=350\).",
          r"Subtract them to find \(u\) first."],
         [("M", 1, r"$$5u=100,\quad u=20$$"), ("M", 1, r"$$s+2(20)=250$$"), ("A", 1, r"$$s=210$$")], "0"),
    part("b", r"The bar for \(B\) looks 3.5 times as tall as the bar for \(A\). By what percentage are the sales of \(B\) actually greater than the sales of \(A\)?", 2, "1.7", num("40", u="%"),
         [r"Compare the actual sales, 350 and 250.",
          r"Percentage increase = increase \(\div\) original \(\times100\%\)."],
         [("M", 1, r"Increase: \(350-250=100\)."), ("A", 1, r"$$\frac{100}{250}\times100\%=40\%$$")], "250"),
], check=[s3b, F(100, 250) * 100]))

baby = solve(lambda b: 4 * 21 + 4 * 2 + b == 5 * F(186, 10), range(0, 10))
yrs = solve(lambda t: 5 * F(186, 10) + 5 * t == 5 * F(236, 10), range(0, 50))
add(MA, spec("mock", 4, "1.8", "A family's ages", r"Two years ago, the mean age of a family of four was 21 years. Since then a baby has been born, and the mean age of the five family members is now 18.6 years. Ages are counted in whole years.", [
    part("a", r"How old is the baby now, in years?", 3, "1.8", num("1", u="years"),
         [r"Two years ago the four ages added up to \(4\times21=84\). Each person is now 2 years older.",
          r"The five ages now add up to \(5\times18.6\)."],
         [("M", 1, r"The four ages now total \(84+4\times2=92\)."), ("M", 1, r"The five ages now total \(5\times18.6=93\)."),
          ("A", 1, r"$$93-92=1$$")], "3"),
    part("b", r"In how many years' time will the mean age of the five family members be 23.6 years?", 2, "1.8", num("5", u="years"),
         [r"Each year the total of the five ages grows by 5.",
          r"The total must reach \(5\times23.6=118\)."],
         [("M", 1, r"$$93+5t=118$$"), ("A", 1, r"$$t=5$$")], "25"),
], check=[baby, yrs]))

x5 = solve(lambda x: mean([4, 7, x, 12, 15]) == x, [F(i, 2) for i in range(14, 25)])
y5 = solve(lambda y: mean([4, 7, x5, 12, 15, y]) == x5 + 1, [F(i, 2) for i in range(0, 80)])
add(MA, spec("mock", 4, "1.8", "When the mean equals the median", r"The numbers 4, 7, \(x\), 12 and 15 are in order from smallest to largest. Their mean is equal to their median.", [
    part("a", r"Find \(x\).", 3, "1.8", num("9.5"),
         [r"The median of the five numbers is the middle one, \(x\).",
          r"Solve \(\frac{4+7+x+12+15}{5}=x\)."],
         [("M", 1, r"$$\frac{38+x}{5}=x$$"), ("M", 1, r"$$38+x=5x$$"), ("A", 1, r"$$x=9.5$$")], "7.6"),
    part("b", r"A sixth number is added, and the mean increases by 1. Find the median of the six numbers.", 3, "1.8", num("10.75"),
         [r"The six numbers have mean 10.5, so their total is 63. Find the sixth number.",
          r"Put the six numbers in order. The median is the mean of the 3rd and 4th."],
         [("M", 1, r"The sixth number is \(63-47.5=15.5\)."), ("M", 1, r"In order: 4, 7, 9.5, 12, 15, 15.5."),
          ("A", 1, r"$$\frac{9.5+12}{2}=10.75$$")], "9.5"),
], check=[x5, median([4, 7, x5, 12, 15, y5])]))

a6 = solve(lambda a: 60 * a + 75 * (a + 8) == 69 * (2 * a + 8), range(1, 100))
m6 = solve(lambda m: 60 * a6 + 4 * m == 62 * (a6 + 4), range(0, 101))
b6 = F(75 * (a6 + 8) - 4 * m6, a6 + 4)
add(MA, spec("mock", 5, "1.8", "Moving between classes", r"Class \(A\) has a mean test mark of 60 and class \(B\) has a mean test mark of 75. Class \(B\) has 8 more students than class \(A\). The mean mark of all the students in both classes is 69.", [
    part("a", r"How many students are in class \(A\)?", 3, "1.8", num("16"),
         [r"Let class \(A\) have \(a\) students. Write the total marks of each class.",
          r"Solve \(60a+75(a+8)=69(2a+8)\)."],
         [("M", 1, r"$$60a+75(a+8)=69(2a+8)$$"), ("M", 1, r"$$135a+600=138a+552$$"), ("A", 1, r"$$a=16$$")], "24"),
    part("b", r"Four students then move from class \(B\) to class \(A\). The mean mark of class \(A\) becomes 62. Find the mean mark of the four students who moved.", 3, "1.8", num("70"),
         [r"Class \(A\) now has 20 students with total \(62\times20\).",
          r"The old total of class \(A\) was \(60\times16\). The difference is the total of the four students."],
         [("M", 1, r"New total of \(A\): \(62\times20=1\,240\)."), ("M", 1, r"The four students scored \(1\,240-960=280\) in all."),
          ("A", 1, r"$$280\div4=70$$")], "62"),
    part("c", r"Find the new mean mark of class \(B\).", 2, "1.8", num("76"),
         [r"Class \(B\) had 24 students with total \(75\times24\).",
          r"Subtract the 280 marks that moved, and divide by 20."],
         [("M", 1, r"$$1\,800-280=1\,520$$"), ("A", 1, r"$$1\,520\div20=76$$")], "75"),
], check=[a6, m6, b6]))

sets = [v for v in ((a, b, 5, d, e) for a in range(1, 6) for b in range(a, 6) for d in range(5, 30) for e in range(d, 30))
        if sum(v) == 30 and max(v) - min(v) == 9
        and [x for x in set(v) if v.count(x) == max(map(v.count, v))] == [3]]
assert len(sets) == 1, sets
five = sets[0]
k7 = solve(lambda k: mean(list(five[:4]) + [five[4] - k]) == 5, range(0, 20))
add(MA, spec("mock", 5, "1.8", "Five numbers from their averages", r"Five positive whole numbers have a mean of 6, a median of 5 and a range of 9. Their only mode is 3.", [
    part("a", r"Find the largest of the five numbers.", 3, "1.8", num("12"),
         [r"In order the numbers are \(a\le b\le5\le d\le e\). The mode 3 is below the median, so where must the two 3s be?",
          r"The smallest number is 3, and the range is 9."],
         [("M", 1, r"3 must appear at least twice, so \(a=b=3\)."), ("M", 1, r"The range is 9, so \(e-3=9\)."),
          ("A", 1, r"$$e=12$$")], "14"),
    part("b", r"Find the second largest of the five numbers.", 2, "1.8", num("7"),
         [r"The five numbers add up to \(5\times6=30\).",
          r"Subtract the other four numbers."],
         [("M", 1, r"$$30-(3+3+5+12)$$"), ("A", 1, r"$$7$$")], "5"),
    part("c", r"The largest number is decreased by \(k\) so that the mean becomes equal to the median. Find \(k\).", 2, "1.8", num("5"),
         [r"The median stays 5, so the total must become \(5\times5=25\).",
          r"Check that 12 minus \(k\) is still at least 7, so the median does not change."],
         [("M", 1, r"The total must fall from 30 to 25."), ("A", 1, r"\(k=5\); the numbers 3, 3, 5, 7, 7 have mean 5 and median 5.")], "6"),
], check=[five[4], five[3], k7]))

x8 = solve(lambda x: grouped_mean([5, 15, 25, 35], [x, 2 * x, 15, x + 3]) == 20, range(0, 100))
fr8 = [x8, 2 * x8, 15, x8 + 3]
n8 = solve(lambda n: grouped_mean([5, 15, 25, 35], fr8[:3] + [fr8[3] + n]) == 24, range(0, 200))
fr8b = fr8[:3] + [fr8[3] + n8]
total8 = sum(fr8b)
cum = [sum(fr8b[:i + 1]) for i in range(4)]
med_class = [0, 10, 20, 30][next(i for i, c in enumerate(cum) if c >= total8 // 2 + 1)]
add(MA, spec("mock", 5, "1.10", "Distances to school", r"The distances, \(d\) km, that some students travel to school are grouped as follows: \(0<d\le10\): \(x\) students; \(10<d\le20\): \(2x\) students; \(20<d\le30\): 15 students; \(30<d\le40\): \(x+3\) students. The estimated mean distance is 20 km.", [
    part("a", r"Find \(x\).", 4, "1.10", num("12"),
         [r"Use the mid-values 5, 15, 25 and 35. The number of students is \(4x+18\).",
          r"Solve \(5x+15(2x)+25(15)+35(x+3)=20(4x+18)\)."],
         [("M", 1, r"Estimated total: \(70x+480\)."), ("M", 1, r"$$70x+480=20(4x+18)$$"), ("M", 1, r"$$10x=120$$"),
          ("A", 1, r"$$x=12$$")], "10"),
    part("b", r"Some more students, all in the class \(30<d\le40\), are added to the data. The estimated mean distance becomes 24 km. How many students are added?", 3, "1.10", num(str(n8)),
         [r"There are 66 students at first, with estimated total \(20\times66=1\,320\) km.",
          r"Let \(n\) students be added, each with mid-value 35. Solve \(\frac{1\,320+35n}{66+n}=24\)."],
         [("M", 1, r"$$1\,320+35n=24(66+n)$$"), ("M", 1, r"$$11n=264$$"),
          ("A", 1, r"$$n=24$$")], "12"),
    part("c", r"After the students are added, the median distance lies in the class \(c<d\le c+10\). Find \(c\).", 1, "1.10", num("20"),
         [r"There are now 90 students, so the median is between the 45th and 46th distances.",
          r"The running totals are 12, 36, 51 and 90."],
         [("B", 1, r"The 45th and 46th distances are in \(20<d\le30\), so \(c=20\).")], "10"),
], check=[x8, n8, med_class]))

# ============================================================ mock-only: batch b003
pay = [2000, 2000, 2200, 2400, 2500, 2600, 3000, 3200]
own = solve(lambda x: mean(pay + [x]) == 3 * median(pay + [x]), range(2500, 100_000, 100))
add(MB, spec("mock", 4, "1.9", "The owner's pay", r"A small company has nine people. The monthly pay, in dollars, of the eight workers is 2000, 2000, 2200, 2400, 2500, 2600, 3000 and 3200. The owner's pay is more than any worker's pay. The mean pay of all nine people is 3 times the median pay.", [
    part("a", r"Find the owner's monthly pay, in dollars.", 3, "1.9", num("47600", r"47\,600", u="$"),
         [r"The owner's pay is the largest, so the median of the nine is the 5th value in order.",
          r"The median is 2500, so the mean is 7500. Total pay \(=9\times7\,500\)."],
         [("M", 1, r"Median \(=2\,500\), so the mean is \(7\,500\)."), ("M", 1, r"Total \(=67\,500\); the workers' total is \(19\,900\)."),
          ("A", 1, r"$$67\,500-19\,900=47\,600$$")], "67500"),
    part("b", r"By how many dollars is the mean pay of the nine people greater than the mean pay of the eight workers?", 2, "1.9", num("5012.5", r"5\,012.5", u="$"),
         [r"Find the mean of the eight workers' pay.",
          r"Subtract it from 7500."],
         [("M", 1, r"Workers' mean: \(19\,900\div8=2\,487.5\)."), ("A", 1, r"$$7\,500-2\,487.5=5\,012.5$$")], "5000"),
], check=[own, mean(pay + [own]) - mean(pay)]))

x7 = solve(lambda x: grouped_mean([10, 30, 50, 70], [4, x, 20 - x, 6]) == 44, range(0, 21))
add(MB, spec("mock", 4, "1.10", "Two missing frequencies", r"The masses, \(m\) g, of 30 apples are grouped as follows: \(0<m\le20\): 4 apples; \(20<m\le40\): \(x\) apples; \(40<m\le60\): \(y\) apples; \(60<m\le80\): 6 apples. The estimated mean mass is 44 g.", [
    part("a", r"Find \(x\) and \(y\). Give \(x\) as your answer.", 4, "1.10", num("7"),
         [r"The frequencies add up to 30, so \(x+y=20\).",
          r"With mid-values 10, 30, 50 and 70: \(40+30x+50y+420=44\times30\). Substitute \(y=20-x\)."],
         [("M", 1, r"$$x+y=20$$"), ("M", 1, r"$$30x+50y=860$$"), ("M", 1, r"$$30x+50(20-x)=860,\quad 20x=140$$"),
          ("A", 1, r"\(x=7\) (and \(y=13\)).")], "13"),
    part("b", r"The median mass lies in the class \(c<m\le c+20\). Find \(c\).", 1, "1.10", num("40"),
         [r"With 30 apples, the median is between the 15th and 16th masses.",
          r"The running totals are 4, 11, 24 and 30."],
         [("B", 1, r"The 15th and 16th masses are in \(40<m\le60\), so \(c=40\).")], "20"),
], check=[x7, 40]))

n9 = solve(lambda n: F(31 * n + 5 * 55, n + 5) == 34, range(1, 200))
m9 = solve(lambda m: F(31 * n9 + 55 * m, n9 + m) == 40, range(0, 200))
add(MB, spec("mock", 4, "1.10", "Adding late entries", r"A set of grouped data has an estimated mean of 31. Five more values, all in the class \(50<v\le60\), are added, and the estimated mean rises to 34.", [
    part("a", r"How many values were there before the five were added?", 3, "1.10", num(str(n9)),
         [r"Let there be \(n\) values. Their estimated total is \(31n\); each new value counts as the mid-value 55.",
          r"Solve \(31n+5(55)=34(n+5)\)."],
         [("M", 1, r"$$31n+275=34n+170$$"), ("M", 1, r"$$3n=105$$"), ("A", 1, r"$$n=35$$")], "40"),
    part("b", r"Instead of only five, how many values in the class \(50<v\le60\) would need to be added to the original data to raise the estimated mean to 40?", 3, "1.10", num(str(m9)),
         [r"The original estimated total is \(31\times35=1\,085\).",
          r"Solve \(1\,085+55m=40(35+m)\)."],
         [("M", 1, r"$$1\,085+55m=1\,400+40m$$"), ("M", 1, r"$$15m=315$$"), ("A", 1, r"$$m=21$$")], "16"),
], check=[n9, m9]))

bins = [(140, 150, 4), (150, 160, 12), (160, 170, 10), (170, 180, 4)]
n10 = solve(lambda n: F(14 + n, 30 + n) == F(1, 2), range(0, 50))
add(MB, spec("mock", 4, "1.5", "Tall enough", r"The histogram shows the heights, \(h\) cm, of the members of a club, in the classes \(140\le h<150\), \(150\le h<160\), \(160\le h<170\) and \(170\le h<180\).", [
    part("a", r"The median height lies in the class \(c\le h<c+10\). Find \(c\).", 2, "1.8", num("150"),
         [r"Read the frequencies and add them to find the number of members.",
          r"With 30 members, the median is between the 15th and 16th heights."],
         [("M", 1, r"There are \(4+12+10+4=30\) members; the second class holds the 5th to 16th heights."), ("A", 1, r"$$c=150$$")], "160"),
    part("b", r"Some new members join, all in the class \(170\le h<180\). Then exactly half of all the members are at least 160 cm tall. How many new members join?", 3, "1.5", num("2"),
         [r"At first, \(10+4=14\) members are at least 160 cm tall. Let \(n\) members join.",
          r"Solve \(\frac{14+n}{30+n}=\frac{1}{2}\)."],
         [("M", 1, r"$$\frac{14+n}{30+n}=\frac{1}{2}$$"), ("M", 1, r"$$28+2n=30+n$$"), ("A", 1, r"$$n=2$$")], "16"),
], check=[150, n10],
    diagram=(CHART, "histogram", {
        "title": "Heights of club members", "bins": [{"start": a, "end": b, "height": f} for a, b, f in bins],
        "y_max": 14, "tick_step": 2, "y_label": "Frequency", "x_label": "Height (cm)"}, "chart")))

wrong_total = F(5610, 100) * 20
right_total = F(5475, 100) * 20
digits = [(a, b) for a in range(1, 10) for b in range(0, 10)
          if (10 * a + b) - (10 * b + a) == wrong_total - right_total and a + b == 11]
assert len(digits) == 1
correct_mark = 10 * digits[0][1] + digits[0][0]
add(MB, spec("mock", 5, "1.8", "Digits the wrong way round", r"The mean of 20 test marks was worked out as 56.1. Then the teacher found that one two-digit mark had been copied with its two digits the wrong way round. With this mark corrected, the mean is 54.75.", [
    part("a", r"By how much was the total of the marks too large?", 2, "1.8", num("27"),
         [r"Find the total of the 20 marks for each mean.",
          r"Subtract."],
         [("M", 1, r"Totals: \(20\times56.1=1\,122\) and \(20\times54.75=1\,095\)."), ("A", 1, r"$$1\,122-1\,095=27$$")], "1.35"),
    part("b", r"The digits of the correct mark add up to 11. Find the correct mark.", 4, "1.8", num(str(correct_mark)),
         [r"Let the copied mark be \(10a+b\) and the correct mark \(10b+a\). Their difference is \(9(a-b)\).",
          r"Solve \(9(a-b)=27\) together with \(a+b=11\)."],
         [("M", 1, r"$$(10a+b)-(10b+a)=9(a-b)=27$$"), ("M", 1, r"$$a-b=3,\quad a+b=11$$"), ("M", 1, r"$$a=7,\quad b=4$$"),
          ("A", 1, r"The copied mark was 74, so the correct mark is 47.")], "74"),
    part("c", r"A 21st student's mark, 60, is then added. Find the mean of the 21 correct marks.", 2, "1.8", num("55"),
         [r"Use the correct total, 1095.",
          r"Add 60 and divide by 21."],
         [("M", 1, r"$$1\,095+60=1\,155$$"), ("A", 1, r"$$1\,155\div21=55$$")], "57"),
], check=[wrong_total - right_total, correct_mark, F(right_total + 60, 21)]))

sib = [0] * 3 + [1] * 6 + [2] * 5 + [3] * 4
k11 = solve(lambda k: mean(sib + [4] * k) == 2, range(0, 50))
full = sib + [4] * k11
z11 = solve(lambda z: median(full + [0] * z) == 1 and median(full + [0] * (z - 1)) != 1, range(1, 50))
add(MB, spec("mock", 5, "1.5", "A smudged dot diagram", r"Some students were asked how many brothers and sisters they have. The dot diagram shows the answers of 18 of them. The dots for the \(k\) students who have 4 brothers and sisters have been rubbed out. The mean for all the students is 2.", [
    part("a", r"Find \(k\).", 3, "1.5", num(str(k11)),
         [r"The 18 students shown have \(0(3)+1(6)+2(5)+3(4)=28\) brothers and sisters in all.",
          r"Solve \(\frac{28+4k}{18+k}=2\)."],
         [("M", 1, r"Shown total: 28."), ("M", 1, r"$$28+4k=36+2k$$"), ("A", 1, r"$$k=4$$")], "8"),
    part("b", r"Find the median for all the students.", 1, "1.8", num(str(median(full))),
         [r"There are 22 students, so the median is between the 11th and 12th answers.",
          r"Count the dots from the left."],
         [("B", 1, r"The 10th to 14th answers are 2, so the median is 2.")], "1.5"),
    part("c", r"Some more students, each with no brothers or sisters, are asked. What is the smallest number of them that makes the median for everyone equal to 1?", 3, "1.8", num(str(z11)),
         [r"Adding \(z\) zeros puts the answer 1 in places \(4+z\) to \(9+z\) when the answers are put in order.",
          r"The middle place of \(22+z\) answers must lie in that range. Try the smallest \(z\) that works, both odd and even totals."],
         [("M", 1, r"The 1s fill places \(4+z\) to \(9+z\)."), ("M", 1, r"For an odd total, the middle place \(\frac{23+z}{2}\le9+z\) gives \(z\ge5\)."),
          ("A", 1, r"\(z=5\): 27 answers, the 14th is 1. (\(z=4\) gives the 13th and 14th as 1 and 2, median 1.5.)")], "6"),
], check=[k11, median(full), z11],
    diagram=(CHART, "dot_plot", {"values": [float(v) for v in sib], "x_min": 0, "x_max": 4}, "chart")))

xs = [x for x in range(-50, 50) if mean([x, x * x, 2 * x + 3, 7]) == F(19, 2)]
assert xs == [-7, 4], xs
add(MB, spec("mock", 5, "1.8", "A square among the data", r"The four numbers \(x\), \(x^2\), \(2x+3\) and 7 have a mean of 9.5.", [
    part("a", r"Find the two possible values of \(x\).", 4, "1.8", lst(xs),
         [r"The four numbers add up to \(4\times9.5=38\).",
          r"This gives a quadratic equation: collect the terms on one side and factorise."],
         [("M", 1, r"$$x+x^2+2x+3+7=38$$"), ("M", 1, r"$$x^2+3x-28=0$$"), ("M", 1, r"$$(x+7)(x-4)=0$$"),
          ("A", 1, r"$$x=-7\text{ or }x=4$$")], "[4]"),
    part("b", r"For the positive value of \(x\), find the median of the four numbers.", 2, "1.8", num(str(median([4, 16, 11, 7]))),
         [r"Work out the four numbers when \(x=4\).",
          r"Put them in order. The median is the mean of the middle two."],
         [("M", 1, r"The numbers are 4, 16, 11 and 7; in order 4, 7, 11, 16."), ("A", 1, r"$$\frac{7+11}{2}=9$$")], "9.5"),
    part("c", r"For the negative value of \(x\), find the median of the four numbers.", 2, "1.8", num(str(median([-7, 49, -11, 7]))),
         [r"Work out the four numbers when \(x=-7\).",
          r"Put them in order, taking care with the negative numbers."],
         [("M", 1, r"The numbers are \(-7\), 49, \(-11\) and 7; in order \(-11\), \(-7\), 7, 49."), ("A", 1, r"$$\frac{-7+7}{2}=0$$")], "9.5"),
], check=["[-7,4]", median([4, 16, 11, 7]), median([-7, 49, -11, 7])]))

u14 = solve(lambda u: 400 + 4 * u == 500, range(1, 100))
s14 = 400 - 4 * u14
v22 = s14 + 2 * u14
add(MB, spec("mock", 5, "1.7", "Redrawing a misleading chart", r"A bar chart shows a club's members in three years. The vertical axis starts at \(s\) members, and each 1 cm of height stands for \(u\) members. The bars for 2022, 2023 and 2024 are 2 cm, 4 cm and 8 cm tall. There were 400 members in 2023, and the number of members in 2024 was 25% more than in 2023.", [
    part("a", r"Find \(s\).", 4, "1.7", num(str(s14)),
         [r"There were \(1.25\times400=500\) members in 2024. Write \(s+4u=400\) and \(s+8u=500\).",
          r"Subtract the equations to find \(u\)."],
         [("M", 1, r"2024: \(1.25\times400=500\) members."), ("M", 1, r"$$s+4u=400,\quad s+8u=500$$"), ("M", 1, r"$$4u=100,\quad u=25$$"),
          ("A", 1, r"$$s=300$$")], "0"),
    part("b", r"The chart is redrawn with the axis starting at 0, and each 1 cm standing for 50 members. Find the height of the 2024 bar, in cm.", 2, "1.7", num("10", u="cm"),
         [r"The 2024 bar stands for 500 members.",
          r"Divide by 50."],
         [("M", 1, r"$$500\div50$$"), ("A", 1, r"$$10$$")], "8"),
    part("c", r"In the redrawn chart, how many times as tall as the 2022 bar is the 2024 bar? Give your answer as a fraction in its simplest form.", 2, "1.7", frac("10/7", r"\frac{10}{7}"),
         [r"Find the number of members in 2022 from the original chart: \(s+2u\).",
          r"In the redrawn chart, heights are in the same ratio as the numbers of members."],
         [("M", 1, r"2022: \(300+2(25)=350\) members."), ("A", 1, r"$$\frac{500}{350}=\frac{10}{7}$$")], "4"),
], check=[s14, F(500, 50), F(500, v22)]))


if __name__ == "__main__":
    sys.exit(run(LEVEL, TOPIC, SPECS, "--verify" in sys.argv))
