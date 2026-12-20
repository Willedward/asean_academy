"""Stage 3: rewrite overrated Secondary 2 N2 hard questions (20 December 2026).

Every answer below is recomputed by brute force or exact arithmetic, independently of the
worked solutions. Keys, outcomes, marks and number of parts are kept.

    python rewrite_stage3_sec2_n2.py            # verify, write, metadata, packets, mock pins
    python rewrite_stage3_sec2_n2.py --verify   # verify only
"""
from __future__ import annotations

import sys
from fractions import Fraction as F
from math import gcd, isqrt

from lib import num, part, ratio
from stage3_sec2_common import one, run

REWRITES = []  # (key, difficulty, title, stem, parts, check)
TOPICS_OVERRIDE = {}

# ------------------------------------------------------------------ n2-l4-519 (d4): map sheets
# Paper area is proportional to map area, which is proportional to 1/n^2.
n519 = one(n for n in range(1000, 10**6, 1000) if F(n, 25000) ** 2 == F(72, 8))
REWRITES.append(("n2-l4-519", 4, "Printing a map on sheets",
    r"A map of a district at scale \(1:25\,000\) exactly fills 72 sheets of paper, all the same size, placed edge to edge with no gaps or overlaps. A map of the same district at scale \(1:n\), printed in the same way on sheets of the same size, exactly fills 8 sheets.",
    [part("a", r"Find \(n\).", 4, "2.4", num(str(n519)),
          [r"The amount of paper needed is proportional to the area of the district on the map.",
           r"The second map has \(\frac{1}{9}\) of the area of the first. How do lengths compare when areas compare like this?"],
          [("M", 1, r"The second map has \(\frac{8}{72}=\frac{1}{9}\) of the area of the first."),
           ("M", 1, r"Areas scale by the square of lengths, so lengths on the second map are \(\frac{1}{3}\) of those on the first."),
           ("M", 1, r"So 1 cm on the second map stands for \(3\times25\,000\) cm."),
           ("A", 1, r"$$n=75\,000$$")], "225000")],
    [n519]))

# ------------------------------------------------------------------ n2-l4-757 (d4): whole centimetres
fits = [n for n in range(1, 40001) if 36000 % n == 0 and 24000 % n == 0
        and 36000 // n <= 20 and 24000 // n <= 15]
n757 = min(fits)
pond757 = F(45, 10) * F(n757, 100) ** 2          # 1 cm stands for n/100 m
REWRITES.append(("n2-l4-757", 4, "A field in whole centimetres",
    r"A rectangular field is 360 m long and 240 m wide. It is drawn on a map with scale \(1:n\), where \(n\) is a whole number. On the map, the length and the width of the field must both be whole numbers of centimetres.",
    [part("a", r"The drawing of the field must fit on a sheet of paper 20 cm long and 15 cm wide, with the length of the field along the length of the sheet. Find the smallest possible value of \(n\).", 3, "2.4",
          num(str(n757)),
          [r"Write the length and the width of the field on the map in terms of \(n\). Both must be whole numbers.",
           r"\(n\) must divide exactly into both 36 000 and 24 000, and the length on the map can be at most 20 cm."],
          [("M", 1, r"On the map the field is \(\frac{36\,000}{n}\) cm by \(\frac{24\,000}{n}\) cm, so \(n\) is a factor of both numbers, that is, a factor of their HCF, 12 000."),
           ("M", 1, r"To fit: \(\frac{36\,000}{n}\le20\) and \(\frac{24\,000}{n}\le15\), so \(n\ge1\,800\)."),
           ("A", 1, r"The smallest factor of 12 000 that is at least 1 800 is \(12\,000\div6=2\,000\).")], "1800"),
     part("b", r"On this map, a pond has an area of 4.5 cm². Find the actual area of the pond, in m².", 2, "2.4",
          num(str(pond757), u="m²"),
          [r"Find how many metres 1 cm on the map stands for.",
           r"1 cm stands for 20 m. What does 1 cm² stand for?"],
          [("M", 1, r"1 cm stands for 20 m, so 1 cm² stands for \(20^2=400\) m²."),
           ("A", 1, r"$$4.5\times400=1\,800$$")], "90")],
    [n757, pond757]))
TOPICS_OVERRIDE["n2-l4-757"] = (["N2", "N1"], ["2.4", "1.2"])

# ------------------------------------------------------------------ n2-l4-758 (d4): two odd maps
kP = one(F(k, 10) for k in range(1, 1000) if F(k, 10) ** 2 == 4 * F(k, 10))   # km per cm on P
kQ = one(F(k, 10) for k in range(1, 1000) if F(k, 10) ** 2 == kP)             # km per cm on Q
nQ = kQ * 100000
lakeQ = F(25, 10) * kP ** 2 / kQ ** 2
REWRITES.append(("n2-l4-758", 4, "Two unusual map scales",
    r"On map \(P\), the number of km² that 1 cm² stands for is equal to the number of km that 4 cm stands for. On map \(Q\), the number of km² that 1 cm² stands for is equal to the number of km that 1 cm on map \(P\) stands for.",
    [part("a", r"The scale of map \(Q\) is \(1:n\). Find \(n\).", 3, "2.4", num(str(nQ)),
          [r"Suppose 1 cm on map \(P\) stands for \(k\) km. What does 1 cm² stand for?",
           r"For map \(P\), \(k^2=4k\). Then do the same for map \(Q\)."],
          [("M", 1, r"If 1 cm on \(P\) stands for \(k\) km, then 1 cm² stands for \(k^2\) km², so \(k^2=4k\) and \(k=4\)."),
           ("M", 1, r"If 1 cm on \(Q\) stands for \(m\) km, then \(m^2=4\), so \(m=2\)."),
           ("A", 1, r"2 km \(=200\,000\) cm, so \(n=200\,000\).")], "400000"),
     part("b", r"A lake has an area of 2.5 cm² on map \(P\). Find its area on map \(Q\), in cm².", 2, "2.4",
          num(str(lakeQ), u="cm²"),
          [r"Find the actual area of the lake first.",
           r"On map \(P\), 1 cm² stands for 16 km². What does 1 cm² stand for on map \(Q\)?"],
          [("M", 1, r"Actual area \(=2.5\times16=40\) km²."),
           ("A", 1, r"On \(Q\), 1 cm² stands for 4 km², so the lake is \(40\div4=10\) cm².")], "5")],
    [nQ, lakeQ]))

# ------------------------------------------------------------------ n2-l4-759 (d4): 2 cm apart
def gap_cm(n):
    ab = F(18 * n, 100000)                         # km
    car, van = min(F(60), ab), max(ab - 40, F(0))  # positions from A after 1 hour
    return abs(van - car) * 100000 / n

both = [n for n in range(1000, 2000001, 500) if gap_cm(n) == 2]
assert both == [500000, 625000], both              # passed each other, or not yet met
n759 = one(n for n in both if F(18 * n, 100000) / 40 < F(5, 2))
REWRITES.append(("n2-l4-759", 4, "Two centimetres apart",
    r"On a map with scale \(1:n\), towns \(A\) and \(B\) are 18 cm apart along a straight road. A car leaves \(A\) for \(B\) at 60 km/h. At the same moment, a van leaves \(B\) for \(A\) along the same road at 40 km/h. Exactly 1 hour later, the car and the van are 2 cm apart on the map. The van takes less than \(2\frac{1}{2}\) hours to travel from \(B\) to \(A\).",
    [part("a", r"How far, in km, do the car and the van travel altogether in that hour?", 1, "2.4", num("100", u="km"),
          [r"Each of them travels at a steady speed for 1 hour.",
           r"Add the distance the car travels to the distance the van travels."],
          [("B", 1, r"$$60+40=100$$")], "20"),
     part("b", r"Find \(n\).", 4, "2.4", num(str(n759)),
          [r"After 1 hour, are the car and the van still coming towards each other, or have they already passed?",
           r"Use the van's time to show that \(AB\) is less than 100 km."],
          [("M", 1, r"The van takes under 2.5 hours, so \(AB<40\times2.5=100\) km. So after 1 hour they have already passed each other."),
           ("M", 1, r"Together they have covered \(AB\) and then 2 cm more: \(18+2=20\) cm on the map stands for 100 km."),
           ("M", 1, r"So 1 cm stands for 5 km \(=500\,000\) cm."),
           ("A", 1, r"$$n=500\,000$$")], "625000")],
    [100, n759]))
TOPICS_OVERRIDE["n2-l4-759"] = (["N2", "N4"], ["2.4", "4.3"])

# ------------------------------------------------------------------ n2-l5-508 (d5): whole numbers on a map
PARK_CM2 = 36 * 10**8                              # 0.36 km^2 in cm^2
n508 = [n for n in range(1, 300001) if 300000 % n == 0 and 300000 // n < 40
        and PARK_CM2 % (n * n) == 0]
REWRITES.append(("n2-l5-508", 5, "Whole numbers on a map",
    r"A map has scale \(1:n\), where \(n\) is a whole number. A straight road is 3 km long. On the map, the road is shorter than 40 cm and its length is a whole number of centimetres. A park has an actual area of 0.36 km², and its area on the map is also a whole number of cm².",
    [part("a", r"How many different values of \(n\) are possible?", 6, "2.4", num(str(len(n508))),
          [r"Let the road be \(L\) cm long on the map. Write what 1 cm and 1 cm² on the map stand for in terms of \(L\).",
           r"The park's area on the map works out as \(\frac{L^2}{25}\) cm². Also \(n=\frac{300\,000}{L}\) must be a whole number."],
          [("M", 1, r"Let the road be \(L\) cm on the map. Then 1 cm stands for \(\frac{3}{L}\) km, and \(n=\frac{300\,000}{L}\)."),
           ("M", 1, r"1 cm² stands for \(\frac{9}{L^2}\) km², so the park's area on the map is \(0.36\times\frac{L^2}{9}=\frac{L^2}{25}\) cm²."),
           ("M", 1, r"So \(L^2\) is a multiple of 25, which means \(L\) is a multiple of 5."),
           ("M", 1, r"\(n\) is a whole number, so \(L\) is a factor of \(300\,000=2^5\times3\times5^5\)."),
           ("M", 1, r"The multiples of 5 below 40 are 5, 10, 15, 20, 25, 30 and 35. All of them except 35 are factors of 300 000, because 35 has the prime factor 7."),
           ("A", 1, r"$$6$$")], "7")],
    [len(n508)]))

# ------------------------------------------------------------------ n2-l4-520 (d4): a shadow on a wall
# Shadow length is proportional to height: 1.8 m of shadow per 1.2 m of height.
per_m = F(18, 12)
tree = one(F(h, 10) for h in range(16, 200) if (F(h, 10) - F(3, 2)) * per_m == 6)
REWRITES.append(("n2-l4-520", 4, "A shadow on a wall",
    r"At a certain moment, a vertical stick 1.2 m tall, standing on level ground, casts a shadow 1.8 m long. At the same moment, a vertical tree stands on the same level ground, 6 m from a vertical wall. The tree's shadow runs straight to the wall, at right angles to it, and the shadow of the top of the tree falls on the wall, 1.5 m above the ground.",
    [part("a", r"Find the height of the tree, in m.", 5, "2.5", num(str(float(tree)), u="m"),
          [r"The sun's rays are parallel. For every 1.8 m that a ray moves across, it drops the same amount. Find that amount from the stick.",
           r"From the top of the tree to the point on the wall, the ray moves 6 m across. How far does it drop?"],
          [("M", 1, r"Shadow length is proportional to height: a ray drops 1.2 m for every 1.8 m across, that is, 2 m for every 3 m."),
           ("M", 1, r"From the top of the tree to the wall, the ray moves 6 m across."),
           ("M", 1, r"So it drops \(6\times\frac{2}{3}=4\) m."),
           ("M", 1, r"It meets the wall 1.5 m above the ground."),
           ("A", 1, r"Height of the tree \(=4+1.5=5.5\) m.")], "5")],
    [tree]))

# ------------------------------------------------------------------ n2-l4-761 (d4): whole-number points
k761 = 6 ** 2 * 4
pts = [(x, k761 // (x * x)) for x in range(1, 500) if k761 % (x * x) == 0]
REWRITES.append(("n2-l4-761", 4, "Whole-number points on a curve",
    r"\(y\) is inversely proportional to \(x^2\), and \(y=4\) when \(x=6\).",
    [part("a", r"How many points \((x,y)\) on the graph of \(y\) against \(x\) have both \(x\) and \(y\) positive whole numbers?", 3, "2.5",
          num(str(len(pts))),
          [r"Write \(y\) in terms of \(x\). For \(y\) to be a whole number, \(x^2\) must divide exactly into a certain number.",
           r"\(144=2^4\times3^2\). Which square numbers divide exactly into 144?"],
          [("M", 1, r"\(x^2y=6^2\times4=144\), so \(y=\frac{144}{x^2}\)."),
           ("M", 1, r"\(144=2^4\times3^2\), so \(x^2\) divides 144 exactly when \(x\) divides \(2^2\times3=12\)."),
           ("A", 1, r"\(x=1,2,3,4,6,12\), so there are 6 points.")], "15"),
     part("b", r"Of these points, find the smallest possible value of \(x+y\).", 2, "2.5",
          num(str(min(x + y for x, y in pts))),
          [r"List the points you found in part (a).",
           r"Work out \(x+y\) for each of them."],
          [("M", 1, r"The points are \((1,144)\), \((2,36)\), \((3,16)\), \((4,9)\), \((6,4)\) and \((12,1)\)."),
           ("A", 1, r"The sums are 145, 38, 19, 13, 10 and 13, so the smallest is 10.")], "13")],
    [len(pts), min(x + y for x, y in pts)]))
TOPICS_OVERRIDE["n2-l4-761"] = (["N2", "N1"], ["2.5", "1.2"])

# ------------------------------------------------------------------ n2-l4-762 (d4): two springs
natA, rateA = one((a, b) for a in range(0, 30) for b in range(1, 10) if a + 3 * b == 20 and a + 5 * b == 24)
rateB, m0 = one((c, F(m, 10)) for c in range(1, 10) for m in range(1, 200)
                if natA + rateA * F(m, 10) == 10 + c * F(m, 10)
                and (10 + c * (F(m, 10) + 2)) - (natA + rateA * (F(m, 10) + 2)) == 2)
equal_len = natA + rateA * m0
REWRITES.append(("n2-l4-762", 4, "Two springs",
    r"The extension of a spring (the amount by which it is longer than its natural length, when nothing hangs on it) is directly proportional to the mass hanging on it. Spring \(A\) is 20 cm long when a 3 kg mass hangs on it, and 24 cm long when a 5 kg mass hangs on it.",
    [part("a", r"Find the natural length of spring \(A\), in cm.", 3, "2.5", num(str(natA), u="cm"),
          [r"The length itself is not proportional to the mass. Look at how the length changes.",
           r"2 kg more makes the spring 4 cm longer."],
          [("M", 1, r"An extra 2 kg adds 4 cm, so the extension is 2 cm per kg."),
           ("M", 1, r"With 3 kg the extension is \(3\times2=6\) cm."),
           ("A", 1, r"Natural length \(=20-6=14\) cm.")], "0"),
     part("b", r"Spring \(B\) has natural length 10 cm. When equal masses hang on spring \(A\) and spring \(B\), the two springs are the same length. When each mass is increased by 2 kg, spring \(B\) becomes 2 cm longer than spring \(A\). Find the length of each spring when they are the same length, in cm.", 3, "2.5",
          num(str(equal_len), u="cm"),
          [r"Adding 2 kg lengthens spring \(A\) by 4 cm. How much does it lengthen spring \(B\)?",
           r"Find how many cm spring \(B\) stretches for each kg, then find the mass that makes the lengths equal."],
          [("M", 1, r"Adding 2 kg lengthens \(A\) by 4 cm and \(B\) by \(4+2=6\) cm, so \(B\) stretches 3 cm per kg."),
           ("M", 1, r"With \(m\) kg on each: \(14+2m=10+3m\), so \(m=4\)."),
           ("A", 1, r"Length \(=14+2\times4=22\) cm.")], "18")],
    [natA, equal_len]))

# ------------------------------------------------------------------ n2-l4-763 (d4): round cakes
def price(d):
    return 16 * F(d, 20) ** 2

small = one(d for d in range(1, 30) if price(d) + price(d + 6) == price(30))
REWRITES.append(("n2-l4-763", 4, "Round cakes",
    r"A bakery sells round cakes, all of the same thickness. The price of a cake is directly proportional to the area of its top. A cake of diameter 20 cm costs $16.",
    [part("a", r"Find the price, in dollars, of a cake of diameter 30 cm.", 1, "2.5", num(str(price(30)), u="$"),
          [r"The area of a circle is proportional to the square of its diameter.",
           r"Multiply the price by \(\left(\frac{30}{20}\right)^2\)."],
          [("B", 1, r"$$16\times\left(\frac{30}{20}\right)^2=16\times\frac{9}{4}=36$$")], "24"),
     part("b", r"Two cakes have diameters that differ by 6 cm. Together they cost the same as one cake of diameter 30 cm. Find the diameter of the larger of the two cakes, in cm.", 4, "2.5",
          num(str(small + 6), u="cm"),
          [r"The price is proportional to the square of the diameter, so compare the squares of the diameters.",
           r"If the smaller diameter is \(d\) cm, then \(d^2+(d+6)^2=30^2\)."],
          [("M", 1, r"Price is proportional to (diameter)², so \(d^2+(d+6)^2=30^2\)."),
           ("M", 1, r"$$2d^2+12d-864=0\;\Rightarrow\;d^2+6d-432=0$$"),
           ("M", 1, r"$$(d+24)(d-18)=0$$"),
           ("A", 1, r"\(d>0\), so \(d=18\) and the larger cake has diameter 24 cm.")], "18")],
    [price(30), small + 6]))
TOPICS_OVERRIDE["n2-l4-763"] = (["N2", "N7"], ["2.5", "7.9"])

# ------------------------------------------------------------------ n2-l4-764 (d4): two loudspeakers
def loud(strength, d):
    return F(strength) / d ** 2

AP = one(F(x, 10) for x in range(1, 120) if loud(9, F(x, 10)) == loud(1, 12 - F(x, 10)))
BQ = one(F(y, 10) for y in range(1, 1000) if loud(9, 12 + F(y, 10)) == loud(1, F(y, 10)))
REWRITES.append(("n2-l4-764", 4, "Two loudspeakers",
    r"Two loudspeakers \(A\) and \(B\) are 12 m apart. At a distance of \(d\) m from a speaker, the loudness of that speaker is inversely proportional to \(d^2\). At equal distances, speaker \(A\) sounds 9 times as loud as speaker \(B\).",
    [part("a", r"Point \(P\) lies on the straight line between \(A\) and \(B\), and at \(P\) the two speakers sound equally loud. Find \(AP\), in m.", 3, "2.5",
          num(str(AP), u="m"),
          [r"Loudness is inversely proportional to \(d^2\). How many times farther from \(A\) than from \(B\) must \(P\) be?",
           r"\(\frac{9}{AP^2}=\frac{1}{BP^2}\). Take the square root of both sides."],
          [("M", 1, r"\(\frac{9}{AP^2}=\frac{1}{BP^2}\), so \(AP^2=9\,BP^2\)."),
           ("M", 1, r"So \(AP=3\,BP\), and \(AP+BP=12\)."),
           ("A", 1, r"\(BP=3\), so \(AP=9\) m.")], "10.8"),
     part("b", r"There is exactly one other point \(Q\) on the line through \(A\) and \(B\) where the two speakers sound equally loud. Find the distance \(BQ\), in m.", 3, "2.5",
          num(str(BQ), u="m"),
          [r"\(Q\) must still be 3 times as far from \(A\) as from \(B\). Where else on the line can that happen?",
           r"\(Q\) cannot be between \(A\) and \(B\), so it is beyond one of them. Which one?"],
          [("M", 1, r"Again \(AQ=3\,BQ\), so \(Q\) is nearer \(B\): it lies beyond \(B\), on the side away from \(A\)."),
           ("M", 1, r"$$BQ+12=3\,BQ$$"),
           ("A", 1, r"$$BQ=6$$")], "1.5")],
    [AP, BQ]))

# ------------------------------------------------------------------ n2-l5-768 (d5): sharing a coach
factors = [n for n in range(1, 721) if 720 % n == 0]
pairs768 = [n for n in factors if n >= 10 and (n + 4) in factors]
n768 = one(n for n in pairs768 if 720 // n - 720 // (n + 4) == 9)
join768 = min(p for p in factors if p > n768 and 720 // p <= 25) - n768
REWRITES.append(("n2-l5-768", 5, "Sharing a coach",
    r"A coach costs $720 to hire for a trip. The cost is shared equally by everyone who goes, so each person's share is inversely proportional to the number of people. The club only runs the trip if each share is a whole number of dollars.",
    [part("a", r"For how many whole numbers \(n\), with \(n\ge10\), would a group of \(n\) people and a group of \(n+4\) people both give whole-number shares?", 4, "2.5",
          num(str(len(pairs768))),
          [r"Both \(n\) and \(n+4\) must be factors of 720.",
           r"List the factors of \(720=2^4\times3^2\times5\) from 10 upwards and look for two that differ by 4."],
          [("M", 1, r"\(n\) and \(n+4\) must both be factors of \(720=2^4\times3^2\times5\)."),
           ("M", 1, r"Factors from 10 upwards: 10, 12, 15, 16, 18, 20, 24, 30, 36, 40, 45, 48, 60, 72, 80, 90, 120, 144, 180, 240, 360, 720."),
           ("M", 1, r"Pairs that differ by 4: 12 and 16, 16 and 20, 20 and 24, 36 and 40."),
           ("A", 1, r"So \(n=12,16,20\) or 36: 4 values.")], "3"),
     part("b", r"For one of these values of \(n\), the 4 extra people make each share exactly $9 smaller. Find this value of \(n\).", 2, "2.5",
          num(str(n768)),
          [r"Work out the share before and after for each value from part (a).",
           r"For \(n=12\) the share falls from $60 to $45."],
          [("M", 1, r"Shares before and after: \(60\to45\), \(45\to36\), \(36\to30\), \(20\to18\)."),
           ("A", 1, r"The fall is $9 when \(n=16\).")], "20"),
     part("c", r"For this group of 16 people, more people join so that each share is at most $25 and is still a whole number of dollars. Find the smallest number of people who must join.", 2, "2.5",
          num(str(join768)),
          [r"The number of people must be at least \(720\div25\), and it must be a factor of 720.",
           r"\(720\div25=28.8\). Which factor of 720 comes next?"],
          [("M", 1, r"There must be at least \(720\div25=28.8\) people, so at least 29, and the number must be a factor of 720: 29 is not, but 30 is."),
           ("A", 1, r"\(30-16=14\) people must join.")], "13")],
    [len(pairs768), n768, join768]))
TOPICS_OVERRIDE["n2-l5-768"] = (["N2", "N1"], ["2.5", "1.1"])

# ------------------------------------------------------------------ n2-l5-769 (d5): a pendulum clock
# Swing time is c*sqrt(L); the time shown is proportional to the number of swings.
def shown(length, real):
    """Time shown by the clock after `real` units of true time, with pendulum `length` cm."""
    t_ratio_sq = F(length, 100)               # (swing time / usual swing time)^2
    r = isqrt(t_ratio_sq.numerator), isqrt(t_ratio_sq.denominator)
    assert F(r[0] ** 2, r[1] ** 2) == t_ratio_sq
    return real / F(*r)

L769 = one(L for L in (m * m for m in range(1, 40)) if shown(L, 24) == 20)
gain769 = shown(64, 60) - 60
assert 100 * F(64, 100) == 64                 # shortened by 36%
REWRITES.append(("n2-l5-769", 5, "A pendulum clock",
    r"The time taken for one swing of a pendulum is directly proportional to the square root of its length. A clock is driven by a pendulum: its hands move on by the same amount at every swing. The clock keeps the correct time when its pendulum is 100 cm long.",
    [part("a", r"The length of the pendulum is changed, and now the clock loses 4 hours every day: when 24 hours have really passed, the clock shows that only 20 hours have passed. Find the new length of the pendulum, in cm.", 4, "2.5",
          num(str(L769), u="cm"),
          [r"The time the clock shows is proportional to the number of swings. Fewer swings in a day means each swing takes longer.",
           r"Each swing now takes \(\frac{24}{20}\) of its usual time. How does the length change?"],
          [("M", 1, r"In 24 hours the pendulum makes \(\frac{20}{24}=\frac{5}{6}\) of its usual number of swings."),
           ("M", 1, r"So each swing takes \(\frac{6}{5}\) of the usual time."),
           ("M", 1, r"Swing time is proportional to \(\sqrt{\text{length}}\), so the length is multiplied by \(\left(\frac{6}{5}\right)^2=\frac{36}{25}\)."),
           ("A", 1, r"$$100\times\frac{36}{25}=144$$")], "120"),
     part("b", r"Instead, the 100 cm pendulum is shortened by 36%. How many minutes does the clock gain every hour?", 3, "2.5",
          num(str(gain769), u="min"),
          [r"Find the new length, then the factor by which the time of one swing changes.",
           r"\(\sqrt{0.64}=0.8\), so each swing takes 0.8 of the usual time."],
          [("M", 1, r"The new length is 64 cm, so each swing takes \(\sqrt{\frac{64}{100}}=0.8\) of the usual time."),
           ("M", 1, r"In 60 minutes it makes \(\frac{1}{0.8}=1.25\) times the usual number of swings, so the clock shows \(60\times1.25=75\) minutes."),
           ("A", 1, r"It gains \(75-60=15\) minutes.")], "12")],
    [L769, gain769]))

# ------------------------------------------------------------------ n2-l5-770 (d5): gear wheels
TEETH = {"A": 40, "B": 25, "C": 16}
c_turns = F(30 * TEETH["A"], TEETH["B"]) * TEETH["B"] / TEETH["C"]   # through B, which cancels
a_turns = min(k for k in range(1, 1000)
              if all((k * TEETH["A"]) % t == 0 for t in TEETH.values()))
REWRITES.append(("n2-l5-770", 5, "Gear wheels",
    r"Three gear wheels \(A\), \(B\) and \(C\) are in a row: \(A\) turns \(B\), and \(B\) turns \(C\). \(A\) has 40 teeth, \(B\) has 25 teeth and \(C\) has 16 teeth. Where two gears meet, the same number of teeth of each gear pass the meeting point, so for two gears that meet, the number of turns is inversely proportional to the number of teeth.",
    [part("a", r"\(A\) makes 30 turns every minute. How many turns does \(C\) make every minute?", 4, "2.5",
          num(str(c_turns)),
          [r"Count the teeth that pass the point where \(A\) meets \(B\) in one minute.",
           r"The same number of teeth of \(B\) pass the point where \(B\) meets \(C\)."],
          [("M", 1, r"In one minute, \(30\times40=1\,200\) teeth of \(A\) pass the point where it meets \(B\)."),
           ("M", 1, r"So 1 200 teeth of \(B\) pass every point on its edge, including where it meets \(C\)."),
           ("M", 1, r"So 1 200 teeth of \(C\) pass, and \(C\) makes \(\frac{1\,200}{16}\) turns. The size of \(B\) does not matter."),
           ("A", 1, r"$$75$$")], "48"),
     part("b", r"One tooth on each gear is painted. At the start, the three painted teeth all point straight up. What is the smallest number of complete turns that \(A\) must make before all three painted teeth point straight up again at the same time?", 3, "2.5",
          num(str(a_turns)),
          [r"A painted tooth is back where it started each time a whole number of turns of its gear has passed. Count in teeth.",
           r"Find the smallest number of teeth that is a multiple of 40, 25 and 16."],
          [("M", 1, r"The same number of teeth, \(T\), passes on every gear. Each painted tooth is back at the top when \(T\) is a multiple of its gear's number of teeth."),
           ("M", 1, r"The smallest \(T\) is the LCM of \(40=2^3\times5\), \(25=5^2\) and \(16=2^4\), which is \(2^4\times5^2=400\)."),
           ("A", 1, r"\(A\) makes \(400\div40=10\) turns.")], "400")],
    [c_turns, a_turns]))
TOPICS_OVERRIDE["n2-l5-770"] = (["N2", "N1"], ["2.5", "1.2"])

# ------------------------------------------------------------------ n2-l5-771 (d4): pouring between tanks
area_ratio = one(F(a, b) for a in range(1, 20) for b in range(1, 20)
                 if gcd(a, b) == 1 and 24 * F(a, b) + 17 == 49)   # A's water, spread over B
level = one(F(h, 10) for h in range(1, 600) if F(h, 10) * (area_ratio + 1) == 24 * area_ratio + 17)
depthA = one(F(x, 10) + 14 for x in range(1, 600)
             if area_ratio * (F(x, 10) + 14) + F(x, 10) == 24 * area_ratio + 17)
REWRITES.append(("n2-l5-771", 4, "Pouring between two tanks",
    r"Tanks \(A\) and \(B\) are upright and have flat, level bases of different areas. For a fixed volume of water, the depth of the water in a tank is inversely proportional to the area of the tank's base. Tank \(A\) holds water 24 cm deep and tank \(B\) holds water 17 cm deep. When all the water from \(A\) is poured into \(B\), the water in \(B\) is 49 cm deep. Neither tank ever overflows.",
    [part("a", r"Find the ratio of the base area of \(A\) to the base area of \(B\). Give your answer in its simplest form.", 3, "2.5",
          ratio(f"{area_ratio.numerator}:{area_ratio.denominator}"),
          [r"The water from \(A\) raises the water in \(B\) by a certain depth. Compare that depth with its depth in \(A\).",
           r"The same volume of water is 24 cm deep in \(A\) and 32 cm deep in \(B\)."],
          [("M", 1, r"The water from \(A\) adds \(49-17=32\) cm to the depth in \(B\)."),
           ("M", 1, r"The same volume is 24 cm deep in \(A\) and 32 cm deep in \(B\), and depth is inversely proportional to base area."),
           ("A", 1, r"Base area of \(A\) : base area of \(B\) \(=32:24=4:3\).")], "3:4"),
     part("b", r"Start again with the original depths. Water is poured from \(A\) into \(B\) until the two depths are equal. Find this depth, in cm.", 2, "2.5",
          num(str(level), u="cm"),
          [r"All the water would fill \(B\) to 49 cm. Now it is spread over both bases together.",
           r"The two bases together are \(\frac{7}{3}\) of the base of \(B\)."],
          [("M", 1, r"All the water fills \(B\) to 49 cm, and the two bases together are \(\frac{4+3}{3}=\frac{7}{3}\) of the base of \(B\)."),
           ("A", 1, r"Depth \(=49\times\frac{3}{7}=21\) cm.")], "20.5"),
     part("c", r"Start again with the original depths. Water is poured from \(B\) into \(A\) until the water in \(A\) is 14 cm deeper than the water in \(B\). Find the depth of the water in \(A\), in cm.", 2, "2.5",
          num(str(depthA), u="cm"),
          [r"Take the base areas as 4 units and 3 units, and find the total volume of water in these units.",
           r"If the water in \(B\) ends \(x\) cm deep, the total is \(4(x+14)+3x\)."],
          [("M", 1, r"Volume \(=4\times24+3\times17=147\) units, so \(4(x+14)+3x=147\) and \(x=13\)."),
           ("A", 1, r"Depth in \(A\) \(=13+14=27\) cm.")], "31")],
    [f"{area_ratio.numerator}:{area_ratio.denominator}", level, depthA]))
TOPICS_OVERRIDE["n2-l5-771"] = (["N2", "G5"], ["2.5", "5.3"])

# ------------------------------------------------------------------ n2-l5-772 (d5): pressure under a brick
k772 = 32 * 150
faces = sorted(F(k772, p) for p in (32, 24, 16))
dims = one(tuple(sorted((a, b, c))) for a in range(1, 60) for b in range(a, 60) for c in range(b, 60)
           if sorted((a * b, b * c, a * c)) == faces)
vol772 = dims[0] * dims[1] * dims[2]
REWRITES.append(("n2-l5-772", 5, "Pressure under a brick",
    r"A solid brick is a cuboid. When it rests on one of its faces on level ground, the pressure on the ground, in g/cm², is inversely proportional to the area of that face, in cm². When the brick rests on each of its three different faces in turn, the pressures are 32 g/cm², 24 g/cm² and 16 g/cm². The smallest face of the brick has an area of 150 cm².",
    [part("a", r"Find the area of the largest face of the brick, in cm².", 2, "2.5", num(str(faces[-1]), u="cm²"),
          [r"The largest face gives the smallest pressure.",
           r"Pressure × area is the same for every face."],
          [("M", 1, r"Pressure × area is constant: \(32\times150=4\,800\)."),
           ("A", 1, r"Largest face: \(4\,800\div16=300\) cm².")], "75"),
     part("b", r"Find the volume of the brick, in cm³.", 4, "2.5", num(str(vol772), u="cm³"),
          [r"Let the edges be \(a\), \(b\) and \(c\) cm. What do you get if you multiply the areas of the three different faces together?",
           r"\((ab)(bc)(ca)=(abc)^2\)."],
          [("M", 1, r"The middle face is \(4\,800\div24=200\) cm², so the faces are 150, 200 and 300 cm²."),
           ("M", 1, r"With edges \(a\), \(b\) and \(c\): \((ab)(bc)(ca)=(abc)^2\)."),
           ("M", 1, r"$$(abc)^2=150\times200\times300=9\,000\,000$$"),
           ("A", 1, r"$$abc=3\,000$$")], "9000000"),
     part("c", r"Find the length of the longest edge of the brick, in cm.", 2, "2.5", num(str(dims[-1]), u="cm"),
          [r"The longest edge is the one that is not an edge of the smallest face.",
           r"Divide the volume by the area of the smallest face."],
          [("M", 1, r"The longest edge is at right angles to the smallest face."),
           ("A", 1, r"$$3\,000\div150=20$$")], "15")],
    [faces[-1], vol772, dims[-1]]))
TOPICS_OVERRIDE["n2-l5-772"] = (["N2", "G5"], ["2.5", "5.3"])


if __name__ == "__main__":
    sys.exit(run("n2", REWRITES, TOPICS_OVERRIDE, sys.argv))
