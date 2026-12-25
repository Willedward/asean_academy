"""Stage 3 round 4: rewrite overrated Secondary 2 S1 hard questions (21 December 2026).

Every answer below is recomputed by brute force or exact arithmetic, independently of the
worked solutions, and each search also checks that no other value fits the wording. Keys,
outcomes, total marks and number of parts are kept. The four questions with a chart
(s1-l4-759, s1-l4-767, s1-l5-754, s1-l5-768) keep their figures: the data below are the
figures' own data, read from their generation specs.

    python rewrite_stage3_sec2_s1.py            # verify, write, metadata, packets, mock pins
    python rewrite_stage3_sec2_s1.py --verify   # verify only
"""
from __future__ import annotations

import json
import sys
from collections import Counter
from fractions import Fraction as F
from itertools import combinations_with_replacement as cwr, product

from h import lst
from lib import BANK, frac, num, part, ratio
import stage3_assets
import stage3_sec2_common
from stage3_sec2_common import one, path_of, run

REWRITES = []  # (key, difficulty, title, stem, parts, check)
TOPICS_OVERRIDE = {}
DIFFICULTY = {  # audited labels (independent audit, 21 Dec 2026)
    "s1-l4-519": 3,
    "s1-l4-520": 3,
    "s1-l4-521": 3,
    "s1-l4-759": 3,
    "s1-l4-760": 3,
    "s1-l4-761": 3,
    "s1-l4-762": 4,
    "s1-l4-766": 4,
    "s1-l4-767": 4,
    "s1-l4-772": 4,
    "s1-l5-508": 5,
    "s1-l5-752": 4,
    "s1-l5-754": 4,
    "s1-l5-757": 3,
    "s1-l5-763": 4,
    "s1-l5-764": 4,
    "s1-l5-768": 4,
    "s1-l5-769": 3,
    "s1-l5-770": 4,
    "s1-l5-771": 3,
}
ASSETS = {"s1-l4-759": True, "s1-l4-767": True, "s1-l5-754": True, "s1-l5-768": True}


def fs(x):
    x = F(x)
    return str(x.numerator) if x.denominator == 1 else f"{x.numerator}/{x.denominator}"


def ds(x):
    """A terminating decimal as text, e.g. 26.4."""
    x = F(x)
    if x.denominator == 1:
        return str(x.numerator)
    s = f"{float(x):.6f}".rstrip("0")
    assert F(s) == x, x
    return s


def mean(v):
    return F(sum(v), len(v))


def median(v):
    v = sorted(v)
    n = len(v)
    return F(v[n // 2]) if n % 2 else F(v[n // 2 - 1] + v[n // 2], 2)


def modes(v):
    c = Counter(v)
    top = max(c.values())
    return sorted(k for k in c if c[k] == top)


def figure(key, kind):
    q = json.loads(path_of("s1", key).read_text())
    spec = q["assets"][0]["generation_spec"]
    assert spec["diagram_kind"] == kind, key
    return spec["inputs"]


# ------------------------------------------------------------------ s1-l4-519 (d4): the real mean could be higher
freq519 = [4, 6, 10, 5]                               # 0<t<=10, 10<t<=20, 20<t<=30, 30<t<=40; whole minutes
classes519 = [range(1, 11), range(11, 21), range(21, 31), range(31, 41)]
top519 = F(sum(f * max(c) for f, c in zip(freq519, classes519)), sum(freq519))
mid519 = F(sum(f * m for f, m in zip(freq519, (5, 15, 25, 35))), sum(freq519))
assert (top519, mid519) == (F(132, 5), F(107, 5))
REWRITES.append(("s1-l4-519", 4, "How high could the real mean be?",
    None,
    [part(None, r"The table shows the times, \(t\) minutes, that 25 people waited at a clinic. Every time is a whole number of minutes. \(0<t\le10\): 4 people; \(10<t\le20\): 6 people; \(20<t\le30\): 10 people; \(30<t\le40\): 5 people. The estimated mean found from mid-values is 21.4 minutes, but the actual mean may be different. Find the greatest possible value of the actual mean waiting time, in minutes.", 5, "1.10",
          num(ds(top519), u="minutes"),
          [r"The mid-value estimate pretends every time is in the middle of its class. What is the largest time each person in a class could really have waited?",
           r"Every time in \(0<t\le10\) is at most 10, every time in \(10<t\le20\) is at most 20, and so on. Use these largest values."],
          [("M", 1, r"The actual mean is greatest when every time is as large as its class allows."),
           ("M", 1, r"The largest whole-number times are 10, 20, 30 and 40 minutes."),
           ("M", 1, r"$$4\times10+6\times20+10\times30+5\times40=660$$"),
           ("M", 1, r"$$\frac{660}{25}$$"),
           ("A", 1, r"$$26.4\text{ minutes}$$")], ds(mid519))],
    [ds(top519)]))

# ------------------------------------------------------------------ s1-l4-520 (d4): three bars on a cut-off axis
fits520 = [(s, u) for s in range(0, 1001) for u in (F(k, 2) for k in range(1, 401))
           if s + 5 * u == F(5, 4) * (s + 3 * u) and (s + 9 * u) - (s + 3 * u) == 120]
s520, u520 = one(fits520)
assert (s520, u520) == (100, 20)
REWRITES.append(("s1-l4-520", 4, "Three bars on a cut-off axis",
    None,
    [part(None, r"A bar chart shows the sales of three shops, \(A\), \(B\) and \(C\). Its vertical axis does not start at 0: it starts at \(s\) sales, and each 1 cm of height stands for the same number of sales. The bars for \(A\), \(B\) and \(C\) are 3 cm, 5 cm and 9 cm tall. In fact, shop \(B\) made 25% more sales than shop \(A\), and shop \(C\) made 120 more sales than shop \(A\). Find \(s\).", 4, "1.7",
          num(str(s520)),
          [r"Let each 1 cm stand for \(u\) sales. Then shop \(A\) made \(s+3u\) sales. Which fact gives \(u\) straight away?",
           r"The bars for \(C\) and \(A\) differ by 6 cm, which stands for 120 sales. Then use the 25% fact."],
          [("M", 1, r"\(C\) and \(A\) differ by \(9-3=6\) cm, so \(6u=120\) and \(u=20\)."),
           ("M", 1, r"\(A=s+60\) and \(B=s+100\)."),
           ("M", 1, r"$$s+100=1.25(s+60)\;\Rightarrow\;s+100=1.25s+75$$"),
           ("A", 1, r"$$0.25s=25\;\Rightarrow\;s=100$$")], "0")],
    [s520]))

# ------------------------------------------------------------------ s1-l4-521 (d4): two overlapping groups
mid521 = 7 * 20 + 7 * 30 - 13 * 24
example521 = [17] * 6 + [mid521] + [F(172, 6)] * 6       # one list that fits all three facts
assert mid521 == 38 and mean(example521[:7]) == 20 and mean(example521[6:]) == 30 and mean(example521) == 24
REWRITES.append(("s1-l4-521", 4, "Two overlapping groups",
    None,
    [part(None, r"A list contains 13 numbers. The mean of the first 7 numbers is 20, and the mean of the last 7 numbers is 30. The mean of all 13 numbers is 24. Find the 7th number in the list.", 4, "1.8",
          num(str(mid521)),
          [r"The first 7 numbers and the last 7 numbers make 14 numbers, but the list has only 13. Which number is in both groups?",
           r"Add the totals of the two groups and compare with the total of all 13 numbers."],
          [("M", 1, r"The first 7 add up to \(140\) and the last 7 add up to \(210\)."),
           ("M", 1, r"All 13 add up to \(13\times24=312\)."),
           ("M", 1, r"The 7th number is in both groups, so it is counted twice in \(140+210\)."),
           ("A", 1, r"$$350-312=38$$")], "25")],
    [mid521]))

# ------------------------------------------------------------------ s1-l4-759 (d4, figure kept): goals in a season
goals759 = [int(v) for v in figure("s1-l4-759", "dot_plot")["values"]]
assert len(goals759) == 20 and sum(goals759) == 48
extra759 = min(n for n in range(1, 200) for g in range(0, 4 * n + 1) if F(48 + g, 20 + n) == 3)
assert median(goals759) == F(5, 2) and extra759 == 12
REWRITES.append(("s1-l4-759", 4, "Goals in a season",
    r"The dot diagram shows the number of goals a team scored in each of its 20 matches.",
    [part("a", r"Find the median number of goals per match.", 2, "1.5",
          num(ds(median(goals759))),
          [r"With 20 matches, the median is the mean of the 10th and 11th values.",
           r"Count the dots from the left: 2 zeros, 4 ones, 4 twos, ..."],
          [("M", 1, r"There are \(2+4+4=10\) matches with 2 goals or fewer, so the 10th value is 2 and the 11th is 3."),
           ("A", 1, r"$$\frac{2+3}{2}=2.5$$")], "3"),
     part("b", r"The team then plays some more matches and scores at most 4 goals in each of them. Afterwards, the mean number of goals per match over all its matches is exactly 3. Find the least possible number of extra matches.", 3, "1.8",
          num(str(extra759)),
          [r"Find the total so far. For a mean of 3, how many goals short of \(3\times20\) is the team?",
           r"Each extra match can make up at most \(4-3=1\) goal of the shortfall."],
          [("M", 1, r"Total so far: \(48\) goals, which is \(60-48=12\) fewer than a mean of 3 needs."),
           ("M", 1, r"Each extra match needs 3 goals to keep the mean at 3, and gives at most 4, so it reduces the shortfall by at most 1."),
           ("A", 1, r"At least 12 extra matches (12 matches of 4 goals give \(\frac{96}{32}=3\)).")], "4")],
    [ds(median(goals759)), extra759]))

# ------------------------------------------------------------------ s1-l4-760 (d4): pictures of the wrong size
side760 = one(F(k, 4) for k in range(1, 200) if (F(k, 4) / 4) ** 2 == F(900, 400))
looks760 = F(4 * 900, 400) ** 2 / 4 ** 2
assert (side760, looks760) == (6, F(81, 16))
REWRITES.append(("s1-l4-760", 4, "Pictures of the wrong size",
    r"A shop sold 400 phones in 2023 and 900 phones in 2024. Designers show each year's sales as a square picture.",
    [part("a", r"The first designer makes the area of each square proportional to the number of phones sold. The square for 2023 has sides of 4 cm. Find the length of a side of the square for 2024, in cm.", 3, "1.7",
          num(str(side760), u="cm"),
          [r"The areas must be in the ratio \(400:900\). What does that mean for the sides?",
           r"If the areas are in the ratio \(4:9\), the sides are in the ratio \(2:3\)."],
          [("M", 1, r"Area ratio \(=\frac{900}{400}=\frac{9}{4}\)."),
           ("M", 1, r"Side ratio \(=\frac{3}{2}\), because \(\left(\frac{3}{2}\right)^2=\frac{9}{4}\)."),
           ("A", 1, r"$$4\times\frac{3}{2}=6\text{ cm}$$")], "9"),
     part("b", r"The second designer makes the side of each square proportional to the number of phones sold, again with a side of 4 cm for 2023. How many times as large as the 2023 square does the 2024 square look, comparing their areas? Give your answer as a fraction.", 2, "1.7",
          frac(fs(looks760), r"\frac{81}{16}"),
          [r"Find the side of the 2024 square first.", r"Its side is \(4\times\frac{9}{4}=9\) cm."],
          [("M", 1, r"The 2024 side is \(4\times\frac{900}{400}=9\) cm."),
           ("A", 1, r"\(\frac{9^2}{4^2}=\frac{81}{16}\) (about 5 times as large, although sales only rose \(\frac{9}{4}\) times).")], "9/4")],
    [side760, fs(looks760)]))

# ------------------------------------------------------------------ s1-l4-761 (d4): what if the next test ...
fits761 = [(n, S) for n in range(1, 101) for S in range(0, 100 * n + 1)
           if F(S + 100, n + 1) == 76 and F(S + 70, n + 1) == 71]
n761, S761 = one(fits761)
assert (n761, F(S761, n761)) == (5, F(356, 5))
REWRITES.append(("s1-l4-761", 4, "What if the next test ...",
    r"Ravi has taken some tests, each marked out of 100. If he scores 100 in his next test, his mean mark over all his tests will be 76. If instead he scores 70 in his next test, his mean mark will be 71.",
    [part("a", r"How many tests has Ravi taken so far?", 3, "1.8",
          num(str(n761)),
          [r"The only difference between the two cases is the next mark. How does a difference of 30 marks change the mean?",
           r"With \(n\) tests so far, the mean is worked out over \(n+1\) tests in both cases."],
          [("M", 1, r"The totals in the two cases differ by \(100-70=30\)."),
           ("M", 1, r"The means differ by \(76-71=5\), and both are over \(n+1\) tests: \(\frac{30}{n+1}=5\)."),
           ("A", 1, r"\(n+1=6\), so \(n=5\) tests.")], "6"),
     part("b", r"Find Ravi's mean mark for the tests he has taken so far.", 2, "1.8",
          num(ds(F(S761, n761))),
          [r"Use either case to find his total so far.", r"\(6\times76-100\)"],
          [("M", 1, r"Total so far \(=6\times76-100=356\)."),
           ("A", 1, r"$$\frac{356}{5}=71.2$$")], "71")],
    [n761, ds(F(S761, n761))]))

# ------------------------------------------------------------------ s1-l4-762 (d4): mean equals median
def fits762(x):
    v = [4, 7, 12, 15, x]
    return mean(v) == median(v)


exact762 = set()
for lo, hi in ((None, 7), (7, 12), (12, None)):     # median 7, x or 12 in the three regions
    if hi == 7:
        x = F(5 * 7 - 38)
    elif lo == 7:
        x = F(38, 4)
    else:
        x = F(5 * 12 - 38)
    if fits762(x):
        exact762.add(x)
grid762 = {x for x in (F(k, 4) for k in range(-800, 801)) if fits762(x)}
assert exact762 == grid762 == {-3, F(19, 2), 22}
REWRITES.append(("s1-l4-762", 4, "When the mean equals the median",
    r"The five numbers \(4\), \(7\), \(12\), \(15\) and \(x\) have a mean equal to their median. The number \(x\) is not necessarily between the others: it could be anywhere in the list once the numbers are put in order.",
    [part("a", r"Find the greatest possible value of \(x\).", 3, "1.8",
          num(str(max(grid762))),
          [r"The median depends on where \(x\) is. Which three numbers could be the median?",
           r"If \(x\ge12\), the median is 12. Then the mean must be 12 too."],
          [("M", 1, r"The median is 7 if \(x\le7\), \(x\) if \(7\le x\le12\), and 12 if \(x\ge12\)."),
           ("M", 1, r"If the median is 12: \(38+x=5\times12\), so \(x=22\), which is at least 12."),
           ("A", 1, r"The greatest possible value is \(x=22\).")], "9.5"),
     part("b", r"Find the sum of all the possible values of \(x\).", 3, "1.8",
          num(ds(sum(grid762))),
          [r"Check each of the three cases from part (a), and keep a value only if it lies in its own range.",
           r"In each case the total of the five numbers is 5 times the median."],
          [("M", 1, r"Median 7: the total must be \(5\times7=35\), so \(x=35-38=-3\), and \(-3\le7\), so it is allowed."),
           ("M", 1, r"Median \(x\): the total must be five times \(x\), so \(4x=38\) and \(x=9.5\), which is between 7 and 12."),
           ("A", 1, r"$$-3+9.5+22=28.5$$")], "31.5")],
    [max(grid762), ds(sum(grid762))]))

# ------------------------------------------------------------------ s1-l4-766 (d4): grouping the data twice
fits766 = [(a, b, c, d) for a, b, c in product(range(41), repeat=3) for d in [40 - a - b - c]
           if d >= 0 and F(5 * a + 15 * b + 25 * c + 35 * d, 40) == F(45, 2)
           and F(10 * (a + b) + 30 * (c + d), 40) == 24]
assert {c + d for a, b, c, d in fits766} == {28} and {a + c for a, b, c, d in fits766} == {26}
REWRITES.append(("s1-l4-766", 4, "Grouping the data twice",
    r"There are 40 values, all greater than 0 and at most 40. Lina groups them into the four classes \(0<v\le10\), \(10<v\le20\), \(20<v\le30\) and \(30<v\le40\), and her estimated mean (using mid-values) is 22.5. Tom groups the same 40 values into the two classes \(0<v\le20\) and \(20<v\le40\), and his estimated mean (using mid-values) is 24.",
    [part("a", r"How many of the values are greater than 20?", 3, "1.10",
          num("28"),
          [r"Tom's estimate uses only two mid-values, 10 and 30.",
           r"If \(n\) values are greater than 20, Tom's estimate is \(\frac{10(40-n)+30n}{40}\)."],
          [("M", 1, r"Let \(n\) values be greater than 20: \(\frac{10(40-n)+30n}{40}=24\)."),
           ("M", 1, r"$$400+20n=960$$"),
           ("A", 1, r"$$n=28$$")], "12"),
     part("b", r"How many of the values are in the class \(0<v\le10\) or in the class \(20<v\le30\)?", 3, "1.10",
          num("26"),
          [r"Compare the mid-value each estimate gives to a value in each of the four classes.",
           r"For values in \(0<v\le10\) or \(20<v\le30\), Lina's mid-value is 5 less than Tom's; for the other two classes it is 5 more."],
          [("M", 1, r"Lina's mid-value is 5 less than Tom's for the classes \(0<v\le10\) and \(20<v\le30\), and 5 more for the other two classes."),
           ("M", 1, r"Lina's total is \(40\times(24-22.5)=60\) less than Tom's. If \(m\) values are in those two classes: \(5(40-m)-5m=-60\)."),
           ("A", 1, r"$$200-10m=-60\;\Rightarrow\;m=26$$")], "14")],
    [28, 26]))

# ------------------------------------------------------------------ s1-l4-767 (d4, figure kept): heights in a club
bins767 = [(b["start"], b["end"], b["height"]) for b in figure("s1-l4-767", "histogram")["bins"]]
assert bins767 == [(140, 150, 4), (150, 160, 12), (160, 170, 10), (170, 180, 4)]


def sorted_heights(counts, pick):
    """A whole-number list with the given class counts; pick chooses the value used in each class."""
    return sorted(h for (lo, hi, _), n in zip(bins767, counts) for h in [pick(lo, hi)] * n)


counts767 = [b[2] for b in bins767]
best767 = median(sorted_heights(counts767, lambda lo, hi: hi - 1))
assert best767 == 159 and median(sorted_heights(counts767, lambda lo, hi: lo)) == 150


def median_class767(counts):
    """The class of the median when it is certain (both middle values in one class)."""
    labels = [lo for lo, hi, _ in bins767 for _ in range(counts[bins767.index((lo, hi, _))])]
    n = len(labels)
    middle = {labels[n // 2]} if n % 2 else {labels[n // 2 - 1], labels[n // 2]}
    return middle.pop() if len(middle) == 1 else None


leave767 = min(k for k in range(0, 13) if median_class767([4, 12 - k, 10, 4]) == 160)
assert leave767 == 3
REWRITES.append(("s1-l4-767", 4, "Tall enough",
    r"The histogram shows the heights, \(h\) cm, of the 30 members of a club, in the classes \(140\le h<150\), \(150\le h<160\), \(160\le h<170\) and \(170\le h<180\). Every height is a whole number of centimetres.",
    [part("a", r"Find the greatest possible value of the median height, in cm.", 2, "1.8",
          num(str(best767), u="cm"),
          [r"With 30 members, the median is the mean of the 15th and 16th heights. Which class are they in?",
           r"Both are in the class \(150\le h<160\). What is the greatest whole-number height in that class?"],
          [("M", 1, r"4 members are below 150 cm and 16 are below 160 cm, so the 15th and 16th heights are both in \(150\le h<160\)."),
           ("A", 1, r"Each is at most 159 cm, so the greatest possible median is 159 cm.")], "155"),
     part("b", r"Some members leave the club. All of them are in the class \(150\le h<160\). Afterwards, the median height of the members who remain is certain to lie in the class \(160\le h<170\). Find the least number of members who leave.", 3, "1.5",
          num(str(leave767)),
          [r"If \(k\) members leave, there are \(30-k\) members and \(16-k\) of them are below 160 cm. Where is the median?",
           r"Try \(k=1,2,3\). Remember that the median is one middle value when the number of members is odd, and the mean of two middle values when it is even."],
          [("M", 1, r"After \(k\) leave: \(30-k\) members, of whom \(16-k\) are below 160 cm."),
           ("M", 1, r"\(k=1\): 29 members, 15th height, and 15 are below 160. \(k=2\): 28 members, 14th and 15th heights, and 14 are below 160. Neither works."),
           ("A", 1, r"\(k=3\): 27 members, the 14th height, and only 13 are below 160 cm. So 3 members.")], "4")],
    [best767, leave767]))

# ------------------------------------------------------------------ s1-l4-772 (d4): judges' scores
lowest772 = set()
for scores in cwr(range(11), 7):                     # sorted whole-number scores from 0 to 10
    if F(sum(scores), 7) == 7 and F(sum(scores[1:-1]), 5) == F(37, 5):
        lowest772.add(scores[0])
assert (min(lowest772), max(lowest772)) == (2, 4)
REWRITES.append(("s1-l4-772", 4, "Judges' scores",
    r"Seven judges each give a performer a whole-number score from 0 to 10. The mean of the seven scores is 7. To reduce the effect of one unusual judge, the highest score and the lowest score are removed (one of each), and the mean of the remaining five scores is 7.4.",
    [part("a", r"Find the smallest possible value of the lowest score.", 3, "1.9",
          num(str(min(lowest772))),
          [r"Find the total of all seven scores and the total of the middle five. What do the highest and lowest add up to?",
           r"The highest and the lowest add up to 12, and no score is more than 10."],
          [("M", 1, r"Total of seven: \(49\). Total of the middle five: \(37\). So highest \(+\) lowest \(=12\)."),
           ("M", 1, r"The highest is at most 10, so the lowest is at least 2."),
           ("A", 1, r"It is possible: \(2,7,7,7,8,8,10\). The smallest lowest score is 2.")], "0"),
     part("b", r"Find the greatest possible value of the lowest score.", 2, "1.9",
          num(str(max(lowest772))),
          [r"The middle five scores must all lie between the lowest and the highest, and add up to 37.",
           r"If the lowest is \(L\), the highest is \(12-L\), so the middle five add up to at most \(5(12-L)\)."],
          [("M", 1, r"With lowest \(L\) and highest \(12-L\), the middle five total at most \(5(12-L)\), so \(5(12-L)\ge37\) and \(L\le4.6\)."),
           ("A", 1, r"\(L=4\) works: \(4,7,7,7,8,8,8\). The greatest lowest score is 4.")], "6")],
    [min(lowest772), max(lowest772)]))

# ------------------------------------------------------------------ s1-l5-508 (d5): the missing card
fits508 = [(n, k) for n in range(2, 2000) for k in [n * (n + 1) // 2 - F(163, 4) * (n - 1)]
           if k.denominator == 1 and 1 <= k <= n]
n508, k508 = one(fits508)
assert (n508, k508) == (81, 61)
REWRITES.append(("s1-l5-508", 5, "The missing card",
    None,
    [part(None, r"Each of the whole numbers \(1,2,3,\ldots,n\) is written on its own card. One card is removed. The mean of the numbers on the remaining cards is \(40\tfrac{3}{4}\). Find the number on the card that was removed.", 5, "1.8",
          num(str(k508)),
          [r"The mean of \(1,2,\ldots,n\) is \(\frac{n+1}{2}\). Removing one card cannot change the mean very much. Roughly how big is \(n\)?",
           r"The mean of the remaining \(n-1\) cards is \(\frac{163}{4}\), so their total is \(\frac{163(n-1)}{4}\), a whole number. So \(n-1\) is a multiple of 4."],
          [("M", 1, r"Removing the largest card gives the smallest mean, \(\frac{n}{2}\); removing card 1 gives the largest, \(\frac{n+2}{2}\). So \(\frac{n}{2}\le40.75\le\frac{n+2}{2}\), and \(79.5\le n\le81.5\)."),
           ("M", 1, r"The remaining total \(\frac{163(n-1)}{4}\) is a whole number, so \(n-1\) is a multiple of 4."),
           ("M", 1, r"So \(n=81\), with 80 cards left, totalling \(80\times40.75=3260\)."),
           ("M", 1, r"$$1+2+\cdots+81=\frac{81\times82}{2}=3321$$"),
           ("A", 1, r"$$3321-3260=61$$")], "41")],
    [k508]))

# ------------------------------------------------------------------ s1-l5-752 (d4): two rough estimates
fits752 = [(a, b, c) for a in range(41) for b in range(41 - a) for c in [40 - a - b]
           if F(0 * a + 10 * b + 30 * c, 40) == F(27, 2) and F(10 * a + 30 * b + 60 * c, 40) == 34]
a752, b752, c752 = one(fits752)
mid752 = F(5 * a752 + 20 * b752 + 45 * c752, 40)
assert (a752, b752, c752, mid752) == (10, 18, 12, F(95, 4)) and mid752 == (F(27, 2) + 34) / 2
REWRITES.append(("s1-l5-752", 4, "Two rough estimates",
    r"Some values are grouped into the classes \(0<v\le10\), \(10<v\le30\) and \(30<v\le60\). Ali estimates the mean by pretending that every value is equal to the lower boundary of its class (0, 10 or 30), and gets 13.5. Ben estimates the mean by pretending that every value is equal to the upper boundary of its class (10, 30 or 60), and gets 34.",
    [part("a", r"Find the estimated mean using the mid-values of the classes.", 2, "1.10",
          num(ds(mid752)),
          [r"How is each class's mid-value related to its two boundaries?",
           r"Each mid-value is the mean of the lower and upper boundaries, so the same is true of the totals."],
          [("M", 1, r"Each mid-value is \(\frac{\text{lower}+\text{upper}}{2}\), so the mid-value estimate is the mean of Ali's and Ben's estimates."),
           ("A", 1, r"$$\frac{13.5+34}{2}=23.75$$")], "22"),
     part("b", r"There are 40 values. Find the number of values in the class \(30<v\le60\).", 3, "1.10",
          num(str(c752)),
          [r"Let the class frequencies be \(a\), \(b\) and \(c\). Write the totals for Ali's and Ben's estimates.",
           r"\(10b+30c=540\) and \(10a+30b+60c=1360\). Use \(a+b+c=40\) to remove \(a\)."],
          [("M", 1, r"Ali: \(10b+30c=40\times13.5=540\). Ben: \(10a+30b+60c=40\times34=1360\)."),
           ("M", 1, r"Using \(a=40-b-c\): \(400+20b+50c=1360\), so \(2b+5c=96\). From Ali: \(b+3c=54\)."),
           ("A", 1, r"\(2b+6c=108\), so \(c=12\).")], "18"),
     part("c", r"Find the number of values in the class \(0<v\le10\).", 1, "1.10",
          num(str(a752)),
          [r"Find \(b\) first.", r"\(b=54-3c\)"],
          [("A", 1, r"\(b=54-36=18\), so \(a=40-18-12=10\).")], "12"),
     part("d", r"The median lies in the class \(p<v\le q\). Find \(p\).", 1, "1.10",
          num("10"),
          [r"The median is the mean of the 20th and 21st values.", r"Add up the frequencies from the first class."],
          [("A", 1, r"10 values are at most 10 and 28 are at most 30, so the 20th and 21st values are in \(10<v\le30\): \(p=10\).")], "30")],
    [ds(mid752), c752, a752, 10]))

# ------------------------------------------------------------------ s1-l5-754 (d4, figure kept): boys and girls
books754 = [int(v) for v in figure("s1-l5-754", "dot_plot")["values"]]
count754 = Counter(books754)
assert len(books754) == 20 and sum(books754) == 48 and modes(books754) == [2] and median(books754) == 2
girls754 = one(g for g in range(0, 21) if 2 * (20 - g) + 3 * g == 48)
best754 = -1
for boys in product(*[range(count754[v] + 1) for v in range(6)]):      # boys with 0, 1, ..., 5 books
    if boys[0] == count754[0] and boys[1] == count754[1] and sum(boys) == 20 - girls754 \
            and sum(v * n for v, n in enumerate(boys)) == 2 * (20 - girls754):
        best754 = max(best754, boys[2])
assert (girls754, best754) == (8, 3)
REWRITES.append(("s1-l5-754", 4, "A dot diagram of books read",
    r"The dot diagram shows the number of books read in a month by each of 20 students.",
    [part("a", r"Find the mode.", 1, "1.5",
          num(str(modes(books754)[0])),
          [r"Which column has the most dots?", r"Count the dots above each number."],
          [("A", 1, r"2 books has the most dots (5).")], "3"),
     part("b", r"Find the median.", 1, "1.8",
          num(str(median(books754))),
          [r"The median is the mean of the 10th and 11th values.", r"Count from the left: 2, then 6, then 11."],
          [("A", 1, r"6 students read 0 or 1 books and 11 read 2 or fewer, so the 10th and 11th values are both 2.")], "2.5"),
     part("c", r"Find the mean.", 1, "1.8",
          num(ds(mean(books754))),
          [r"Find the total number of books.", r"\(0\times2+1\times4+2\times5+3\times4+4\times3+5\times2\)"],
          [("A", 1, r"$$\frac{48}{20}=2.4$$")], "2.5"),
     part("d", r"Some of the 20 students are boys and the rest are girls. The mean number of books read by the boys is 2, and the mean for the girls is 3. How many of the students are girls?", 2, "1.8",
          num(str(girls754)),
          [r"Let there be \(g\) girls. Write the total number of books in terms of \(g\).",
           r"\(2(20-g)+3g=48\)"],
          [("M", 1, r"$$2(20-g)+3g=48$$"),
           ("A", 1, r"$$g=8$$")], "12"),
     part("e", r"Every student who read 0 or 1 books is a boy. What is the greatest possible number of boys who read exactly 2 books?", 2, "1.8",
          num(str(best754)),
          [r"There are 12 boys with 24 books altogether. The 6 boys who read 0 or 1 books read only 4 books. What about the other 6 boys?",
           r"The other 6 boys read 20 books, each reading 2 or more. If many of them read 2, the rest must read a lot: the most anyone read is 5."],
          [("M", 1, r"The other 6 boys read \(24-4=20\) books. If \(t\) of them read 2, the other \(6-t\) read \(20-2t\) books, at most 5 each: \(20-2t\le5(6-t)\), so \(t\le3\frac{1}{3}\)."),
           ("A", 1, r"\(t=3\) works (2, 2, 2, 4, 5, 5 for these boys). The greatest number is 3.")], "5")],
    [modes(books754)[0], median(books754), ds(mean(books754)), girls754, best754]))

# ------------------------------------------------------------------ s1-l5-757 (d4): pinning down a frequency
xs757 = [x for x in range(0, 500) if all(10 > f for f in (4, x, 2)) and 4 + x > 10 + 2]
x757 = one(xs757)
mean757 = F(5 * 4 + 15 * x757 + 25 * 10 + 35 * 2, 4 + x757 + 10 + 2)
pct757 = F(100 * (10 + 2), 4 + x757 + 10 + 2)
assert (x757, mean757, pct757) == (9, 19, 48)
REWRITES.append(("s1-l5-757", 4, "Distances to school",
    r"The distances, \(d\) km, that some students travel to school are grouped as follows: \(0<d\le10\): 4 students; \(10<d\le20\): \(x\) students; \(20<d\le30\): 10 students; \(30<d\le40\): 2 students. The class \(20<d\le30\) has more students than any other class, and more than half of the students travel 20 km or less.",
    [part("a", r"Find \(x\).", 4, "1.10",
          num(str(x757)),
          [r"Each fact gives an inequality for \(x\).",
           r"\(x<10\). 'More than half' means \(4+x>10+2\)."],
          [("M", 1, r"The class \(20<d\le30\) has the most students, so \(x<10\)."),
           ("M", 1, r"More than half travel 20 km or less, so more students are in the first two classes than in the last two: \(4+x>12\)."),
           ("M", 1, r"So \(8<x<10\)."),
           ("A", 1, r"\(x\) is a whole number, so \(x=9\).")], "8"),
     part("b", r"Find the estimated mean distance, in km.", 3, "1.10",
          num(str(mean757), u="km"),
          [r"Use the mid-values 5, 15, 25 and 35.", r"There are \(4+9+10+2=25\) students."],
          [("M", 1, r"$$5\times4+15\times9+25\times10+35\times2=475$$"),
           ("M", 1, r"There are 25 students."),
           ("A", 1, r"$$\frac{475}{25}=19\text{ km}$$")], "20"),
     part("c", r"What percentage of the students travel more than 20 km?", 1, "1.10",
          num(str(pct757), u="%"),
          [r"How many students are in the last two classes?", r"\(\frac{12}{25}\)"],
          [("A", 1, r"\(\frac{12}{25}=\frac{48}{100}\), so 48%.")], "52")],
    [x757, mean757, pct757]))

# ------------------------------------------------------------------ s1-l5-763 (d4): moving between classes
ms763 = [m for m in range(0, 101)
         if (F(960 + 4 * m, 20) - 60).denominator == 1 and F(960 + 4 * m, 20) - 60 >= 1
         and (F(1800 - 4 * m, 20) - 75).denominator == 1 and F(1800 - 4 * m, 20) - 75 >= 1]
k763 = one(k for k in range(1, 24) if F(960 + 70 * k, 16 + k) == 65)
newB763 = F(1800 - 70 * k763, 24 - k763)
assert ms763 == [65, 70] and (k763, newB763) == (16, 85)
REWRITES.append(("s1-l5-763", 4, "Moving between classes",
    r"Class \(A\) has 16 students with a mean test mark of 60. Class \(B\) has 24 students with a mean test mark of 75. Test marks are whole numbers.",
    [part("a", r"Four students from class \(B\), who all scored the same mark \(m\), move to class \(A\). After the move, the mean mark of each class has gone up by a whole number of marks (at least 1). Find the least possible value of \(m\).", 3, "1.8",
          num(str(min(ms763))),
          [r"Write the new mean of each class in terms of \(m\).",
           r"\(A\): \(\frac{960+4m}{20}=48+\frac{m}{5}\). \(B\): \(\frac{1800-4m}{20}=90-\frac{m}{5}\). Both must be whole numbers and larger than before."],
          [("M", 1, r"New means: \(A\): \(48+\frac{m}{5}\); \(B\): \(90-\frac{m}{5}\). So \(m\) is a multiple of 5."),
           ("M", 1, r"\(48+\frac{m}{5}\ge61\) gives \(m\ge65\); \(90-\frac{m}{5}\ge76\) gives \(m\le70\)."),
           ("A", 1, r"\(m=65\) or \(70\); the least is 65.")], "60"),
     part("b", r"Instead, \(k\) students from class \(B\), who each scored 70, move to class \(A\). Afterwards, the mean mark of class \(A\) is 65. Find \(k\).", 3, "1.8",
          num(str(k763)),
          [r"Write the new total and the new number of students in class \(A\).", r"\(\frac{960+70k}{16+k}=65\)"],
          [("M", 1, r"$$\frac{960+70k}{16+k}=65$$"),
           ("M", 1, r"$$960+70k=1040+65k$$"),
           ("A", 1, r"$$k=16$$")], "8"),
     part("c", r"For the move in part (b), find the new mean mark of class \(B\).", 2, "1.8",
          num(str(newB763)),
          [r"How many students and how many marks are left in class \(B\)?", r"\(\frac{1800-16\times70}{8}\)"],
          [("M", 1, r"Class \(B\) has 8 students left, with \(1800-1120=680\) marks."),
           ("A", 1, r"\(\frac{680}{8}=85\): both class means went up.")], "75")],
    [min(ms763), k763, newB763]))

# ------------------------------------------------------------------ s1-l5-764 (d4): forced by the mode
sets764 = [v for v in cwr(range(1, 41), 5) if sum(v) == 40 and v[2] == 9 and modes(list(v)) == [10]]
assert sets764 == [(3, 8, 9, 10, 10), (4, 7, 9, 10, 10), (5, 6, 9, 10, 10)]
REWRITES.append(("s1-l5-764", 4, "Forced by the mode",
    r"Five positive whole numbers have a mean of 8 and a median of 9. Their only mode is 10.",
    [part("a", r"Find the largest of the five numbers.", 3, "1.8",
          num(str(one({v[4] for v in sets764})))
          , [r"Put the numbers in order. The middle one is 9. Where can the 10s go?",
           r"10 must appear at least twice, and only the two numbers above the median can be 10."],
          [("M", 1, r"In order \(a\le b\le9\le d\le e\). The mode 10 appears at least twice."),
           ("M", 1, r"\(a\) and \(b\) are at most 9, so the two 10s must be \(d\) and \(e\)."),
           ("A", 1, r"The largest number is 10.")], "12"),
     part("b", r"Find the greatest possible range of the five numbers.", 2, "1.8",
          num(str(max(v[4] - v[0] for v in sets764))),
          [r"\(a+b=40-9-20=11\). How small can \(a\) be?",
           r"If \(b=9\), then 9 appears twice, as often as 10. So \(b\le8\)."],
          [("M", 1, r"\(a+b=11\). The mode is only 10, so \(b\neq9\) and \(b\le8\), giving \(a\ge3\)."),
           ("A", 1, r"Range \(=10-3=7\) (the numbers 3, 8, 9, 10, 10).")], "9"),
     part("c", r"How many different sets of five numbers are possible?", 2, "1.8",
          num(str(len(sets764))),
          [r"List the pairs \(a<b\) with \(a+b=11\) and \(b\le8\).", r"\(a=b\) is impossible, since 11 is odd."],
          [("M", 1, r"\(a+b=11\) with \(a<b\le8\): \((3,8),(4,7),(5,6)\)."),
           ("A", 1, r"3 sets")], "5")],
    [10, max(v[4] - v[0] for v in sets764), len(sets764)]))

# ------------------------------------------------------------------ s1-l5-768 (d4, figure kept): a smudged dot diagram
shown768 = [int(v) for v in figure("s1-l5-768", "dot_plot")["values"]]
assert len(shown768) == 18 and sum(shown768) == 28
ks768 = [k for k in range(1, 500) if mean(shown768 + [4] * k).denominator == 1 and median(shown768 + [4] * k) == 2]
k768 = one(ks768)
all768 = shown768 + [4] * k768
more768 = min(j for j in range(1, 100) if modes(all768 + [4] * j) == [4])
mean768 = mean(all768 + [4] * more768)
assert (k768, mean(all768), more768, mean768) == (4, 2, 3, F(56, 25))
assert 26 in [k for k in range(1, 500) if mean(shown768 + [4] * k).denominator == 1]   # the median rules this out
REWRITES.append(("s1-l5-768", 4, "A smudged dot diagram",
    r"Some students were asked how many brothers and sisters they have. The dot diagram shows the answers of 18 of them. The dots for the \(k\) students who have 4 brothers and sisters have been rubbed out. For all the students, the mean is a whole number and the median is 2.",
    [part("a", r"Find \(k\).", 3, "1.5",
          num(str(k768)),
          [r"Write the mean in terms of \(k\). Which whole numbers can it be?",
           r"The mean \(\frac{28+4k}{18+k}\) is between 1 and 4. Try a mean of 2 and of 3, then check the median."],
          [("M", 1, r"The 18 dots show a total of 28, so the mean is \(\frac{28+4k}{18+k}\), which is more than 1 and less than 4."),
           ("M", 1, r"Mean 2: \(28+4k=36+2k\), so \(k=4\). A mean of 3 would need 26 rubbed-out dots, since \(28+4\times26=132=3\times44\)."),
           ("A", 1, r"With \(k=26\) there are 44 students and only 18 answers of 3 or less, so the median is 4. So \(k=4\).")], "26"),
     part("b", r"Find the mean for all the students.", 1, "1.8",
          num(str(mean(all768))),
          [r"Use \(k\) from part (a).", r"\(\frac{28+16}{22}\)"],
          [("A", 1, r"$$\frac{44}{22}=2$$")], "3"),
     part("c", r"More students are then asked, and each of them has 4 brothers and sisters. Just enough of them are asked to make 4 the only mode. Find the mean for all the students then. Give your answer as a decimal.", 3, "1.8",
          num(ds(mean768)),
          [r"Which value is the mode at the moment, and how many dots does it have?",
           r"1 has 6 dots. 4 needs at least 7 dots."],
          [("M", 1, r"The mode is now 1, with 6 dots, and 4 has 4 dots. 4 needs 7 dots, so 3 more students are asked."),
           ("M", 1, r"There are now 25 students with a total of \(44+12=56\)."),
           ("A", 1, r"$$\frac{56}{25}=2.24$$")], "2.4")],
    [k768, mean(all768), ds(mean768)]))

# ------------------------------------------------------------------ s1-l5-769 (d4): two pie charts
ratios769 = {F(a, b) for a in range(1, 301) for b in range(1, 301)
             if F(a * 120 + b * 80, 360) == F(96, 360) * (a + b)}
a769 = one(a for a in range(1, 5000) if F(a, a + 300) == one(ratios769))
b769 = a769 + 300
walk769 = (F(b769 * 80, 360) - F(a769 * 120, 360))
angle769 = F(a769 * 150, 360) / b769 * 360
assert one(ratios769) == F(2, 3) and (a769, b769, walk769, angle769) == (600, 900, 0, 100)
REWRITES.append(("s1-l5-769", 4, "Two pie charts",
    r"Two pie charts show how the students of school \(A\) and school \(B\) travel to school. The sector for walking is \(120^\circ\) in school \(A\)'s chart and \(80^\circ\) in school \(B\)'s chart. When the students of both schools are shown together in one pie chart, the sector for walking is \(96^\circ\).",
    [part("a", r"Find the ratio of the number of students in school \(A\) to the number of students in school \(B\). Give your answer in its simplest form.", 4, "1.7",
          ratio("2:3"),
          [r"Let the schools have \(a\) and \(b\) students. How many students walk in each school?",
           r"\(\frac{120}{360}a+\frac{80}{360}b=\frac{96}{360}(a+b)\)"],
          [("M", 1, r"Walkers: \(\frac{1}{3}a\) in \(A\) and \(\frac{2}{9}b\) in \(B\)."),
           ("M", 1, r"$$\frac{120a+80b}{360}=\frac{96(a+b)}{360}$$"),
           ("M", 1, r"$$24a=16b$$"),
           ("A", 1, r"$$a:b=2:3$$")], "3:2"),
     part("b", r"School \(B\) has 300 more students than school \(A\). Find the difference between the numbers of students who walk to school in School \(A\) and School \(B\).", 2, "1.7",
          num(str(walk769)),
          [r"Use the ratio from part (a) to find the number of students in each school.", r"\(a=600\) and \(b=900\)."],
          [("M", 1, r"\(a=600\), \(b=900\)."),
           ("A", 1, r"Walkers: \(\frac{1}{3}\times600=200\) and \(\frac{2}{9}\times900=200\). The difference is 0, even though the sectors look very different.")], "100"),
     part("c", r"In school \(A\)'s chart, the sector for travelling by bus is \(150^\circ\). The same number of students travel by bus in school \(B\). Find the angle of the bus sector in school \(B\)'s chart, in degrees.", 2, "1.7",
          num(str(angle769)),
          [r"How many students travel by bus in school \(A\)?", r"\(\frac{150}{360}\times600=250\)"],
          [("M", 1, r"Bus in \(A\): \(\frac{150}{360}\times600=250\) students."),
           ("A", 1, r"$$\frac{250}{900}\times360^\circ=100^\circ$$")], "150")],
    ["2:3", walk769, angle769]))

# ------------------------------------------------------------------ s1-l5-770 (d5): a mean with a fraction
ns770 = [n for n in range(1, 20) if (F(107, 8) * n).denominator == 1 and F(107, 8) * n <= 20 * n]
nexts770 = {(n, m) for n in ns770 for m in range(0, 21)
            if F(F(107, 8) * n + m, n + 1).denominator == 1 and F(F(107, 8) * n + m, n + 1) > F(107, 8)}
n770, m770 = one(nexts770)
total770 = F(107, 8) * n770 + m770
more770 = min(j for j in range(0, 100) if F(total770 + 20 * j, n770 + 1 + j) >= 16)
assert ns770 == [8, 16] and (n770, m770, total770, more770) == (8, 19, 126, 5)
REWRITES.append(("s1-l5-770", 5, "A mean with a fraction",
    r"Mei's test marks are whole numbers out of 20. She has taken fewer than 20 tests so far, and her mean mark is \(13.375\).",
    [part("a", r"Find the two possible numbers of tests she has taken so far. Give them in increasing order.", 2, "1.8",
          lst(ns770),
          [r"Write \(13.375\) as a fraction in its simplest form. Her total mark must be a whole number.",
           r"\(13.375=\frac{107}{8}\). If she has taken \(n\) tests, her total is \(\frac{107n}{8}\)."],
          [("M", 1, r"\(13.375=\frac{107}{8}\), so her total \(\frac{107n}{8}\) is a whole number only if \(n\) is a multiple of 8."),
           ("A", 1, r"\(n<20\), so \(n=8\) or \(16\).")], "[8]"),
     part("b", r"After one more test, her mean mark is a whole number, and it is higher than before. Find her mark in this test.", 4, "1.8",
          num(str(m770)),
          [r"Try each number of tests from part (a). The new mean is the new total divided by \(n+1\).",
           r"For \(n=8\) the total is 107; for \(n=16\) it is 214. Her new mark is from 0 to 20."],
          [("M", 1, r"\(n=8\): new mean \(\frac{107+m}{9}\). To be a whole number above 13.375 it must be 14 or more."),
           ("M", 1, r"\(\frac{107+m}{9}=14\) gives \(m=19\); a mean of 15 would need \(m=28>20\)."),
           ("M", 1, r"\(n=16\): new mean \(\frac{214+m}{17}\); 14 would need \(m=24>20\), so this case is impossible."),
           ("A", 1, r"Her mark was 19.")], "20"),
     part("c", r"After that, she scores 20 in every test. How many more tests does she need for her mean mark to be at least 16?", 2, "1.8",
          num(str(more770)),
          [r"She has taken 9 tests with a total of 126.", r"\(\frac{126+20j}{9+j}\ge16\)"],
          [("M", 1, r"$$126+20j\ge144+16j\;\Rightarrow\;j\ge4.5$$"),
           ("A", 1, r"She needs 5 more tests.")], "4")],
    ["[8,16]", m770, more770]))

# ------------------------------------------------------------------ s1-l5-771 (d4): a square among the data
def data771(x):
    return [x, x * x, 2 * x + 3, 5, 9]


xs771 = [x for x in (F(k, 4) for k in range(-400, 401)) if mean(data771(x)) == 9 and median(data771(x)) == 9]
x771 = one(xs771)
roots771 = [x for x in range(-50, 51) if mean(data771(x)) == 9]
removed771 = one(v for v in data771(x771) if F(sum(data771(x771)) - v, 4) == 10)
added771 = one(z for z in range(-200, 201) if mean(data771(x771) + [z]) == 10 and median(data771(x771) + [z]) == 10)
assert roots771 == [-7, 4] and x771 == 4 and median(data771(-7)) == 5 and (removed771, added771) == (5, 15)
REWRITES.append(("s1-l5-771", 4, "A square among the data",
    r"The five numbers \(x\), \(x^2\), \(2x+3\), \(5\) and \(9\) have a mean of 9 and a median of 9.",
    [part("a", r"Find \(x\).", 4, "1.8",
          num(str(x771)),
          [r"Use the mean to form an equation in \(x\). It has two solutions.",
           r"\(x^2+3x+17=45\). Check each solution against the median."],
          [("M", 1, r"$$x+x^2+2x+3+5+9=45\;\Rightarrow\;x^2+3x-28=0$$"),
           ("M", 1, r"$$(x+7)(x-4)=0\;\Rightarrow\;x=-7\text{ or }4$$"),
           ("M", 1, r"\(x=-7\): the numbers are \(-11,-7,5,9,49\), with median 5, not 9."),
           ("A", 1, r"\(x=4\): the numbers are \(4,5,9,11,16\), with median 9. So \(x=4\).")], "-7"),
     part("b", r"One of the five numbers is removed, and the mean of the remaining four numbers is 10. Which number was removed?", 2, "1.8",
          num(str(removed771)),
          [r"Compare the totals before and after.", r"\(45-4\times10\)"],
          [("M", 1, r"The total falls from 45 to \(4\times10=40\)."),
           ("A", 1, r"The number 5 was removed.")], "9"),
     part("c", r"Instead, a sixth number is added to the five numbers. The mean and the median of the six numbers are both 10. Find the number that was added.", 2, "1.8",
          num(str(added771)),
          [r"Use the mean to find the new number, then check the median.", r"\(6\times10-45\)"],
          [("M", 1, r"The new number is \(60-45=15\)."),
           ("A", 1, r"Check: \(4,5,9,11,15,16\) has median \(\frac{9+11}{2}=10\). The number added is 15.")], "10")],
    [x771, removed771, added771]))


if __name__ == "__main__":
    stage3_sec2_common.NOTE = stage3_sec2_common.AUDITED_NOTE  # labels follow the audit
    REWRITES[:] = [(k, DIFFICULTY[k], *rest) for k, _, *rest in REWRITES]
    stage3_assets.install(ASSETS)
    sys.exit(run("s1", REWRITES, TOPICS_OVERRIDE, sys.argv))
