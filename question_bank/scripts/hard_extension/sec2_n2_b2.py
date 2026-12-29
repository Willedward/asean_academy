# ruff: noqa: F403, F405
"""Sec 2 N2 Map scales and proportion: second hard extension (18 December 2026).

12 difficulty-4 and 8 difficulty-5 questions on the scale benchmarked against s2-l4-518 (set
up and solve an equation from the conditions). Four end the two lesson practice pools
(challenge-b002); 16 are mock-only (mock-b002 and mock-b003).

    python sec2_n2_b2.py            # plan (first run only), write, pools, packets, verify
    python sec2_n2_b2.py --verify   # verify only
"""
from __future__ import annotations

import sys

from batch2 import run, solve
from h import *  # noqa: F403

LEVEL, TOPIC = "secondary_2", "n2"
SPECS = []


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


CH, MA, MB = "challenge-b002", "mock-b002", "mock-b003"
KM = 100_000  # centimetres in a kilometre

# ============================================================ practice: lesson 4 (2.4)
L = solve(lambda c: F(c, 20_000) - F(c, 50_000) == 9, range(0, 1_000_001, 1000))
add(CH, spec("challenge", 4, "2.4", "One path on two maps", "", single(
    r"Map \(P\) has a scale of \(1:20\,000\) and map \(Q\) has a scale of \(1:50\,000\). A straight path is 9 cm longer on map \(P\) than on map \(Q\). Find the actual length of the path, in km.",
    4, "2.4", num("3", u="km"),
    [r"Let the actual length be \(L\) cm. Write its length on each map in terms of \(L\).",
     r"Solve \(\frac{L}{20\,000}-\frac{L}{50\,000}=9\)."],
    [("M", 1, r"$$\frac{L}{20\,000}-\frac{L}{50\,000}=9$$"), ("M", 1, r"$$\frac{5L-2L}{100\,000}=9$$"),
     ("M", 1, r"$$L=300\,000$$"), ("A", 1, r"\(300\,000\) cm is 3 km.")], "0.3"),
    check=[F(L, KM)]))

side = 50  # metres for 1 cm on a 1:5000 map
map_area = F(120_000, side**2)
lw = [(a, 14 - a) for a in range(1, 14) if a * (14 - a) == map_area and a > 14 - a]
add(CH, spec("challenge", 5, "2.4", "A field on a map", "", single(
    r"A map has a scale of \(1:5\,000\). A rectangular field has an actual area of \(0.12\) km². Its perimeter on the map is 28 cm. Find the actual length of the longer side of the field, in m.",
    6, "2.4", num("400", u="m"),
    [r"1 cm on the map stands for 50 m, so 1 cm² stands for \(2\,500\) m². Find the area of the field on the map.",
     r"Let the sides on the map be \(x\) cm and \((14-x)\) cm. Solve \(x(14-x)=48\) by factorising."],
    [("M", 1, r"1 cm² stands for \(50^2=2\,500\) m², and \(0.12\) km² \(=120\,000\) m²."), ("M", 1, r"Map area: \(120\,000\div2\,500=48\) cm²."),
     ("M", 1, r"$$x(14-x)=48$$"), ("M", 1, r"$$x^2-14x+48=0,\quad (x-6)(x-8)=0$$"),
     ("M", 1, r"The sides are 8 cm and 6 cm on the map."), ("A", 1, r"$$8\times50=400$$")], "8"),
    check=[lw[0][0] * side]))

# ============================================================ practice: lesson 5 (2.5)
n = solve(lambda n: 36 * n == 27 * (n + 2), range(1, 100))
add(CH, spec("challenge", 4, "2.5", "Taps filling a tank", "", single(
    r"The time taken to fill a tank is inversely proportional to the number of identical taps used. With some taps the tank fills in 36 minutes. With 2 more taps it fills 9 minutes faster. How many minutes would 4 taps take to fill the tank?",
    5, "2.5", num("54", u="min"),
    [r"Let there be \(n\) taps at first. The product (number of taps) \(\times\) (time) stays the same.",
     r"With \(n+2\) taps the time is 27 minutes. Solve \(36n=27(n+2)\), then find the constant."],
    [("M", 1, r"$$36n=27(n+2)$$"), ("M", 1, r"$$9n=54,\quad n=6$$"), ("M", 1, r"The constant is \(6\times36=216\) tap-minutes."),
     ("M", 1, r"$$216\div4$$"), ("A", 1, r"$$54$$")], "24"),
    check=[F(n * 36, 4)]))

x0 = solve(lambda x: 3 * x * (x + 2) == 2 * x * (x + 6), range(1, 100))
k0 = x0 * (x0 + 6)
add(CH, spec("challenge", 5, "2.5", "Two increases in x", "", single(
    r"\(y\) is inversely proportional to \(x\). When \(x\) is increased by 2, \(y\) decreases by 3. When the original \(x\) is increased by 6 instead, \(y\) decreases by 6. Find the original value of \(y\).",
    5, "2.5", num("12"),
    [r"Write \(y=\frac{k}{x}\). The first condition gives \(\frac{k}{x}-\frac{k}{x+2}=3\).",
     r"Simplify each condition to find \(k\) in terms of \(x\), then set the two expressions equal."],
    [("M", 1, r"$$\frac{2k}{x(x+2)}=3,\quad k=\frac{3x(x+2)}{2}$$"), ("M", 1, r"$$\frac{6k}{x(x+6)}=6,\quad k=x(x+6)$$"),
     ("M", 1, r"$$3x+6=2x+12,\quad x=6$$"), ("M", 1, r"$$k=6\times12=72$$"), ("A", 1, r"$$y=\frac{72}{6}=12$$")], "6"),
    check=[F(k0, x0)]))

# ============================================================ mock-only: batch b002
n1 = solve(lambda n: F(450_000 - 270_000, n) == 3, range(1000, 200_001, 1000))
add(MA, spec("mock", 4, "2.4", "Two roads on a map", r"A map has a scale of \(1:n\). Road \(A\) is 4.5 km long and road \(B\) is 2.7 km long. On the map, road \(A\) is 3 cm longer than road \(B\).", [
    part("a", r"Find \(n\).", 3, "2.4", num("60000", r"60\,000"),
         [r"The 3 cm difference on the map stands for the difference in the actual lengths.",
          r"\(4.5-2.7=1.8\) km. Change it to centimetres."],
         [("M", 1, r"\(1.8\) km \(=180\,000\) cm."), ("M", 1, r"3 cm stands for \(180\,000\) cm."), ("A", 1, r"$$n=180\,000\div3=60\,000$$")], "600000"),
    part("b", r"A lake has an actual area of \(0.9\) km². Find its area on the map, in cm².", 2, "2.4", num("2.5", u="cm²"),
         [r"1 cm on the map stands for \(0.6\) km.",
          r"So 1 cm² stands for \(0.6^2=0.36\) km²."],
         [("M", 1, r"1 cm² stands for \(0.36\) km²."), ("A", 1, r"$$0.9\div0.36=2.5$$")], "1.5"),
], check=[n1, F(9, 10) / F(n1, KM) ** 2]))

n2 = solve(lambda n: 12 * F(n, KM) ** 2 == 3, range(1000, 200_001, 1000))
add(MA, spec("mock", 4, "2.4", "A trail in a park", r"A park has an actual area of 3 km². On a map with scale \(1:n\), the park has an area of 12 cm².", [
    part("a", r"Find \(n\).", 3, "2.4", num("50000", r"50\,000"),
         [r"Find the actual area that 1 cm² on the map stands for.",
          r"1 cm² stands for \(0.25\) km², so 1 cm stands for \(\sqrt{0.25}\) km."],
         [("M", 1, r"1 cm² stands for \(3\div12=0.25\) km²."), ("M", 1, r"1 cm stands for \(0.5\) km \(=50\,000\) cm."),
          ("A", 1, r"$$n=50\,000$$")], "250000"),
    part("b", r"A trail through the park is 8 cm long on the map. Wei Ling jogs along the whole trail at a steady 10 km/h. How many minutes does she take?", 2, "2.4", num("24", u="min"),
         [r"Find the actual length of the trail in km.",
          r"Time = distance \(\div\) speed. Change hours to minutes."],
         [("M", 1, r"The trail is \(8\times0.5=4\) km."), ("A", 1, r"\(4\div10=0.4\) h, which is 24 minutes.")], "40"),
], check=[n2, F(8 * n2, KM) / 10 * 60]))

dist = F(18 * 250_000, KM)
t = solve(lambda t: 60 * t + 40 * (t - F(1, 4)) == dist, [F(i, 100) for i in range(0, 200)])
add(MA, spec("mock", 4, "2.4", "Two cars meet", r"On a map with scale \(1:250\,000\), towns \(A\) and \(B\) are 18 cm apart. A car leaves \(A\) for \(B\) at 60 km/h. 15 minutes later, a van leaves \(B\) for \(A\) along the same road at 40 km/h.", [
    part("a", r"Find the actual distance between the towns, in km.", 1, "2.4", num("45", u="km"),
         [r"1 cm on the map stands for \(250\,000\) cm.",
          r"\(250\,000\) cm is 2.5 km."],
         [("B", 1, r"$$18\times2.5=45$$")], "4.5"),
    part("b", r"The car and the van meet at a point \(M\). Find the distance from \(A\) to \(M\) on the map, in cm.", 4, "2.4", num("13.2", u="cm"),
         [r"Let the car travel for \(t\) hours. The van travels for \(\left(t-\frac{1}{4}\right)\) hours.",
          r"Together they cover 45 km: \(60t+40\left(t-\frac{1}{4}\right)=45\)."],
         [("M", 1, r"$$60t+40\left(t-\frac{1}{4}\right)=45$$"), ("M", 1, r"$$100t=55,\quad t=0.55$$"),
          ("M", 1, r"The car travels \(60\times0.55=33\) km."), ("A", 1, r"$$33\div2.5=13.2$$")], "10.8"),
], check=[dist, 60 * t / F(5, 2)]))

xa = solve(lambda x: (x + 3) * F(4, 5) == x, range(1, 100))
add(MA, spec("mock", 4, "2.5", "A twenty per cent drop", r"\(y\) is inversely proportional to \(x\). When \(x\) is increased by 3, \(y\) decreases by 20%.", [
    part("a", r"Find the original value of \(x\).", 3, "2.5", num("12"),
         [r"The new value of \(y\) is \(0.8y\), and \(xy\) stays the same.",
          r"Solve \((x+3)(0.8y)=xy\). Divide both sides by \(y\) first."],
         [("M", 1, r"$$(x+3)(0.8y)=xy$$"), ("M", 1, r"$$0.8x+2.4=x$$"), ("A", 1, r"$$x=12$$")], "15"),
    part("b", r"When \(x\) has this original value, \(y=15\). Find \(x\) when \(y=9\).", 2, "2.5", num("20"),
         [r"Find the constant \(k=xy\).",
          r"Then \(x=\frac{k}{y}\)."],
         [("M", 1, r"$$k=12\times15=180$$"), ("A", 1, r"$$x=\frac{180}{9}=20$$")], "7.2"),
], check=[xa, F(xa * 15, 9)]))

w = solve(lambda n: 20 * n == 16 * (n + 5), range(1, 200))
left = solve(lambda d: (20 * w - 6 * w) == (w - d) * (20 + 6 - 6), range(0, w))
add(MA, spec("mock", 4, "2.5", "A job that runs late", r"A team of workers can finish a job in 20 days. If the team had 5 more workers, the job would take 4 days fewer. All the workers work at the same rate.", [
    part("a", r"How many workers are in the team?", 3, "2.5", num("20"),
         [r"The amount of work, in worker-days, is the same either way.",
          r"Let there be \(n\) workers. Solve \(20n=16(n+5)\)."],
         [("M", 1, r"$$20n=16(n+5)$$"), ("M", 1, r"$$4n=80$$"), ("A", 1, r"$$n=20$$")], "25"),
    part("b", r"The team works for 6 days. Then some workers leave, and the job is finished 6 days later than planned. How many workers leave?", 3, "2.5", num("6"),
         [r"The job is \(20\times20=400\) worker-days. Find what is left after 6 days.",
          r"The job now takes 26 days, so the rest is done in 20 days."],
         [("M", 1, r"Left after 6 days: \(400-120=280\) worker-days."), ("M", 1, r"\(280\div20=14\) workers finish it."),
          ("A", 1, r"$$20-14=6$$")], "14"),
], check=[w, left]))

rate = F(85, 10)
h = solve(lambda h: h * (h + 3) == F(340) / rate, range(1, 50))
add(MA, spec("mock", 4, "2.5", "Painting two walls", r"The cost of painting a wall is directly proportional to its area. A wall 4 m long and 2.5 m high costs \$85 to paint.", [
    part("a", r"Find the cost of painting 1 m², in dollars.", 1, "2.5", num("8.5", u="$"),
         [r"Find the area of the wall.",
          r"Divide the cost by the area."],
         [("B", 1, r"$$85\div10=8.5$$")], "21.25"),
    part("b", r"A second wall is 3 m longer than it is high, and it costs \$340 to paint. Find its height, in m.", 4, "2.5", num("5", u="m"),
         [r"Find the area of the second wall from its cost.",
          r"Let the height be \(h\) m. Solve \(h(h+3)=40\) by factorising."],
         [("M", 1, r"Area: \(340\div8.5=40\) m²."), ("M", 1, r"$$h^2+3h-40=0$$"), ("M", 1, r"$$(h+8)(h-5)=0$$"),
          ("A", 1, r"\(h>0\), so \(h=5\).")], "8"),
], check=[rate, h]))

kr = F(20 * 12, 3)  # worker-days per km
wk = kr * 5 / 25
more = solve(lambda m: kr * 5 - wk * 10 == (wk + m) * (25 - 5 - 10), range(0, 100))
add(MA, spec("mock", 4, "2.5", "Building a road", r"The number of days needed to build a road is directly proportional to its length and inversely proportional to the number of workers. 12 workers build 3 km of road in 20 days. All the workers work at the same rate.", [
    part("a", r"How many workers are needed to build 5 km of road in 25 days?", 3, "2.5", num("16"),
         [r"Find the number of worker-days needed for 1 km.",
          r"5 km needs 5 times as many worker-days. Share them over 25 days."],
         [("M", 1, r"1 km needs \(\frac{12\times20}{3}=80\) worker-days."), ("M", 1, r"5 km needs 400 worker-days."),
          ("A", 1, r"$$400\div25=16$$")], "20"),
    part("b", r"The workers in part (a) start the 5 km road. After 10 days, more workers join so that the road is finished 5 days earlier than planned. How many workers join?", 3, "2.5", num("8"),
         [r"Find the worker-days left after the first 10 days.",
          r"The road is now finished in 20 days, so 10 days remain."],
         [("M", 1, r"Left: \(400-16\times10=240\) worker-days."), ("M", 1, r"\(240\div10=24\) workers are needed."),
          ("A", 1, r"$$24-16=8$$")], "4"),
], check=[wk, more]))

nn = solve(lambda n: F(n + 10_000, n) == F(5, 4), range(1000, 200_001, 1000))
road = solve(lambda c: F(c, nn) - F(c, nn + 10_000) == F(3, 2), range(0, 2_000_001, 1000))
add(MA, spec("mock", 5, "2.4", "One map, two prints", r"A town map is printed at two scales, \(1:n\) and \(1:(n+10\,000)\). A park has an area of 25 cm² on the first print and 16 cm² on the second print.", [
    part("a", r"Find \(n\).", 3, "2.4", num("40000", r"40\,000"),
         [r"The ratio of the areas is \(25:16\), so find the ratio of the lengths.",
          r"Lengths on the first print are \(\frac{5}{4}\) of those on the second, so \(\frac{n+10\,000}{n}=\frac{5}{4}\)."],
         [("M", 1, r"Length ratio \(=\sqrt{25}:\sqrt{16}=5:4\)."), ("M", 1, r"$$4(n+10\,000)=5n$$"), ("A", 1, r"$$n=40\,000$$")], "10000"),
    part("b", r"Find the actual area of the park, in km².", 2, "2.4", num("4", u="km²"),
         [r"On the first print, 1 cm stands for \(40\,000\) cm \(=0.4\) km.",
          r"So 1 cm² stands for \(0.4^2\) km²."],
         [("M", 1, r"1 cm² stands for \(0.16\) km²."), ("A", 1, r"$$25\times0.16=4$$")], "10"),
    part("c", r"A straight road is \(1.5\) cm shorter on the second print than on the first. Find the actual length of the road, in km.", 3, "2.4", num("3", u="km"),
         [r"Let the actual length be \(L\) cm. Write its length on each print in terms of \(L\).",
          r"Solve \(\frac{L}{40\,000}-\frac{L}{50\,000}=1.5\)."],
         [("M", 1, r"$$\frac{L}{40\,000}-\frac{L}{50\,000}=1.5$$"), ("M", 1, r"$$\frac{L}{200\,000}=1.5,\quad L=300\,000$$"),
          ("A", 1, r"\(300\,000\) cm is 3 km.")], "0.3"),
], check=[nn, 25 * F(nn, KM) ** 2, F(road, KM)]))

# ============================================================ mock-only: batch b003
ratio_len = solve(lambda r: r * r == F(128, 50), [F(i, 10) for i in range(10, 40)])
add(MB, spec("mock", 4, "2.4", "A photocopied map", r"A map with scale \(1:40\,000\) is enlarged on a photocopier. A lake has an area of 5 cm² on the original map and \(12.8\) cm² on the copy.", [
    part("a", r"The scale of the copy is \(1:n\). Find \(n\).", 3, "2.4", num("25000", r"25\,000"),
         [r"Areas are multiplied by \(12.8\div5=2.56\). Find the length factor.",
          r"Lengths are multiplied by \(\sqrt{2.56}=1.6\), so 1 cm on the copy stands for less ground."],
         [("M", 1, r"Area factor \(2.56\), so length factor \(1.6\)."), ("M", 1, r"$$n=\frac{40\,000}{1.6}$$"), ("A", 1, r"$$n=25\,000$$")], "64000"),
    part("b", r"A forest has an actual area of 2 km². Find its area on the copy, in cm².", 2, "2.4", num("32", u="cm²"),
         [r"On the copy, 1 cm stands for \(0.25\) km.",
          r"So 1 cm² stands for \(0.0625\) km²."],
         [("M", 1, r"1 cm² stands for \(0.25^2=0.0625\) km²."), ("A", 1, r"$$2\div0.0625=32$$")], "8"),
], check=[40_000 / ratio_len, 2 / F(40_000 / ratio_len, KM) ** 2]))

n10 = solve(lambda n: 8 * F(n, KM) ** 2 == F(72, 100), range(1000, 200_001, 1000))
wd = solve(lambda w: 2 * w * w == 8, range(1, 10))
add(MB, spec("mock", 4, "2.4", "A nature reserve", r"On a map with scale \(1:n\), a rectangular nature reserve has an area of 8 cm². Its length on the map is twice its width. The actual area of the reserve is \(0.72\) km².", [
    part("a", r"Find \(n\).", 3, "2.4", num("30000", r"30\,000"),
         [r"Find the actual area that 1 cm² on the map stands for.",
          r"1 cm² stands for \(0.09\) km², so 1 cm stands for \(0.3\) km."],
         [("M", 1, r"1 cm² stands for \(0.72\div8=0.09\) km²."), ("M", 1, r"1 cm stands for \(0.3\) km \(=30\,000\) cm."),
          ("A", 1, r"$$n=30\,000$$")], "90000"),
    part("b", r"Find the actual perimeter of the reserve, in km.", 3, "2.4", num("3.6", u="km"),
         [r"Let the width on the map be \(w\) cm, so \(2w\times w=8\).",
          r"Find the perimeter on the map, then use the scale."],
         [("M", 1, r"\(2w^2=8\), so \(w=2\) and the length is 4 cm."), ("M", 1, r"Perimeter on the map: \(2(4+2)=12\) cm."),
          ("A", 1, r"$$12\times0.3=3.6$$")], "1.8"),
], check=[n10, 6 * wd * F(n10, KM)]))

a11 = solve(lambda a: a * (18 - a) == (a + 3) * (18 - a - 4), range(1, 18))
b11 = 18 - a11
add(MB, spec("mock", 4, "2.5", "A table of values", r"\(x\) and \(y\) are inversely proportional. When \(x=a\), \(y=b\). When \(x=a+3\), \(y=b-4\). Also \(a+b=18\).", [
    part("a", r"Find \(a\).", 4, "2.5", num("6"),
         [r"\(xy\) is constant, so \(ab=(a+3)(b-4)\). Expand and simplify.",
          r"You should get \(3b-4a=12\). Substitute \(b=18-a\)."],
         [("M", 1, r"$$ab=(a+3)(b-4)$$"), ("M", 1, r"$$3b-4a=12$$"), ("M", 1, r"$$3(18-a)-4a=12,\quad 7a=42$$"),
          ("A", 1, r"$$a=6$$")], "12"),
    part("b", r"Find \(y\) when \(x=a+12\).", 2, "2.5", num("4"),
         [r"Find \(b\), then the constant \(k=ab\).",
          r"\(a+12=18\)."],
         [("M", 1, r"\(b=12\), so \(k=6\times12=72\)."), ("A", 1, r"$$y=\frac{72}{18}=4$$")], "8"),
], check=[a11, F(a11 * b11, a11 + 12)]))

f = solve(lambda m: F(360, m) - F(360, m + 3) == 20, range(1, 100))
more12 = solve(lambda m: F(360, f + m) <= 25 < F(360, f + m - 1), range(1, 100))
disc = (360 - 9 * 32) * F(100, 360)
add(MB, spec("mock", 5, "2.5", "Sharing a boat", r"A group of friends share the cost of renting a boat for \$360 equally. If 3 more friends had joined, each person would have paid \$20 less.", [
    part("a", r"How many friends are in the group?", 4, "2.5", num("6"),
         [r"Let there be \(n\) friends. Each pays \(\frac{360}{n}\) dollars.",
          r"Solve \(\frac{360}{n}-\frac{360}{n+3}=20\). Multiply through by \(n(n+3)\) and factorise."],
         [("M", 1, r"$$\frac{360}{n}-\frac{360}{n+3}=20$$"), ("M", 1, r"$$1\,080=20n(n+3),\quad n^2+3n-54=0$$"),
          ("M", 1, r"$$(n+9)(n-6)=0$$"), ("A", 1, r"\(n>0\), so \(n=6\).")], "9"),
    part("b", r"What is the smallest number of extra friends who must join the group so that each person pays at most \$25?", 2, "2.5", num("9"),
         [r"With \(m\) people in all, each pays \(\frac{360}{m}\). Solve \(\frac{360}{m}\le25\).",
          r"\(m\) must be a whole number. Subtract the original group."],
         [("M", 1, r"\(m\ge14.4\), so at least 15 people."), ("A", 1, r"$$15-6=9$$")], "8"),
    part("c", r"In the end 9 friends went, and each paid \$32 after the boat company gave a discount on the \$360. Find the discount as a percentage of \$360.", 2, "2.5", num("20", u="%"),
         [r"Find the total that the 9 friends paid.",
          r"Discount = \(360-\) total paid. Write it as a percentage of 360."],
         [("M", 1, r"\(9\times32=288\), so the discount is \$72."), ("A", 1, r"$$\frac{72}{360}\times100=20$$")], "72"),
], check=[f, more12, disc]))

v = solve(lambda v: F(240, v) - F(240, v + 20) == 1, range(1, 300))
xr = solve(lambda x: F(x, v) + F(240 - x, v + 20) == F(7, 2), range(0, 241))
add(MB, spec("mock", 5, "2.5", "A faster train", r"A train makes a 240 km journey at a steady speed. If its speed were 20 km/h faster, the journey would take 1 hour less.", [
    part("a", r"Find the usual speed of the train, in km/h.", 4, "2.5", num("60", u="km/h"),
         [r"For a fixed distance, time is inversely proportional to speed: time \(=\frac{240}{v}\).",
          r"Solve \(\frac{240}{v}-\frac{240}{v+20}=1\). Multiply through by \(v(v+20)\) and factorise."],
         [("M", 1, r"$$\frac{240}{v}-\frac{240}{v+20}=1$$"), ("M", 1, r"$$4\,800=v(v+20),\quad v^2+20v-4\,800=0$$"),
          ("M", 1, r"$$(v+80)(v-60)=0$$"), ("A", 1, r"\(v>0\), so \(v=60\).")], "80"),
    part("b", r"On the return journey, the train travels the first \(x\) km at its usual speed and the rest 20 km/h faster. The return journey takes \(3\frac{1}{2}\) hours. Find \(x\).", 3, "2.5", num("120"),
         [r"The speeds are 60 km/h and 80 km/h. Write the time for each stage.",
          r"Solve \(\frac{x}{60}+\frac{240-x}{80}=3.5\). Multiply through by 240."],
         [("M", 1, r"$$\frac{x}{60}+\frac{240-x}{80}=3.5$$"), ("M", 1, r"$$4x+3(240-x)=840$$"), ("A", 1, r"$$x=120$$")], "90"),
], check=[v, xr]))

a14 = solve(lambda a: F(1, a) + F(1, a + 5) == F(1, 6), range(1, 100))
rest = (1 - 2 * F(1, 6)) / F(1, a14 + 5)
add(MB, spec("mock", 5, "2.5", "Two pipes", r"Pipe \(A\) alone fills a tank in \(a\) hours. Pipe \(B\) alone takes 5 hours longer than pipe \(A\). With both pipes open, the tank fills in 6 hours.", [
    part("a", r"Find \(a\).", 4, "2.5", num("10"),
         [r"In 1 hour, pipe \(A\) fills \(\frac{1}{a}\) of the tank and pipe \(B\) fills \(\frac{1}{a+5}\) of it.",
          r"Solve \(\frac{1}{a}+\frac{1}{a+5}=\frac{1}{6}\). Multiply through by \(6a(a+5)\) and factorise."],
         [("M", 1, r"$$\frac{1}{a}+\frac{1}{a+5}=\frac{1}{6}$$"), ("M", 1, r"$$6(2a+5)=a(a+5),\quad a^2-7a-30=0$$"),
          ("M", 1, r"$$(a-10)(a+3)=0$$"), ("A", 1, r"\(a>0\), so \(a=10\).")], "15"),
    part("b", r"Both pipes are opened for 2 hours, and then pipe \(A\) is turned off. How many more hours does pipe \(B\) take to fill the tank?", 3, "2.5", num("10", u="h"),
         [r"In 2 hours both pipes fill \(\frac{2}{6}=\frac{1}{3}\) of the tank.",
          r"Pipe \(B\) fills \(\frac{1}{15}\) of the tank each hour."],
         [("M", 1, r"\(\frac{2}{3}\) of the tank is left."), ("M", 1, r"Pipe \(B\) fills \(\frac{1}{15}\) per hour."),
          ("A", 1, r"$$\frac{2}{3}\div\frac{1}{15}=10$$")], "4"),
], check=[a14, rest]))

n15 = solve(lambda n: 30 * n - 10 * n == (n + 6) * 16, range(1, 200))
late = F(20 * n15, n15 - 4) + 10 - 30
add15 = solve(lambda m: 20 * n15 == (n15 + m) * 15, range(0, 100))
add(MB, spec("mock", 5, "2.5", "A contractor's plan", r"A contractor planned for a team of \(n\) workers to finish a job in 30 days. After 10 days, 6 more workers joined, and the job was finished 4 days earlier than planned. All the workers work at the same rate.", [
    part("a", r"Find \(n\).", 3, "2.5", num("24"),
         [r"The job is \(30n\) worker-days, and \(10n\) worker-days are done in the first 10 days.",
          r"The rest takes \(30-4-10=16\) days with \(n+6\) workers. Solve \(20n=16(n+6)\)."],
         [("M", 1, r"$$20n=16(n+6)$$"), ("M", 1, r"$$4n=96$$"), ("A", 1, r"$$n=24$$")], "20"),
    part("b", r"Suppose instead that 4 workers had left after the first 10 days. How many days later than planned would the job have finished?", 2, "2.5", num("4", u="days"),
         [r"After 10 days, \(20\times24=480\) worker-days are left.",
          r"20 workers would take \(480\div20\) more days."],
         [("M", 1, r"\(480\div20=24\) more days, 34 days in all."), ("A", 1, r"$$34-30=4$$")], "6"),
    part("c", r"How many workers should have joined after the first 10 days for the job to finish in exactly 25 days?", 2, "2.5", num("8"),
         [r"480 worker-days are left after 10 days, and 15 days remain.",
          r"Find the workers needed, then subtract the 24 already there."],
         [("M", 1, r"\(480\div15=32\) workers are needed."), ("A", 1, r"$$32-24=8$$")], "6"),
], check=[n15, late, add15]))

kp = F(40 * 3, 900)
ta = kp * 1500 / 5
total = kp * 1800
m16 = solve(lambda m: 4 * m + 2 * (100 - m) == total, range(0, 101))
p16 = solve(lambda p: F(total, p) < 25 <= F(total, p - 1), range(2, 100))
add(MB, spec("mock", 5, "2.5", "Printers in an office", r"The time needed for a print job is directly proportional to the number of pages and inversely proportional to the number of printers used. 3 printers print 900 pages in 40 minutes. All the printers work at the same rate.", [
    part("a", r"How many minutes do 5 printers take to print \(1\,500\) pages?", 2, "2.5", num("40", u="min"),
         [r"Find the printer-minutes needed for one page: \(\frac{3\times40}{900}\).",
          r"Multiply by \(1\,500\) pages and share among 5 printers."],
         [("M", 1, r"One page needs \(\frac{120}{900}=\frac{2}{15}\) printer-minutes."), ("A", 1, r"$$\frac{2}{15}\times1\,500\div5=40$$")], "24"),
    part("b", r"A job of \(1\,800\) pages starts on 4 printers. After some time 2 of the printers break down, and the other 2 finish the job. The whole job takes 100 minutes. After how many minutes did the printers break down?", 4, "2.5", num("20", u="min"),
         [r"The job needs \(\frac{2}{15}\times1\,800=240\) printer-minutes.",
          r"Let the breakdown be after \(m\) minutes. Solve \(4m+2(100-m)=240\)."],
         [("M", 1, r"The job needs 240 printer-minutes."), ("M", 1, r"$$4m+2(100-m)=240$$"), ("M", 1, r"$$2m=40$$"),
          ("A", 1, r"$$m=20$$")], "40"),
    part("c", r"What is the smallest number of printers that can print the \(1\,800\) pages in less than 25 minutes?", 2, "2.5", num("10"),
         [r"With \(p\) printers the job takes \(\frac{240}{p}\) minutes.",
          r"Solve \(\frac{240}{p}<25\). \(p\) is a whole number."],
         [("M", 1, r"\(p>9.6\)"), ("A", 1, r"$$p=10$$")], "9"),
], check=[ta, m16, p16]))


if __name__ == "__main__":
    sys.exit(run(LEVEL, TOPIC, SPECS, "--verify" in sys.argv))
