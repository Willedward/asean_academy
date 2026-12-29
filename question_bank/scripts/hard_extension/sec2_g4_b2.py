# ruff: noqa: F403, F405
"""Sec 2 G4 Pythagoras' theorem and trigonometry: second hard extension (19 December 2026).

12 difficulty-4 and 8 difficulty-5 questions on the scale benchmarked against s2-l4-518. Four
single-part questions end the lesson practice pools (challenge-b002); 16 are mock-only
(mock-b002 and mock-b003). No calculator: every ratio is given exactly or comes from whole sides.

    python sec2_g4_b2.py            # plan (first run only), write, pools, packets, verify
    python sec2_g4_b2.py --verify   # verify only
"""
from __future__ import annotations

import sys

from batch2 import run, solve
from h import *

LEVEL, TOPIC = "secondary_2", "g4"
SPECS = []
CH, MA, MB = "challenge-b002", "mock-b002", "mock-b003"
INT = range(-200, 201)
TENTHS = [F(i, 10) for i in range(0, 2001)]


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


def root(sq, values=TENTHS):
    """The rational square root of ``sq``."""
    return solve(lambda x: x * x == sq, values)


# ============================================================ practice (challenge, one part each)
top1 = root(F(65, 10) ** 2 - F(25, 10) ** 2)
top2 = root(F(65, 10) ** 2 - F(39, 10) ** 2, [F(i, 100) for i in range(0, 2001)])
add(CH, spec("challenge", 4, "4.1", "A slipping ladder", "", single(
    r"A ladder 6.5 m long leans against a vertical wall, with its foot on level ground 2.5 m from the wall. The foot of the ladder slides a further 1.4 m away from the wall. How far does the top of the ladder slide down the wall, in m?",
    5, "4.1", num(str(top1 - top2), u="m"),
    [r"Use Pythagoras' theorem to find the height of the top of the ladder before and after it slides.",
     r"After sliding, the foot is \(2.5+1.4=3.9\) m from the wall."],
    [("M", 1, r"Before: \(\sqrt{6.5^2-2.5^2}=\sqrt{36}=6\) m."), ("M", 1, r"After: the foot is 3.9 m from the wall."),
     ("M", 1, r"$$\sqrt{6.5^2-3.9^2}=\sqrt{42.25-15.21}=\sqrt{27.04}$$"), ("M", 1, r"$$=5.2\text{ m}$$"),
     ("A", 1, r"$$6-5.2=0.8$$")], "1.4"),
    check=[top1 - top2]))

x2 = solve(lambda x: x > 0 and x * x + (x + 7) ** 2 == (x + 8) ** 2, INT)
add(CH, spec("challenge", 4, "4.2", "Which sides make a right angle?", "", single(
    r"A triangle has sides \(x\) cm, \((x+7)\) cm and \((x+8)\) cm. It is a right-angled triangle. Find \(x\).",
    4, "4.2", num(str(x2)),
    [r"The longest side, \(x+8\), must be the hypotenuse.",
     r"Solve \(x^2+(x+7)^2=(x+8)^2\). It simplifies to \(x^2-2x-15=0\)."],
    [("M", 1, r"$$x^2+(x+7)^2=(x+8)^2$$"), ("M", 1, r"$$x^2+14x+49+x^2=x^2+16x+64,\quad x^2-2x-15=0$$"),
     ("M", 1, r"$$(x-5)(x+3)=0$$"), ("A", 1, r"\(x>0\), so \(x=5\).")], "3"),
    check=[x2]))

k3 = root(F(20 * 20, 3 * 3 + 4 * 4), range(1, 50))
add(CH, spec("challenge", 4, "4.3", "A perimeter from a tangent", "", single(
    r"Triangle \(ABC\) has a right angle at \(B\). \(\tan A=\frac{3}{4}\) and \(AC=20\) cm. Find the perimeter of triangle \(ABC\), in cm.",
    4, "4.3", num(str(12 * k3), u="cm"),
    [r"\(\tan A=\frac{BC}{AB}=\frac{3}{4}\), so let \(BC=3k\) and \(AB=4k\).",
     r"Use Pythagoras' theorem: \((3k)^2+(4k)^2=20^2\)."],
    [("M", 1, r"$$BC=3k,\quad AB=4k$$"), ("M", 1, r"$$25k^2=400,\quad k=4$$"), ("M", 1, r"\(BC=12\) and \(AB=16\)."),
     ("A", 1, r"$$12+16+20=48$$")], "36"),
    check=[12 * k3]))

e4 = solve(lambda e: e * e == (8 - e) ** 2 + 36, [F(i, 16) for i in range(0, 129)])
crease = root((2 * e4 - 8) ** 2 + 36, [F(i, 4) for i in range(0, 81)])
add(CH, spec("challenge", 5, "4.1", "Folding a rectangle", "", single(
    r"A rectangular sheet of paper \(ABCD\) has \(AB=8\) cm and \(BC=6\) cm. It is folded so that corner \(C\) lands exactly on corner \(A\). Find the length of the crease, in cm.",
    6, "4.1", num(str(crease), u="cm"),
    [r"Every point on the crease is the same distance from \(A\) as from \(C\). Let the crease meet \(AB\) at \(E\), so \(EA=EC\).",
     r"With \(AE=e\), \(EB=8-e\) and \(EC^2=(8-e)^2+6^2\). Solve for \(e\); by symmetry the crease meets \(DC\) at \(F\) with \(CF=e\)."],
    [("M", 1, r"$$e^2=(8-e)^2+36$$"), ("M", 1, r"$$16e=100,\quad e=6.25$$"), ("M", 1, r"\(F\) is on \(DC\) with \(CF=6.25\), so \(DF=1.75\)."),
     ("M", 1, r"Across the paper, \(E\) and \(F\) are \(6.25-1.75=4.5\) cm apart; up the paper, 6 cm."),
     ("M", 1, r"$$EF=\sqrt{4.5^2+6^2}=\sqrt{56.25}$$"), ("A", 1, r"$$7.5$$")], "10"),
    check=[crease]))

# ============================================================ mock-only: batch b002
d1 = root(9 * 9 + 12 * 12, range(0, 100))
add(MA, spec("mock", 4, "4.1", "A ship's route", r"A ship sails 5 km due north, then 9 km due east, then 7 km due north.", [
    part("a", r"Find the straight-line distance from its starting point, in km.", 3, "4.1", num(str(d1), u="km"),
         [r"Add the two northward stages.",
          r"The ship ends 12 km north and 9 km east of its start."],
         [("M", 1, r"North: \(5+7=12\) km; east: 9 km."), ("M", 1, r"$$\sqrt{12^2+9^2}=\sqrt{225}$$"), ("A", 1, r"$$15$$")], "21"),
    part("b", r"The ship then sails straight back to its start at 30 km/h. How many minutes does this take?", 2, "4.1", num(str(F(d1, 30) * 60), u="min"),
         [r"Time = distance \(\div\) speed.",
          r"Change hours to minutes."],
         [("M", 1, r"$$15\div30=0.5\text{ h}$$"), ("A", 1, r"$$30$$")], "42"),
], check=[d1, F(d1, 30) * 60]))

h2 = root(13 * 13 - 5 * 5, range(0, 50))
add(MA, spec("mock", 4, "4.1", "Heights of an isosceles triangle", r"Triangle \(PQR\) has \(PQ=PR=13\) cm and \(QR=10\) cm.", [
    part("a", r"Find the area of the triangle, in cm².", 3, "4.1", num(str(F(1, 2) * 10 * h2), u="cm²"),
         [r"The height from \(P\) meets \(QR\) at its midpoint.",
          r"\(h=\sqrt{13^2-5^2}\)."],
         [("M", 1, r"$$h=\sqrt{169-25}=12$$"), ("M", 1, r"$$\frac{1}{2}\times10\times12$$"), ("A", 1, r"$$60$$")], "65"),
    part("b", r"Find the perpendicular distance from \(Q\) to the line \(PR\). Give your answer as a fraction.", 2, "4.1", frac("120/13", r"\frac{120}{13}"),
         [r"The area is also \(\frac{1}{2}\times PR\times\text{(distance from }Q\text{ to }PR)\).",
          r"\(\frac{1}{2}\times13\times d=60\)."],
         [("M", 1, r"$$\frac{13d}{2}=60$$"), ("A", 1, r"$$d=\frac{120}{13}$$")], "12"),
], check=[F(1, 2) * 10 * h2, F(120, 13)]))

A, B, C = (1, 2), (5, 4), (3, 8)


def d2(p, q):
    return (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2


assert d2(A, B) + d2(B, C) == d2(A, C)
add(MA, spec("mock", 4, "4.2", "A right angle on a grid", r"The points \(A(1,2)\), \(B(5,4)\) and \(C(3,8)\) are joined to make triangle \(ABC\).", [
    part("a", r"Find \(AB^2+BC^2\).", 2, "4.2", num(str(d2(A, B) + d2(B, C))),
         [r"\(AB^2=(5-1)^2+(4-2)^2\).",
          r"Find \(BC^2\) the same way and add."],
         [("M", 1, r"\(AB^2=20\), \(BC^2=20\)."), ("A", 1, r"$$40$$")], "20"),
    part("b", r"\(AC^2=40\), so the triangle has a right angle. Find the area of the triangle.", 3, "4.2", num("10"),
         [r"The right angle is at \(B\), between \(AB\) and \(BC\).",
          r"\(AB=BC=\sqrt{20}\)."],
         [("M", 1, r"The right angle is at \(B\) because \(AB^2+BC^2=AC^2\)."), ("M", 1, r"$$\frac{1}{2}\times\sqrt{20}\times\sqrt{20}$$"),
          ("A", 1, r"$$10$$")], "20"),
], check=[d2(A, B) + d2(B, C), F(1, 2) * d2(A, B)]))

dA = F(30) / F(3, 5)
dB = F(30) / F(3, 2)
add(MA, spec("mock", 4, "4.3", "A boat seen from a cliff", r"A cliff is 30 m high. From the top of the cliff, Hana looks down at a boat. The tangent of the angle of depression of the boat is \(0.6\). The sea is level with the foot of the cliff.", [
    part("a", r"Find the distance of the boat from the foot of the cliff, in m.", 2, "4.3", num(str(dA), u="m"),
         [r"The angle of depression equals the angle of elevation of the cliff top from the boat.",
          r"\(\tan=\frac{30}{d}=0.6\)."],
         [("M", 1, r"$$\frac{30}{d}=0.6$$"), ("A", 1, r"$$d=50$$")], "18"),
    part("b", r"Later the boat has moved straight towards the cliff, and the tangent of the angle of depression is \(1.5\). How far has the boat moved, in m?", 3, "4.3", num(str(dA - dB), u="m"),
         [r"Find the new distance from the foot of the cliff.",
          r"\(\frac{30}{d}=1.5\). Subtract from your answer to part (a)."],
         [("M", 1, r"$$\frac{30}{d}=1.5$$"), ("M", 1, r"$$d=20$$"), ("A", 1, r"$$50-20=30$$")], "45"),
], check=[dA, dA - dB]))

adj = root(26 * 26 - 10 * 10, range(0, 100))
add(MA, spec("mock", 4, "4.3", "From a sine to an area", r"Triangle \(XYZ\) has a right angle at \(Y\). \(\sin X=\frac{5}{13}\) and \(YZ=10\) cm.", [
    part("a", r"Find \(\cos X\). Give your answer as a fraction.", 2, "4.3", frac("12/13", r"\frac{12}{13}"),
         [r"\(\sin X=\frac{\text{opposite}}{\text{hypotenuse}}\). Take sides 5 and 13 and find the third side.",
          r"\(\sqrt{13^2-5^2}=12\)."],
         [("M", 1, r"Adjacent side \(=\sqrt{169-25}=12\) (in the same units)."), ("A", 1, r"$$\cos X=\frac{12}{13}$$")], "5/12"),
    part("b", r"Find the area of triangle \(XYZ\), in cm².", 3, "4.3", num(str(F(1, 2) * 10 * adj), u="cm²"),
         [r"\(YZ\) is opposite \(X\), so \(\frac{10}{XZ}=\frac{5}{13}\).",
          r"Find \(XZ\), then \(XY\)."],
         [("M", 1, r"$$XZ=26$$"), ("M", 1, r"$$XY=\sqrt{26^2-10^2}=24$$"), ("A", 1, r"$$\frac{1}{2}\times24\times10=120$$")], "130"),
], check=[F(12, 13), F(1, 2) * 10 * adj]))

kk = root(F(50 * 50, 16 + 9), range(1, 50))
add(MA, spec("mock", 4, "4.1", "A screen from its diagonal", r"The width and height of a rectangular screen are in the ratio \(4:3\). The diagonal of the screen is 50 inches.", [
    part("a", r"Find the width of the screen, in inches.", 3, "4.1", num(str(4 * kk)),
         [r"Let the width be \(4k\) and the height be \(3k\).",
          r"\((4k)^2+(3k)^2=50^2\)."],
         [("M", 1, r"$$16k^2+9k^2=2\,500$$"), ("M", 1, r"$$k^2=100,\quad k=10$$"), ("A", 1, r"$$40$$")], "30"),
    part("b", r"Find the area of the screen, in square inches.", 2, "4.1", num(str(12 * kk * kk), r"1\,200"),
         [r"The height is \(3k\).",
          r"Multiply width by height."],
         [("M", 1, r"Height \(=30\)."), ("A", 1, r"$$40\times30=1\,200$$")], "2500"),
], check=[4 * kk, 12 * kk * kk]))

n7 = solve(lambda n: 2 * n * n + 2 * n == 60 and n > 0, INT)
add(MA, spec("mock", 4, "4.2", "A family of right-angled triangles", r"For every whole number \(n\ge2\), a triangle with sides \(n^2-1\), \(2n\) and \(n^2+1\) is right-angled.", [
    part("a", r"The shortest side of one of these triangles is 20. Find its longest side.", 2, "4.2", num("101"),
         [r"Try \(2n=20\), so \(n=10\).",
          r"Then the sides are 99, 20 and 101; 20 is indeed the shortest."],
         [("M", 1, r"$$2n=20,\quad n=10$$"), ("A", 1, r"$$10^2+1=101$$")], "99"),
    part("b", r"Another of these triangles has a perimeter of 60. Find \(n\).", 3, "4.2", num(str(n7)),
         [r"The perimeter is \((n^2-1)+2n+(n^2+1)=2n^2+2n\).",
          r"Solve \(2n^2+2n=60\), which is \(n^2+n-30=0\)."],
         [("M", 1, r"$$2n^2+2n=60$$"), ("M", 1, r"$$(n+6)(n-5)=0$$"), ("A", 1, r"$$n=5$$")], "6"),
], check=[10 * 10 + 1, n7]))
assert all((n * n - 1) ** 2 + (2 * n) ** 2 == (n * n + 1) ** 2 for n in range(2, 20))

length8 = F(14, 10) / F(28, 100)
hor8 = root(length8**2 - F(14, 10) ** 2)
add(MA, spec("mock", 4, "4.3", "A wheelchair ramp", r"A straight ramp rises \(1.4\) m. The angle \(\theta\) between the ramp and the level ground has \(\sin\theta=0.28\).", [
    part("a", r"Find the length of the ramp, in m.", 2, "4.3", num(str(length8), u="m"),
         [r"\(\sin\theta=\frac{\text{rise}}{\text{length}}\).",
          r"\(\frac{1.4}{L}=0.28\)."],
         [("M", 1, r"$$L=\frac{1.4}{0.28}$$"), ("A", 1, r"$$L=5$$")], "0.392"),
    part("b", r"Find the horizontal distance covered by the ramp, in m.", 2, "4.1", num(str(hor8), u="m"),
         [r"Use Pythagoras' theorem with the length and the rise.",
          r"\(\sqrt{5^2-1.4^2}=\sqrt{23.04}\)."],
         [("M", 1, r"$$\sqrt{25-1.96}=\sqrt{23.04}$$"), ("A", 1, r"$$4.8$$")], "3.6"),
    part("c", r"Find \(\tan\theta\) as a fraction in its simplest form.", 1, "4.3", frac("7/24", r"\frac{7}{24}"),
         [r"\(\tan\theta=\frac{\text{rise}}{\text{horizontal distance}}\).",
          r"\(\frac{1.4}{4.8}\)."],
         [("B", 1, r"$$\frac{1.4}{4.8}=\frac{14}{48}=\frac{7}{24}$$")], "7/25"),
], check=[length8, hor8, F(14, 48)]))

# ============================================================ mock-only: batch b003
kite_h = 50 * F(4, 5)
kite_x = 50 * F(3, 5)
new_x = root(50 * 50 - (kite_h - 10) ** 2, range(0, 60))
add(MB, spec("mock", 4, "4.1", "A kite in the wind", r"A kite is flown on a straight string 50 m long, held at ground level. The string makes an angle \(\theta\) with the level ground, where \(\tan\theta=\frac{4}{3}\).", [
    part("a", r"Find the height of the kite, in m.", 2, "4.3", num(str(kite_h), u="m"),
         [r"With \(\tan\theta=\frac{4}{3}\), the sides are in the ratio \(3:4:5\).",
          r"The string is the hypotenuse, so height \(=\frac{4}{5}\times50\)."],
         [("M", 1, r"Height : string \(=4:5\)."), ("A", 1, r"$$\frac{4}{5}\times50=40$$")], "37.5"),
    part("b", r"The string stays 50 m long, but the kite drops 10 m. How much further, horizontally, is the kite from the person now, in m?", 3, "4.1", num(str(new_x - kite_x), u="m"),
         [r"At first the horizontal distance is \(\frac{3}{5}\times50=30\) m.",
          r"Now the height is 30 m. Use Pythagoras' theorem for the new horizontal distance."],
         [("M", 1, r"At first: 30 m."), ("M", 1, r"Now: \(\sqrt{50^2-30^2}=40\) m."), ("A", 1, r"$$40-30=10$$")], "40"),
], check=[kite_h, new_x - kite_x]))

w1 = solve(lambda w: w > 0 and w * w + (w + 14) ** 2 == 26 * 26, INT)
add(MB, spec("mock", 5, "4.1", "Cutting across a field", r"Ali walks along two sides of a rectangular field, from one corner to the opposite corner. Ben walks straight along the diagonal.", [
    part("a", r"The field is 80 m by 60 m. How much shorter is Ben's walk, in m?", 2, "4.1", num(str(140 - root(80 * 80 + 60 * 60, range(0, 200))), u="m"),
         [r"Find the length of the diagonal.",
          r"Compare it with \(80+60\)."],
         [("M", 1, r"$$\sqrt{80^2+60^2}=100$$"), ("A", 1, r"$$140-100=40$$")], "20"),
    part("b", r"Ben walks at \(1.5\) m/s. Ali wants to arrive at the same time as Ben. Find the speed at which Ali must walk, in m/s.", 2, "4.1", num(str(F(140, F(100) / F(3, 2))), u="m/s"),
         [r"Find Ben's time for 100 m.",
          r"Ali covers 140 m in the same time."],
         [("M", 1, r"Ben's time: \(100\div1.5=\frac{200}{3}\) s."), ("A", 1, r"$$140\div\frac{200}{3}=2.1$$")], "1.5"),
    part("c", r"A second field is 14 m longer than it is wide, and its diagonal is 26 m. How much shorter is the diagonal than the walk along two sides, in m?", 3, "4.1", num(str(2 * w1 + 14 - 26), u="m"),
         [r"Let the width be \(w\) m. Solve \(w^2+(w+14)^2=26^2\).",
          r"It simplifies to \(w^2+14w-240=0\)."],
         [("M", 1, r"$$2w^2+28w+196=676,\quad w^2+14w-240=0$$"), ("M", 1, r"\((w+24)(w-10)=0\), so the field is 10 m by 24 m."),
          ("A", 1, r"$$34-26=8$$")], "10"),
], check=[40, F(140, F(100) / F(3, 2)), 2 * w1 + 14 - 26]))

pd2 = 3 * 3 + 5 * 5 - 4 * 4
qd2 = 6 * 6 + 9 * 9 - 7 * 7
# check the identity PA^2 + PC^2 = PB^2 + PD^2 for a few points in a rectangle
for (px, py) in [(1, 2), (F(3, 2), 5), (4, 1)]:
    w_, h_ = 6, 7
    pa, pb, pc, pdd = px**2 + py**2, (w_ - px) ** 2 + py**2, (w_ - px) ** 2 + (h_ - py) ** 2, px**2 + (h_ - py) ** 2
    assert pa + pc == pb + pdd
add(MB, spec("mock", 5, "4.1", "A point inside a rectangle", r"\(ABCD\) is a rectangle, with the corners in order. A point \(P\) inside it has \(PA=3\) cm, \(PB=4\) cm and \(PC=5\) cm.", [
    part("a", r"Find \(PD^2\).", 4, "4.1", num(str(pd2)),
         [r"Draw lines through \(P\) parallel to the sides. Let \(P\) be \(a\) and \(b\) from the sides through \(A\), and \(c\) and \(d\) from the other two sides.",
          r"Then \(PA^2=a^2+b^2\), \(PC^2=c^2+d^2\), \(PB^2=c^2+b^2\) and \(PD^2=a^2+d^2\). Compare \(PA^2+PC^2\) with \(PB^2+PD^2\)."],
         [("M", 1, r"Each distance is the hypotenuse of a right-angled triangle with sides along the parallel lines."),
          ("M", 1, r"$$PA^2+PC^2=a^2+b^2+c^2+d^2=PB^2+PD^2$$"), ("M", 1, r"$$9+25=16+PD^2$$"), ("A", 1, r"$$PD^2=18$$")], "16"),
    part("b", r"Find \(PD\). Give your answer in the form \(a\sqrt{b}\).", 1, "4.1", surd("3\\sqrt{2}", "3\\sqrt{2}"),
         [r"\(PD=\sqrt{18}\).",
          r"\(18=9\times2\)."],
         [("B", 1, r"$$\sqrt{18}=3\sqrt{2}$$")], "2\\sqrt{3}"),
    part("c", r"A point \(Q\) inside another rectangle \(EFGH\), with the corners in order, has \(QE=6\), \(QF=7\) and \(QG=9\). Find \(QH^2\).", 2, "4.1", num(str(qd2)),
         [r"The same result holds: \(QE^2+QG^2=QF^2+QH^2\).",
          r"\(36+81=49+QH^2\)."],
         [("M", 1, r"$$36+81=49+QH^2$$"), ("A", 1, r"$$QH^2=68$$")], "166"),
], check=[pd2, "3\\sqrt{2}", qd2]))

hT = solve(lambda h: F(3, 4) * (2 * h - 20) == h, INT)
add(MB, spec("mock", 5, "4.3", "Measuring a tower", r"\(A\), \(B\) and the foot of a tower lie in a straight line on level ground, with \(B\) 20 m nearer the tower than \(A\). The tangent of the angle of elevation of the top of the tower is \(\frac{1}{2}\) from \(A\) and \(\frac{3}{4}\) from \(B\).", [
    part("a", r"Find the height of the tower, in m.", 4, "4.3", num(str(hT), u="m"),
         [r"Let the height be \(h\) m and the distance from \(A\) to the foot be \(d\) m. Then \(\frac{h}{d}=\frac{1}{2}\) and \(\frac{h}{d-20}=\frac{3}{4}\).",
          r"Substitute \(d=2h\) into the second equation."],
         [("M", 1, r"$$d=2h$$"), ("M", 1, r"$$4h=3(d-20)$$"), ("M", 1, r"$$4h=6h-60$$"), ("A", 1, r"$$h=30$$")], "20"),
    part("b", r"Find the distance from \(A\) to the foot of the tower, in m.", 1, "4.3", num(str(2 * hT), u="m"),
         [r"\(d=2h\).",
          r"Use your answer to part (a)."],
         [("B", 1, r"$$d=60$$")], "40"),
    part("c", r"Point \(C\) is between \(B\) and the tower, on the same line, and the tangent of the angle of elevation from \(C\) is \(\frac{3}{2}\). Find the distance \(BC\), in m.", 2, "4.3", num(str(2 * hT - 20 - hT / F(3, 2)), u="m"),
         [r"\(C\) is \(\frac{30}{1.5}\) m from the foot of the tower.",
          r"\(B\) is 40 m from the foot."],
         [("M", 1, r"\(C\) is 20 m from the foot."), ("A", 1, r"$$40-20=20$$")], "40"),
], check=[hT, 2 * hT, 2 * hT - 20 - hT / F(3, 2)]))

e5 = solve(lambda e: (12 - e) ** 2 == 36 + e * e, [F(i, 2) for i in range(0, 25)])
add(MB, spec("mock", 5, "4.1", "Folding a corner to a midpoint", r"A square sheet of paper \(ABCD\) has sides of 12 cm, with corners in order. \(M\) is the midpoint of \(CD\). The sheet is folded so that \(A\) lands on \(M\). The crease meets \(AD\) at \(E\).", [
    part("a", r"Find the length of \(DE\), in cm.", 4, "4.1", num(str(e5), u="cm"),
         [r"After folding, \(EA\) lies on top of \(EM\), so \(EA=EM\). Let \(DE=e\), so \(EA=12-e\).",
          r"Triangle \(EDM\) has a right angle at \(D\), with \(DM=6\): \((12-e)^2=e^2+6^2\)."],
         [("M", 1, r"$$EA=EM,\quad EA=12-e$$"), ("M", 1, r"$$(12-e)^2=e^2+36$$"), ("M", 1, r"$$144-24e=36$$"), ("A", 1, r"$$e=4.5$$")], "6"),
    part("b", r"Find the length of \(EM\), in cm.", 1, "4.1", num(str(12 - e5), u="cm"),
         [r"\(EM=EA\).",
          r"\(EA=12-e\)."],
         [("B", 1, r"$$12-4.5=7.5$$")], "4.5"),
    part("c", r"Find the perimeter of triangle \(EDM\), in cm.", 1, "4.1", num(str(e5 + 6 + 12 - e5), u="cm"),
         [r"Add \(DE\), \(DM\) and \(EM\).",
          r"\(DE+EM=12\)."],
         [("B", 1, r"$$4.5+6+7.5=18$$")], "13.5"),
    part("d", r"Find \(\tan\angle DEM\). Give your answer as a fraction in its simplest form.", 1, "4.3", frac("4/3", r"\frac{4}{3}"),
         [r"In triangle \(EDM\), \(DM\) is opposite the angle at \(E\).",
          r"\(\tan\angle DEM=\frac{DM}{DE}\)."],
         [("B", 1, r"$$\frac{6}{4.5}=\frac{4}{3}$$")], "3/4"),
], check=[e5, 12 - e5, 18, 6 / e5]))

hI = root(10 * 10 - 6 * 6, range(0, 20))
add(MB, spec("mock", 5, "4.3", "Ratios in an isosceles triangle", r"Triangle \(ABC\) has \(AB=AC=10\) cm and \(BC=12\) cm. \(N\) is the foot of the perpendicular from \(C\) to \(AB\).", [
    part("a", r"Find the height of the triangle from \(A\) to \(BC\), in cm.", 2, "4.1", num(str(hI), u="cm"),
         [r"The height from \(A\) meets \(BC\) at its midpoint.",
          r"\(\sqrt{10^2-6^2}\)."],
         [("M", 1, r"$$\sqrt{100-36}$$"), ("A", 1, r"$$8$$")], "6"),
    part("b", r"Find \(\sin B\). Give your answer as a fraction in its simplest form.", 1, "4.3", frac("4/5", r"\frac{4}{5}"),
         [r"Use the right-angled triangle formed by \(A\), \(B\) and the midpoint of \(BC\).",
          r"\(\sin B=\frac{8}{10}\)."],
         [("B", 1, r"$$\frac{8}{10}=\frac{4}{5}$$")], "3/5"),
    part("c", r"Find the length of \(CN\), in cm.", 2, "4.3", num(str(12 * F(4, 5)), u="cm"),
         [r"Triangle \(BNC\) has a right angle at \(N\) and hypotenuse \(BC=12\).",
          r"\(CN=BC\sin B\)."],
         [("M", 1, r"$$CN=12\times\frac{4}{5}$$"), ("A", 1, r"$$9.6$$")], "8"),
    part("d", r"Find the length of \(BN\), in cm.", 2, "4.3", num(str(12 * F(3, 5)), u="cm"),
         [r"\(\cos B=\frac{6}{10}\).",
          r"\(BN=BC\cos B\)."],
         [("M", 1, r"$$BN=12\times\frac{3}{5}$$"), ("A", 1, r"$$7.2$$")], "6"),
], check=[hI, F(4, 5), 12 * F(4, 5), 12 * F(3, 5)]))
assert F(96, 10) ** 2 + F(72, 10) ** 2 == 144

c6 = solve(lambda c: (30 - c) ** 2 == c * c + 120, range(1, 30))
legs = sorted(x for x in range(1, 30) if x * (17 - x) == 60)
add(MB, spec("mock", 5, "4.1", "Equal perimeter and area", r"A right-angled triangle has a perimeter of 30 cm and an area of 30 cm². Its shorter sides are \(a\) cm and \(b\) cm, and its hypotenuse is \(c\) cm.", [
    part("a", r"Find \(c\).", 4, "4.1", num(str(c6), u="cm"),
         [r"The area gives \(ab=60\), and Pythagoras' theorem gives \(a^2+b^2=c^2\).",
          r"\((a+b)^2=a^2+b^2+2ab=c^2+120\), and \(a+b=30-c\)."],
         [("M", 1, r"$$ab=60,\quad a+b=30-c$$"), ("M", 1, r"$$(30-c)^2=c^2+120$$"), ("M", 1, r"$$900-60c=120$$"), ("A", 1, r"$$c=13$$")], "12"),
    part("b", r"Find the length of the shortest side, in cm.", 3, "4.1", num(str(legs[0]), u="cm"),
         [r"\(a+b=17\) and \(ab=60\).",
          r"Find two numbers with sum 17 and product 60."],
         [("M", 1, r"$$a+b=17,\quad ab=60$$"), ("M", 1, r"\(a\) and \(b\) solve \(x^2-17x+60=0\), so they are 5 and 12."), ("A", 1, r"$$5$$")], "12"),
], check=[c6, legs[0]]))

ladder_top = root(25 - 9, range(0, 10))
new_foot = root(25 - (ladder_top - 1) ** 2, range(0, 10))
set_h = 5 * F(96, 100)
set_f = root(25 - set_h**2)
add(MB, spec("mock", 5, "4.3", "Moving a ladder", r"A ladder 5 m long leans against a vertical wall on level ground. The angle \(\theta\) between the ladder and the ground has \(\cos\theta=\frac{3}{5}\).", [
    part("a", r"Find how high up the wall the ladder reaches, in m.", 2, "4.3", num(str(ladder_top), u="m"),
         [r"The foot is \(5\cos\theta=3\) m from the wall.",
          r"Use Pythagoras' theorem."],
         [("M", 1, r"Foot: \(5\times\frac{3}{5}=3\) m from the wall."), ("A", 1, r"$$\sqrt{25-9}=4$$")], "3"),
    part("b", r"The top of the ladder slides 1 m down the wall. Find the new distance of the foot from the wall, in m.", 2, "4.1", num(str(new_foot), u="m"),
         [r"The top is now 3 m high.",
          r"\(\sqrt{5^2-3^2}\)."],
         [("M", 1, r"$$\sqrt{25-9}$$"), ("A", 1, r"$$4$$")], "3"),
    part("c", r"Find the new value of \(\tan\theta\). Give your answer as a fraction.", 1, "4.3", frac("3/4", r"\frac{3}{4}"),
         [r"\(\tan\theta=\frac{\text{height}}{\text{distance from wall}}\).",
          r"Use parts (b) and the new height."],
         [("B", 1, r"$$\frac{3}{4}$$")], "4/3"),
    part("d", r"The ladder is moved again so that \(\sin\theta=0.96\). Find the distance of its foot from the wall, in m.", 2, "4.3", num(str(set_f), u="m"),
         [r"The height is \(5\times0.96=4.8\) m.",
          r"Use Pythagoras' theorem: \(\sqrt{25-4.8^2}\)."],
         [("M", 1, r"$$\sqrt{25-23.04}=\sqrt{1.96}$$"), ("A", 1, r"$$1.4$$")], "0.2"),
], check=[ladder_top, new_foot, F(ladder_top - 1, new_foot), set_f]))


if __name__ == "__main__":
    sys.exit(run(LEVEL, TOPIC, SPECS, "--verify" in sys.argv))
