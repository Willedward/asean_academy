"""Sec 1 G1 Angles, triangles and polygons: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_1", "g1"
SPECS = []

# ---------------------------------------------------------------- practice (challenge)
e = F(180 - 132, 2)
SPECS.append(spec("challenge", 4, "1.6", "Two regular polygons", "", single(
    r"Each interior angle of a regular polygon \(P\) is \(132^\circ\) more than each of its exterior angles. A regular polygon \(Q\) has twice as many sides as \(P\). Find the size of one interior angle of \(Q\), in degrees.",
    4, "1.6", num("168"),
    [r"An interior angle and the exterior angle at the same vertex add up to \(180^\circ\).",
     r"Find the exterior angle of \(P\) first. The exterior angles of any convex polygon add up to \(360^\circ\)."],
    [("M", 1, r"If each exterior angle of \(P\) is \(e^\circ\), then \(e+(e+132)=180\), so \(e=24\)."),
     ("M", 1, r"\(P\) has \(360\div24=15\) sides, so \(Q\) has 30 sides."),
     ("M", 1, r"Each exterior angle of \(Q\) is \(360^\circ\div30=12^\circ\)."),
     ("A", 1, r"$$180^\circ-12^\circ=168^\circ$$")], "156"),
    check=[180 - 360 / (2 * (360 / e))]))

SPECS.append(spec("challenge", 4, "1.3", "A bend between parallel lines", "", single(
    r"\(AB\) and \(CD\) are parallel lines, with \(B\) to the right of \(A\) and \(D\) to the right of \(C\). The point \(P\) lies between the two lines, to the right of both \(A\) and \(C\). \(\angle BAP=38^\circ\) and \(\angle DCP=47^\circ\). Find the reflex angle \(APC\), in degrees.",
    4, "1.3", num("275"),
    [r"Draw a line through \(P\) parallel to \(AB\) and \(CD\).",
     r"Use alternate angles to split \(\angle APC\) into two parts, then use angles at a point."],
    [("M", 1, r"Draw \(PX\) through \(P\), parallel to \(AB\), with \(X\) to the right of \(P\)."),
     ("M", 1, r"Alternate angles: \(\angle APX=\angle BAP=38^\circ\) and \(\angle CPX=\angle DCP=47^\circ\)."),
     ("M", 1, r"So the angle \(APC\) that is less than \(180^\circ\) is \(38^\circ+47^\circ=85^\circ\)."),
     ("A", 1, r"$$360^\circ-85^\circ=275^\circ$$")], "85"),
    check=[360 - (38 + 47)]))

SPECS.append(spec("challenge", 5, "1.4", "A point inside a rhombus", r"\(ABCD\) is a rhombus with \(\angle ABC=64^\circ\). \(E\) is the point on \(BC\) such that \(AE=AB\). Give each answer in degrees.", [
    part("a", r"Find \(\angle BAE\).", 2, "1.4", num("52"),
         [r"Triangle \(ABE\) is isosceles.",
          r"The angles opposite the equal sides \(AB\) and \(AE\) are equal."],
         [("M", 1, r"\(AB=AE\), so \(\angle AEB=\angle ABE=64^\circ\)."),
          ("A", 1, r"$$\angle BAE=180^\circ-64^\circ-64^\circ=52^\circ$$")], "64"),
    part("b", r"Find \(\angle EAC\).", 2, "1.4", num("6"),
         [r"In a rhombus all four sides are equal, so triangle \(ABC\) is isosceles too.",
          r"Find \(\angle BAC\), then subtract your answer to (a)."],
         [("M", 1, r"\(BA=BC\), so \(\angle BAC=\frac{180^\circ-64^\circ}{2}=58^\circ\)."),
          ("A", 1, r"$$\angle EAC=58^\circ-52^\circ=6^\circ$$")], "58"),
    part("c", r"Find \(\angle AEC\).", 1, "1.4", num("116"),
         [r"\(B\), \(E\) and \(C\) lie on a straight line.",
          r"Use your angle \(AEB\) from (a)."],
         [("B", 1, r"$$\angle AEC=180^\circ-64^\circ=116^\circ$$")], "64"),
], check=[180 - 2 * 64, (180 - 64) / 2 - (180 - 2 * 64), 180 - 64]))

n = [n for n in range(3, 100) if F(360, n) - F(360, 2 * n) == 15][0]
SPECS.append(spec("challenge", 5, "1.6", "Doubling the number of sides", r"A regular polygon has \(n\) sides. When the number of sides is doubled, each interior angle of the new regular polygon is \(15^\circ\) larger.", [
    part("a", r"Find the value of \(n\).", 3, "1.6", num("12"),
         [r"Work with exterior angles: they add up to \(360^\circ\) in any convex polygon.",
          r"The interior angle grows by \(15^\circ\), so the exterior angle shrinks by \(15^\circ\). Write \(\frac{360}{n}-\frac{360}{2n}=15\)."],
         [("M", 1, r"Each exterior angle changes from \(\frac{360^\circ}{n}\) to \(\frac{360^\circ}{2n}\), a fall of \(15^\circ\)."),
          ("M", 1, r"$$\frac{360}{n}-\frac{180}{n}=\frac{180}{n}=15$$"),
          ("A", 1, r"$$n=12$$")], "24"),
    part("b", r"Find the size of one interior angle of the polygon with \(2n\) sides, in degrees.", 1, "1.6", num("165"),
         [r"Find one exterior angle first.",
          r"The new polygon has 24 sides."],
         [("B", 1, r"Each exterior angle is \(360^\circ\div24=15^\circ\), so each interior angle is \(165^\circ\).")], "150"),
    part("c", r"Find the sum of the interior angles of the polygon with \(n\) sides, in degrees.", 1, "1.6", num("1800"),
         [r"A polygon with \(n\) sides can be split into \(n-2\) triangles from one vertex.",
          r"Use your value of \(n\) from (a)."],
         [("B", 1, r"$$(12-2)\times180^\circ=1800^\circ$$")], "2160"),
], check=[n, 180 - F(360, 2 * n), (n - 2) * 180]))

# --------------------------------------------------------------------- mock reserve
x = [x for x in range(0, 90) if (2 * x + 16) + (3 * x + 9) == 180][0]
SPECS.append(spec("mock", 4, "1.3", "Co-interior angles with algebra", r"\(PQ\) and \(RS\) are parallel lines. A transversal meets \(PQ\) at \(X\) and \(RS\) at \(Y\). \(Q\) and \(S\) are on the same side of the transversal. \(\angle QXY=(2x+16)^\circ\) and \(\angle XYS=(3x+9)^\circ\).", [
    part("a", r"Find the value of \(x\).", 2, "1.3", num("31"),
         [r"\(\angle QXY\) and \(\angle XYS\) lie between the parallel lines, on the same side of the transversal.",
          r"Co-interior angles add up to \(180^\circ\)."],
         [("M", 1, r"$$(2x+16)+(3x+9)=180$$"), ("A", 1, r"$$5x=155,\quad x=31$$")], "45"),
    part("b", r"Find \(\angle PXY\), in degrees.", 1, "1.2", num("102"),
         [r"\(P\), \(X\) and \(Q\) lie on a straight line.",
          r"Work out \(\angle QXY\) from your value of \(x\) first."],
         [("B", 1, r"\(\angle QXY=2(31)+16=78^\circ\), so \(\angle PXY=180^\circ-78^\circ=102^\circ\).")], "78"),
    part("c", r"\(Z\) is a point on \(RS\), on the opposite side of \(Y\) from \(S\), such that \(XZ=XY\). Find \(\angle YXZ\), in degrees.", 3, "1.4", num("24"),
         [r"Find \(\angle XYZ\) from angles on a straight line at \(Y\).",
          r"Triangle \(XYZ\) is isosceles with \(XY=XZ\), so its base angles at \(Y\) and \(Z\) are equal."],
         [("M", 1, r"\(\angle XYS=3(31)+9=102^\circ\), so \(\angle XYZ=180^\circ-102^\circ=78^\circ\)."),
          ("M", 1, r"\(XY=XZ\), so \(\angle XZY=\angle XYZ=78^\circ\)."),
          ("A", 1, r"$$\angle YXZ=180^\circ-78^\circ-78^\circ=24^\circ$$")], "78"),
], topics=[("G1", "1.3"), ("N7", "7.2")], check=[x, 180 - (2 * x + 16), 180 - 2 * (180 - (3 * x + 9))]))

a = [a for a in range(1, 90) if 3 * a == a + (180 - a) / 2][0]
SPECS.append(spec("mock", 4, "1.4", "An isosceles triangle and its exterior angle", r"In triangle \(ABC\), \(AB=AC\). The side \(BC\) is extended beyond \(C\) to the point \(D\). The exterior angle \(ACD\) is three times \(\angle BAC\). Give each answer in degrees.", [
    part("a", r"Find \(\angle BAC\).", 3, "1.4", num("36"),
         [r"Let \(\angle BAC=a^\circ\). An exterior angle of a triangle equals the sum of the two interior opposite angles.",
          r"Since \(AB=AC\), \(\angle ABC=\angle ACB\). Write both base angles in terms of \(a\)."],
         [("M", 1, r"\(\angle ACD=\angle BAC+\angle ABC\), so \(3a=a+\angle ABC\), giving \(\angle ABC=2a\)."),
          ("M", 1, r"\(\angle ACB=\angle ABC=2a\), so \(a+2a+2a=180\)."),
          ("A", 1, r"$$a=36$$")], "45"),
    part("b", r"The bisector of \(\angle ABC\) meets \(AC\) at \(E\). Find \(\angle BEC\).", 2, "1.4", num("72"),
         [r"Find \(\angle EBC\) and \(\angle ECB\) first.",
          r"Then use the angle sum of triangle \(BEC\)."],
         [("M", 1, r"\(\angle ABC=72^\circ\), so \(\angle EBC=36^\circ\), and \(\angle ECB=72^\circ\)."),
          ("A", 1, r"$$\angle BEC=180^\circ-36^\circ-72^\circ=72^\circ$$")], "108"),
], topics=[("G1", "1.4"), ("N7", "7.2")], check=[a, 180 - a - 2 * a]))

parts6 = [4, 5, 5, 6, 7, 3]
unit = F((6 - 2) * 180, sum(parts6))
angles = [p * unit for p in parts6]
SPECS.append(spec("mock", 4, "1.6", "Hexagon angles in a ratio", r"The six interior angles of a hexagon are in the ratio \(4:5:5:6:7:3\).", [
    part("a", r"Find the largest interior angle, in degrees.", 3, "1.6", num("168"),
         [r"Find the sum of the interior angles of a hexagon first.",
          r"Divide that sum by the total number of parts in the ratio."],
         [("M", 1, r"Sum of interior angles: \((6-2)\times180^\circ=720^\circ\)."),
          ("M", 1, r"The ratio has \(4+5+5+6+7+3=30\) parts, so one part is \(720^\circ\div30=24^\circ\)."),
          ("A", 1, r"$$7\times24^\circ=168^\circ$$")], "84"),
    part("b", r"Find the exterior angle at the vertex with the smallest interior angle, in degrees.", 1, "1.6", num("108"),
         [r"The smallest interior angle is 3 parts.",
          r"An interior angle and its exterior angle add up to \(180^\circ\)."],
         [("B", 1, r"The smallest angle is \(3\times24^\circ=72^\circ\), so the exterior angle is \(108^\circ\).")], "72"),
    part("c", r"How many of the six interior angles are obtuse?", 1, "1.1", num("5"),
         [r"Work out all six angles.",
          r"An obtuse angle is between \(90^\circ\) and \(180^\circ\)."],
         [("B", 1, r"The angles are \(96^\circ\), \(120^\circ\), \(120^\circ\), \(144^\circ\), \(168^\circ\) and \(72^\circ\). Five of them are obtuse.")], "4"),
], topics=[("G1", "1.6"), ("N2", "2.3")], check=[max(angles), 180 - min(angles), sum(90 < t < 180 for t in angles)]))

SPECS.append(spec("mock", 5, "1.6", "A pentagon and a hexagon on one side", r"A regular pentagon \(ABCDE\) and a regular hexagon \(ABPQRS\) share the side \(AB\) and lie on opposite sides of it. The vertices of each polygon are named in order, so \(E\) and \(S\) are both joined to \(A\). Give each answer in degrees.", [
    part("a", r"Find one interior angle of the pentagon.", 1, "1.6", num("108"),
         [r"The interior angles of a pentagon add up to \((5-2)\times180^\circ\).",
          r"A regular pentagon has five equal angles."],
         [("B", 1, r"$$540^\circ\div5=108^\circ$$")], "72"),
    part("b", r"Find one interior angle of the hexagon.", 1, "1.6", num("120"),
         [r"Use the exterior angle of a regular hexagon.",
          r"Each exterior angle is \(360^\circ\div6\)."],
         [("B", 1, r"$$180^\circ-60^\circ=120^\circ$$")], "60"),
    part("c", r"Find \(\angle EAS\), the angle at \(A\) outside both polygons.", 2, "1.2", num("132"),
         [r"Three angles meet at the point \(A\).",
          r"Angles at a point add up to \(360^\circ\)."],
         [("M", 1, r"$$\angle EAS=360^\circ-\angle EAB-\angle BAS$$"),
          ("A", 1, r"$$360^\circ-108^\circ-120^\circ=132^\circ$$")], "228"),
    part("d", r"Find \(\angle AES\).", 2, "1.4", num("24"),
         [r"Both polygons have the same side length, since they share \(AB\).",
          r"So \(AE=AS\) and triangle \(AES\) is isosceles."],
         [("M", 1, r"\(AE=AB=AS\), so \(\angle AES=\angle ASE\)."),
          ("A", 1, r"$$\angle AES=\frac{180^\circ-132^\circ}{2}=24^\circ$$")], "48"),
    part("e", r"Find \(\angle DES\), the angle inside the pentagon between \(ED\) and \(ES\).", 2, "1.6", num("84"),
         [r"\(ES\) splits the pentagon's angle at \(E\).",
          r"Subtract your answer to (d) from the interior angle \(AED\)."],
         [("M", 1, r"$$\angle DES=\angle AED-\angle AES$$"),
          ("A", 1, r"$$108^\circ-24^\circ=84^\circ$$")], "132"),
], check=[108, 120, 360 - 228, F(180 - 132, 2), 108 - 24]))

xx = [x for x in range(1, 60) if 2 * x + 3 * x == 100][0]
SPECS.append(spec("mock", 5, "1.3", "A point between parallel lines", r"\(AB\) and \(CD\) are parallel lines, with \(A\) to the left of \(B\) and \(C\) to the left of \(D\). The point \(E\) lies between the lines, to the left of both \(B\) and \(D\). \(\angle ABE=2x^\circ\), \(\angle CDE=3x^\circ\) and \(\angle BED=100^\circ\). Give the angles in (b), (c) and (d) in degrees.", [
    part("a", r"Find the value of \(x\).", 2, "1.3", num("20"),
         [r"Draw a line through \(E\) parallel to \(AB\).",
          r"Alternate angles show that \(\angle BED=\angle ABE+\angle CDE\)."],
         [("M", 1, r"With a line through \(E\) parallel to \(AB\), alternate angles give \(2x+3x=100\)."),
          ("A", 1, r"$$x=20$$")], "25"),
    part("b", r"The line \(BE\) is extended to meet \(CD\) at \(F\). Find \(\angle BFD\).", 2, "1.3", num("40"),
         [r"\(\angle ABF\) and \(\angle BFD\) are on opposite sides of the transversal \(BF\), between the parallel lines.",
          r"Alternate angles are equal."],
         [("M", 1, r"\(\angle ABF=\angle ABE=2(20)=40^\circ\)."),
          ("A", 1, r"\(\angle BFD=\angle ABF=40^\circ\) (alternate angles).")], "60"),
    part("c", r"Find \(\angle DEF\).", 2, "1.4", num("80"),
         [r"Use triangle \(DEF\). Its angle at \(D\) is \(\angle CDE\), because \(F\) lies on \(DC\).",
          r"Use the angle sum of a triangle, or angles on the straight line \(BEF\)."],
         [("M", 1, r"In triangle \(DEF\), \(\angle EFD=40^\circ\) and \(\angle EDF=3(20)=60^\circ\)."),
          ("A", 1, r"$$\angle DEF=180^\circ-40^\circ-60^\circ=80^\circ$$")], "100"),
    part("d", r"The bisector of \(\angle BED\) meets the line \(CD\) at \(H\), to the right of \(D\). Find \(\angle EHD\).", 2, "1.4", num("10"),
         [r"Find \(\angle DEH\) first, then use triangle \(EDH\).",
          r"The angle of triangle \(EDH\) at \(D\) is \(180^\circ-\angle CDE\), because \(H\) is on the other side of \(D\) from \(C\)."],
         [("M", 1, r"\(\angle DEH=50^\circ\) and \(\angle EDH=180^\circ-60^\circ=120^\circ\)."),
          ("A", 1, r"$$\angle EHD=180^\circ-50^\circ-120^\circ=10^\circ$$")], "70"),
], topics=[("G1", "1.3"), ("N7", "7.2")], check=[xx, 2 * xx, 180 - 2 * xx - 3 * xx, 180 - 50 - (180 - 3 * xx)]))

a = [a for a in range(1, 90) if a + 2 * (2 * a) == 180][0]
SPECS.append(spec("mock", 5, "1.4", "A chain of isosceles triangles", r"In triangle \(ABC\), \(AB=AC\). The point \(D\) is on \(AC\) such that \(AD=DB=BC\). Give each answer in degrees.", [
    part("a", r"Find \(\angle BAC\).", 3, "1.4", num("36"),
         [r"Let \(\angle BAC=a^\circ\). Triangles \(ADB\), \(BDC\) and \(ABC\) are all isosceles.",
          r"\(\angle BDC\) is an exterior angle of triangle \(ADB\), so it equals \(2a^\circ\). Then write every angle of triangle \(ABC\) in terms of \(a\)."],
         [("M", 1, r"\(AD=DB\), so \(\angle ABD=a\) and the exterior angle \(\angle BDC=2a\)."),
          ("M", 1, r"\(DB=BC\), so \(\angle BCD=2a\). \(AB=AC\), so \(\angle ABC=2a\). Hence \(a+2a+2a=180\)."),
          ("A", 1, r"$$a=36$$")], "45"),
    part("b", r"Find \(\angle DBC\).", 1, "1.4", num("36"),
         [r"\(\angle DBC=\angle ABC-\angle ABD\).",
          r"Use your value from (a)."],
         [("B", 1, r"$$\angle DBC=72^\circ-36^\circ=36^\circ$$")], "72"),
    part("c", r"\(BC\) is extended beyond \(C\) to the point \(E\) such that \(CE=CD\). Find \(\angle CED\).", 2, "1.4", num("36"),
         [r"Find \(\angle DCE\) from angles on a straight line at \(C\).",
          r"Triangle \(CDE\) is isosceles with \(CE=CD\)."],
         [("M", 1, r"\(\angle DCE=180^\circ-72^\circ=108^\circ\)."),
          ("A", 1, r"$$\angle CED=\frac{180^\circ-108^\circ}{2}=36^\circ$$")], "54"),
    part("d", r"Find \(\angle BDE\).", 2, "1.4", num("108"),
         [r"\(\angle BDE\) is made of \(\angle BDC\) and \(\angle CDE\).",
          r"\(\angle CDE=\angle CED\), from the isosceles triangle in (c)."],
         [("M", 1, r"\(\angle BDC=2(36)=72^\circ\) and \(\angle CDE=36^\circ\)."),
          ("A", 1, r"$$\angle BDE=72^\circ+36^\circ=108^\circ$$")], "144"),
], topics=[("G1", "1.4"), ("N7", "7.2")], check=[a, 2 * a - a, F(180 - (180 - 2 * a), 2), 2 * a + F(180 - (180 - 2 * a), 2)]))
