"""Stage 3 round 3: rewrite overrated Sec 1 G5 (mensuration) hard questions (20 December 2026).

Each question keeps its stable key, topic, part outcomes, number of parts and total marks.
Every answer is recomputed below by brute force, unit cubes, coordinates or exact arithmetic,
independently of the written solutions. The write, metadata, packet and repin steps are
shared with rewrite_stage3_sec1_n1.py.

g5-l4-014 had a figure of a rectangular track; its rewrite (an arbelos) no longer matches it,
and the text is self-contained, so the figure is dropped and the diagram audit records it.

    python rewrite_stage3_sec1_g5.py            # write, update metadata, packets, verify
    python rewrite_stage3_sec1_g5.py --verify   # verify only
"""
from __future__ import annotations

import math
import sys
from decimal import Decimal
from fractions import Fraction as F

import rewrite_stage3_sec1_n1 as base
from lib import num, part, ratio
from pipeline import bank_root
from rewrite_stage3_sec1_n1 import run, solve
from stage3_assets import mark_text_only

base.NOTE = ("Rewritten on 20 Dec 2026 (stage 3, round 3) to be a genuine hard question; "
             "needs re-approval before publishing.")

REWRITES = {}
# Honest labels: one key idea each is d4; two linked ideas or a real search is d5.
DIFFICULTY = {k: 4 for k in ("g5-l5-008", "g5-l5-710", "g5-l5-717", "g5-l5-719", "g5-l5-721", "g5-l5-722")}
PI = F(22, 7)


def fstr(x):
    """Exact decimal string of a Fraction with a terminating decimal."""
    x = F(x)
    d = Decimal(x.numerator) / Decimal(x.denominator)
    assert F(str(d)) == x, x
    return format(d.normalize(), "f")


def shoelace(poly):
    return abs(sum(F(x1) * F(y2) - F(x2) * F(y1)
                   for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]))) / 2


def clip_below(poly, p, q):
    """Part of a convex polygon on the side of line pq that contains the origin corner (0, 0)."""
    def side(pt):
        return (q[0] - p[0]) * (pt[1] - p[1]) - (q[1] - p[1]) * (pt[0] - p[0])
    keep = side((0, 0)) > 0
    out = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        sa, sb = side(a), side(b)
        if (sa > 0) == keep or sa == 0:
            out.append(a)
        if sa * sb < 0:
            t = F(sa) / (sa - sb)
            out.append((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))
    return out


def voxel_area(cells):
    """Surface area of a solid made of unit cubes."""
    cells = set(cells)
    steps = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
    return sum((x + dx, y + dy, z + dz) not in cells for x, y, z in cells for dx, dy, dz in steps)


# ------------------------------------------------- 5.2, d4: an arbelos (figure dropped)
def arbelos_perimeter(ac, ab=14):
    return PI * ab / 2 + PI * ac / 2 + PI * (ab - ac) / 2


per014 = {arbelos_perimeter(F(k, 3)) for k in range(1, 42)}
assert per014 == {44}
REWRITES["g5-l4-014"] = (
    "Three semicircles",
    "",
    [part(None, r"\(AB\) is a straight line 14 cm long, and \(C\) is a point on \(AB\) (you are not told where). Semicircles are drawn on \(AB\), \(AC\) and \(CB\) as diameters, all on the same side of \(AB\). The region inside the large semicircle but outside the two small ones is shaded. Find the perimeter of the shaded region, in cm. Take \(\pi\) as \(\frac{22}{7}\).", 4, "5.2", num("44", u="cm"),
          [r"The perimeter is made of three arcs. Call \(AC=x\) cm, so \(CB=(14-x)\) cm.",
           r"Add the lengths of the two small arcs. What happens to \(x\)?"],
          [("M", 1, r"The boundary is the large arc and the two small arcs."),
           ("M", 1, r"Large arc \(=\frac12\pi\times14=7\pi\)."),
           ("M", 1, r"Small arcs \(=\frac12\pi x+\frac12\pi(14-x)=7\pi\), whatever \(x\) is."),
           ("A", 1, r"Perimeter \(=14\pi=14\times\frac{22}{7}=44\) cm")], "22")],
    [44])

# ------------------------------------------------- 5.1, d4: a point inside a parallelogram
def tri(p, q, r):
    return shoelace([p, q, r])


gram = [(0, 0), (12, 0), (17, 10), (5, 10)]  # area 120
assert shoelace(gram) == 120
pcd019 = set()
for px in range(1, 17):
    for py in (F(k, 3) for k in range(1, 30)):
        P = (F(px), py)
        if F(px) > F(py) / 2 and F(px) < 12 + F(py) / 2 and tri(P, gram[0], gram[1]) == 26:
            pcd019.add(tri(P, gram[2], gram[3]))
assert pcd019 == {34}
REWRITES["g5-l4-019"] = (
    "A point inside a parallelogram",
    "",
    [part(None, r"\(ABCD\) is a parallelogram with an area of 120 cm². \(P\) is a point inside it, and the area of triangle \(PAB\) is 26 cm². Find the area of triangle \(PCD\), in cm².", 4, "5.1", num("34", u="cm²"),
          [r"You are not told where \(P\) is. Draw a line through \(P\) parallel to \(AB\).",
           r"Triangles \(PAB\) and \(PCD\) have equal bases \(AB=CD\). What do their two heights add up to?"],
          [("M", 1, r"Let the distance between \(AB\) and \(DC\) be \(h\), and let \(P\) be \(h_1\) from \(AB\) and \(h_2\) from \(DC\), with \(h_1+h_2=h\)."),
           ("M", 1, r"\(\text{Area }PAB+\text{Area }PCD=\frac12AB\,h_1+\frac12AB\,h_2=\frac12AB\,h\)."),
           ("M", 1, r"That is half the parallelogram: \(60\) cm²."),
           ("A", 1, r"Area \(PCD=60-26=34\) cm²")], "94")],
    [34])

# ------------------------------------------------- 5.2, d4: a staggered start
extra020 = {2 * PI * (r + F(14, 10)) + 2 * L - (2 * PI * r + 2 * L) for r in (20, 30, 35) for L in (80, 100)}
assert extra020 == {F(88, 10)}
REWRITES["g5-l4-020"] = (
    "Running in an outer lane",
    "",
    [part(None, r"A running track has two equal straight sections and two semicircular ends. Ravi runs one lap round the inner line of the track. Mei runs one lap on a line that stays 1.4 m outside Ravi's all the way round: along the straights it is parallel to his line, and round the ends it follows semicircles with the same centres as his, of radius 1.4 m larger. You are not told the lengths of the straights or the radius of the ends. How many metres further than Ravi does Mei run? Take \(\pi\) as \(\frac{22}{7}\).", 4, "5.2", num("8.8", u="m"),
          [r"Call the length of each straight \(L\) and the radius of Ravi's ends \(r\). Write each lap length.",
           r"The two semicircular ends together make one full circle."],
          [("M", 1, r"Ravi: \(2L+2\pi r\). The two ends together make a full circle."),
           ("M", 1, r"Mei: \(2L+2\pi(r+1.4)\)."),
           ("M", 1, r"Difference \(=2\pi\times1.4\); \(L\) and \(r\) cancel."),
           ("A", 1, r"\(2\times\frac{22}{7}\times1.4=8.8\) m")], "4.4")],
    ["8.8"])

# ------------------------------------------------- 5.3, d5: one cut, three ways
dims021 = [(a, b, c) for a in range(1, 31) for b in range(1, 31) for c in range(1, 31)
           if 2 * a * b == 24 and 2 * b * c == 40 and 2 * c * a == 30]
assert dims021 == [(3, 4, 5)]
REWRITES["g5-l4-021"] = (
    "One cut, three ways",
    "",
    [part(None, r"A solid cuboid can be cut into two smaller cuboids by one straight cut parallel to a pair of its faces. Three identical cuboids are each cut once, each parallel to a different pair of faces. The cuts increase the total surface area by 24 cm², 40 cm² and 30 cm² respectively. Find the volume of the cuboid, in cm³.", 5, "5.3", num("60", u="cm³"),
          [r"Cutting a solid in two makes two new faces. How big is each new face?",
           r"If the edges are \(a\), \(b\), \(c\), you know \(ab\), \(bc\) and \(ca\). Multiply them together."],
          [("M", 1, r"A cut makes two new faces, each the same size as the faces it is parallel to."),
           ("M", 1, r"With edges \(a\), \(b\), \(c\) cm: \(ab=12\), \(bc=20\), \(ca=15\)."),
           ("M", 1, r"\((abc)^2=ab\times bc\times ca=12\times20\times15=3600\)."),
           ("M", 1, r"\(abc=60\) (the edges are \(3\), \(4\), \(5\) cm)."),
           ("A", 1, r"Volume \(=60\) cm³")], "120")],
    [60])

# ------------------------------------------------- 5.1, d4: a triangle in a parallelogram
g7 = [(F(0), F(0)), (F(9), F(0)), (F(12), F(8)), (F(3), F(8))]  # ABCD, area 72
assert shoelace(g7) == 72
A7, B7, C7, D7 = g7


def along(p, q, t):
    return (p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]))


aef_mid = tri(A7, along(B7, C7, F(1, 2)), along(D7, C7, F(1, 2)))
aef_third = tri(A7, along(B7, C7, F(2, 3)), along(D7, C7, F(2, 3)))
assert (aef_mid, aef_third) == (27, 20)
REWRITES["g5-l4-707"] = (
    "A triangle inside a parallelogram",
    r"\(ABCD\) is a parallelogram with an area of 72 cm². \(E\) is a point on \(BC\) and \(F\) is a point on \(CD\). The triangle \(AEF\) is drawn.",
    [part("a", r"\(E\) and \(F\) are the midpoints of \(BC\) and \(CD\). Find the area of triangle \(AEF\), in cm².", 3, "5.1", num(str(aef_mid), u="cm²"),
          [r"Triangle \(AEF\) is what is left when three triangles are cut from the corners of the parallelogram.",
           r"Triangle \(ABE\) has base \(BE=\frac12BC\) and the same height as the parallelogram on base \(BC\). What fraction of 72 is it?"],
          [("M", 1, r"Area \(ABE=\frac12\times\frac12\times72=18\) cm², and likewise area \(ADF=18\) cm²."),
           ("M", 1, r"Area \(ECF=\frac12\times\frac12\times\frac12\times72=9\) cm² (half of triangle \(BCD\) halved again)."),
           ("A", 1, r"Area \(AEF=72-18-18-9=27\) cm²")], "36"),
     part("b", r"Now \(BE=2EC\) and \(DF=2FC\). Find the area of triangle \(AEF\), in cm².", 3, "5.1", num(str(aef_third), u="cm²"),
          [r"Use the same three corner triangles.",
           r"\(BE=\frac23BC\), \(DF=\frac23DC\), and \(CE=\frac13CB\), \(CF=\frac13CD\)."],
          [("M", 1, r"Area \(ABE=\frac12\times\frac23\times72=24\) cm², and area \(ADF=24\) cm²."),
           ("M", 1, r"Triangle \(BCD\) is 36 cm²; triangle \(ECD\) is \(\frac13\) of it, 12 cm², and \(ECF\) is \(\frac13\) of that: 4 cm²."),
           ("A", 1, r"Area \(AEF=72-24-24-4=20\) cm²")], "24")],
    [aef_mid, aef_third])

# ------------------------------------------------- 5.2, d4: a leaf in a square
quarter = PI * 14 * 14 / 4
leaf_area = 2 * (quarter - F(14 * 14, 2))
leaf_perimeter = 2 * (2 * PI * 14 / 4)
# check the shape with a fine grid and the true pi: points within 14 of both A and C
n = 1400
inside = sum(1 for i in range(n) for j in range(n)
             if ((i + .5) / 100) ** 2 + ((j + .5) / 100) ** 2 <= 196 and (14 - (i + .5) / 100) ** 2 + (14 - (j + .5) / 100) ** 2 <= 196)
assert abs(inside / 10000 - (98 * math.pi - 196)) < 0.1
assert (leaf_area, leaf_perimeter) == (112, 44)
REWRITES["g5-l4-709"] = (
    "A leaf in a square",
    r"\(ABCD\) is a square of side 14 cm. Two quarter circles of radius 14 cm are drawn inside the square: one with centre \(A\), joining \(B\) to \(D\), and one with centre \(C\), also joining \(B\) to \(D\). The leaf-shaped region between the two arcs is shaded. Take \(\pi\) as \(\frac{22}{7}\).",
    [part("a", r"Find the area of the leaf, in cm².", 3, "5.2", num(str(leaf_area), u="cm²"),
          [r"The diagonal \(BD\) cuts the leaf into two equal halves.",
           r"Each half is a quarter circle with a triangle taken away."],
          [("M", 1, r"\(BD\) cuts the leaf into two equal parts. One part is quarter circle \(ABD\) minus triangle \(ABD\)."),
           ("M", 1, r"Quarter circle \(=\frac14\times\frac{22}{7}\times14^2=154\) cm²; triangle \(=\frac12\times14\times14=98\) cm²."),
           ("A", 1, r"Leaf \(=2\times(154-98)=112\) cm²")], "56"),
     part("b", r"Find the perimeter of the leaf, in cm.", 2, "5.2", num(str(leaf_perimeter), u="cm"),
          [r"The boundary of the leaf is made of two arcs.", r"Each is a quarter of a circle of radius 14 cm."],
          [("M", 1, r"Each arc \(=\frac14\times2\times\frac{22}{7}\times14=22\) cm."),
           ("A", 1, r"Perimeter \(=44\) cm")], "72")],
    [leaf_area, leaf_perimeter])

# ------------------------------------------------- 5.4, d4: a cubic metre of small cubes
cubes = (100 ** 3)
line_km = F(cubes, 100 * 1000)            # 1 cm each, 100 000 cm per km
area_m2 = F(cubes * 6, 100 ** 2)          # 6 cm² each, 10 000 cm² per m²
mm_line_km = F(1000 ** 3, 1000 * 1000)    # 1 mm each, 1 000 000 mm per km
assert (line_km, area_m2, mm_line_km) == (10, 600, 1000)
REWRITES["g5-l4-713"] = (
    "A cubic metre of small cubes",
    r"A solid cube of side 1 m is cut into small cubes of side 1 cm, with no waste.",
    [part("a", r"The small cubes are placed in one straight line, touching. How long is the line, in km?", 2, "5.4", num(str(line_km), u="km"),
          [r"How many 1 cm cubes are there in 1 m³? Remember 1 m = 100 cm along each of three edges.",
           r"Change the length in cm into km: 1 km = 100 000 cm."],
          [("M", 1, r"\(100\times100\times100=1\,000\,000\) cubes, making a line \(1\,000\,000\) cm long."),
           ("A", 1, r"\(1\,000\,000\div100\,000=10\) km")], "0.01"),
     part("b", r"Find the total surface area of all the small cubes, in m².", 2, "5.4", num(str(area_m2), u="m²"),
          [r"Each small cube has a surface area of 6 cm².", r"1 m² = 10 000 cm²."],
          [("M", 1, r"\(1\,000\,000\times6=6\,000\,000\) cm²."),
           ("A", 1, r"\(6\,000\,000\div10\,000=600\) m²")], "6"),
     part("c", r"If the cube were cut into cubes of side 1 mm instead and placed in a line, how long would the line be, in km?", 1, "5.4", num(str(mm_line_km), u="km"),
          [r"How many 1 mm cubes are there in 1 m³?", r"Each edge of the big cube holds a thousand 1 mm cubes. Change mm to m, then m to km."],
          [("A", 1, r"\(1000^3=10^9\) cubes, a line \(10^9\) mm \(=10^6\) m \(=1000\) km.")], "100")],
    [line_km, area_m2, mm_line_km])

# ------------------------------------------------- 5.1, d4: three equal parts of a trapezium
def three_parts(ab, dc, share_side):
    """DE (= CF) when triangles ADE and BCF each take ``share_side`` of the area (any height h)."""
    for h in (2, 5, 7):
        total = F(ab + dc, 2) * h
        de = 2 * share_side * total / h
        yield de, dc - 2 * de, F(ab + dc - 2 * de, 2) * h / total


ef_a = {(de, ef, mid) for de, ef, mid in three_parts(4, 14, F(1, 3))}
ef_b = {(de, ef, mid) for de, ef, mid in three_parts(4, 14, F(1, 4))}
assert ef_a == {(6, 2, F(1, 3))} and ef_b == {(F(9, 2), 5, F(1, 2))}
REWRITES["g5-l4-714"] = (
    "Three parts of a trapezium",
    r"\(ABCD\) is a trapezium with \(AB\) parallel to \(DC\), \(AB=4\) cm and \(DC=14\) cm. Its height is not given. Points \(E\) and \(F\) lie on \(DC\), in the order \(D,E,F,C\), and the lines \(AE\) and \(BF\) cut the trapezium into triangle \(ADE\), quadrilateral \(ABFE\) and triangle \(BCF\).",
    [part("a", r"The three parts have equal areas. Find the length of \(EF\), in cm.", 3, "5.1", num("2", u="cm"),
          [r"Call the height \(h\). Write the area of the trapezium and of triangle \(ADE\) in terms of \(h\).",
           r"The height cancels when you set triangle \(ADE\) equal to one third of the trapezium."],
          [("M", 1, r"Trapezium area \(=\frac12(4+14)h=9h\), so each part is \(3h\)."),
           ("M", 1, r"\(\frac12\times DE\times h=3h\), so \(DE=6\) cm; likewise \(CF=6\) cm."),
           ("A", 1, r"\(EF=14-6-6=2\) cm")], "6"),
     part("b", r"Instead, the areas of triangle \(ADE\), quadrilateral \(ABFE\) and triangle \(BCF\) are in the ratio \(1:2:1\). Find the length of \(EF\), in cm.", 2, "5.1", num("5", u="cm"),
          [r"Each triangle is now a quarter of the trapezium.", r"\(\frac12\times DE\times h=\frac14\times9h\)."],
          [("M", 1, r"\(\frac12\times DE\times h=\frac94h\), so \(DE=CF=4.5\) cm."),
           ("A", 1, r"\(EF=14-9=5\) cm")], "4.5")],
    [2, 5])

# ------------------------------------------------- 5.2, d4: a circle between two squares
outer = 14 * 14
circle = PI * 7 * 7
inner = F(14 * 14, 2)  # diagonals 14 and 14 at right angles
assert (outer - circle, circle - inner) == (42, 56)
REWRITES["g5-l4-715"] = (
    "A circle between two squares",
    r"A circle has radius 7 cm. A large square is drawn around it, with each side touching the circle. A small square is drawn inside it, with all four corners on the circle. Take \(\pi\) as \(\frac{22}{7}\).",
    [part("a", r"Find the area inside the large square but outside the circle, in cm².", 2, "5.2", num(str(outer - circle), u="cm²"),
          [r"How long is a side of the large square?", r"It equals the diameter of the circle."],
          [("M", 1, r"Large square \(=14\times14=196\) cm²; circle \(=\frac{22}{7}\times7^2=154\) cm²."),
           ("A", 1, r"\(196-154=42\) cm²")], "154"),
     part("b", r"Find the area inside the circle but outside the small square, in cm².", 3, "5.2", num(str(circle - inner), u="cm²"),
          [r"You cannot easily find the side of the small square. What are its diagonals?",
           r"The diagonals of the small square are diameters of the circle, 14 cm long, and they cross at right angles."],
          [("M", 1, r"The diagonals of the small square are diameters: 14 cm, crossing at right angles at the centre."),
           ("M", 1, r"It is made of 4 right-angled triangles with legs 7 cm: area \(4\times\frac12\times7\times7=98\) cm²."),
           ("A", 1, r"\(154-98=56\) cm²")], "105")],
    [outer - circle, circle - inner])


# ------------------------------------------------- 5.3, d4: rolling a sheet two ways
def rolled(around, height):
    r = F(around) / (2 * PI)
    return PI * r * r * height


v_long, v_short = rolled(22, 14), rolled(14, 22)
assert v_long == 539 and v_long / v_short == F(11, 7)
REWRITES["g5-l4-716"] = (
    "Rolling a sheet two ways",
    r"A rectangular sheet of card is 22 cm by 14 cm. It can be rolled into an open-ended cylinder in two ways, joining a pair of opposite edges exactly with no overlap. Take \(\pi\) as \(\frac{22}{7}\).",
    [part("a", r"The sheet is rolled so that the 22 cm edges go round the cylinder and the height is 14 cm. Find the volume inside the cylinder, in cm³.", 3, "5.3", num(str(v_long), u="cm³"),
          [r"The 22 cm edge becomes the circumference of the circular end.", r"\(2\pi r=22\). Find \(r\)."],
          [("M", 1, r"\(2\times\frac{22}{7}\times r=22\), so \(r=3.5\) cm."),
           ("M", 1, r"\(V=\frac{22}{7}\times3.5^2\times14\)."),
           ("A", 1, r"\(V=539\) cm³")], "6776"),
     part("b", r"Find the ratio of the volume in part (a) to the volume when the sheet is rolled the other way (the 14 cm edges go round and the height is 22 cm), in its simplest form.", 2, "5.3", ratio("11:7"),
          [r"Write the volume using the circumference \(C\) and the height \(h\): \(r=\frac{C}{2\pi}\).",
           r"\(V=\pi r^2h=\frac{C^2h}{4\pi}\). Compare \(C^2h\) for the two ways."],
          [("M", 1, r"\(V=\frac{C^2h}{4\pi}\), so the ratio is \(22^2\times14:14^2\times22\)."),
           ("A", 1, r"\(=22:14=11:7\)")], "7:11")],
    [v_long, "11:7"])

# ------------------------------------------------- 5.4, d4: rain on a catchment
rain_m3 = 2 * 1000 * 1000 * F(30, 1000)
rise_cm = rain_m3 * F(40, 100) / (F(1, 2) * 1000 * 1000) * 100
assert (rain_m3, rise_cm) == (60000, F(48, 10))
REWRITES["g5-l4-718"] = (
    "Rain on a catchment",
    r"In a storm, 30 mm of rain falls evenly on a catchment area of 2 km².",
    [part("a", r"Find the volume of rain that falls on the catchment, in m³.", 2, "5.4", num(str(rain_m3), u="m³"),
          [r"Change both measurements into metres first.", r"1 km² = 1 000 000 m², and 30 mm = 0.03 m."],
          [("M", 1, r"\(2\) km² \(=2\,000\,000\) m² and \(30\) mm \(=0.03\) m."),
           ("A", 1, r"\(2\,000\,000\times0.03=60\,000\) m³")], "60"),
     part("b", r"40% of this rain flows into a reservoir with vertical sides and a surface area of 0.5 km². By how many cm does the water level in the reservoir rise?", 3, "5.4", num(fstr(rise_cm), u="cm"),
          [r"Find the volume that reaches the reservoir, and the reservoir's area in m².",
           r"Rise = volume ÷ surface area. Then change metres into centimetres."],
          [("M", 1, r"\(40\%\times60\,000=24\,000\) m³."),
           ("M", 1, r"\(0.5\) km² \(=500\,000\) m², so the rise is \(24\,000\div500\,000=0.048\) m."),
           ("A", 1, r"\(0.048\) m \(=4.8\) cm")], "0.048")],
    [rain_m3, fstr(rise_cm)])

# ------------------------------------------------- 5.5, d4: a staircase of cubes
steps, width = 6, 5
stair = [(x, y, z) for x in range(steps) for z in range(steps - x) for y in range(width)]  # column x has height steps - x
assert len(stair) == 105 and voxel_area(stair) == 162
REWRITES["g5-l4-720"] = (
    "A staircase of cubes",
    r"A solid staircase is made of 1 cm cubes. It has 6 steps, each 1 cm high and 1 cm deep, and the staircase is 5 cm wide. From the side, it looks like columns of 1, 2, 3, 4, 5 and 6 cubes standing next to each other.",
    [part("a", r"Find the volume of the staircase, in cm³.", 2, "5.5", num(str(len(stair)), u="cm³"),
          [r"Find the area of the side view first.", r"The side view is \(1+2+3+4+5+6\) squares of 1 cm²."],
          [("M", 1, r"Side face \(=1+2+\dots+6=21\) cm², and the staircase is a prism of length 5 cm."),
           ("A", 1, r"Volume \(=21\times5=105\) cm³")], "180"),
     part("b", r"Find the total surface area of the staircase, in cm².", 3, "5.5", num(str(voxel_area(stair)), u="cm²"),
          [r"Look at the staircase from each of the six directions. The two side faces are easy.",
           r"From above you see all the treads, and from the front all the risers. What total area do you see from above? From the front?"],
          [("M", 1, r"The two side faces: \(2\times21=42\) cm²."),
           ("M", 1, r"Seen from above, the treads cover \(6\times5=30\) cm²; the bottom, the risers seen from the front, and the back are each \(30\) cm² too."),
           ("A", 1, r"Total \(=42+4\times30=162\) cm²")], "222")],
    [len(stair), voxel_area(stair)])

# ------------------------------------------------- 5.5, d4: a cube with pieces taken out
cube = {(x, y, z) for x in range(5) for y in range(5) for z in range(5)}
ends, mid = {0, 4}, 2
corners = {(x, y, z) for x in ends for y in ends for z in ends}
edges = {c for c in cube if sorted(v in ends for v in c) == [False, True, True] and mid in c}
faces = {c for c in cube if sum(v in ends for v in c) == 1 and sum(v == mid for v in c) == 2}
assert (len(corners), len(edges), len(faces)) == (8, 12, 6)
holed = cube - corners - edges - faces
area008 = voxel_area(holed)
assert area008 == 198
REWRITES["g5-l5-008"] = (
    "A cube with pieces taken out",
    "",
    [part(None, r"A solid cube of side 5 cm is made of 1 cm cubes glued together. One small cube is removed from each of the 8 corners, one from the middle of each of the 12 edges, and one from the centre of each of the 6 faces. Find the total surface area of the solid that is left, in cm².", 6, "5.5", num(str(area008), u="cm²"),
          [r"Do not count every face. Ask: when one small cube is removed, how many square faces of the surface disappear, and how many new ones appear?",
           r"A corner cube shows 3 faces, an edge cube shows 2 and a face cube shows 1. Each removed cube has 6 faces."],
          [("M", 1, r"The cube starts with surface area \(6\times25=150\) cm²."),
           ("M", 1, r"Removing a corner cube takes away 3 outside faces and uncovers 3 new ones: no change."),
           ("M", 1, r"Removing an edge cube takes away 2 faces and uncovers 4: \(+2\) cm² each, \(12\times2=24\) cm²."),
           ("M", 1, r"Removing a face cube takes away 1 face and uncovers 5: \(+4\) cm² each, \(6\times4=24\) cm²."),
           ("M", 1, r"None of the removed cubes touch each other, so the changes simply add."),
           ("A", 1, r"\(150+0+24+24=198\) cm²")], "150")],
    [area008])

# ------------------------------------------------- 5.3, d4: two cylinders joined at the bottom
baseA, baseB = PI * 7 * 7, PI * 14 * 14
waterA = baseA * 30
level = waterA / (baseA + baseB)
secs = (baseA + baseB) * (20 - level) / 770
assert (baseA + baseB, waterA, level, secs) == (770, 4620, 6, 14)
REWRITES["g5-l5-704"] = (
    "Two cylinders joined at the bottom",
    r"Two upright cylindrical tanks stand on level ground. Tank \(A\) has radius 7 cm and tank \(B\) has radius 14 cm, and both are tall. They are joined at the bottom by a thin pipe with a closed tap. \(A\) holds water 30 cm deep and \(B\) is empty. Ignore the water in the pipe. Take \(\pi\) as \(\frac{22}{7}\).",
    [part("a", r"Find the total area of the bases of the two tanks, in cm².", 2, "5.2", num(str(baseA + baseB), u="cm²"),
          [r"Find each base area.", r"\(\pi r^2\) with \(r=7\) and \(r=14\)."],
          [("M", 1, r"\(\frac{22}{7}\times49=154\) cm² and \(\frac{22}{7}\times196=616\) cm²."),
           ("A", 1, r"Total \(=770\) cm²")], "462"),
     part("b", r"Find the volume of water in \(A\), in cm³.", 1, "5.3", num(str(waterA), u="cm³"),
          [r"Volume = base area × depth.", r"Use 154 cm²."],
          [("A", 1, r"\(154\times30=4620\) cm³")], "13860"),
     part("c", r"The tap is opened and water flows until it is at the same level in both tanks. Find this level, in cm.", 2, "5.3", num(str(level), u="cm"),
          [r"When the levels are equal, the water stands on both bases together.", r"Divide the volume by the total base area."],
          [("M", 1, r"The 4620 cm³ now covers both bases, 770 cm², to the same depth."),
           ("A", 1, r"\(4620\div770=6\) cm")], "15"),
     part("d", r"With the tap still open, water is poured into \(A\) at 0.77 litres per second. How many seconds does it take for the level in both tanks to reach 20 cm?", 2, "5.3", num(str(secs), u="s"),
          [r"The two tanks fill together, like one tank with base 770 cm².", r"0.77 litres = 770 cm³."],
          [("M", 1, r"Both levels rise together: \(770\times(20-6)=10\,780\) cm³ is needed."),
           ("A", 1, r"\(10\,780\div770=14\) s")], "4")],
    [baseA + baseB, waterA, level, secs])

# ------------------------------------------------- 5.1, d5: four triangles in a trapezium
def tz(k, h):
    """Trapezium AB = 2k on the bottom, DC = 3k at height h; areas of AOB, BOC, COD, DOA."""
    A, B, D, C = (F(0), F(0)), (2 * k, F(0)), (F(1), h), (F(1) + 3 * k, h)
    # diagonals AC and BD meet at O
    t = F(2, 5)  # O divides AC in the ratio AB:DC = 2:3
    O = along(A, C, t)
    assert tri(O, B, D) == 0  # O is on BD
    return tri(A, O, B), tri(B, O, C), tri(C, O, D), tri(D, O, A), shoelace([A, B, C, D])


sol708 = [tz(F(k), F(h, 5)) for k in range(1, 30) for h in range(1, 200) if tz(F(k), F(h, 5))[0] == 8 and tz(F(k), F(h, 5))[3] == 12]
assert sol708 and all(s == sol708[0] for s in sol708) and sol708[0] == (8, 12, 18, 12, 50)
REWRITES["g5-l5-708"] = (
    "Four triangles in a trapezium",
    r"\(ABCD\) is a trapezium with \(AB\) parallel to \(DC\). Its diagonals \(AC\) and \(BD\) meet at \(O\). The area of triangle \(AOB\) is 8 cm² and the area of triangle \(AOD\) is 12 cm².",
    [part("a", r"Find the area of triangle \(BOC\), in cm².", 3, "5.1", num("12", u="cm²"),
          [r"Compare triangles \(ABD\) and \(ABC\). They share the base \(AB\).",
           r"Their third vertices \(D\) and \(C\) are on a line parallel to \(AB\), so the heights are equal."],
          [("M", 1, r"Triangles \(ABD\) and \(ABC\) have the same base \(AB\) and the same height, so they have equal areas."),
           ("M", 1, r"Take away triangle \(AOB\) from both."),
           ("A", 1, r"Area \(BOC=\) area \(AOD=12\) cm²")], "8"),
     part("b", r"Find the area of triangle \(ABC\), in cm².", 1, "5.1", num("20", u="cm²"),
          [r"Triangle \(ABC\) is made of two of the four small triangles.", r"\(AOB\) and \(BOC\)."],
          [("A", 1, r"\(8+12=20\) cm²")], "12"),
     part("c", r"Find the area of the whole trapezium, in cm².", 3, "5.1", num("50", u="cm²"),
          [r"Triangles with the same height have areas in the ratio of their bases. Compare \(AOB\) with \(AOD\), and \(BOC\) with \(DOC\).",
           r"Both pairs share a height from \(A\) or from \(C\) onto the line \(BD\), so both ratios equal \(OB:OD\)."],
          [("M", 1, r"Area \(AOB\) : area \(AOD=OB:OD\), and area \(BOC\) : area \(DOC=OB:OD\) (same heights)."),
           ("M", 1, r"\(8:12=12:\text{area }DOC\), so area \(DOC=18\) cm²."),
           ("A", 1, r"Trapezium \(=8+12+12+18=50\) cm²")], "40")],
    [12, 20, 50])

# ------------------------------------------------- 5.2/5.4, d4: paths across a lawn
lawn = set()
for px in range(0, 28):          # left edge of the 2 m path running across the 20 m width
    for py in range(0, 18):      # lower edge of the 2 m path running along the 30 m length
        grass = sum(1 for x in range(30) for y in range(20) if not (px <= x < px + 2) and not (py <= y < py + 2))
        lawn.add(grass)
assert lawn == {504}
slanted = 30 * 20 - (2 * 20 + 3 * 30) + 7
REWRITES["g5-l5-710"] = (
    "Paths across a lawn",
    r"A rectangular lawn measures 30 m by 20 m.",
    [part("a", r"Two straight paths, each 2 m wide, are laid across the lawn: one runs parallel to the 30 m sides from one end of the lawn to the other, and the other runs parallel to the 20 m sides from one side to the other. You are not told where they are. Find the area of lawn that is left, in m².", 3, "5.2", num("504", u="m²"),
          [r"Does the answer depend on where the paths are?", r"Slide the paths to the edges of the lawn. What shape is the grass that is left?"],
          [("M", 1, r"Sliding the paths to the edges does not change the grass area."),
           ("M", 1, r"The grass left is then one rectangle \((30-2)\) m by \((20-2)\) m."),
           ("A", 1, r"\(28\times18=504\) m²")], "500"),
     part("b", r"Instead, two slanting paths are laid, each shaped as a parallelogram. One runs from one 30 m side to the other, and its ends lie along those sides, each 2 m long. The other runs from one 20 m side to the other, with ends 3 m long along those sides. The paths overlap in a parallelogram of area 7 m². Find the area of lawn that is left, in m².", 3, "5.2", num(str(slanted), u="m²"),
          [r"A parallelogram's area is its base times its perpendicular height. Take each path's end as the base.",
           r"The first path has base 2 m and height 20 m. Do not count the overlap twice."],
          [("M", 1, r"First path \(=2\times20=40\) m²; second path \(=3\times30=90\) m²."),
           ("M", 1, r"Area covered by paths \(=40+90-7=123\) m²."),
           ("A", 1, r"Lawn left \(=600-123=477\) m²")], "470"),
     part("c", r"Write your answer to part (a) in cm².", 1, "5.4", num("5040000", u="cm²"),
          [r"How many cm² are there in 1 m²?", r"1 m² = 100 cm × 100 cm."],
          [("A", 1, r"\(504\times10\,000=5\,040\,000\) cm²")], "50400")],
    [504, slanted, 5040000])

# ------------------------------------------------- 5.3, d5: tilting a tank
L712, H712, W712 = 40, 20, 30
rect = [(F(0), F(0)), (F(L712), F(0)), (F(L712), F(H712)), (F(0), F(H712))]
water = L712 * W712 * 15
drop = solve(lambda h: shoelace(clip_below(rect, (0, H712), (L712, H712 - h))) * W712 == water, [F(k, 2) for k in range(1, 41)])
left = shoelace(clip_below(rect, (0, H712), (L712 // 2, 0))) * W712
assert (drop, water - left, left / (L712 * W712)) == (10, 12000, 5)
REWRITES["g5-l5-712"] = (
    "Tilting a tank",
    r"An open cuboid tank (with no lid) is 40 cm long, 30 cm wide and 20 cm high, and holds water 15 cm deep. It is slowly tilted by raising one 30 cm by 20 cm end, so that it turns about the bottom edge of the other end.",
    [part("a", r"The tank is tilted until the water just reaches the top edge of the lower end, without spilling. How far below the top of the raised end is the water surface, measured along that end, in cm?", 3, "5.3", num(str(drop), u="cm"),
          [r"The empty space above the water is a prism. What shape is its cross-section?",
           r"The empty part is a triangular prism, 30 cm long, whose triangle has legs 40 cm (along the top) and \(h\) cm (down the raised end)."],
          [("M", 1, r"Water \(=40\times30\times15=18\,000\) cm³, so the empty space is \(24\,000-18\,000=6000\) cm³."),
           ("M", 1, r"The empty space is a triangular prism: \(\frac12\times40\times h\times30=600h\)."),
           ("A", 1, r"\(600h=6000\), so \(h=10\) cm")], "5"),
     part("b", r"The tank is tilted further, and water spills out, until the water surface runs from the top edge of the lower end to the middle of the base. How much water has spilled, in cm³?", 3, "5.3", num(str(water - left), u="cm³"),
          [r"Now the water itself is a triangular prism. What are the legs of its triangle?",
           r"The legs are the full height of the lower end, 20 cm, and half the base, 20 cm."],
          [("M", 1, r"The water left is a triangular prism with legs 20 cm and 20 cm and length 30 cm."),
           ("M", 1, r"Volume left \(=\frac12\times20\times20\times30=6000\) cm³."),
           ("A", 1, r"Spilled \(=18\,000-6000=12\,000\) cm³")], "6000"),
     part("c", r"The tank is then set down flat again. Find the depth of the water, in cm.", 2, "5.3", num(str(left / (L712 * W712)), u="cm"),
          [r"The volume left is spread over the whole base.", r"Divide by \(40\times30\)."],
          [("M", 1, r"Base area \(=1200\) cm²."),
           ("A", 1, r"Depth \(=6000\div1200=5\) cm")], "10")],
    [drop, water - left, left / (L712 * W712)])

# ------------------------------------------------- 5.3, d4: a pool with a sloping floor
pool = [(F(0), F(0)), (F(25), F(2)), (F(25), F(3)), (F(0), F(3))]  # x along the pool, y up; deep end at x = 0
cap = shoelace(pool) * 10
floor_covered = shoelace(clip_below(pool, (0, 2), (25, 2))) * 10  # water up to the shallow floor (level 2 above the deepest point)
one_metre = shoelace(clip_below(pool, (0, 1), (25, 1))) * 10
assert (cap, floor_covered, one_metre * 60 / 50) == (500, 250, 75)
REWRITES["g5-l5-717"] = (
    "A pool with a sloping floor",
    r"A swimming pool is 25 m long and 10 m wide. Its floor slopes evenly, so the pool is 1 m deep at the shallow end and 3 m deep at the deep end. The ends and sides are vertical.",
    [part("a", r"Find the volume of water the pool holds when full, in m³.", 3, "5.3", num(str(cap), u="m³"),
          [r"The pool is a prism. Which face is its cross-section?", r"The side wall is a trapezium with parallel sides 1 m and 3 m, 25 m apart."],
          [("M", 1, r"The side wall is a trapezium: area \(\frac12(1+3)\times25=50\) m²."),
           ("M", 1, r"The pool is a prism of length (width) 10 m."),
           ("A", 1, r"\(50\times10=500\) m³")], "750"),
     part("b", r"The empty pool is filled. Find the volume of water in it at the moment the water first covers the whole floor, in m³.", 2, "5.3", num(str(floor_covered), u="m³"),
          [r"At that moment, how deep is the water at the deep end?", r"The water's side view is a right-angled triangle."],
          [("M", 1, r"The water just reaches the shallow end's floor, so it is 2 m deep at the deep end: its side view is a triangle with legs 25 m and 2 m."),
           ("A", 1, r"\(\frac12\times25\times2\times10=250\) m³")], "500"),
     part("c", r"Water is pumped into the empty pool at 50 m³ per hour. How many minutes does it take until the water is 1 m deep at the deep end?", 3, "5.3", num(str(one_metre * 60 / 50), u="minutes"),
          [r"The water is again a triangular prism. How far along the pool does it reach?",
           r"The floor rises 2 m over 25 m, so 1 m over 12.5 m."],
          [("M", 1, r"The floor rises 2 m over 25 m, so water 1 m deep at the deep end reaches 12.5 m along the pool."),
           ("M", 1, r"Its side view is a triangle: volume \(\frac12\times12.5\times1\times10=62.5\) m³."),
           ("A", 1, r"\(62.5\div50=1.25\) h \(=75\) minutes")], "30")],
    [cap, floor_covered, one_metre * 60 / 50])

# ------------------------------------------------- 5.4, d4: thin sheets and thin wire
gold_cm2 = F(10 ** 3) / F(2, 1000)            # 0.02 mm = 0.002 cm
paint_m2 = F(1000) / F(1, 100) / 10000          # 0.1 mm = 0.01 cm
wire_km = F(100) * (F(7) / F(7, 100)) ** 2 / 100 / 1000  # cm -> m -> km; radius 7 cm to 0.07 cm
assert (gold_cm2 / 10000, gold_cm2, paint_m2, wire_km) == (50, 500000, 10, 10)
REWRITES["g5-l5-719"] = (
    "Thin sheets and thin wire",
    r"Metal and paint can be spread very thin. Give each answer in the units asked for.",
    [part("a", r"A cube of gold of side 10 cm is hammered into a flat sheet 0.02 mm thick, with no change in volume. Find the area of the sheet, in m².", 2, "5.4", num(fstr(gold_cm2 / 10000), u="m²"),
          [r"Volume = area × thickness. Use centimetres throughout.", r"0.02 mm = 0.002 cm, and 1 m² = 10 000 cm²."],
          [("M", 1, r"Area \(=1000\div0.002=500\,000\) cm²."),
           ("A", 1, r"\(500\,000\div10\,000=50\) m²")], "5"),
     part("b", r"Write the area of the sheet in cm².", 1, "5.4", num(fstr(gold_cm2), u="cm²"),
          [r"Look at your working for part (a).", r"1 m² = 10 000 cm²."],
          [("A", 1, r"\(500\,000\) cm²")], "5000"),
     part("c", r"One litre of paint is spread evenly in a layer 0.1 mm thick. What area does it cover, in m²?", 2, "5.4", num(fstr(paint_m2), u="m²"),
          [r"1 litre = 1000 cm³.", r"0.1 mm = 0.01 cm."],
          [("M", 1, r"Area \(=1000\div0.01=100\,000\) cm²."),
           ("A", 1, r"\(=10\) m²")], "100"),
     part("d", r"A solid copper cylinder 1 m long with radius 7 cm is drawn out into a wire of radius 0.7 mm, with no change in volume. How long is the wire, in km?", 2, "5.4", num(fstr(wire_km), u="km"),
          [r"The volume is \(\pi r^2\times\) length. Compare the two radii in the same unit.",
           r"7 cm = 70 mm, which is 100 times 0.7 mm. What happens to the length when the radius is divided by 100?"],
          [("M", 1, r"The radius is divided by 100, so the cross-section is divided by \(100^2=10\,000\) and the length is multiplied by \(10\,000\)."),
           ("A", 1, r"\(1\times10\,000=10\,000\) m \(=10\) km")], "1")],
    [fstr(gold_cm2 / 10000), fstr(gold_cm2), fstr(paint_m2), fstr(wire_km)])

# ------------------------------------------------- 5.5, d4: a stacked cake
radii, tier = (7, 14, 21), 5
vol721 = sum(PI * r * r * tier for r in radii)
top_view = PI * 21 * 21
curved = sum(2 * PI * r * tier for r in radii)
# the exposed top rings add up to the top view of the largest circle
rings = PI * 7 * 7 + (PI * 14 * 14 - PI * 7 * 7) + (PI * 21 * 21 - PI * 14 * 14)
assert rings == top_view
sa721 = top_view + top_view + curved
assert (vol721, sa721, sa721 - top_view) == (10780, 4092, 2706)
REWRITES["g5-l5-721"] = (
    "A stacked cake",
    r"A cake is made of three solid cylinders stacked on top of each other, with their centres in a vertical line. From the bottom, their radii are 21 cm, 14 cm and 7 cm, and each is 5 cm tall. Take \(\pi\) as \(\frac{22}{7}\).",
    [part("a", r"Find the volume of the cake, in cm³.", 2, "5.5", num(str(vol721), u="cm³"),
          [r"Add the three cylinders.", r"\(\pi\times(7^2+14^2+21^2)\times5\)."],
          [("M", 1, r"\(\frac{22}{7}\times(49+196+441)\times5=\frac{22}{7}\times686\times5\)."),
           ("A", 1, r"\(=10\,780\) cm³")], "3080"),
     part("b", r"Find the total surface area of the cake, including the bottom, in cm².", 4, "5.5", num(str(sa721), u="cm²"),
          [r"Look down on the cake from above. What area of top surface do you see altogether?",
           r"The exposed top rings and the small top circle together make one circle of radius 21 cm. Then add the bottom and the three curved surfaces."],
          [("M", 1, r"Seen from above, the top surfaces fill a circle of radius 21 cm: \(\frac{22}{7}\times441=1386\) cm²."),
           ("M", 1, r"The bottom is another 1386 cm²."),
           ("M", 1, r"Curved surfaces \(=2\times\frac{22}{7}\times(7+14+21)\times5=1320\) cm²."),
           ("A", 1, r"Total \(=1386+1386+1320=4092\) cm²")], "5016"),
     part("c", r"Every surface except the bottom is covered in icing. Find the area that is iced, in cm².", 1, "5.5", num(str(sa721 - top_view), u="cm²"),
          [r"Take the bottom away from part (b).", r"The bottom is a circle of radius 21 cm."],
          [("A", 1, r"\(4092-1386=2706\) cm²")], "4092")],
    [vol721, sa721, sa721 - top_view])

# ------------------------------------------------- 5.5, d4: an open wooden box
box = {(x, y, z) for x in range(20) for y in range(15) for z in range(12)}
hollow = {(x, y, z) for x in range(1, 19) for y in range(1, 14) for z in range(1, 12)}
wood = box - hollow
assert (len(hollow), voxel_area(wood), len(wood)) == (2574, 2122, 1026)
REWRITES["g5-l5-722"] = (
    "An open wooden box",
    r"An open box (with no lid) is made of wood 1 cm thick. On the outside it measures 20 cm long, 15 cm wide and 12 cm high. The base and all four walls are 1 cm thick.",
    [part("a", r"Find the capacity of the box (the volume of the space inside it), in cm³.", 2, "5.5", num(str(len(hollow)), u="cm³"),
          [r"Find the inside length, width and height. Which dimensions lose 2 cm and which lose only 1 cm?",
           r"There is no lid, so the height only loses the base."],
          [("M", 1, r"Inside: \(18\) cm by \(13\) cm by \(11\) cm."),
           ("A", 1, r"\(18\times13\times11=2574\) cm³")], "2340"),
     part("b", r"Find the total surface area of the wood, counting the outside, the inside and the top edges of the walls, in cm².", 4, "5.5", num(str(voxel_area(wood)), u="cm²"),
          [r"Treat the outside, the inside and the top rim separately.",
           r"The rim is the outside rectangle \(20\times15\) with the inside rectangle \(18\times13\) taken away."],
          [("M", 1, r"Outside (four walls and the bottom): \(2(20+15)\times12+20\times15=840+300=1140\) cm²."),
           ("M", 1, r"Inside (inner walls and floor): \(2(18+13)\times11+18\times13=682+234=916\) cm²."),
           ("M", 1, r"Rim: \(20\times15-18\times13=300-234=66\) cm²."),
           ("A", 1, r"Total \(=1140+916+66=2122\) cm²")], "1140"),
     part("c", r"Find the volume of wood in the box, in cm³.", 2, "5.5", num(str(len(wood)), u="cm³"),
          [r"Take the inside space away from the outside block.", r"Outside block \(=20\times15\times12\)."],
          [("M", 1, r"Outside block \(=3600\) cm³."),
           ("A", 1, r"Wood \(=3600-2574=1026\) cm³")], "1260")],
    [len(hollow), voxel_area(wood), len(wood)])

# Honest labels after the independent audit (20 Dec 2026), applied with relabel_difficulty.py.
DIFFICULTY["g5-l4-014"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l4-019"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l4-020"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l4-021"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l4-707"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l4-709"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l4-713"] = 2  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l4-714"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l4-715"] = 2  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l4-716"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l4-718"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l4-720"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l5-008"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l5-704"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l5-708"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l5-710"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l5-712"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l5-717"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l5-719"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l5-721"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["g5-l5-722"] = 3  # independent audit, 20 Dec 2026

assert len(REWRITES) == 21, len(REWRITES)


if __name__ == "__main__":
    code = run(REWRITES, DIFFICULTY, verify_only="--verify" in sys.argv)
    if not code and "--verify" not in sys.argv:
        mark_text_only(bank_root("secondary_1", "g5"), "g5-l4-014",
                       "Rewritten on 20 Dec 2026 (stage 3, round 3) as a text-only arbelos question; "
                       "the old track figure no longer matches it.")
    sys.exit(code)
