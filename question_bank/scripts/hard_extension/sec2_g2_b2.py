# ruff: noqa: F403, F405
"""Sec 2 G2 Congruence and similarity: second hard extension (19 December 2026).

12 difficulty-4 and 8 difficulty-5 questions on the scale benchmarked against s2-l4-518. Four
single-part questions end lesson practice pools (challenge-b002); 16 are mock-only
(mock-b002 and mock-b003).

    python sec2_g2_b2.py            # plan (first run only), write, pools, packets, verify
    python sec2_g2_b2.py --verify   # verify only
"""
from __future__ import annotations

import sys

from batch2 import run, solve
from h import *

LEVEL, TOPIC = "secondary_2", "g2"
SPECS = []
CH, MA, MB = "challenge-b002", "mock-b002", "mock-b003"
INT = range(-100, 101)
Q = [F(i, 4) for i in range(-400, 401)]


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


# ============================================================ practice (challenge, one part each)
x1 = solve(lambda x: 3 * x - 2 == x + 6, INT)
y1 = solve(lambda y: 2 * y + x1 == 3 * y - 1, INT)
add(CH, spec("challenge", 4, "2.1", "Congruent triangles with two unknowns", "", single(
    r"Triangle \(ABC\) is congruent to triangle \(DEF\), with \(A\) matching \(D\), \(B\) matching \(E\) and \(C\) matching \(F\). \(AB=(3x-2)\) cm, \(DE=(x+6)\) cm, \(BC=(2y+x)\) cm and \(EF=(3y-1)\) cm. Find \(y\).",
    4, "2.1", num(str(y1)),
    [r"Corresponding sides of congruent triangles are equal, so \(AB=DE\) and \(BC=EF\).",
     r"Solve \(3x-2=x+6\) first, then use your value of \(x\) in \(2y+x=3y-1\)."],
    [("M", 1, r"$$3x-2=x+6,\quad x=4$$"), ("M", 1, r"$$2y+4=3y-1$$"), ("M", 1, r"$$4+1=3y-2y$$"), ("A", 1, r"$$y=5$$")], "4"),
    check=[y1]))

x2 = solve(lambda x: F(x, 2 * x + 3) == F(4, 10), range(1, 100))
add(CH, spec("challenge", 4, "2.3", "A line parallel to the base", "", single(
    r"In triangle \(ABC\), \(D\) is a point on \(AB\) and \(E\) is a point on \(AC\) such that \(DE\) is parallel to \(BC\). \(AD=x\) cm, \(DB=(x+3)\) cm, \(DE=4\) cm and \(BC=10\) cm. Find the length of \(AB\), in cm.",
    4, "2.3", num(str(2 * x2 + 3), u="cm"),
    [r"Triangles \(ADE\) and \(ABC\) are similar, so \(\frac{AD}{AB}=\frac{DE}{BC}\).",
     r"\(AB=x+(x+3)=2x+3\). Solve \(\frac{x}{2x+3}=\frac{4}{10}\)."],
    [("M", 1, r"$$\frac{x}{2x+3}=\frac{4}{10}$$"), ("M", 1, r"$$10x=8x+12$$"), ("M", 1, r"$$x=6$$"), ("A", 1, r"$$AB=2(6)+3=15$$")], "6"),
    check=[2 * x2 + 3]))

k3 = F(12 - 6, 4 - 2)
oy = solve(lambda o: o + k3 * (3 - o) == 7, Q)
add(CH, spec("challenge", 4, "2.4", "Finding the centre of an enlargement", "", single(
    r"An enlargement maps \(A(2,3)\) to \(A'(6,7)\) and \(B(4,3)\) to \(B'(12,7)\). Find the \(y\)-coordinate of the centre of the enlargement.",
    5, "2.4", num(str(oy)),
    [r"Compare the lengths \(AB\) and \(A'B'\) to find the scale factor.",
     r"Let the centre be \((p,q)\). Then \(A'=\) centre \(+\,k\times(A-\)centre\()\): \(7=q+k(3-q)\)."],
    [("M", 1, r"\(AB=2\) and \(A'B'=6\), so \(k=3\)."), ("M", 1, r"$$7=q+3(3-q)$$"), ("M", 1, r"$$7=9-2q$$"),
     ("M", 1, r"\(q=1\) (and similarly \(p=0\))."), ("A", 1, r"$$1$$")], "0"),
    check=[oy]))

h4 = solve(lambda h: F(h, 4 + 2) == F(3, 2) / 2, Q)
s4 = solve(lambda s: F(h4) / (7 + s) == F(3, 2) / s, [F(i, 2) for i in range(1, 40)])
add(CH, spec("challenge", 5, "2.5", "A longer shadow", "", single(
    r"A lamp is at the top of a vertical post on level ground. Mei, who is 1.5 m tall, stands 4 m from the foot of the post, and her shadow is 2 m long. She then walks 3 m further away from the post, in a straight line. Find the length of her new shadow, in m.",
    6, "2.5", num(str(s4), u="m"),
    [r"The post and its shadow tip form a triangle similar to Mei and her shadow. Use the first position to find the height of the lamp.",
     r"In the new position Mei is 7 m from the post. Let her shadow be \(s\) m and solve \(\frac{h}{7+s}=\frac{1.5}{s}\)."],
    [("M", 1, r"$$\frac{h}{4+2}=\frac{1.5}{2}$$"), ("M", 1, r"$$h=4.5$$"), ("M", 1, r"$$\frac{4.5}{7+s}=\frac{1.5}{s}$$"),
     ("M", 1, r"$$4.5s=10.5+1.5s$$"), ("M", 1, r"$$3s=10.5$$"), ("A", 1, r"$$s=3.5$$")], "2"),
    check=[s4]))

# ============================================================ mock-only: batch b002
x5 = solve(lambda x: 3 * x + 10 == 5 * x - 20, INT)
y5 = solve(lambda y: 2 * y == y + 35, INT)
add(MA, spec("mock", 4, "2.1", "Angles of congruent triangles", r"Triangle \(ABC\) is congruent to triangle \(PQR\), with \(A\) matching \(P\), \(B\) matching \(Q\) and \(C\) matching \(R\). \(\angle BAC=(3x+10)^\circ\), \(\angle QPR=(5x-20)^\circ\), \(\angle ABC=(2y)^\circ\) and \(\angle PQR=(y+35)^\circ\).", [
    part("a", r"Find \(x\).", 2, "2.1", num(str(x5)),
         [r"Corresponding angles of congruent triangles are equal.",
          r"Solve \(3x+10=5x-20\)."],
         [("M", 1, r"$$3x+10=5x-20$$"), ("A", 1, r"$$x=15$$")], "5"),
    part("b", r"Find \(\angle PRQ\), in degrees.", 3, "2.1", num(str(180 - (3 * x5 + 10) - 2 * y5), u="°"),
         [r"Find \(y\) from \(2y=y+35\), then the angles at \(P\) and \(Q\).",
          r"The angles of a triangle add up to \(180^\circ\)."],
         [("M", 1, r"\(y=35\), so \(\angle PQR=70^\circ\)."), ("M", 1, r"\(\angle QPR=55^\circ\)."), ("A", 1, r"$$180-55-70=55$$")], "70"),
], check=[x5, 180 - (3 * x5 + 10) - 2 * y5]))

x6 = solve(lambda x: F(12, 18 - x) == F(18, 12), range(0, 18))
add(MA, spec("mock", 4, "2.2", "Cutting a similar rectangle", r"A rectangular card measures 18 cm by 12 cm. A strip \(x\) cm wide is cut off one of the 12 cm ends, leaving a rectangle 12 cm by \((18-x)\) cm that is similar to the original card.", [
    part("a", r"Find \(x\).", 3, "2.2", num(str(x6)),
         [r"In similar rectangles, long side \(\div\) short side is the same.",
          r"The new rectangle has long side 12 and short side \(18-x\): \(\frac{12}{18-x}=\frac{18}{12}\)."],
         [("M", 1, r"$$\frac{12}{18-x}=\frac{18}{12}$$"), ("M", 1, r"$$18-x=8$$"), ("A", 1, r"$$x=10$$")], "6"),
    part("b", r"Find the area of the rectangle that is left as a fraction of the area of the original card. Give your answer in its simplest form.", 2, "2.2", frac("4/9", r"\frac{4}{9}"),
         [r"The scale factor from the original to the new rectangle is \(\frac{12}{18}\).",
          r"Areas scale by the square of the scale factor."],
         [("M", 1, r"$$\left(\frac{2}{3}\right)^2$$"), ("A", 1, r"$$\frac{4}{9}$$")], "2/3"),
], check=[x6, F(12 * (18 - x6), 18 * 12)]))

small = solve(lambda a: a * F(9, 4) - a == 45, range(1, 200))
add(MA, spec("mock", 4, "2.2", "Areas of similar triangles", r"Two triangles are similar. Their perimeters are 24 cm and 36 cm. The area of the larger triangle is 45 cm² more than the area of the smaller triangle.", [
    part("a", r"Find the area of the smaller triangle, in cm².", 4, "2.2", num(str(small), u="cm²"),
         [r"The ratio of lengths is \(24:36=2:3\), so the ratio of areas is \(4:9\).",
          r"The difference of \(9-4=5\) parts is 45 cm²."],
         [("M", 1, r"Length ratio \(2:3\)."), ("M", 1, r"Area ratio \(4:9\)."), ("M", 1, r"5 parts \(=45\), so 1 part \(=9\)."),
          ("A", 1, r"$$4\times9=36$$")], "81"),
    part("b", r"A third triangle, similar to the other two, has area 16 cm². Find its perimeter, in cm.", 2, "2.2", num("16", u="cm"),
         [r"Compare its area with the area of the smaller triangle from part (a).",
          r"The length ratio is the square root of the area ratio."],
         [("M", 1, r"Length ratio \(\sqrt{\frac{16}{36}}=\frac{2}{3}\)."), ("A", 1, r"$$\frac{2}{3}\times24=16$$")], "10.7"),
], check=[small, 24 * F(2, 3)]))

x7 = solve(lambda x: F(x + 2, 2 * x - 1) == F(6, 9), range(1, 100))
add(MA, spec("mock", 4, "2.3", "Diagonals that cut in a ratio", r"\(ABCD\) is a trapezium with \(AB\) parallel to \(DC\). The diagonals \(AC\) and \(BD\) meet at \(O\). \(AO=(x+2)\) cm, \(OC=(2x-1)\) cm, \(BO=6\) cm, \(OD=9\) cm and \(DC=18\) cm.", [
    part("a", r"Find \(x\).", 3, "2.3", num(str(x7)),
         [r"Triangles \(AOB\) and \(COD\) are similar, so \(\frac{AO}{OC}=\frac{BO}{OD}\).",
          r"Solve \(\frac{x+2}{2x-1}=\frac{6}{9}\)."],
         [("M", 1, r"$$\frac{x+2}{2x-1}=\frac{2}{3}$$"), ("M", 1, r"$$3x+6=4x-2$$"), ("A", 1, r"$$x=8$$")], "4"),
    part("b", r"Find the length of \(AB\), in cm.", 2, "2.3", num("12", u="cm"),
         [r"\(\frac{AB}{DC}\) is the same ratio, \(\frac{BO}{OD}\).",
          r"\(\frac{AB}{18}=\frac{2}{3}\)."],
         [("M", 1, r"$$\frac{AB}{18}=\frac{6}{9}$$"), ("A", 1, r"$$AB=12$$")], "27"),
], check=[x7, 18 * F(6, 9)]))

ad = solve(lambda a: a * a == 4 * 9, range(1, 50))
add(MA, spec("mock", 4, "2.3", "The height to the hypotenuse", r"Triangle \(ABC\) has a right angle at \(A\). \(D\) is the point on \(BC\) such that \(AD\) is perpendicular to \(BC\). \(BD=4\) cm and \(DC=9\) cm.", [
    part("a", r"Find the length of \(AD\), in cm.", 4, "2.3", num(str(ad), u="cm"),
         [r"Triangles \(ABD\) and \(CAD\) are similar: \(\angle BAD=\angle ACD\) because each is \(90^\circ\) minus \(\angle B\).",
          r"So \(\frac{AD}{BD}=\frac{CD}{AD}\)."],
         [("M", 1, r"Triangles \(ABD\) and \(CAD\) are similar."), ("M", 1, r"$$\frac{AD}{4}=\frac{9}{AD}$$"), ("M", 1, r"$$AD^2=36$$"),
          ("A", 1, r"$$AD=6$$")], "6.5"),
    part("b", r"Find the area of triangle \(ABC\), in cm².", 1, "2.3", num(str(F(1, 2) * 13 * ad), u="cm²"),
         [r"Use \(BC\) as the base and \(AD\) as the height.",
          r"\(BC=4+9\)."],
         [("B", 1, r"$$\frac{1}{2}\times13\times6=39$$")], "78"),
], check=[ad, F(1, 2) * 13 * ad]))

ratio1 = F(2, 5)
area_abc = 8 / ratio1**2
efc = area_abc * F(3, 5) ** 2
add(MA, spec("mock", 5, "2.3", "Cutting a triangle into three pieces", r"In triangle \(ABC\), \(D\) is on \(AB\) with \(AD:DB=2:3\), and \(E\) is on \(AC\) with \(DE\) parallel to \(BC\). \(F\) is on \(BC\) with \(EF\) parallel to \(AB\). The area of triangle \(ADE\) is 8 cm².", [
    part("a", r"Find the area of triangle \(ABC\), in cm².", 2, "2.3", num(str(area_abc), u="cm²"),
         [r"Triangles \(ADE\) and \(ABC\) are similar with \(\frac{AD}{AB}=\frac{2}{5}\).",
          r"Areas scale by the square of the length ratio."],
         [("M", 1, r"$$\left(\frac{5}{2}\right)^2=\frac{25}{4}$$"), ("A", 1, r"$$8\times\frac{25}{4}=50$$")], "20"),
    part("b", r"Find the area of the trapezium \(DBCE\), in cm².", 1, "2.3", num(str(area_abc - 8), u="cm²"),
         [r"The trapezium is triangle \(ABC\) without triangle \(ADE\).",
          r"Subtract."],
         [("B", 1, r"$$50-8=42$$")], "50"),
    part("c", r"Find the area of triangle \(EFC\), in cm².", 3, "2.3", num(str(efc), u="cm²"),
         [r"Triangle \(EFC\) is similar to triangle \(ABC\), because \(EF\) is parallel to \(AB\).",
          r"\(\frac{AE}{AC}=\frac{2}{5}\), so \(\frac{EC}{AC}=\frac{3}{5}\)."],
         [("M", 1, r"Triangles \(EFC\) and \(ABC\) are similar."), ("M", 1, r"Length ratio \(\frac{EC}{AC}=\frac{3}{5}\)."),
          ("A", 1, r"$$50\times\frac{9}{25}=18$$")], "30"),
    part("d", r"Find the area of the parallelogram \(DBFE\), in cm².", 2, "2.5", num(str(area_abc - 8 - efc), u="cm²"),
         [r"Triangle \(ABC\) is made of triangle \(ADE\), triangle \(EFC\) and the parallelogram.",
          r"Use your answers to parts (a) and (c)."],
         [("M", 1, r"$$50-8-18$$"), ("A", 1, r"$$24$$")], "42"),
], check=[area_abc, area_abc - 8, efc, area_abc - 8 - efc]))

X = solve(lambda x: x / 3 == 6 - F(2, 3) * x, Q)
hX = X / 3
h2 = solve(lambda h: F(6 * h, 6 + h) == F(12, 5), Q)
add(MA, spec("mock", 5, "2.5", "Crossing wires", r"Two vertical poles stand 9 m apart on level ground. One is 6 m tall and the other is 3 m tall. A straight wire runs from the top of each pole to the foot of the other pole, and the wires cross at \(X\).", [
    part("a", r"Find the height of \(X\) above the ground, in m.", 4, "2.5", num(str(hX), u="m"),
         [r"Let \(X\) be \(h\) m high and \(d\) m from the 6 m pole. Each wire gives a pair of similar triangles.",
          r"From the wire to the foot of the 3 m pole: \(\frac{h}{9-d}=\frac{6}{9}\). From the other wire: \(\frac{h}{d}=\frac{3}{9}\)."],
         [("M", 1, r"$$h=\frac{2}{3}(9-d)$$"), ("M", 1, r"$$h=\frac{1}{3}d$$"), ("M", 1, r"$$\frac{d}{3}=6-\frac{2d}{3},\quad d=6$$"),
          ("A", 1, r"$$h=2$$")], "4.5"),
    part("b", r"How far is \(X\), measured along the ground, from the 6 m pole?", 2, "2.5", num(str(X), u="m"),
         [r"You found \(d\) in part (a).",
          r"Check: \(h=\frac{d}{3}\)."],
         [("M", 1, r"$$\frac{d}{3}=2$$"), ("A", 1, r"$$d=6$$")], "3"),
    part("c", r"The 3 m pole is replaced by a pole of height \(k\) m in the same place, and the wires are fixed in the same way. The wires now cross 2.4 m above the ground. Find \(k\).", 2, "2.5", num(str(h2), u="m"),
         [r"Repeating part (a) with heights 6 and \(k\) gives a crossing height of \(\frac{6k}{6+k}\). (Check: with \(k=3\) it gives 2.)",
          r"Solve \(\frac{6k}{6+k}=2.4\)."],
         [("M", 1, r"$$6k=14.4+2.4k$$"), ("A", 1, r"$$k=4$$")], "3.6"),
], check=[hX, X, h2]))

ox = solve(lambda o: o + 6 * (1 - o) == 2, [F(i, 10) for i in range(-100, 101)])
add(MA, spec("mock", 5, "2.4", "Two enlargements in a row", r"Triangle \(ABC\) has vertices \(A(1,1)\), \(B(3,1)\) and \(C(1,2)\). It is enlarged with centre \((0,0)\) and scale factor 2 to give triangle \(A'B'C'\). Then triangle \(A'B'C'\) is enlarged with centre \(A'\) and scale factor 3 to give triangle \(A''B''C''\).", [
    part("a", r"Find the \(x\)-coordinate of \(B'\).", 1, "2.4", num("6"),
         [r"With centre \((0,0)\) and scale factor 2, each coordinate is doubled.",
          r"\(B\) is \((3,1)\)."],
         [("B", 1, r"\(B'=(6,2)\)")], "5"),
    part("b", r"Find the \(x\)-coordinate of \(B''\).", 2, "2.4", num("14"),
         [r"\(A'=(2,2)\). The vector from \(A'\) to \(B'\) is multiplied by 3.",
          r"From \(A'\) to \(B'\) is 4 units to the right."],
         [("M", 1, r"\(A'\) to \(B''\) is \(3\times4=12\) units to the right."), ("A", 1, r"$$2+12=14$$")], "18"),
    part("c", r"A single enlargement maps triangle \(ABC\) to triangle \(A''B''C''\). Find its scale factor.", 1, "2.4", num("6"),
         [r"Compare \(AB=2\) with \(A''B''\).",
          r"Or multiply the two scale factors."],
         [("B", 1, r"$$2\times3=6$$")], "5"),
    part("d", r"Find the \(x\)-coordinate of the centre of this single enlargement.", 3, "2.4", num(str(ox)),
         [r"\(A''=A'=(2,2)\). Let the centre be \((p,q)\). Then \(A''=\) centre \(+\,6\times(A-\)centre\()\).",
          r"Solve \(2=p+6(1-p)\)."],
         [("M", 1, r"$$2=p+6(1-p)$$"), ("M", 1, r"$$2=6-5p$$"), ("A", 1, r"$$p=0.8$$")], "0"),
], check=[6, 14, 6, ox]))

# ============================================================ mock-only: batch b003
x8 = solve(lambda x: 72 - F(x * x, 2) == 54, range(0, 13))
add(MB, spec("mock", 4, "2.1", "A triangle inside a square", r"\(ABCD\) is a square of side 12 cm. \(E\) is on \(BC\) and \(F\) is on \(CD\) with \(BE=DF=x\) cm. Triangles \(ABE\) and \(ADF\) are congruent. The area of triangle \(AEF\) is 54 cm².", [
    part("a", r"Find \(x\).", 4, "2.1", num(str(x8)),
         [r"Triangle \(AEF\) is the square without triangles \(ABE\), \(ADF\) and \(ECF\). \(CE=CF=12-x\).",
          r"Area \(=144-2\times\frac{1}{2}(12)x-\frac{1}{2}(12-x)^2\). Simplify and set it equal to 54."],
         [("M", 1, r"$$144-12x-\frac{1}{2}(12-x)^2=54$$"), ("M", 1, r"$$144-12x-72+12x-\frac{x^2}{2}=54$$"),
          ("M", 1, r"$$\frac{x^2}{2}=18,\quad x^2=36$$"), ("A", 1, r"$$x=6$$")], "3"),
    part("b", r"Find the area of triangle \(ECF\), in cm².", 1, "2.1", num(str(F(1, 2) * (12 - x8) ** 2), u="cm²"),
         [r"\(CE=CF=12-x\).",
          r"Triangle \(ECF\) has a right angle at \(C\)."],
         [("B", 1, r"$$\frac{1}{2}\times6\times6=18$$")], "36"),
], check=[x8, F(1, 2) * (12 - x8) ** 2]))

k9 = solve(lambda k: k * k == F(225, 100), [F(i, 10) for i in range(10, 30)])
add(MB, spec("mock", 4, "2.4", "Enlarging a photo", r"A rectangular photo measures 15 cm by 10 cm. It is enlarged so that its area increases by 125%.", [
    part("a", r"Find the scale factor of the enlargement.", 3, "2.4", num(str(k9)),
         [r"An increase of 125% means the new area is 225% of the old area.",
          r"The area scale factor is \(k^2\)."],
         [("M", 1, r"Area factor \(=2.25\)."), ("M", 1, r"$$k^2=2.25$$"), ("A", 1, r"$$k=1.5$$")], "1.25"),
    part("b", r"Find the perimeter of the enlarged photo, in cm.", 2, "2.4", num(str(k9 * 50), u="cm"),
         [r"The enlarged photo measures \(22.5\) cm by 15 cm.",
          r"Or multiply the old perimeter by the scale factor."],
         [("M", 1, r"Old perimeter \(=50\) cm."), ("A", 1, r"$$1.5\times50=75$$")], "112.5"),
], check=[k9, k9 * 50]))

cx = (-1, -2)
Cimg = (cx[0] + 2 * (1 - cx[0]), cx[1] + 2 * (4 - cx[1]))
kk = solve(lambda k: 6 * k * k == F(27, 2), [F(i, 2) for i in range(1, 10)])
add(MB, spec("mock", 4, "2.4", "Enlarging from an outside centre", r"Triangle \(ABC\) has vertices \(A(1,1)\), \(B(5,1)\) and \(C(1,4)\). It is enlarged with centre \((-1,-2)\) and scale factor 2 to give triangle \(A'B'C'\).", [
    part("a", r"Find the \(y\)-coordinate of \(C'\).", 2, "2.4", num(str(Cimg[1])),
         [r"From the centre to \(C\) is 2 across and 6 up.",
          r"Double this and add it to the centre."],
         [("M", 1, r"Centre to \(C'\): 4 across and 12 up."), ("A", 1, r"\(C'=(3,10)\), so the \(y\)-coordinate is 10.")], "8"),
    part("b", r"Find the area of triangle \(A'B'C'\).", 2, "2.4", num("24"),
         [r"Triangle \(ABC\) has a right angle at \(A\), with \(AB=4\) and \(AC=3\).",
          r"Areas scale by the square of the scale factor."],
         [("M", 1, r"Area of \(ABC=\frac{1}{2}\times4\times3=6\)."), ("A", 1, r"$$6\times4=24$$")], "12"),
    part("c", r"A different enlargement of triangle \(ABC\), with the same centre, gives a triangle of area 13.5. Find its scale factor.", 2, "2.4", num(str(kk)),
         [r"Area factor \(=13.5\div6\).",
          r"The scale factor is the square root of the area factor."],
         [("M", 1, r"$$\frac{13.5}{6}=2.25$$"), ("A", 1, r"$$k=1.5$$")], "2.25"),
], check=[Cimg[1], 6 * 4, kk]))

ground = F(8, 10) / F(12, 10) * F(75, 10)
wall = F(75, 10) - F(12, 10) / F(8, 10) * 3
add(MB, spec("mock", 4, "2.5", "A shadow on a wall", r"At a certain time, a vertical stick 1.2 m tall casts a shadow 0.8 m long on level ground. At the same time, a vertical pole 7.5 m tall stands 3 m from a vertical wall. Part of the pole's shadow lies on the ground and the rest runs straight up the wall.", [
    part("a", r"How long would the shadow of the pole be if there were no wall, in m?", 2, "2.5", num(str(ground), u="m"),
         [r"The pole and its shadow make a triangle similar to the stick and its shadow.",
          r"\(\frac{\text{shadow}}{7.5}=\frac{0.8}{1.2}\)."],
         [("M", 1, r"$$\frac{s}{7.5}=\frac{0.8}{1.2}$$"), ("A", 1, r"$$s=5$$")], "11.25"),
    part("b", r"Find the height of the shadow on the wall, in m.", 3, "2.5", num(str(wall), u="m"),
         [r"The light rays are parallel. The 3 m of shadow on the ground is cast by the lower part of the pole.",
          r"Find the height of pole that casts 3 m of shadow. The rest of the pole is matched by the shadow on the wall."],
         [("M", 1, r"Each 1 m of ground shadow comes from \(1.2\div0.8=1.5\) m of pole."), ("M", 1, r"3 m of ground shadow comes from \(4.5\) m of pole."),
          ("A", 1, r"$$7.5-4.5=3$$")], "2.5"),
], check=[ground, wall]))

AD = F(9 * 9, 12)
BD = F(10 * 9, 12)
add(MB, spec("mock", 5, "2.3", "Equal angles in a triangle", r"In triangle \(ABC\), \(AB=9\) cm, \(AC=12\) cm and \(BC=10\) cm. \(D\) is the point on \(AC\) such that \(\angle ABD=\angle ACB\).", [
    part("a", r"Find the length of \(AD\), in cm.", 3, "2.3", num(str(AD), u="cm"),
         [r"Triangles \(ABD\) and \(ACB\) share the angle at \(A\), and \(\angle ABD=\angle ACB\), so they are similar.",
          r"Match the sides: \(\frac{AD}{AB}=\frac{AB}{AC}\)."],
         [("M", 1, r"Triangles \(ABD\) and \(ACB\) are similar."), ("M", 1, r"$$\frac{AD}{9}=\frac{9}{12}$$"), ("A", 1, r"$$AD=6.75$$")], "6"),
    part("b", r"Find the length of \(DC\), in cm.", 1, "2.3", num(str(12 - AD), u="cm"),
         [r"\(D\) is on \(AC\).",
          r"\(DC=AC-AD\)."],
         [("B", 1, r"$$12-6.75=5.25$$")], "6.75"),
    part("c", r"Find the length of \(BD\), in cm.", 2, "2.3", num(str(BD), u="cm"),
         [r"\(BD\) in triangle \(ABD\) matches \(CB\) in triangle \(ACB\).",
          r"\(\frac{BD}{CB}=\frac{AB}{AC}\)."],
         [("M", 1, r"$$\frac{BD}{10}=\frac{9}{12}$$"), ("A", 1, r"$$BD=7.5$$")], "13.3"),
    part("d", r"Find the area of triangle \(BDC\) as a fraction of the area of triangle \(ABC\). Give your answer in its simplest form.", 2, "2.5", frac("7/16", r"\frac{7}{16}"),
         [r"The area of triangle \(ABD\) is \(\left(\frac{9}{12}\right)^2\) of the area of triangle \(ACB\).",
          r"Triangle \(BDC\) is the rest of triangle \(ABC\)."],
         [("M", 1, r"$$\left(\frac{3}{4}\right)^2=\frac{9}{16}$$"), ("A", 1, r"$$1-\frac{9}{16}=\frac{7}{16}$$")], "9/16"),
], check=[AD, 12 - AD, BD, 1 - F(9, 12) ** 2]))

y_at4 = 6 - F(3, 4) * 4
best = max(x * (6 - F(3, 4) * x) for x in [F(i, 10) for i in range(0, 81)])
sq = solve(lambda x: x == 6 - F(3, 4) * x, [F(i, 7) for i in range(0, 57)])
add(MB, spec("mock", 5, "2.5", "A rectangle in a triangle", r"Triangle \(OPQ\) has a right angle at \(O\), with \(OP=8\) cm along the ground and \(OQ=6\) cm upright. A rectangle has one corner at \(O\), sides \(x\) cm along \(OP\) and \(y\) cm along \(OQ\), and its opposite corner on \(PQ\).", [
    part("a", r"Find \(y\) when \(x=4\).", 3, "2.3", num(str(y_at4), u="cm"),
         [r"The small triangle above the rectangle is similar to triangle \(OPQ\).",
          r"Its sides are \(x\) across and \(6-y\) up, so \(\frac{6-y}{x}=\frac{6}{8}\)."],
         [("M", 1, r"$$\frac{6-y}{x}=\frac{6}{8}$$"), ("M", 1, r"$$y=6-\frac{3}{4}x$$"), ("A", 1, r"$$y=6-3=3$$")], "2"),
    part("b", r"Find the greatest possible area of the rectangle, in cm².", 3, "2.5", num(str(best), u="cm²"),
         [r"The area is \(x\left(6-\frac{3}{4}x\right)\).",
          r"This quadratic is 0 when \(x=0\) and when \(x=8\); its greatest value is halfway between."],
         [("M", 1, r"$$A=6x-\frac{3}{4}x^2$$"), ("M", 1, r"Greatest at \(x=4\)."), ("A", 1, r"$$4\times3=12$$")], "24"),
    part("c", r"The rectangle is a square. Find the length of its side, in cm. Give your answer as a fraction.", 2, "2.5", frac("24/7", r"\frac{24}{7}"),
         [r"A square has \(x=y\).",
          r"Solve \(x=6-\frac{3}{4}x\)."],
         [("M", 1, r"$$\frac{7}{4}x=6$$"), ("A", 1, r"$$x=\frac{24}{7}$$")], "3"),
], check=[y_at4, best, sq]))

areas = [(a, F(9, 4) * a) for a in range(1, 200) if a + F(9, 4) * a == 117]
assert len(areas) == 1
add(MB, spec("mock", 5, "2.2", "Three similar pentagons", r"Two pentagons are similar. The longest side of the smaller pentagon is 6 cm and the longest side of the larger is 9 cm. The two areas add up to 117 cm².", [
    part("a", r"Find the area of the smaller pentagon, in cm².", 3, "2.2", num(str(areas[0][0]), u="cm²"),
         [r"The length ratio is \(6:9=2:3\), so the area ratio is \(4:9\).",
          r"13 parts make 117 cm²."],
         [("M", 1, r"Area ratio \(4:9\)."), ("M", 1, r"1 part \(=117\div13=9\)."), ("A", 1, r"$$4\times9=36$$")], "81"),
    part("b", r"The perimeter of the larger pentagon is 45 cm. Find the perimeter of the smaller pentagon, in cm.", 2, "2.2", num("30", u="cm"),
         [r"Perimeters scale like lengths.",
          r"Multiply by \(\frac{2}{3}\)."],
         [("M", 1, r"$$45\times\frac{2}{3}$$"), ("A", 1, r"$$30$$")], "20"),
    part("c", r"A third pentagon is similar to the first two, and its area is equal to the difference between their areas. Find the length of its longest side. Give your answer in the form \(a\sqrt{b}\).", 3, "2.2", surd("3\\sqrt{5}", "3\\sqrt{5}"),
         [r"Its area is \(81-36=45\) cm². Compare it with the smaller pentagon.",
          r"The length ratio is \(\sqrt{\frac{45}{36}}\)."],
         [("M", 1, r"Area \(=45\) cm²."), ("M", 1, r"Length ratio \(\sqrt{\frac{45}{36}}=\frac{\sqrt{5}}{2}\)."), ("A", 1, r"$$6\times\frac{\sqrt{5}}{2}=3\sqrt{5}$$")], "7.5"),
], check=[areas[0][0], 30, "3\\sqrt{5}"]))
assert abs(6 * (45 / 36) ** 0.5 - 3 * 5**0.5) < 1e-9

par = 56
add(MB, spec("mock", 5, "2.1", "Extending a side of a parallelogram", r"\(ABCD\) is a parallelogram with \(AB=7\) cm, and its area is 56 cm². \(M\) is the midpoint of \(BC\). The line \(AM\) is extended to meet \(DC\) extended at \(E\).", [
    part("a", r"Find the length of \(CE\), in cm.", 2, "2.1", num("7", u="cm"),
         [r"Triangles \(ABM\) and \(ECM\) are congruent: \(BM=CM\), the angles at \(M\) are vertically opposite, and \(\angle ABM=\angle ECM\) (alternate angles).",
          r"So \(CE\) matches \(AB\)."],
         [("M", 1, r"Triangles \(ABM\) and \(ECM\) are congruent (ASA)."), ("A", 1, r"$$CE=AB=7$$")], "3.5"),
    part("b", r"Find the length of \(DE\), in cm.", 1, "2.1", num("14", u="cm"),
         [r"\(DC=AB\).",
          r"\(DE=DC+CE\)."],
         [("B", 1, r"$$7+7=14$$")], "7"),
    part("c", r"Find the area of triangle \(ADE\), in cm².", 3, "2.5", num(str(par), u="cm²"),
         [r"Triangle \(ADE\) is the parallelogram with triangle \(ABM\) taken away and triangle \(ECM\) added.",
          r"The two congruent triangles have equal areas."],
         [("M", 1, r"Triangle \(ADE\) = \(ABCD-\triangle ABM+\triangle ECM\)."), ("M", 1, r"\(\triangle ABM\) and \(\triangle ECM\) have equal areas."),
          ("A", 1, r"$$56$$")], "28"),
    part("d", r"Find the area of triangle \(ABM\), in cm².", 1, "2.5", num("14", u="cm²"),
         [r"Triangle \(ABC\) is half of the parallelogram.",
          r"\(M\) is the midpoint of \(BC\), so triangle \(ABM\) is half of triangle \(ABC\)."],
         [("B", 1, r"$$\frac{1}{2}\times\frac{1}{2}\times56=14$$")], "28"),
], check=[7, 14, par, F(par, 4)]))


if __name__ == "__main__":
    sys.exit(run(LEVEL, TOPIC, SPECS, "--verify" in sys.argv))
