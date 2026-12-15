"""Sec 2 G2 Congruence and similarity: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_2", "g2"
SPECS = []

# ---------------------------------------------------------------- practice (challenge)
SPECS.append(spec("challenge", 4, "2.5", "Measuring a river", "", single(
    r"\(A\) and \(B\) are on opposite banks of a straight river, with \(AB\) perpendicular to the banks. From \(A\), Siti walks 30 m along her bank to \(C\), then a further 10 m in the same direction to \(D\). She then walks 6 m from \(D\) to \(E\), at right angles to the bank and away from the river, so that \(E\), \(C\) and \(B\) lie on a straight line. Find the width \(AB\) of the river, in m.",
    4, "2.5", num("18", u="m"),
    [r"Triangles \(ABC\) and \(DEC\) both have a right angle, and their angles at \(C\) are vertically opposite.",
     r"So the triangles are similar, and \(\frac{AB}{DE}=\frac{AC}{DC}\)."],
    [("M", 1, r"\(\angle BAC=\angle EDC=90^\circ\) and \(\angle ACB=\angle DCE\), so triangles \(ABC\) and \(DEC\) are similar."),
     ("M", 1, r"$$\frac{AB}{DE}=\frac{AC}{DC}$$"),
     ("M", 1, r"$$\frac{AB}{6}=\frac{30}{10}$$"),
     ("A", 1, r"$$AB=18$$")], "2"),
    check=[F(6 * 30, 10)]))

k = F(8 - 0, 2 - 0)
SPECS.append(spec("challenge", 4, "2.4", "Finding an image under an enlargement", "", single(
    r"An enlargement with centre \(C(0,\ 1)\) maps the point \(P(2,\ 3)\) to \(P'(8,\ 9)\). The same enlargement maps \(Q(1,\ -1)\) to \(Q'\). Find the \(y\)-coordinate of \(Q'\).",
    4, "2.4", num("-7"),
    [r"Compare the move from \(C\) to \(P\) with the move from \(C\) to \(P'\) to find the scale factor.",
     r"Then multiply the move from \(C\) to \(Q\) by the scale factor, starting again from \(C\)."],
    [("M", 1, r"From \(C\) to \(P\): 2 right, 2 up. From \(C\) to \(P'\): 8 right, 8 up."),
     ("M", 1, r"So the scale factor is \(8\div2=4\)."),
     ("M", 1, r"From \(C\) to \(Q\): 1 right, 2 down. Times 4: 4 right, 8 down."),
     ("A", 1, r"\(Q'=(0+4,\ 1-8)=(4,\ -7)\), so its \(y\)-coordinate is \(-7\).")], "-4"),
    check=[1 + k * (-1 - 1)]))

r = F(6, 10)
SPECS.append(spec("challenge", 5, "2.3", "A line parallel to one side", r"In triangle \(ABC\), \(D\) is on \(AB\) and \(E\) is on \(AC\), with \(DE\) parallel to \(BC\). \(AD=6\) cm, \(DB=4\) cm and \(DE=9\) cm.", [
    part("a", r"Find the length of \(BC\).", 2, "2.3", num("15", u="cm"),
         [r"Triangles \(ADE\) and \(ABC\) are similar because \(DE\) is parallel to \(BC\).",
          r"\(\frac{BC}{DE}=\frac{AB}{AD}\), and \(AB=6+4\)."],
         [("M", 1, r"$$\frac{BC}{9}=\frac{10}{6}$$"), ("A", 1, r"$$BC=15$$")], "6"),
    part("b", r"Find the ratio \(AE:EC\).", 1, "2.3", ratio("3:2"),
         [r"\(DE\) divides \(AC\) in the same ratio as it divides \(AB\).",
          r"Use \(AD:DB\)."],
         [("B", 1, r"$$AE:EC=AD:DB=6:4=3:2$$")], "3:5"),
    part("c", r"Given that \(AC=12.5\) cm, find \(AE\).", 1, "2.3", num("7.5", u="cm"),
         [r"\(AE\) is \(\frac{3}{5}\) of \(AC\).",
          r"Use the ratio in (b)."],
         [("B", 1, r"$$\frac{3}{5}\times12.5=7.5$$")], "5"),
    part("d", r"Find the ratio of the perimeter of triangle \(ADE\) to the perimeter of triangle \(ABC\).", 1, "2.3", ratio("3:5"),
         [r"All lengths of similar triangles are in the same ratio.",
          r"Compare \(AD\) with \(AB\)."],
         [("B", 1, r"$$6:10=3:5$$")], "9:25"),
], check=[9 / r, "3:2", F(3, 5) * F(25, 2), "3:5"]))

x = [x for x in range(0, 50) if 2 * x + 1 == 5 * x - 8][0]
y = [y for y in range(0, 50) if 3 * y == y + 10][0]
SPECS.append(spec("challenge", 5, "2.1", "Congruent triangles with algebra", r"Triangle \(PQR\) is congruent to triangle \(XYZ\), with \(P\) matching \(X\), \(Q\) matching \(Y\) and \(R\) matching \(Z\). \(PQ=(2x+1)\) cm, \(XY=(5x-8)\) cm, \(QR=3y\) cm and \(YZ=(y+10)\) cm. \(\angle QPR=52^\circ\) and \(\angle XYZ=71^\circ\).", [
    part("a", r"Find the value of \(x\).", 1, "2.1", num("3"),
         [r"Matching sides of congruent triangles are equal.",
          r"\(PQ\) matches \(XY\)."],
         [("B", 1, r"$$2x+1=5x-8,\quad x=3$$")], "7"),
    part("b", r"Find the length of \(QR\).", 2, "2.1", num("15", u="cm"),
         [r"\(QR\) matches \(YZ\), so \(3y=y+10\).",
          r"Solve for \(y\), then work out \(3y\)."],
         [("M", 1, r"$$3y=y+10,\quad y=5$$"), ("A", 1, r"$$QR=3(5)=15$$")], "5"),
    part("c", r"Find \(\angle PRQ\), in degrees.", 2, "2.1", num("57"),
         [r"\(\angle PQR\) matches \(\angle XYZ\).",
          r"Use the angle sum of triangle \(PQR\)."],
         [("M", 1, r"\(\angle PQR=\angle XYZ=71^\circ\)."), ("A", 1, r"$$\angle PRQ=180^\circ-52^\circ-71^\circ=57^\circ$$")], "71"),
], check=[x, 3 * y, 180 - 52 - 71]))

# --------------------------------------------------------------------- mock reserve
side = [s for s in range(0, 10) if F(15 + 2 * s, 10 + 2 * 2) == F(15, 10)][0]
SPECS.append(spec("mock", 4, "2.2", "Enlarging and framing a photo", r"A rectangular photo measures 15 cm by 10 cm.", [
    part("a", r"The photo is enlarged so that its shorter side is 25 cm. Find the length of its longer side, in cm.", 2, "2.2", num("37.5", u="cm"),
         [r"The enlarged photo is similar to the original.",
          r"Find the scale factor from the shorter sides."],
         [("M", 1, r"Scale factor: \(25\div10=2.5\)."), ("A", 1, r"$$15\times2.5=37.5$$")], "30"),
    part("b", r"Find the area of the enlarged photo, in cm².", 1, "2.2", num("937.5", u="cm²"),
         [r"Multiply the two sides of the enlarged photo.",
          r"Use your answer to (a)."],
         [("B", 1, r"$$37.5\times25=937.5$$")], "375"),
    part("c", r"The original photo is put in a frame. The border is 2 cm wide along the two longer sides. How wide must the border be along the two shorter sides for the outer edge of the frame to be similar to the photo, in cm?", 2, "2.2", num("3", u="cm"),
         [r"The outer height is \(10+2+2=14\) cm.",
          r"For similar rectangles the outer length must be \(\frac{15}{10}\times14\) cm."],
         [("M", 1, r"Outer length: \(1.5\times14=21\) cm."), ("A", 1, r"Border on each shorter side: \((21-15)\div2=3\) cm.")], "2"),
], check=[F(25, 10) * 15, F(25, 10) * 15 * 25, side]))

H = F(12 * F(16, 10), F(15, 10))
SPECS.append(spec("mock", 4, "2.5", "Using a mirror", r"To find the height of a building, Ali places a small mirror on level ground 12 m from the foot of the building. He stands 1.5 m from the mirror, on the line through the mirror and the foot of the building, and sees the top of the building in the mirror. His eyes are 1.6 m above the ground. The two angles the light makes with the ground at the mirror are equal.", [
    part("a", r"Find the height of the building, in m.", 3, "2.5", num("12.8", u="m"),
         [r"The building and Ali both stand at right angles to the ground, and the angles at the mirror are equal.",
          r"So the two right-angled triangles are similar: \(\frac{H}{12}=\frac{1.6}{1.5}\)."],
         [("M", 1, r"The two triangles have equal angles at the mirror and right angles at the ground, so they are similar."),
          ("M", 1, r"$$\frac{H}{12}=\frac{1.6}{1.5}$$"),
          ("A", 1, r"$$H=12.8$$")], "11.25"),
    part("b", r"A child whose eyes are 1.2 m above the ground uses the same mirror in the same place. How far from the mirror must the child stand, in m?", 2, "2.5", num("1.125", u="m"),
         [r"The building triangle is the same, with ratio \(\frac{12.8}{12}\).",
          r"Solve \(\frac{1.2}{d}=\frac{12.8}{12}\)."],
         [("M", 1, r"$$\frac{1.2}{d}=\frac{12.8}{12}$$"), ("A", 1, r"$$d=\frac{1.2\times12}{12.8}=1.125$$")], "1.5"),
], check=[H, F(12, 10) * 12 / H]))

SPECS.append(spec("mock", 4, "2.3", "Similar triangles and perimeters", r"Triangle \(ABC\) has sides \(AB=8\) cm, \(BC=10\) cm and \(AC=12\) cm. Triangle \(PQR\) is similar to triangle \(ABC\), and its shortest side is 6 cm.", [
    part("a", r"Find the longest side of triangle \(PQR\), in cm.", 2, "2.3", num("9", u="cm"),
         [r"The shortest sides match: 6 cm matches 8 cm.",
          r"The scale factor is \(\frac{6}{8}\)."],
         [("M", 1, r"Scale factor: \(\frac{6}{8}=\frac{3}{4}\)."), ("A", 1, r"$$\frac{3}{4}\times12=9$$")], "10"),
    part("b", r"Find the perimeter of triangle \(PQR\), in cm.", 1, "2.3", num("22.5", u="cm"),
         [r"Multiply the perimeter of triangle \(ABC\) by the scale factor.",
          r"Triangle \(ABC\) has perimeter 30 cm."],
         [("B", 1, r"$$\frac{3}{4}\times30=22.5$$")], "26"),
    part("c", r"Another triangle is similar to triangle \(ABC\) and has perimeter 45 cm. Find its longest side, in cm.", 2, "2.3", num("18", u="cm"),
         [r"Compare the perimeters to find the scale factor.",
          r"\(45\div30\)."],
         [("M", 1, r"Scale factor: \(45\div30=1.5\)."), ("A", 1, r"$$1.5\times12=18$$")], "15"),
], check=[F(6, 8) * 12, F(6, 8) * 30, F(45, 30) * 12]))

ao = F(12, 12 + 8)
SPECS.append(spec("mock", 5, "2.3", "Diagonals of a trapezium", r"\(ABCD\) is a trapezium with \(AB\) parallel to \(DC\), \(AB=12\) cm and \(DC=8\) cm. Its diagonals \(AC\) and \(BD\) meet at \(O\).", [
    part("a", r"Find the ratio \(AO:OC\).", 2, "2.3", ratio("3:2"),
         [r"Triangles \(AOB\) and \(COD\) are similar: alternate angles are equal because \(AB\) is parallel to \(DC\).",
          r"So \(AO:OC=AB:CD\)."],
         [("M", 1, r"\(\angle OAB=\angle OCD\) and \(\angle OBA=\angle ODC\), so triangles \(AOB\) and \(COD\) are similar."), ("A", 1, r"$$AO:OC=12:8=3:2$$")], "2:3"),
    part("b", r"Given that \(AC=15\) cm, find \(AO\).", 1, "2.3", num("9", u="cm"),
         [r"\(AO\) is 3 of the 5 parts of \(AC\).",
          r"Use the ratio in (a)."],
         [("B", 1, r"$$\frac{3}{5}\times15=9$$")], "6"),
    part("c", r"Given that \(BD=10\) cm, find \(OD\).", 1, "2.3", num("4", u="cm"),
         [r"\(BO:OD\) is also \(3:2\).",
          r"\(OD\) is 2 of the 5 parts of \(BD\)."],
         [("B", 1, r"$$\frac{2}{5}\times10=4$$")], "6"),
    part("d", r"The line through \(O\) parallel to \(DC\) meets \(AD\) at \(E\). Find the length of \(EO\).", 3, "2.5", num("4.8", u="cm"),
         [r"Look at triangle \(ADC\). \(EO\) is parallel to its side \(DC\).",
          r"Triangles \(AEO\) and \(ADC\) are similar, so \(\frac{EO}{DC}=\frac{AO}{AC}\)."],
         [("M", 1, r"Triangles \(AEO\) and \(ADC\) are similar because \(EO\) is parallel to \(DC\)."),
          ("M", 1, r"$$\frac{EO}{8}=\frac{9}{15}$$"),
          ("A", 1, r"$$EO=4.8$$")], "7.2"),
], check=["3:2", 15 * ao, 10 * (1 - ao), 8 * ao]))

A, B, C = (2, 1), (4, 1), (2, 4)
SPECS.append(spec("mock", 5, "2.4", "Enlarging and then reducing", r"Triangle \(ABC\) has vertices \(A(2,\ 1)\), \(B(4,\ 1)\) and \(C(2,\ 4)\). It is enlarged with centre \((0,\ 0)\) and scale factor 3 to give triangle \(A'B'C'\).", [
    part("a", r"Find the length of \(A'B'\), in units.", 1, "2.4", num("6"),
         [r"\(AB\) is 2 units long.",
          r"Every length is multiplied by the scale factor."],
         [("B", 1, r"$$3\times2=6$$")], "2"),
    part("b", r"Find the \(y\)-coordinate of \(C'\).", 1, "2.4", num("12"),
         [r"With centre \((0,\ 0)\), multiply both coordinates of \(C\) by 3.",
          r"\(C\) is \((2,\ 4)\)."],
         [("B", 1, r"\(C'=(6,\ 12)\).")], "4"),
    part("c", r"Find the area of triangle \(A'B'C'\), in square units.", 2, "2.4", num("27"),
         [r"\(A'B'\) is horizontal and \(A'C'\) is vertical, so the triangle has a right angle at \(A'\).",
          r"Use \(A'B'=6\) and \(A'C'=3\times3\)."],
         [("M", 1, r"\(A'C'=3\times3=9\) units."), ("A", 1, r"$$\frac{1}{2}\times6\times9=27$$")], "9"),
    part("d", r"Triangle \(A'B'C'\) is then reduced with centre \((0,\ 0)\) and scale factor \(\frac{1}{2}\) to give triangle \(A''B''C''\). Find the scale factor of the single enlargement, with centre \((0,\ 0)\), that maps \(ABC\) onto \(A''B''C''\).", 2, "2.4", num("1.5", accepted=["3/2"]),
         [r"Follow \(A\): it goes to \(A'(6,\ 3)\), then to \(A''(3,\ 1.5)\).",
          r"Compare \(A''\) with \(A\), or multiply the two scale factors."],
         [("M", 1, r"\(A''=(3,\ 1.5)\), and \(A=(2,\ 1)\)."), ("A", 1, r"$$3\times\frac{1}{2}=1.5$$")], "6"),
    part("e", r"Under this single enlargement, a point \(T\) is mapped to \((9,\ 6)\). Find the \(x\)-coordinate of \(T\).", 1, "2.4", num("6"),
         [r"Undo the enlargement: divide each coordinate by the scale factor.",
          r"\(9\div1.5\)."],
         [("B", 1, r"\(T=(9\div1.5,\ 6\div1.5)=(6,\ 4)\).")], "13.5"),
], check=[3 * 2, 3 * 4, F(1, 2) * 6 * 9, F(3, 2), F(9) / F(3, 2)]))

s = [F(n, 10) for n in range(1, 200) if F(15, 10) / F(n, 10) == F(6) / (9 + F(n, 10))][0]
d = [F(n, 10) for n in range(1, 500) if F(6) / (F(n, 10) + 4) == F(15, 10) / 4][0]
SPECS.append(spec("mock", 5, "2.5", "A shadow under a street lamp", r"A street lamp is at the top of a vertical post 6 m tall on level ground. Ann, who is 1.5 m tall, walks in a straight line away from the foot of the post. Her shadow falls on the ground in front of her, and the tip of her shadow is where the light from the lamp just passes over her head.", [
    part("a", r"When Ann is 9 m from the foot of the post, find the length of her shadow, in m.", 3, "2.5", num("3", u="m"),
         [r"The post and Ann are both vertical, so the triangle formed by Ann and her shadow is similar to the triangle formed by the post and the tip of the shadow.",
          r"If the shadow is \(s\) m long, then \(\frac{1.5}{s}=\frac{6}{9+s}\)."],
         [("M", 1, r"$$\frac{1.5}{s}=\frac{6}{9+s}$$"), ("M", 1, r"$$1.5(9+s)=6s,\quad 13.5=4.5s$$"), ("A", 1, r"$$s=3$$")], "2.25"),
    part("b", r"How far from the foot of the post is Ann when her shadow is 4 m long, in m?", 2, "2.5", num("12", u="m"),
         [r"Let her distance from the post be \(d\) m.",
          r"Solve \(\frac{6}{d+4}=\frac{1.5}{4}\)."],
         [("M", 1, r"$$d+4=\frac{6\times4}{1.5}=16$$"), ("A", 1, r"$$d=12$$")], "16"),
    part("c", r"Ann walks at a steady 1.2 m/s, starting at the foot of the post. At what speed does the tip of her shadow move away from the post, in m/s?", 2, "2.5", num("1.6", u="m/s"),
         [r"From (a) and (b), her shadow is always \(\frac{1}{3}\) of her distance from the post.",
          r"So the tip is \(\frac{4}{3}\) of her distance from the post."],
         [("M", 1, r"When Ann is \(d\) m from the post, the tip is \(d+\frac{d}{3}=\frac{4}{3}d\) m from the post."), ("A", 1, r"$$\frac{4}{3}\times1.2=1.6$$")], "0.4"),
], topics=[("G2", "2.5"), ("N4", "4.3")], check=[s, d, F(4, 3) * F(12, 10)]))
