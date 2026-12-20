"""Stage 3: rewrite overrated Sec 1 N2 (ratio) hard questions (20 December 2026).

Each question keeps its stable key, topic, part outcomes, number of parts and total marks.
Every answer is recomputed below by brute force or exact arithmetic, independently of the
written solutions. ``DIFFICULTY`` holds the honest label where it changes. The write,
metadata, packet and repin steps are shared with rewrite_stage3_sec1_n1.py.

    python rewrite_stage3_sec1_n2.py            # write, update metadata, packets, verify
    python rewrite_stage3_sec1_n2.py --verify   # verify only
"""
from __future__ import annotations

import sys
from fractions import Fraction as F
from math import gcd

from lib import alg, frac, num, part, ratio
from rewrite_stage3_sec1_n1 import run, solve


def simplest(*xs):
    """Whole-number ratio a:b:... in simplest form from positive Fractions."""
    xs = [F(x) for x in xs]
    den = 1
    for x in xs:
        den = den * x.denominator // gcd(den, x.denominator)
    ints = [int(x * den) for x in xs]
    g = 0
    for i in ints:
        g = gcd(g, i)
    return ":".join(str(i // g) for i in ints)


def ratio3(expr):
    return alg("exact_ratio", expr, expr, config={"terms": 3, "require_simplest_integer_terms": True},
               constraints=["positive ratio terms"])


def fstr(x):
    x = F(x)
    return str(x.numerator) if x.denominator == 1 else f"{x.numerator}/{x.denominator}"


def flatex(x):
    x = F(x)
    return str(x.numerator) if x.denominator == 1 else r"\frac{%d}{%d}" % (x.numerator, x.denominator)


def dec(x):
    x = F(x)
    s = f"{float(x):.6f}".rstrip("0").rstrip(".")
    assert F(s) == x, (s, x)
    return s


REWRITES = {}
DIFFICULTY = {}

# ------------------------------------------------- 2.1, d4: two classes balance each other
a001 = solve(lambda a: any(50 < a + b < 60 and F(3, 5) * a + F(1, 4) * b == F(2, 5) * a + F(3, 4) * b
                           for b in range(4, 60, 4)), range(5, 60, 5))
REWRITES["n2-l4-001"] = (
    "Two classes, equal boys and girls",
    "",
    [part(None, r"In class A the ratio of boys to girls is \(3:2\). In class B it is \(1:3\). The two classes have more than 50 but fewer than 60 pupils altogether, and altogether there are equal numbers of boys and girls. How many pupils are in class A?", 4, "2.1", num(str(a001)),
          [r"Compare each class with a class that is half boys and half girls. How far from a half is each one?",
           r"The extra boys in one class must balance the extra girls in the other."],
          [("M", 1, r"Boys are \(\frac{3}{5}\) of class A, which is \(\frac{1}{10}\) of the class above a half. Boys are \(\frac{1}{4}\) of class B, which is \(\frac{1}{4}\) of the class below a half."),
           ("M", 1, r"These must balance: \(\frac{1}{10}\) of class A \(=\frac{1}{4}\) of class B, so class A : class B \(=5:2\)."),
           ("M", 1, r"Class A \(=5t\), class B \(=2t\), and \(7t\) is between 50 and 60, so \(t=8\)."),
           ("A", 1, r"Class A has 40 pupils.")], "28")],
    [a001])

# ------------------------------------------------- 2.3, d4: fractions of each group must be whole
found004 = {(b, g) for b in range(1, 300) for g in range(1, 300)
            if 3 * b == 5 * g and b % 7 == 0 and g % 9 == 0 and b + g < 300}
assert len(found004) == 1
b004, g004 = found004.pop()
glasses = F(2, 7) * b004 + F(4, 9) * g004
REWRITES["n2-l4-004"] = (
    "Glasses in a club",
    "",
    [part(None, r"In a club the ratio of boys to girls is \(5:3\). Exactly \(\frac{2}{7}\) of the boys and exactly \(\frac{4}{9}\) of the girls wear glasses. The club has fewer than 300 members. How many members wear glasses?", 4, "2.3", num(str(glasses)),
          [r"The numbers of boys and girls must be whole, and so must \(\frac{2}{7}\) of the boys and \(\frac{4}{9}\) of the girls.",
           r"Write the boys as \(5k\) and the girls as \(3k\). What must \(k\) be a multiple of?"],
          [("M", 1, r"Boys \(=5k\) must be a multiple of 7, so \(k\) is a multiple of 7."),
           ("M", 1, r"Girls \(=3k\) must be a multiple of 9, so \(k\) is a multiple of 3."),
           ("M", 1, r"So \(k\) is a multiple of 21, and \(8k<300\) gives \(k=21\): 105 boys and 63 girls."),
           ("A", 1, r"\(\frac{2}{7}\times105+\frac{4}{9}\times63=30+28=58\)")], "168")],
    [glasses])

# ------------------------------------------------- 2.1, d4: a will whose fractions do not add up
n019 = solve(lambda n: n % 18 == 0 and n % 17 == 0 and F(2, 17) * n - F(1, 9) * n == 4, range(1, 20000))
REWRITES["n2-l4-019"] = (
    "A will that does not add up",
    "",
    [part(None, r"A will says that some gold coins are to be shared among three children: the eldest gets \(\frac{1}{2}\) of the coins, the middle child \(\frac{1}{3}\) and the youngest \(\frac{1}{9}\). These fractions do not add up to 1, so instead all the coins are shared in the ratio \(\frac{1}{2}:\frac{1}{3}:\frac{1}{9}\). The youngest child then gets 4 more coins than the will said. How many coins are there?", 5, "2.1", num(str(n019)),
          [r"Write the ratio with whole numbers. What fraction of the coins does the youngest get now?",
           r"Compare that fraction with \(\frac{1}{9}\). The difference is 4 coins."],
          [("M", 1, r"Multiply by 18: \(\frac{1}{2}:\frac{1}{3}:\frac{1}{9}=9:6:2\), which is 17 parts."),
           ("M", 1, r"The youngest gets \(\frac{2}{17}\) of the coins instead of \(\frac{1}{9}\)."),
           ("M", 1, r"$$\frac{2}{17}-\frac{1}{9}=\frac{18-17}{153}=\frac{1}{153}$$"),
           ("M", 1, r"So \(\frac{1}{153}\) of the coins is 4 coins."),
           ("A", 1, r"\(153\times4=612\) coins.")], "153")],
    [n019])

# ------------------------------------------------- 2.3, d4: the same number added again and again
answers021 = set()
for k in range(1, 40):
    for x in range(1, 200):
        if 2 * (3 * k + x) == 7 * k + x:
            answers021.add(min(n for n in range(1, 100) if 3 * (3 * k + n * x) > 2 * (7 * k + n * x)))
assert len(answers021) == 1
n021 = answers021.pop()
REWRITES["n2-l4-021"] = (
    "Adding beads again and again",
    "",
    [part(None, r"A box holds red and blue beads in the ratio \(3:7\). Some red beads and the same number of blue beads are added, and the ratio of red to blue becomes \(1:2\). This is then repeated: each time, the same number of red beads and the same number of blue beads as the first time are added. Counting the first time, after how many additions is the ratio of red to blue first greater than \(2:3\)?", 4, "2.3", num(str(n021)),
          [r"Call the beads \(3k\) red and \(7k\) blue, and the number added each time \(x\). How is \(x\) related to \(k\)?",
           r"Write the ratio after \(n\) additions in terms of \(k\) and \(n\)."],
          [("M", 1, r"\(2(3k+x)=7k+x\), so \(x=k\): each addition is one unit of each colour."),
           ("M", 1, r"After \(n\) additions: red \((3+n)k\), blue \((7+n)k\)."),
           ("M", 1, r"\(\frac{3+n}{7+n}=\frac{2}{3}\) when \(9+3n=14+2n\), that is \(n=5\)."),
           ("A", 1, r"After 5 additions the ratio is exactly \(2:3\), so it is first greater after 6 additions.")], "5")],
    [n021])

# ------------------------------------------------- 2.1/2.3, d4: which ingredient runs out first
recipe = (F(5, 2), F(1), F(5, 4))
have = (F(500), F(150), F(220))
batch = min(h / r for h, r in zip(have, recipe))
batch_more = min(h / r for h, r in zip((have[0], have[2]), (recipe[0], recipe[2])))
REWRITES["n2-l4-701"] = (
    "Which ingredient runs out",
    r"A cake recipe uses flour, sugar and butter in the ratio \(2\tfrac{1}{2}:1:1\tfrac{1}{4}\) by mass.",
    [part("a", r"Find the ratio of flour to butter in its simplest form.", 1, "2.1", ratio(simplest(recipe[0], recipe[2])),
          [r"Multiply both terms by the same number to clear the fractions.",
           r"\(\frac{5}{2}:\frac{5}{4}\)"],
          [("A", 1, r"$$\tfrac{5}{2}:\tfrac{5}{4}=10:5=2:1$$")], "5:4"),
     part("b", r"Mei has 500 g of flour, 150 g of sugar and 220 g of butter. She makes as much mixture as she can in this ratio. Find its mass, in g.", 2, "2.1", num(dec(batch * sum(recipe)), u="g"),
          [r"For each ingredient, work out how many grams of sugar it would allow.",
           r"The ingredient that allows the least decides the size of the mixture."],
          [("M", 1, r"Flour allows \(500\div2.5=200\) g of sugar, butter allows \(220\div1.25=176\) g, and there are only 150 g of sugar: sugar runs out first."),
           ("A", 1, r"\(150\times(2.5+1+1.25)=150\times4.75=712.5\) g")], "870"),
     part("c", r"Mei buys just enough extra sugar to make as much mixture as her flour and butter allow. Find the mass of the mixture she can now make, in g.", 2, "2.3", num(dec(batch_more * sum(recipe)), u="g"),
          [r"With plenty of sugar, which of flour and butter runs out first?",
           r"Use your working from part (b)."],
          [("M", 1, r"Now butter runs out first: it allows 176 g of sugar (flour allows 200 g)."),
           ("A", 1, r"\(176\times4.75=836\) g")], "950")],
    [simplest(recipe[0], recipe[2]), dec(batch * sum(recipe)), dec(batch_more * sum(recipe))])

# ------------------------------------------------- 2.3/2.2, d4: swapping fruit; value is the inverse of number
apple = F(1)
pear = apple * 3 / 2          # 3 apples are worth 2 pears
mango = pear * 5 / 4          # 5 pears are worth 4 mangoes
REWRITES["n2-l4-703"] = (
    "Swapping fruit",
    r"At a market, fruit can be swapped: 3 apples can be swapped for 2 pears, and 5 pears can be swapped for 4 mangoes.",
    [part("a", r"How many apples can be swapped for 8 mangoes?", 2, "2.3", num(fstr(8 * mango / apple)),
          [r"Change the mangoes into pears first.",
           r"8 mangoes are worth \(8\div4\times5\) pears."],
          [("M", 1, r"8 mangoes \(=\) 10 pears."),
           ("A", 1, r"10 pears \(=10\div2\times3=15\) apples.")], "12"),
     part("b", r"How many mangoes can be swapped for 45 apples?", 1, "2.3", num(fstr(45 * apple / mango)),
          [r"Use your answer to part (a).",
           r"45 apples is 3 times as many as in part (a)."],
          [("A", 1, r"15 apples \(=\) 8 mangoes, so 45 apples \(=24\) mangoes.")], "30"),
     part("c", r"Find the ratio of the value of one apple to the value of one pear to the value of one mango, in its simplest form.", 2, "2.2", ratio3(simplest(apple, pear, mango)),
          [r"If 3 apples are worth 2 pears, which is worth more: one apple or one pear?",
           r"The ratio of values is the other way round from the ratio of numbers swapped."],
          [("M", 1, r"3 apples \(=\) 2 pears, so apple : pear \(=2:3=8:12\). 5 pears \(=\) 4 mangoes, so pear : mango \(=4:5=12:15\)."),
           ("A", 1, r"\(8:12:15\)")], "3:2:4")],
    [fstr(8 * mango / apple), fstr(45 * apple / mango), simplest(apple, pear, mango)])

# ------------------------------------------------- 2.1, d4: each share compared with the total
found707 = [(a, b, c) for a in range(1, 600) for b in range(1, 600)
            for c in [b + 40] if 2 * a == b + c and 3 * b == a + c]
assert len(found707) == 1
a707, b707, c707 = found707[0]
REWRITES["n2-l4-707"] = (
    "Shares compared with the rest",
    r"Ali, Ben and Cal share some money. Ali gets \(\frac{1}{2}\) as much as Ben and Cal together. Ben gets \(\frac{1}{3}\) as much as Ali and Cal together. Cal gets $40 more than Ben.",
    [part("a", r"How much money is shared altogether?", 4, "2.1", num(str(a707 + b707 + c707), u="$"),
          [r"If Ali gets 1 part when Ben and Cal get 2 parts, what fraction of the whole does Ali get?",
           r"Do the same for Ben, then find Cal's fraction of the whole."],
          [("M", 1, r"Ali gets 1 part for every 2 parts of Ben and Cal, so Ali gets \(\frac{1}{3}\) of the total."),
           ("M", 1, r"Ben gets 1 part for every 3 parts of Ali and Cal, so Ben gets \(\frac{1}{4}\) of the total."),
           ("M", 1, r"Cal gets \(1-\frac{1}{3}-\frac{1}{4}=\frac{5}{12}\), so Cal \(-\) Ben \(=\frac{5}{12}-\frac{3}{12}=\frac{1}{6}\) of the total."),
           ("A", 1, r"\(\frac{1}{6}\) of the total is $40, so the total is $240.")], "160"),
     part("b", r"How much does Ali get?", 1, "2.1", num(str(a707), u="$"),
          [r"Use the fraction of the total that Ali gets.",
           r"Ali gets \(\frac{1}{3}\) of the total."],
          [("A", 1, r"\(\frac{1}{3}\times240=\$80\)")], "120")],
    [a707 + b707 + c707, a707])

# ------------------------------------------------- 2.3, d4: pouring away and topping up with water
juice = [F(9)]
while len(juice) < 10:
    juice.append(juice[-1] - juice[-1] * F(4, 12))
times709 = min(i for i, j in enumerate(juice) if j < F(12, 4))
REWRITES["n2-l4-709"] = (
    "Topping up with water",
    r"A jug holds 12 litres of drink: 9 litres of juice and 3 litres of water, well mixed. Each time, 4 litres of the drink is poured away and replaced with 4 litres of water, and the drink is mixed again.",
    [part("a", r"How many litres of juice are in the jug after this has been done twice?", 3, "2.3", num(fstr(juice[2]), u="litres"),
          [r"What fraction of the drink is poured away each time? What does that do to the juice?",
           r"Pouring away part of a well-mixed drink takes away the same fraction of the juice."],
          [("M", 1, r"4 litres is \(\frac{1}{3}\) of the drink, so it takes away \(\frac{1}{3}\) of the juice."),
           ("M", 1, r"Each time the juice is multiplied by \(\frac{2}{3}\): \(9\to6\to4\)."),
           ("A", 1, r"4 litres")], "1"),
     part("b", r"How many times must this be done altogether before juice makes up less than a quarter of the drink?", 2, "2.3", num(str(times709)),
          [r"A quarter of the drink is 3 litres of juice.",
           r"Keep multiplying by \(\frac{2}{3}\)."],
          [("M", 1, r"Less than a quarter means less than 3 litres of juice; after three times there are \(4\times\frac{2}{3}=\frac{8}{3}\) litres."),
           ("A", 1, r"\(\frac{8}{3}<3\) but \(4>3\), so 3 times.")], "2")],
    [fstr(juice[2]), times709])

# ------------------------------------------------- 2.1/2.2, d4: ratios of sums of pairs
found715 = [(a, b, c) for a in range(1, 60) for b in range(1, 60) for c in range(1, 60)
            if (a + b) * 8 == (b + c) * 6 and (b + c) * 9 == (c + a) * 8 and gcd(gcd(a, b), c) == 1]
assert len(found715) == 1
a715, b715, c715 = found715[0]
REWRITES["n2-l4-715"] = (
    "Ratios of pairs",
    r"Three positive numbers \(a\), \(b\) and \(c\) satisfy \((a+b):(b+c):(c+a)=\frac{1}{2}:\frac{2}{3}:\frac{3}{4}\).",
    [part("a", r"Find \(a:b:c\) in its simplest form.", 3, "2.1", ratio3(f"{a715}:{b715}:{c715}"),
          [r"Write the ratio with whole numbers first. What do you get if you add \(a+b\), \(b+c\) and \(c+a\)?",
           r"Adding all three gives \(2(a+b+c)\). Then take away each pair to find the third number."],
          [("M", 1, r"Multiply by 12: \((a+b):(b+c):(c+a)=6:8:9\)."),
           ("M", 1, r"Adding, \(2(a+b+c)=23\) parts, so \(a+b+c=11.5\) parts."),
           ("A", 1, r"\(c=11.5-6=5.5\), \(a=11.5-8=3.5\), \(b=11.5-9=2.5\), so \(a:b:c=7:5:11\).")], "6:8:9"),
     part("b", r"Find \((b+c-a):(a+b+c)\) in its simplest form.", 2, "2.2", ratio(simplest(b715 + c715 - a715, a715 + b715 + c715)),
          [r"Use your answer to part (a).",
           r"Take \(a=7\), \(b=5\), \(c=11\)."],
          [("M", 1, r"\(b+c-a=5+11-7=9\) and \(a+b+c=23\)."),
           ("A", 1, r"\(9:23\)")], "9:46")],
    [f"{a715}:{b715}:{c715}", simplest(b715 + c715 - a715, a715 + b715 + c715)])

# ------------------------------------------------- 2.3/2.2, d4: group means in a ratio
t717 = solve(lambda t: (3 * 5 * t + 2 * 6 * t) / 5 == 54, [F(k, 2) for k in range(1, 100)])
REWRITES["n2-l4-717"] = (
    "Mean marks of boys and girls",
    r"In a class, the ratio of the number of boys to the number of girls is \(3:2\). In a test, the ratio of the boys' mean mark to the girls' mean mark is \(5:6\). The mean mark of the whole class is 54.",
    [part("a", r"Find the girls' mean mark.", 3, "2.3", num(fstr(6 * t717)),
          [r"The class mean depends only on the ratios. Imagine a group of 3 boys and 2 girls.",
           r"Call the means \(5t\) and \(6t\). Find the total marks of the group of 5."],
          [("M", 1, r"A group of 3 boys (mean \(5t\)) and 2 girls (mean \(6t\)) has total \(15t+12t=27t\)."),
           ("M", 1, r"Its mean is \(\frac{27t}{5}=54\), so \(t=10\)."),
           ("A", 1, r"The girls' mean mark is 60.")], "54"),
     part("b", r"Find the ratio of the total of the boys' marks to the total of the girls' marks, in its simplest form.", 2, "2.2", ratio(simplest(3 * 5 * t717, 2 * 6 * t717)),
          [r"Total marks \(=\) number of pupils \(\times\) mean mark.",
           r"Use 3 boys and 2 girls again."],
          [("M", 1, r"Boys: \(3\times50=150\); girls: \(2\times60=120\)."),
           ("A", 1, r"\(150:120=5:4\)")], "5:6")],
    [fstr(6 * t717), simplest(3 * 5 * t717, 2 * 6 * t717)])

# ------------------------------------------------- 2.3/2.2, d4: equal numbers failed
found719 = [(b, g) for b in range(3, 400, 3) for g in range(5, 400, 5)
            if F(b, 3) == F(2 * g, 5) and F(2 * b, 3) + F(3 * g, 5) == 84]
assert len(found719) == 1
b719, g719 = found719[0]
REWRITES["n2-l4-719"] = (
    "As many boys as girls failed",
    r"In a class, \(\frac{2}{3}\) of the boys and \(\frac{3}{5}\) of the girls passed a test. The number of boys who failed is the same as the number of girls who failed. Altogether 84 pupils passed.",
    [part("a", r"How many pupils are in the class?", 3, "2.3", num(str(b719 + g719)),
          [r"What fraction of the boys failed? What fraction of the girls failed?",
           r"These two numbers are equal. Make the numerators of the fractions the same."],
          [("M", 1, r"\(\frac{1}{3}\) of the boys \(=\frac{2}{5}\) of the girls, that is \(\frac{2}{6}\) of the boys \(=\frac{2}{5}\) of the girls."),
           ("M", 1, r"Boys 6 units, girls 5 units; 2 units of each failed, so \(4+3=7\) units passed: 7 units \(=84\)."),
           ("A", 1, r"1 unit \(=12\), so the class has \(11\times12=132\) pupils.")], "140"),
     part("b", r"Find the ratio of the number of boys who passed to the number of girls who passed, in its simplest form.", 2, "2.2", ratio(simplest(F(2 * b719, 3), F(3 * g719, 5))),
          [r"Use the units from part (a).",
           r"4 units of boys and 3 units of girls passed."],
          [("M", 1, r"Boys passed: 48; girls passed: 36."),
           ("A", 1, r"\(48:36=4:3\)")], "2:3")],
    [b719 + g719, simplest(F(2 * b719, 3), F(3 * g719, 5))])

# ------------------------------------------------- 2.2, d4: the glass that balances the jug
j001 = solve(lambda j: (F(1, 2) + F(1, 3) + F(1, 4) + j) / 4 == F(1, 2), [F(k, 12) for k in range(13)])
REWRITES["n2-l5-001"] = (
    "A fourth glass",
    "",
    [part(None, r"Four identical glasses are full of drink. In the first, orange juice and water are in the ratio \(1:1\); in the second, \(1:2\); in the third, \(1:3\). All four glasses are poured into a jug, and the jug then holds equal amounts of orange juice and water. Find the ratio of orange juice to water in the fourth glass, in its simplest form.", 5, "2.2", ratio(simplest(j001, 1 - j001)),
          [r"You cannot add the ratios. Work out what fraction of each glass is juice.",
           r"The jug holds 4 glasses, so it must hold 2 glasses of juice."],
          [("M", 1, r"Juice in the first three glasses: \(\frac{1}{2}\), \(\frac{1}{3}\) and \(\frac{1}{4}\) of a glass."),
           ("M", 1, r"Together: \(\frac{1}{2}+\frac{1}{3}+\frac{1}{4}=\frac{13}{12}\) of a glass."),
           ("M", 1, r"The jug holds 4 glasses, half juice: 2 glasses of juice."),
           ("M", 1, r"The fourth glass gives \(2-\frac{13}{12}=\frac{11}{12}\) of a glass of juice and \(\frac{1}{12}\) of water."),
           ("A", 1, r"\(11:1\)")], "5:3")],
    [simplest(j001, 1 - j001)])

# ------------------------------------------------- 2.2, d4: a gift changes the gap twice over
found003 = [(a, b) for a in range(1, 500) for b in range(11, 500) if a - 10 == b + 10 and a + 10 == 3 * (b - 10)]
assert len(found003) == 1
a003, b003 = found003[0]
REWRITES["n2-l5-003"] = (
    "Two possible gifts",
    "",
    [part(None, r"If Ali gives Ben $10, they will have equal amounts of money. If instead Ben gives Ali $10, Ali will have 3 times as much money as Ben. Find the ratio of Ali's money to Ben's money, in its simplest form.", 5, "2.2", ratio(simplest(a003, b003)),
          [r"If Ali gives $10 and they become equal, how much more than Ben did Ali have? (It is not $10.)",
           r"When Ben gives Ali $10 instead, by how much does the gap between them change?"],
          [("M", 1, r"Giving $10 makes them equal, so Ali has $20 more than Ben."),
           ("M", 1, r"If Ben gives Ali $10 instead, the gap grows to \(20+10+10=\$40\)."),
           ("M", 1, r"Then Ali has 3 parts and Ben 1 part: 2 parts \(=\$40\), so Ben has $20 after giving."),
           ("M", 1, r"Ben had $30 and Ali had $50."),
           ("A", 1, r"\(50:30=5:3\)")], "2:1")],
    [simplest(a003, b003)])

# ------------------------------------------------- 2.3, d4: perimeters in a ratio, areas not
u005 = solve(lambda u: (3 * u) ** 2 - (2 * u) ** 2 == 80, range(1, 100))
REWRITES["n2-l5-005"] = (
    "Two squares",
    "",
    [part(None, r"The perimeters of two squares are in the ratio \(2:3\). The area of the larger square is 80 cm² more than the area of the smaller square. Find the sum of the two perimeters, in cm.", 5, "2.3", num(str(4 * 2 * u005 + 4 * 3 * u005), u="cm"),
          [r"The sides are in the same ratio as the perimeters. Are the areas in that ratio too?",
           r"With sides \(2u\) and \(3u\), the areas are \(4u^2\) and \(9u^2\)."],
          [("M", 1, r"The sides are in the ratio \(2:3\): call them \(2u\) and \(3u\)."),
           ("M", 1, r"The areas are \(4u^2\) and \(9u^2\), in the ratio \(4:9\), not \(2:3\)."),
           ("M", 1, r"\(9u^2-4u^2=5u^2=80\), so \(u^2=16\)."),
           ("M", 1, r"\(u=4\): the sides are 8 cm and 12 cm."),
           ("A", 1, r"\(32+48=80\) cm")], "400")],
    [4 * 2 * u005 + 4 * 3 * u005])

# ------------------------------------------------- 2.3, d4: two candles of the same length
t008 = solve(lambda t: 1 - t / 6 == 2 * (1 - t / 4), [F(k, 10) for k in range(0, 41)])
REWRITES["n2-l5-008"] = (
    "Two candles",
    "",
    [part(None, r"Two candles are the same length. The first burns away completely in 4 hours and the second in 6 hours, each burning at a steady rate. They are lit at the same time. After how many hours is the length of the second candle twice the length of the first?", 4, "2.3", num(dec(t008), u="hours"),
          [r"You do not need the actual length. Think of each length as a fraction of the starting length.",
           r"After \(t\) hours, the first candle has \(1-\frac{t}{4}\) of its length left."],
          [("M", 1, r"After \(t\) hours the lengths left are \(1-\frac{t}{4}\) and \(1-\frac{t}{6}\) of the starting length."),
           ("M", 1, r"$$1-\frac{t}{6}=2\left(1-\frac{t}{4}\right)=2-\frac{t}{2}$$"),
           ("M", 1, r"$$\frac{t}{2}-\frac{t}{6}=1,\quad\frac{t}{3}=1$$"),
           ("A", 1, r"\(t=3\) hours")], "2")],
    [dec(t008)])
DIFFICULTY["n2-l5-008"] = 3


# ------------------------------------------------- 2.3/2.2, d5: juice into water and back, twice
def pour(a, b, amount=F(2)):
    """a, b are (juice, water); pour ``amount`` of well-mixed a into b."""
    total = a[0] + a[1]
    move = (a[0] * amount / total, a[1] * amount / total)
    return (a[0] - move[0], a[1] - move[1]), (b[0] + move[0], b[1] + move[1])


A, B = (F(10), F(0)), (F(0), F(10))
A, B = pour(A, B)
B, A = pour(B, A)
juice_b1, ratio_a1 = B[0], simplest(*A)
A, B = pour(A, B)
B, A = pour(B, A)
water_a2 = A[1]
REWRITES["n2-l5-711"] = (
    "Juice into water and back",
    r"Jug A holds 10 litres of juice and jug B holds 10 litres of water. 2 litres are poured from A into B, and B is mixed well. Then 2 litres are poured from B back into A, and A is mixed well.",
    [part("a", r"How many litres of juice are now in jug B?", 4, "2.3", frac(fstr(juice_b1), flatex(juice_b1)),
          [r"What is in jug B just after the first pouring?",
           r"The 2 litres poured back are a fraction of jug B. That fraction of B's juice goes back to A."],
          [("M", 1, r"After the first pouring, B holds 2 litres of juice and 10 litres of water: 12 litres."),
           ("M", 1, r"2 litres is \(\frac{1}{6}\) of jug B."),
           ("M", 1, r"So \(\frac{1}{6}\times2=\frac{1}{3}\) litre of juice goes back to A."),
           ("A", 1, r"Juice left in B: \(2-\frac{1}{3}=\frac{5}{3}\) litres.")], "2"),
     part("b", r"Find the ratio of juice to water in jug A now, in its simplest form.", 2, "2.2", ratio(ratio_a1),
          [r"Each jug holds 10 litres again. Where did the juice missing from A go?",
           r"The water in A must equal the juice in B."],
          [("M", 1, r"Both jugs hold 10 litres, so the water in A equals the juice in B: \(\frac{5}{3}\) litres."),
           ("A", 1, r"Juice in A \(=10-\frac{5}{3}=\frac{25}{3}\); \(\frac{25}{3}:\frac{5}{3}=5:1\).")], "4:1"),
     part("c", r"The same two pourings (2 litres from A into B, then 2 litres from B back into A) are done once more. How many litres of water are now in jug A?", 2, "2.3", frac(fstr(water_a2), flatex(water_a2)),
          [r"Each jug still ends with 10 litres, so the water in A equals the juice in B.",
           r"Find the juice in B after the second round."],
          [("M", 1, r"A is \(5:1\), so 2 litres from A carry \(\frac{5}{3}\) litres of juice: B then has \(\frac{10}{3}\) litres of juice in 12 litres, and \(\frac{1}{6}\) of it, \(\frac{5}{9}\) litre, goes back."),
           ("A", 1, r"Juice in B \(=\frac{10}{3}-\frac{5}{9}=\frac{25}{9}\), so the water in A is \(\frac{25}{9}\) litres.")], "5/3")],
    [fstr(juice_b1), ratio_a1, fstr(water_a2)])


# ------------------------------------------------- 2.3/2.2, d4: doubling the others, worked backwards
def turns(s):
    s = list(s)
    for giver in range(3):
        for other in range(3):
            if other != giver:
                s[giver] -= s[other]
                s[other] *= 2
    return s


found712 = [(a, b, 72 - a - b) for a in range(73) for b in range(73 - a)
            if turns((a, b, 72 - a - b)) == [24, 24, 24]]
assert len(found712) == 1
start712 = found712[0]
after_ann = (start712[0] - start712[1] - start712[2], 2 * start712[1], 2 * start712[2])
REWRITES["n2-l5-712"] = (
    "Doubling the others",
    r"Ann, Ben and Cai have 72 stickers altogether. First Ann gives Ben and Cai as many stickers as each of them already has, so each of their numbers doubles. Then Ben does the same for Ann and Cai, and then Cai does the same for Ann and Ben. In the end all three have the same number of stickers.",
    [part("a", r"How many stickers did Ann have at the start?", 4, "2.3", num(str(start712[0])),
          [r"Start from the end, when each has 24, and undo the turns one at a time.",
           r"Undoing Cai's turn halves Ann's and Ben's numbers, and gives Cai what they lose."],
          [("M", 1, r"At the end: 24, 24, 24."),
           ("M", 1, r"Before Cai's turn: Ann 12, Ben 12, Cai \(24+12+12=48\)."),
           ("M", 1, r"Before Ben's turn: Ann 6, Cai 24, Ben \(12+6+24=42\)."),
           ("A", 1, r"Before Ann's turn: Ben 21, Cai 12, Ann \(6+21+12=39\).")], "24"),
     part("b", r"Find the ratio of Ann's to Ben's to Cai's stickers at the start, in its simplest form.", 2, "2.2", ratio3(simplest(*start712)),
          [r"Use your working from part (a).",
           r"Divide by the HCF."],
          [("M", 1, r"\(39:21:12\)"),
           ("A", 1, r"\(13:7:4\)")], "39:21:12"),
     part("c", r"How many stickers did Ben have just after Ann's turn?", 1, "2.3", num(str(after_ann[1])),
          [r"Look back at your working from the end.",
           r"It is the number just before Ben's own turn."],
          [("A", 1, r"42")], "24")],
    [start712[0], simplest(*start712), after_ann[1]])
DIFFICULTY["n2-l5-712"] = 4

# ------------------------------------------------- 2.3, d5: a rectangle cut into four, with whole sides
options713 = [(w1, w2, h1, h2) for w1 in range(1, 31) for w2 in range(1, 31) for h1 in range(1, 31) for h2 in range(1, 31)
              if w1 * h1 == 12 and w2 * h1 == 18 and w1 * h2 == 30]
areas713 = {w2 * h2 for w1, w2, h1, h2 in options713}
assert len(areas713) == 1
perims713 = [2 * (w1 + w2 + h1 + h2) for w1, w2, h1, h2 in options713]
fourth = solve(lambda x: F(12, 18) == F(30, 1) / x, [F(k, 2) for k in range(1, 200)])
REWRITES["n2-l5-713"] = (
    "A rectangle cut into four",
    r"A large rectangle is cut into four smaller rectangles by one straight line parallel to its length and one straight line parallel to its width. The top-left small rectangle has area 12 cm², the top-right one 18 cm² and the bottom-left one 30 cm².",
    [part("a", r"Find the area of the bottom-right rectangle.", 3, "2.3", num(fstr(fourth), u="cm²"),
          [r"The two top rectangles have the same height. What does the ratio of their areas tell you?",
           r"The two bottom rectangles have the same widths as the two top ones."],
          [("M", 1, r"The top rectangles share a height, so their widths are in the ratio \(12:18=2:3\)."),
           ("M", 1, r"The bottom rectangles share a height and have the same widths, so their areas are also in the ratio \(2:3\)."),
           ("A", 1, r"\(30\times\frac{3}{2}=45\) cm²")], "36"),
     part("b", r"All the sides of the four small rectangles are whole numbers of centimetres. Find the smallest possible perimeter of the large rectangle.", 3, "2.3", num(str(min(perims713)), u="cm"),
          [r"The left-hand width must divide both 12 and 30. The right-hand width is \(\frac{3}{2}\) of the left-hand width.",
           r"List the possible left-hand widths, then work out the whole rectangle for each."],
          [("M", 1, r"The left width \(w\) divides 12 and 30, so \(w\) is 1, 2, 3 or 6; the right width \(\frac{3}{2}w\) must be whole, so \(w=2\) or 6."),
           ("M", 1, r"\(w=2\): widths 2 and 3, heights 6 and 15, a 5 by 21 rectangle. \(w=6\): widths 6 and 9, heights 2 and 5, a 15 by 7 rectangle."),
           ("A", 1, r"Perimeters 52 cm and 44 cm: the smallest is 44 cm.")], "52"),
     part("c", r"Find the greatest possible perimeter of the large rectangle.", 1, "2.3", num(str(max(perims713)), u="cm"),
          [r"Use the possibilities you listed in part (b).",
           r"There are only two."],
          [("A", 1, r"52 cm")], "44")],
    [fstr(fourth), min(perims713), max(perims713)])
assert fourth == 45 and areas713 == {45}

# ------------------------------------------------- 2.3, d4: sharing bread fairly
def gave(brought):
    each = F(sum(brought), 3)
    return [b - each for b in brought]


g714 = gave((5, 3, 0))
ali714 = 16 * g714[0] / (g714[0] + g714[1])
ben714 = solve(lambda n: gave((7, n, 0))[1] > 0 and gave((7, n, 0))[0] == 3 * gave((7, n, 0))[1], range(1, 30))
g714b = gave((7, ben714, 0))
ali714b = 12 * g714b[0] / (g714b[0] + g714b[1])
REWRITES["n2-l5-714"] = (
    "Sharing bread fairly",
    r"Three friends share bread equally. Ali brings 5 loaves, Ben brings 3 loaves and Cal brings none. All 8 loaves are shared equally among the three of them. Cal pays $16 for the bread he eats, and the $16 is split between Ali and Ben in the ratio of the amounts of bread each of them gave to Cal.",
    [part("a", r"How much does Ali receive?", 4, "2.3", num(fstr(ali714), u="$"),
          [r"Ali and Ben also eat some of their own bread. How much does each person eat?",
           r"What Ali gives to Cal is what he brings minus what he eats."],
          [("M", 1, r"Each person eats \(\frac{8}{3}\) loaves."),
           ("M", 1, r"Ali gives Cal \(5-\frac{8}{3}=\frac{7}{3}\) loaves; Ben gives \(3-\frac{8}{3}=\frac{1}{3}\) loaf."),
           ("M", 1, r"The split is \(\frac{7}{3}:\frac{1}{3}=7:1\), not \(5:3\)."),
           ("A", 1, r"Ali receives \(\frac{7}{8}\times16=\$14\).")], "10"),
     part("b", r"Another day, Ali brings 7 loaves, Ben brings some loaves and Cal brings none. Again all the loaves are shared equally among the three, and Cal's payment is split in the same fair way. Ali receives 3 times as much as Ben. How many loaves did Ben bring?", 2, "2.3", num(str(ben714)),
          [r"If Ben brings \(n\) loaves, each person eats \(\frac{7+n}{3}\) loaves.",
           r"What Ali gives must be 3 times what Ben gives."],
          [("M", 1, r"Ali gives \(7-\frac{7+n}{3}=\frac{14-n}{3}\) and Ben gives \(n-\frac{7+n}{3}=\frac{2n-7}{3}\), so \(14-n=3(2n-7)\)."),
           ("A", 1, r"\(7n=35\), so Ben brought 5 loaves.")], "4"),
     part("c", r"On that day Cal pays $12. How much does Ali receive?", 1, "2.3", num(fstr(ali714b), u="$"),
          [r"Ali receives 3 times as much as Ben.",
           r"Split $12 in the ratio \(3:1\)."],
          [("A", 1, r"\(\frac{3}{4}\times12=\$9\)")], "7")],
    [fstr(ali714), ben714, fstr(ali714b)])
DIFFICULTY["n2-l5-714"] = 4

# ------------------------------------------------- 2.3, d4: incomes and spending in two ratios
found720 = [(x, y) for x in range(1, 1000) for y in range(1, 1000) if 5 * x - 3 * y == 400 and 3 * x - y == 400]
assert len(found720) == 1
x720, y720 = found720[0]
found720b = [(x, y) for x in range(1, 1000) for y in range(1, 1000) if 4 * x - 5 * y == 300 and 3 * x - 3 * y == 300]
assert len(found720b) == 1
xb, yb = found720b[0]
REWRITES["n2-l5-720"] = (
    "Income, spending and saving",
    r"The monthly incomes of Jia and Kai are in the ratio \(5:3\). The amounts they spend each month are in the ratio \(3:1\). Each of them saves $400 a month (income minus spending).",
    [part("a", r"Find Jia's monthly income.", 3, "2.3", num(str(5 * x720), u="$"),
          [r"Write the incomes as \(5x\) and \(3x\), and the spending as \(3y\) and \(y\).",
           r"Their savings are equal. What does \(5x-3y=3x-y\) tell you about \(x\) and \(y\)?"],
          [("M", 1, r"Equal savings: \(5x-3y=3x-y\), so \(2x=2y\) and \(x=y\)."),
           ("M", 1, r"Kai saves \(3x-x=2x=400\), so \(x=200\)."),
           ("A", 1, r"Jia's income is \(5\times200=\$1000\).")], "600"),
     part("b", r"In a later year, their monthly incomes are in the ratio \(4:3\) and their monthly spending in the ratio \(5:3\). Each of them now saves $300 a month. Find Jia's monthly income in that year.", 3, "2.3", num(str(4 * xb), u="$"),
          [r"Use the same method as in part (a), with incomes \(4x\), \(3x\) and spending \(5y\), \(3y\).",
           r"Equal savings give a link between \(x\) and \(y\)."],
          [("M", 1, r"\(4x-5y=3x-3y\), so \(x=2y\)."),
           ("M", 1, r"Kai saves \(3x-3y=6y-3y=3y=300\), so \(y=100\) and \(x=200\)."),
           ("A", 1, r"Jia's income is \(4\times200=\$800\).")], "1200"),
     part("c", r"In that later year, how much does Kai spend each month?", 1, "2.3", num(str(3 * yb), u="$"),
          [r"Kai's spending is \(3y\).",
           r"Use your value of \(y\) from part (b)."],
          [("A", 1, r"\(3\times100=\$300\)")], "600")],
    [5 * x720, 4 * xb, 3 * yb])
DIFFICULTY["n2-l5-720"] = 3

# ------------------------------------------------- 2.3, d4: races, where the ratios multiply
bea = F(90, 100)          # Bea's distance for each metre Ann runs
cat = bea * F(90, 100)    # Cat's distance for each metre Ann runs
cat_vs_bea = F(90, 100)
REWRITES["n2-l5-721"] = (
    "Three runners",
    r"Ann, Bea and Cat each always run at their own steady speed. In a 100 m race Ann beats Bea by 10 m: when Ann finishes, Bea has run 90 m. In another 100 m race Bea beats Cat by 10 m.",
    [part("a", r"In a 100 m race between Ann and Cat, by how many metres does Ann win?", 4, "2.3", num(fstr(100 - 100 * cat), u="m"),
          [r"In the time Ann runs 100 m, Bea runs 90 m. How far does Cat run in that time?",
           r"Cat runs \(\frac{9}{10}\) of Bea's distance in any length of time."],
          [("M", 1, r"In the same time, Bea runs \(\frac{9}{10}\) of Ann's distance and Cat runs \(\frac{9}{10}\) of Bea's distance."),
           ("M", 1, r"So Cat runs \(\frac{9}{10}\times\frac{9}{10}=\frac{81}{100}\) of Ann's distance."),
           ("M", 1, r"When Ann has run 100 m, Cat has run 81 m."),
           ("A", 1, r"Ann wins by 19 m (not 20 m).")], "20"),
     part("b", r"In a 300 m race between Ann and Cat, by how many metres does Ann win?", 1, "2.3", num(fstr(300 - 300 * cat), u="m"),
          [r"Cat always runs \(\frac{81}{100}\) of Ann's distance.",
           r"Find \(\frac{81}{100}\) of 300 m."],
          [("A", 1, r"Cat runs 243 m, so Ann wins by 57 m.")], "60"),
     part("c", r"In a 400 m race, Bea starts at the start line and Cat starts 30 m ahead of her, so Cat only has to run 370 m. When the winner finishes, how many metres behind is the other runner?", 2, "2.3", num(fstr(370 - 400 * cat_vs_bea), u="m"),
          [r"When Bea has run 400 m, how far has Cat run?",
           r"Compare that with the 370 m Cat needs."],
          [("M", 1, r"When Bea has run 400 m, Cat has run \(\frac{9}{10}\times400=360\) m, short of 370 m, so Bea wins."),
           ("A", 1, r"Cat is \(370-360=10\) m behind.")], "30")],
    [fstr(100 - 100 * cat), fstr(300 - 300 * cat), fstr(370 - 400 * cat_vs_bea)])
DIFFICULTY["n2-l5-721"] = 4

# ------------------------------------------------- 2.3/2.2, d5: a jar of coins with a hidden whole number
jars = [(t, w, f) for t in range(0, 200) for w in range(0, 200) for f in range(0, 100)
        if 2 * t == 3 * w and t > 0 and 50 * f == 10 * t + 20 * w and 10 * t + 20 * w + 50 * f < 2000]
best = max(jars, key=sum)
t722, w722, f722 = best
swap = solve(lambda s: (50 * s) % 20 == 0 and w722 + 50 * s // 20 == t722, range(0, f722 + 1))
after722 = (t722, w722 + 50 * swap // 20, f722 - swap)
REWRITES["n2-l5-722"] = (
    "A jar of coins",
    r"A jar holds only 10-cent, 20-cent and 50-cent coins. The numbers of 10-cent and 20-cent coins are in the ratio \(3:2\). The 50-cent coins are worth exactly as much as all the 10-cent and 20-cent coins together. The coins are worth less than $20 altogether.",
    [part("a", r"Find the greatest possible number of coins in the jar.", 4, "2.3", num(str(sum(best))),
          [r"Write the numbers of 10-cent and 20-cent coins as \(3k\) and \(2k\). How many 50-cent coins are there?",
           r"The number of 50-cent coins must be a whole number."],
          [("M", 1, r"10-cent and 20-cent coins: \(3k\) and \(2k\), worth \(30k+40k=70k\) cents."),
           ("M", 1, r"The 50-cent coins are also worth \(70k\) cents, so there are \(\frac{7k}{5}\) of them: \(k\) is a multiple of 5."),
           ("M", 1, r"Total value \(140k\) cents \(<2000\) cents, so \(k\le14\); the largest multiple of 5 is \(k=10\)."),
           ("A", 1, r"\(30+20+14=64\) coins")], "32"),
     part("b", r"The jar has this greatest number of coins. Some of the 50-cent coins are exchanged for 20-cent coins of the same total value, so that there are now as many 20-cent coins as 10-cent coins. How many 50-cent coins are exchanged?", 2, "2.3", num(str(swap)),
          [r"How many more 20-cent coins are needed? What are they worth?",
           r"Two 50-cent coins are worth the same as five 20-cent coins."],
          [("M", 1, r"10 more 20-cent coins are needed (from 20 to 30), worth 200 cents."),
           ("A", 1, r"\(200\div50=4\) fifty-cent coins.")], "10"),
     part("c", r"Find the new ratio of the numbers of 10-cent, 20-cent and 50-cent coins, in its simplest form.", 2, "2.2", ratio3(simplest(*after722)),
          [r"Work out the new number of each coin.",
           r"There are now \(14-4\) fifty-cent coins."],
          [("M", 1, r"30 ten-cent, 30 twenty-cent and 10 fifty-cent coins."),
           ("A", 1, r"\(30:30:10=3:3:1\)")], "3:2:1")],
    [sum(best), swap, simplest(*after722)])

# Honest labels after the independent audit (20 Dec 2026), applied with relabel_difficulty.py.
DIFFICULTY.update({k: 4 for k in ("n2-l5-711", "n2-l5-713", "n2-l5-722")})
DIFFICULTY.update({k: 3 for k in ("n2-l4-004", "n2-l4-019", "n2-l4-021", "n2-l4-701", "n2-l4-717", "n2-l4-719",
                                  "n2-l5-001", "n2-l5-003", "n2-l5-005", "n2-l5-008", "n2-l5-720")})
DIFFICULTY["n2-l4-703"] = 2


if __name__ == "__main__":
    sys.exit(run(REWRITES, DIFFICULTY, verify_only="--verify" in sys.argv))
