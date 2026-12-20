"""Stage 3 round 2: rewrite overrated Secondary 2 G2 hard questions (20 December 2026).

Every answer below is recomputed by brute force or exact coordinate arithmetic, independently
of the worked solutions. Keys, outcomes, marks and number of parts are kept. g2-l4-503 loses
its figure (the new question is about a different enlargement) and is recorded as text only.

    python rewrite_stage3_sec2_g2.py            # verify, write, metadata, packets, mock pins
    python rewrite_stage3_sec2_g2.py --verify   # verify only
"""
from __future__ import annotations

import sys
from fractions import Fraction as F

from lib import BANK, frac, num, part, ratio
from stage3_sec2_common import one, run
import stage3_assets

REWRITES = []  # (key, difficulty, title, stem, parts, check)
TOPICS_OVERRIDE = {}
ASSETS = {"g2-l4-503": False}


def fs(x):
    x = F(x)
    return str(x.numerator) if x.denominator == 1 else f"{x.numerator}/{x.denominator}"


def area(poly):
    s = 0
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        s += F(x1) * F(y2) - F(x2) * F(y1)
    return abs(s) / 2


def meet(p1, p2, p3, p4):
    """Intersection of line p1p2 with line p3p4."""
    (x1, y1), (x2, y2), (x3, y3), (x4, y4) = [(F(a), F(b)) for a, b in (p1, p2, p3, p4)]
    d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
    t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d
    return (x1 + t * (x2 - x1), y1 + t * (y2 - y1))


def clip(poly, a, b):
    """Keep the part of a convex polygon on the left of the directed line a -> b."""
    def side(p):
        return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
    out = []
    for p, q in zip(poly, poly[1:] + poly[:1]):
        sp, sq = side(p), side(q)
        if sp >= 0:
            out.append(p)
        if (sp > 0 > sq) or (sp < 0 < sq):
            out.append(meet(p, q, a, b))
    return out


def intersect(p, q):
    for a, b in zip(q, q[1:] + q[:1]):
        p = clip(p, a, b)
        if not p:
            return []
    return p


def scale(poly, c, k):
    return [(c[0] + k * (x - c[0]), c[1] + k * (y - c[1])) for x, y in poly]


# ------------------------------------------------------------------ g2-l4-503 (d4): centres on a grid
# Image of P under centre C, factor 4/3: C + 4/3 (P - C) = (4P - C)/3.
count503 = sum(1 for h in range(10) for k in range(10)
               if (16 - h) % 3 == 0 and (8 - k) % 3 == 0)
assert count503 == 9
REWRITES.append(("g2-l4-503", 4, "Whole-number centres of enlargement",
    r"An enlargement has scale factor \(\frac{4}{3}\). Its centre is \(C(h,k)\), where \(h\) and \(k\) are whole numbers with \(0\le h\le9\) and \(0\le k\le9\). The enlargement maps the point \(P(4,2)\) to a point \(P'\) whose coordinates are also whole numbers.",
    [part("a", r"How many possible positions are there for \(C\)?", 3, "2.4", num(str(count503)),
          [r"Write the coordinates of \(P'\) in terms of \(h\) and \(k\).",
           r"\(P'=C+\frac{4}{3}(P-C)\). When is \(\frac{16-h}{3}\) a whole number?"],
          [("M", 1, r"$$P'=\left(h+\tfrac{4}{3}(4-h),\;k+\tfrac{4}{3}(2-k)\right)=\left(\frac{16-h}{3},\;\frac{8-k}{3}\right)$$"),
           ("M", 1, r"\(16-h\) must be a multiple of 3, so \(h=1,4,7\); \(8-k\) must be a multiple of 3, so \(k=2,5,8\)."),
           ("A", 1, r"$$3\times3=9$$")], "100")],
    [count503]))

# ------------------------------------------------------------------ g2-l4-519 (d4): equilateral triangle
A, B, C = (F(0), F(0)), (F(1), F(0)), (F(0), F(1))      # areas ratios are kept by any affine map
D = (A[0] + (B[0] - A[0]) / 3, A[1] + (B[1] - A[1]) / 3)
E = (B[0] + (C[0] - B[0]) / 3, B[1] + (C[1] - B[1]) / 3)
Fp = (C[0] + (A[0] - C[0]) / 3, C[1] + (A[1] - C[1]) / 3)
r519 = area([D, E, Fp]) / area([A, B, C])
assert r519 == F(1, 3)
REWRITES.append(("g2-l4-519", 4, "A triangle inside an equilateral triangle",
    r"\(ABC\) is an equilateral triangle with sides of 6 cm. \(D\) is on \(AB\), \(E\) is on \(BC\) and \(F\) is on \(CA\), with \(AD=BE=CF=2\) cm.",
    [part("a", r"Find the area of triangle \(DEF\) as a fraction of the area of triangle \(ABC\). Give your answer in its simplest form.", 4, "2.1",
          frac(fs(r519), fs(r519)),
          [r"Look at the three triangles at the corners, \(ADF\), \(BED\) and \(CFE\). What do you notice about them?",
           r"They are congruent. Find the area of one of them as a fraction of triangle \(ABC\) by comparing a base and a height."],
          [("M", 1, r"\(AD=BE=CF=2\), \(AF=BD=CE=4\) and every angle of \(ABC\) is \(60^\circ\), so triangles \(ADF\), \(BED\) and \(CFE\) are congruent (SAS)."),
           ("M", 1, r"In triangle \(ADF\), the base \(AD\) is \(\frac{1}{3}\) of \(AB\), and the height from \(F\) is \(\frac{AF}{AC}=\frac{2}{3}\) of the height from \(C\)."),
           ("M", 1, r"So each corner triangle is \(\frac{1}{3}\times\frac{2}{3}=\frac{2}{9}\) of triangle \(ABC\)."),
           ("A", 1, r"$$1-3\times\frac{2}{9}=\frac{1}{3}$$")], "4/9")],
    [fs(r519)]))

# ------------------------------------------------------------------ g2-l4-520 (d4): a right angle in a square
# Square side 12, BE = x on BC, AE perpendicular to EF with F on CD: CF = x(12 - x)/12.
best520 = max(F(x, 100) * (12 - F(x, 100)) / 12 for x in range(0, 1201))
assert best520 == 3
REWRITES.append(("g2-l4-520", 4, "A right angle inside a square",
    r"\(ABCD\) is a square with sides of 12 cm, with the corners in order. \(E\) can be any point on side \(BC\). For each position of \(E\), the point \(F\) on side \(CD\) is chosen so that \(\angle AEF=90^\circ\).",
    [part("a", r"Find the greatest possible length of \(CF\), in cm.", 4, "2.3", num(fs(best520)),
          [r"Let \(BE=x\). Find two similar triangles that contain \(CF\).",
           r"Triangles \(ABE\) and \(ECF\) are similar. Write \(CF\) in terms of \(x\), then complete the square."],
          [("M", 1, r"\(\angle BAE=90^\circ-\angle AEB=\angle CEF\), so triangles \(ABE\) and \(ECF\) are similar."),
           ("M", 1, r"With \(BE=x\): \(\frac{CF}{EC}=\frac{BE}{AB}\), so \(CF=\frac{x(12-x)}{12}\)."),
           ("M", 1, r"$$x(12-x)=36-(x-6)^2\le36$$"),
           ("A", 1, r"The greatest value is \(\frac{36}{12}=3\) cm, when \(x=6\).")], "6")],
    [best520]))

# ------------------------------------------------------------------ g2-l4-521 (d4): one enlargement, used twice
P, Q, R = (1, 3), (5, 5), (17, 11)
k521 = one(F(k, 2) for k in range(1, 20) if all(R[i] - Q[i] == F(k, 2) * (Q[i] - P[i]) for i in (0, 1)))
centre521 = tuple((k521 * P[i] - Q[i]) / (k521 - 1) for i in (0, 1))
assert all(Q[i] == centre521[i] + k521 * (P[i] - centre521[i]) for i in (0, 1))
assert all(R[i] == centre521[i] + k521 * (Q[i] - centre521[i]) for i in (0, 1))
REWRITES.append(("g2-l4-521", 4, "The same enlargement used twice",
    r"An enlargement maps the point \(P(1,3)\) to \(Q(5,5)\). The same enlargement maps \(Q\) to \(R(17,11)\). The scale factor and the centre of the enlargement are not given.",
    [part("a", r"Find the \(y\)-coordinate of the centre of the enlargement.", 5, "2.4", num(fs(centre521[1])),
          [r"The enlargement maps the segment \(PQ\) to the segment \(QR\). How are their lengths related?",
           r"Compare the steps from \(P\) to \(Q\) and from \(Q\) to \(R\) to find the scale factor, then use \(Q=C+k(P-C)\)."],
          [("M", 1, r"The enlargement maps \(P\) to \(Q\) and \(Q\) to \(R\), so it maps segment \(PQ\) to segment \(QR\)."),
           ("M", 1, r"From \(P\) to \(Q\): 4 across, 2 up. From \(Q\) to \(R\): 12 across, 6 up. So the scale factor is 3."),
           ("M", 1, r"With centre \((a,b)\): \(5=b+3(3-b)\)."),
           ("M", 1, r"$$5=9-2b$$"),
           ("A", 1, r"\(b=2\) (and similarly \(a=-1\)).")], "4")],
    [fs(centre521[1])]))

# ------------------------------------------------------------------ g2-l4-757 (d5): 45 degrees in a square
def df_for(be):
    # A(0,0), B(12,0), C(12,12), D(0,12); E(12,be); tan(angle EAF)=1 with F(x,12): t = 12/x
    t = (1 + F(be, 12)) / (1 - F(be, 12))                 # from (t - b)/(1 + t b) = 1
    return 12 / t


for be in (1, 2, 3, 4, 5):
    x = df_for(be)
    E = (F(12), F(be))
    Fq = (x, F(12))
    ce, cf = 12 - F(be), 12 - x
    ef2 = (E[0] - Fq[0]) ** 2 + (E[1] - Fq[1]) ** 2
    assert ef2 == (be + x) ** 2 and ce + cf + be + x == 24     # perimeter of CEF is always 24
x757 = df_for(4)
area757 = area([(0, 0), (12, 4), (x757, 12)])
assert (x757, area757) == (6, 60)
REWRITES.append(("g2-l4-757", 5, "Forty-five degrees inside a square",
    r"\(ABCD\) is a square with sides of 12 cm, with the corners in order. \(E\) is a point on side \(BC\) and \(F\) is a point on side \(CD\) such that \(\angle EAF=45^\circ\).",
    [part("a", r"Find the perimeter of triangle \(CEF\), in cm.", 2, "2.1", num("24"),
          [r"Turn triangle \(ABE\) about \(A\) through \(90^\circ\) so that \(AB\) lands on \(AD\).",
           r"If \(E\) lands at \(G\) on line \(CD\), compare triangles \(AEF\) and \(AGF\)."],
          [("M", 1, r"Turning triangle \(ABE\) about \(A\) puts \(E\) at \(G\) on \(CD\) extended, with \(DG=BE\) and \(AG=AE\). Then \(\angle GAF=90^\circ-45^\circ=45^\circ=\angle EAF\), so triangles \(AEF\) and \(AGF\) are congruent (SAS) and \(EF=GF=BE+DF\)."),
           ("A", 1, r"Perimeter \(=CE+CF+BE+DF=BC+CD=24\)")], "36"),
     part("b", r"Given that \(BE=4\) cm, find the area of triangle \(AEF\), in cm².", 3, "2.1", num(fs(area757)),
          [r"Let \(DF=x\). Then \(EF=4+x\), \(CE=8\) and \(CF=12-x\).",
           r"Use Pythagoras' theorem in triangle \(CEF\), then the congruent triangle \(AGF\), whose height is \(AD\)."],
          [("M", 1, r"$$(4+x)^2=8^2+(12-x)^2\;\Rightarrow\;16+8x=208-24x\;\Rightarrow\;x=6$$"),
           ("M", 1, r"\(GF=4+6=10\) cm, and triangle \(AGF\) has height \(AD=12\) cm."),
           ("A", 1, r"Area of \(AEF\) = area of \(AGF=\frac{1}{2}\times10\times12=60\)")], "48")],
    ["24", fs(area757)]))

# ------------------------------------------------------------------ g2-l4-758 (d4): two sides shared
T = (8, 12, 18)
U = set()
for a in T:
    for target in (12, 18):
        k = F(target, a)
        sides = sorted(k * s for s in T)
        if k != 1 and 12 in sides and 18 in sides:
            U.add(tuple(sides))
third758 = one(next(s for s in u if s not in (12, 18)) for u in U)
k758 = F(third758, 18)
assert third758 == 27 and k758 ** 2 == F(9, 4)
REWRITES.append(("g2-l4-758", 4, "Two triangles that share two side lengths",
    r"Triangle \(T\) has sides of 8 cm, 12 cm and 18 cm. Triangle \(U\) is similar to triangle \(T\) but not congruent to it, and two of the sides of \(U\) are 12 cm and 18 cm.",
    [part("a", r"Find the length of the third side of triangle \(U\), in cm.", 3, "2.2", num(fs(third758)),
          [r"The 12 cm and 18 cm sides of \(U\) cannot match the 12 cm and 18 cm sides of \(T\). Why not?",
           r"Try matching them with other sides of \(T\). What scale factor takes 8 to 12?"],
          [("M", 1, r"If 12 matched 12 and 18 matched 18, the triangles would be congruent."),
           ("M", 1, r"The sides of \(T\) go \(8\to12\to18\), each \(\frac{3}{2}\) times the one before. With scale factor \(\frac{3}{2}\), \(T\) becomes 12, 18, 27; no other scale factor gives both 12 and 18."),
           ("A", 1, r"$$18\times\frac{3}{2}=27$$")], "8"),
     part("b", r"Find the area of triangle \(U\) as a fraction of the area of triangle \(T\). Give your answer in its simplest form.", 2, "2.2",
          frac(fs(k758 ** 2), fs(k758 ** 2)),
          [r"Areas of similar figures are in the ratio of the squares of their lengths.",
           r"The scale factor is \(\frac{3}{2}\)."],
          [("M", 1, r"Scale factor \(\frac{3}{2}\)."),
           ("A", 1, r"$$\left(\frac{3}{2}\right)^2=\frac{9}{4}$$")], "3/2")],
    [third758, fs(k758 ** 2)]))

# ------------------------------------------------------------------ g2-l4-760 (d4): a parallelogram cut by a line
A, B, D = (F(0), F(0)), (F(3), F(0)), (F(1), F(1))
C = (B[0] + D[0] - A[0], B[1] + D[1] - A[1])
E = (F(1), F(0))                                           # AE : EB = 1 : 2
Fx = meet(D, E, A, C)
unit = F(96) / area([A, B, C, D])
aef = area([A, E, Fx]) * unit
ebcf = area([E, B, C, Fx]) * unit
assert (aef, ebcf) == (4, 44)
REWRITES.append(("g2-l4-760", 4, "A line across a parallelogram",
    r"\(ABCD\) is a parallelogram with an area of 96 cm². \(E\) is the point on \(AB\) with \(AE:EB=1:2\). The line \(DE\) meets the diagonal \(AC\) at \(F\).",
    [part("a", r"Find the area of triangle \(AEF\), in cm².", 3, "2.3", num(fs(aef)),
          [r"\(AE\) is parallel to \(DC\). Which two triangles with a vertex at \(F\) are similar?",
           r"Triangles \(AEF\) and \(CDF\) are similar, so \(AF:FC=AE:CD\). Then compare triangle \(AEF\) with triangle \(AEC\)."],
          [("M", 1, r"Triangles \(AEF\) and \(CDF\) are similar, and \(AE:CD=1:3\), so \(AF:FC=1:3\) and \(AF=\frac{1}{4}AC\)."),
           ("M", 1, r"Triangle \(ABC\) is half the parallelogram, 48 cm², and triangle \(AEC\) is \(\frac{1}{3}\) of it (base \(AE=\frac{1}{3}AB\)): 16 cm²."),
           ("A", 1, r"Triangle \(AEF\) is \(\frac{1}{4}\) of triangle \(AEC\): \(\frac{16}{4}=4\)")], "8"),
     part("b", r"Find the area of the quadrilateral \(EBCF\), in cm².", 2, "2.3", num(fs(ebcf)),
          [r"The quadrilateral is triangle \(ABC\) with a piece removed.",
           r"Triangle \(ABC\) is half of the parallelogram."],
          [("M", 1, r"\(EBCF\) is triangle \(ABC\) without triangle \(AEF\)."),
           ("A", 1, r"$$48-4=44$$")], "40")],
    [aef, ebcf]))

# ------------------------------------------------------------------ g2-l5-508 (d5): a ladder over a crate
sols508 = []
for n in range(1, 350):                                    # foot distance from the wall, in cm
    x = F(n, 100)
    y = 1 / (1 - F(12, 10) / x) * F(12, 10) if x > F(12, 10) else None
    if y is not None and x * x + y * y == F(35, 10) ** 2:
        sols508.append((x, y))
top508 = one(y for x, y in sols508 if y > F(5, 2))
assert sorted(sols508) == [(F(21, 10), F(28, 10)), (F(28, 10), F(21, 10))] and top508 == F(14, 5)
REWRITES.append(("g2-l5-508", 5, "A ladder over a crate",
    r"A crate in the shape of a cube, with edges of 1.2 m, stands on level ground and is pushed against a vertical wall. A ladder 3.5 m long has its foot on the ground and its top against the wall. The ladder just touches the top edge of the crate that is furthest from the wall. The top of the ladder is more than 2.5 m above the ground.",
    [part("a", r"Find the height of the top of the ladder above the ground, in m.", 6, "2.5", num(fs(top508)),
          [r"Let the foot of the ladder be \(a\) m from the crate and the top \(b\) m above the crate. Two small triangles are similar; what does that give?",
           r"You should find \(ab=1.44\). Write Pythagoras' theorem for the whole ladder and use \(s=a+b\)."],
          [("M", 1, r"The triangle at the foot (sides \(a\) and 1.2) and the triangle at the top (sides 1.2 and \(b\)) are similar: \(\frac{1.2}{a}=\frac{b}{1.2}\), so \(ab=1.44\)."),
           ("M", 1, r"$$(a+1.2)^2+(b+1.2)^2=3.5^2$$"),
           ("M", 1, r"With \(s=a+b\): \(a^2+b^2=s^2-2.88\), so \(s^2-2.88+2.4s+2.88=12.25\), that is \(s^2+2.4s-12.25=0\)."),
           ("M", 1, r"$$(s-2.5)(s+4.9)=0,\quad s=2.5$$"),
           ("M", 1, r"\(a\) and \(b\) add to 2.5 and multiply to 1.44, so they are 0.9 and 1.6. The top is above 2.5 m, so \(b=1.6\)."),
           ("A", 1, r"$$1.2+1.6=2.8$$")], "21/10")],
    [fs(top508)]))

# ------------------------------------------------------------------ g2-l5-753 (d4): the four triangles of a trapezium
t, h, p = F(2), F(10), F(1)
A, B, D = (F(0), F(0)), (3 * t, F(0)), (p, h)
C = (p + 2 * t, h)                                         # AB : DC = 3 : 2
O = meet(A, C, B, D)
assert area([A, O, B]) == 18 and area([C, O, D]) == 8
aod753, trap753 = area([A, O, D]), area([A, B, C, D])
abp753 = {area([A, B, (D[0] + F(i, 7) * (C[0] - D[0]), h)]) for i in range(8)}
assert (O[0] - A[0]) / (C[0] - O[0]) == F(3, 2)
assert (aod753, trap753) == (12, 50) and abp753 == {30}
REWRITES.append(("g2-l5-753", 4, "The four triangles of a trapezium",
    r"\(ABCD\) is a trapezium with \(AB\) parallel to \(DC\). Its diagonals \(AC\) and \(BD\) meet at \(O\). The area of triangle \(AOB\) is 18 cm² and the area of triangle \(COD\) is 8 cm².",
    [part("a", r"Find the ratio \(AO:OC\).", 2, "2.3", ratio("3:2"),
          [r"Triangles \(AOB\) and \(COD\) are similar.",
           r"Their areas are in the ratio \(18:8=9:4\). What is the ratio of their lengths?"],
          [("M", 1, r"\(AB\parallel DC\), so triangles \(AOB\) and \(COD\) are similar, with areas in the ratio \(9:4\)."),
           ("A", 1, r"Lengths are in the ratio \(3:2\), so \(AO:OC=3:2\).")], "9:4"),
     part("b", r"Find the area of triangle \(AOD\), in cm².", 1, "2.3", num(fs(aod753)),
          [r"Triangles \(AOD\) and \(COD\) have the same height from \(D\).",
           r"Their bases \(AO\) and \(OC\) are in the ratio \(3:2\)."],
          [("A", 1, r"Same height from \(D\), so area \(AOD=\frac{3}{2}\times8=12\)")], "8"),
     part("c", r"Find the area of the trapezium, in cm².", 1, "2.3", num(fs(trap753)),
          [r"Triangle \(BOC\) has the same area as triangle \(AOD\). Why?",
           r"Triangles \(ABD\) and \(ABC\) have the same base and the same height."],
          [("A", 1, r"Triangle \(BOC\) also has area 12 cm² (\(ABD\) and \(ABC\) have equal areas). \(18+8+12+12=50\)")], "38"),
     part("d", r"\(P\) is any point on \(DC\). Find the area of triangle \(ABP\), in cm².", 3, "2.5", num("30"),
          [r"The height of triangle \(ABP\) is the height of the trapezium, wherever \(P\) is on \(DC\).",
           r"The trapezium has area \(\frac{1}{2}(AB+DC)h=50\), and \(AB:DC=3:2\)."],
          [("M", 1, r"\(AB:DC=AO:OC=3:2\), so \(AB=\frac{3}{5}(AB+DC)\)."),
           ("M", 1, r"Triangle \(ABP\) has base \(AB\) and the trapezium's height \(h\): area \(=\frac{1}{2}AB\times h=\frac{3}{5}\times\frac{1}{2}(AB+DC)h\)."),
           ("A", 1, r"$$\frac{3}{5}\times50=30$$")], "25")],
    ["3:2", aod753, trap753, 30]))

# ------------------------------------------------------------------ g2-l5-762 (d5): three lines through a point
# Small triangles on BC, CA, AB have length ratios a, b, c to ABC with a + b + c = 1 (here 2:3:7).
a, b, c = F(2, 12), F(3, 12), F(7, 12)
A, B, C = (F(0), F(0)), (F(24), F(0)), (F(9), F(12))       # BC = 24; any triangle works for areas
whole = area([A, B, C])
Pp = tuple(a * A[i] + b * B[i] + c * C[i] for i in (0, 1))
def through(pt, u, v):                                     # line through pt parallel to uv
    return pt, (pt[0] + v[0] - u[0], pt[1] + v[1] - u[1])
lbc, lca, lab = through(Pp, B, C), through(Pp, C, A), through(Pp, A, B)
on_bc = area([Pp, meet(*lca, B, C), meet(*lab, B, C)])
on_ca = area([Pp, meet(*lab, C, A), meet(*lbc, C, A)])
on_ab = area([Pp, meet(*lbc, A, B), meet(*lca, A, B)])
para_A = area([A, meet(*lca, A, B), Pp, meet(*lab, A, C)])
scale762 = F(4) / on_bc                                    # make the smallest triangle 4 cm²
assert (on_bc, on_ca, on_ab) == (whole * a * a, whole * b * b, whole * c * c)
assert (on_bc * scale762, on_ca * scale762, on_ab * scale762) == (4, 9, 49)
side_bc_small = 24 * a                                     # = 4 cm when BC = 24 cm
assert side_bc_small == 4 and whole * scale762 == 144 and para_A * scale762 == 42
REWRITES.append(("g2-l5-762", 5, "Three lines through a point in a triangle",
    r"\(P\) is a point inside triangle \(ABC\). Through \(P\), three straight lines are drawn: one parallel to \(BC\), one parallel to \(CA\) and one parallel to \(AB\). They cut triangle \(ABC\) into three small triangles, each with a vertex at \(P\), and three parallelograms, one at each vertex of \(ABC\). The small triangle with a side on \(BC\) has area 4 cm², the one with a side on \(CA\) has area 9 cm², and the one with a side on \(AB\) has area 49 cm². The side of the 4 cm² triangle that lies on \(BC\) is 4 cm long.",
    [part("a", r"Each small triangle is similar to triangle \(ABC\). Find the length of the side of the 49 cm² triangle that is parallel to \(BC\), in cm.", 2, "2.3",
          num("14"),
          [r"Compare the areas of the 4 cm² and 49 cm² triangles.",
           r"Areas \(4:49\) means lengths \(2:7\)."],
          [("M", 1, r"Area ratio \(4:49\), so length ratio \(2:7\)."),
           ("A", 1, r"$$4\times\frac{7}{2}=14$$")], "49"),
     part("b", r"Find the length of the side of the 9 cm² triangle that is parallel to \(BC\), in cm.", 1, "2.3",
          num("6"),
          [r"Compare the areas 4 and 9.", r"Length ratio \(2:3\)."],
          [("A", 1, r"$$4\times\frac{3}{2}=6$$")], "9"),
     part("c", r"Find the area of triangle \(ABC\), in cm².", 3, "2.3", num(fs(whole * scale762)),
          [r"Walk along \(BC\). It is split into three pieces. Match each piece with a side of one of the small triangles.",
           r"The two outer pieces of \(BC\) are opposite sides of parallelograms, equal to sides of the other two small triangles."],
          [("M", 1, r"\(BC\) is made of the 4 cm side of the triangle on \(BC\) and two sides of parallelograms, which equal the sides of the other two triangles parallel to \(BC\)."),
           ("M", 1, r"$$BC=4+6+14=24\text{ cm}$$"),
           ("A", 1, r"Triangle \(ABC\) is the 4 cm² triangle enlarged by \(\frac{24}{4}=6\): \(4\times36=144\)")], "62"),
     part("d", r"Find the area of the parallelogram at vertex \(A\), in cm².", 2, "2.5", num(fs(para_A * scale762)),
          [r"The line through \(P\) parallel to \(BC\) cuts off a triangle at \(A\). What is it made of?",
           r"It is the parallelogram at \(A\) plus the 9 cm² and 49 cm² triangles, and its side parallel to \(BC\) is \(6+14\) cm."],
          [("M", 1, r"The triangle cut off at \(A\) has side \(6+14=20\) cm parallel to \(BC\), so its area is \(4\times\left(\frac{20}{4}\right)^2=100\) cm²."),
           ("A", 1, r"$$100-9-49=42$$")], "28")],
    ["14", "6", fs(whole * scale762), fs(para_A * scale762)]))

# ------------------------------------------------------------------ g2-l5-763 (d4): a square and its image overlap
square = [(F(0), F(0)), (F(4), F(0)), (F(4), F(4)), (F(0), F(4))]
centre = (F(8), F(0))
img = scale(square, centre, F(3, 2))
corner763 = img[3][0]
overlap = lambda k: area(intersect(scale(square, centre, k), square)) if intersect(scale(square, centre, k), square) else F(0)
touch763 = min(F(i, 100) for i in range(1, 100) if overlap(F(i, 100)) > 0) - F(1, 100)
assert overlap(touch763) == 0 and overlap(touch763 + F(1, 1000)) > 0
k763 = one(F(i, 100) for i in range(51, 100) if overlap(F(i, 100)) == 6)
assert (corner763, overlap(F(3, 2)), touch763, k763) == (-4, 8, F(1, 2), F(3, 4))
REWRITES.append(("g2-l5-763", 4, "A square and its image overlap",
    r"The square \(S\) has vertices \((0,0)\), \((4,0)\), \((4,4)\) and \((0,4)\). It is enlarged with centre \((8,0)\) and scale factor \(k\), where \(k>0\).",
    [part("a", r"For \(k=\frac{3}{2}\), find the \(x\)-coordinate of the image of the vertex \((0,4)\).", 1, "2.4", num(fs(corner763)),
          [r"The image is \(\frac{3}{2}\) times as far from the centre, in the same direction.",
           r"From \((8,0)\) to \((0,4)\) is 8 left and 4 up."],
          [("A", 1, r"12 left and 6 up from \((8,0)\): \((-4,6)\), so \(-4\)")], "-8"),
     part("b", r"For \(k=\frac{3}{2}\), find the area of the region where \(S\) and its image overlap.", 2, "2.4", num(fs(overlap(F(3, 2)))),
          [r"Find where the image's sides are. Its right side is the image of the side \(x=4\).",
           r"The image runs from \(x=-4\) to \(x=2\) and from \(y=0\) to \(y=6\)."],
          [("M", 1, r"The image has \(-4\le x\le2\) and \(0\le y\le6\)."),
           ("A", 1, r"Overlap: \(0\le x\le2\), \(0\le y\le4\), area \(2\times4=8\)")], "12"),
     part("c", r"Find the value of \(k\) for which the image just touches \(S\) without overlapping it.", 1, "2.4", frac(fs(touch763), fs(touch763)),
          [r"For a small \(k\) the image is near the centre \((8,0)\). Which side of the image comes closest to \(S\)?",
           r"The left side of the image is at \(x=8-8k\)."],
          [("A", 1, r"\(8-8k=4\), so \(k=\frac{1}{2}\)")], "1/3"),
     part("d", r"For a value of \(k\) between \(\frac{1}{2}\) and 1, the overlap has area 6. Find this value of \(k\).", 3, "2.4", frac(fs(k763), fs(k763)),
          [r"For \(\frac{1}{2}<k<1\), write the width and the height of the overlap in terms of \(k\).",
           r"Width \(4-(8-8k)\), height \(4k\)."],
          [("M", 1, r"The image has \(8-8k\le x\le8-4k\) and \(0\le y\le4k\); for \(\frac{1}{2}<k<1\), \(8-4k>4\) and \(4k<4\)."),
           ("M", 1, r"$$4k(8k-4)=6\;\Rightarrow\;16k^2-8k-3=0$$"),
           ("A", 1, r"\((4k-3)(4k+1)=0\), so \(k=\frac{3}{4}\)")], "5/8")],
    [fs(corner763), fs(overlap(F(3, 2))), fs(touch763), fs(k763)]))

# ------------------------------------------------------------------ g2-l5-764 (d5): crossing wires
def cross_height(a, b, d):
    X = meet((0, a), (d, 0), (d, b), (0, 0))
    return X[1]


h764 = cross_height(6, 3, 9)
assert h764 == 2 and cross_height(6, 3, 15) == 2 and all(cross_height(6, 3, d) == 2 for d in range(1, 40))
pairs764 = [(a, b) for a in range(1, 200) for b in range(a + 1, 200) if cross_height(a, b, 10) == 3]
tall764 = one(b for a, b in pairs764)
assert pairs764 == [(4, 12)]
REWRITES.append(("g2-l5-764", 5, "Crossing wires",
    r"Two vertical poles stand on level ground. A straight wire runs from the top of each pole to the foot of the other pole, and the two wires cross at \(X\).",
    [part("a", r"The poles are 6 m and 3 m tall and stand 9 m apart. Find the height of \(X\) above the ground, in m.", 4, "2.5", num(fs(h764)),
          [r"Let \(X\) be \(h\) m high and \(d\) m from the 6 m pole, measured along the ground. Use two pairs of similar triangles.",
           r"Each wire gives a similar-triangle equation linking \(h\) and \(d\)."],
          [("M", 1, r"Wire from the top of the 3 m pole to the foot of the 6 m pole: \(\frac{h}{d}=\frac{3}{9}\)."),
           ("M", 1, r"Wire from the top of the 6 m pole to the foot of the 3 m pole: \(\frac{h}{9-d}=\frac{6}{9}\)."),
           ("M", 1, r"\(d=3h\) and \(9-d=1.5h\), so \(4.5h=9\)."),
           ("A", 1, r"$$h=2$$")], "9/2"),
     part("b", r"The poles are moved so that they stand 15 m apart. Their heights do not change. Find the height of \(X\) now, in m.", 2, "2.5", num("2"),
          [r"Redo part (a) with the distance written as \(w\) instead of 9.",
           r"Add the two fractions \(\frac{d}{w}\) and \(\frac{w-d}{w}\)."],
          [("M", 1, r"From the two wires, \(\frac{h}{6}=\frac{w-d}{w}\) and \(\frac{h}{3}=\frac{d}{w}\); adding gives \(\frac{h}{6}+\frac{h}{3}=1\), whatever \(w\) is."),
           ("A", 1, r"So \(h=2\) again: the distance apart does not matter.")], "10/3"),
     part("c", r"Two other poles have different heights, each a whole number of metres, and their wires cross 3 m above the ground. Find the height of the taller pole, in m.", 2, "2.5", num(str(tall764)),
          [r"Part (b) gives \(\frac{h}{a}+\frac{h}{b}=1\) for poles of heights \(a\) and \(b\).",
           r"\(\frac{1}{a}+\frac{1}{b}=\frac{1}{3}\) can be rearranged to \((a-3)(b-3)=9\)."],
          [("M", 1, r"\(\frac{3}{a}+\frac{3}{b}=1\) gives \(ab-3a-3b=0\), that is \((a-3)(b-3)=9\)."),
           ("A", 1, r"\(9=1\times9\) or \(3\times3\); the heights differ, so they are 4 m and 12 m. The taller is 12 m.")], "6")],
    [h764, "2", tall764]))

# ------------------------------------------------------------------ g2-l5-766 (d4): two overlapping squares
A, B, C, D, O = (0, 0), (12, 0), (12, 12), (0, 12), (6, 6)
X = (F(8), F(0))                                            # BX = 4
dx, dy = X[0] - 6, X[1] - 6
t766 = (12 - F(6)) / (-dy)                                  # OY is OX turned through 90 degrees: (-dy, dx)
Y = (6 - dy * t766, 6 + dx * t766)
assert Y[0] == 12
cy766, by766 = 12 - Y[1], Y[1]
lx2 = dx * dx + dy * dy
def inside_second(pt):
    # in the second square iff the components along OX and OY are between 0 and 12
    px, py = F(pt[0]) - 6, F(pt[1]) - 6
    along_u, along_v = px * dx + py * dy, px * (-dy) + py * dx   # each is |OX| times the component
    return 0 <= along_u and along_u ** 2 <= 144 * lx2 and 0 <= along_v and along_v ** 2 <= 144 * lx2
assert inside_second(B) and inside_second(X) and inside_second(Y)   # so the overlap is exactly OXBY
overlap766 = area([O, X, B, Y])
assert (cy766, by766, overlap766, overlap766 - area([X, B, Y])) == (4, 8, 36, 20)
REWRITES.append(("g2-l5-766", 4, "Two overlapping squares",
    r"\(ABCD\) is a square with sides of 12 cm, with the corners in order, and its centre is \(O\). A second square, also with sides of 12 cm, has one vertex at \(O\). Its two sides from \(O\) cross the first square: one crosses \(AB\) at \(X\) and the other crosses \(BC\) at \(Y\). \(BX=4\) cm.",
    [part("a", r"Find the length of \(CY\), in cm.", 2, "2.1", num(fs(cy766)),
          [r"\(\angle XOY=90^\circ\) and \(\angle BOC=90^\circ\). Compare triangles \(OBX\) and \(OCY\).",
           r"\(OB=OC\), \(\angle OBX=\angle OCY=45^\circ\) and \(\angle BOX=\angle COY\)."],
          [("M", 1, r"\(\angle BOX=90^\circ-\angle BOY=\angle COY\), \(OB=OC\) and \(\angle OBX=\angle OCY=45^\circ\), so triangles \(OBX\) and \(OCY\) are congruent (ASA)."),
           ("A", 1, r"$$CY=BX=4$$")], "8"),
     part("b", r"Find the length of \(BY\), in cm.", 1, "2.1", num(fs(by766)),
          [r"Use part (a).", r"\(BY=BC-CY\)."],
          [("A", 1, r"$$12-4=8$$")], "4"),
     part("c", r"Find the area of the region where the two squares overlap, in cm².", 3, "2.5", num(fs(overlap766)),
          [r"The overlap is the quadrilateral \(OXBY\). Split it with the line \(OB\).",
           r"Replace triangle \(OBX\) by the congruent triangle \(OCY\)."],
          [("M", 1, r"The overlap is \(OXBY\) = triangle \(OBX\) + triangle \(OBY\)."),
           ("M", 1, r"Triangle \(OBX\) has the same area as triangle \(OCY\), so the overlap has the same area as triangle \(OBC\)."),
           ("A", 1, r"Triangle \(OBC\) is a quarter of the square: \(\frac{144}{4}=36\)")], "48"),
     part("d", r"Find the area of triangle \(OXY\), in cm².", 1, "2.5", num(fs(overlap766 - area([X, B, Y]))),
          [r"Take triangle \(XBY\) away from the overlap.", r"Triangle \(XBY\) has a right angle at \(B\)."],
          [("A", 1, r"$$36-\frac{1}{2}\times4\times8=20$$")], "16")],
    [cy766, by766, overlap766, overlap766 - area([X, B, Y])]))

# ------------------------------------------------------------------ g2-l5-767 (d4): two squares in a right-angled triangle
s1 = one(F(n, 700) for n in range(1, 4200) if F(n, 700) / 8 + F(n, 700) / 6 == 1)   # corner (s, s) on x/8 + y/6 = 1
ratio767 = ((8 - s1) * s1) / (s1 * (6 - s1))
hgt = F(48, 10)
s2 = one(F(n, 3700) for n in range(1, 3700 * 6) if F(n, 3700) / 10 == (hgt - F(n, 3700)) / hgt)
assert (s1, ratio767, s2) == (F(24, 7), F(16, 9), F(120, 37))
REWRITES.append(("g2-l5-767", 4, "Two squares in a right-angled triangle",
    r"Triangle \(OPQ\) has a right angle at \(O\), with \(OP=8\) cm, \(OQ=6\) cm and \(PQ=10\) cm.",
    [part("a", r"A square has one vertex at \(O\), two of its sides along \(OP\) and \(OQ\), and the opposite vertex on \(PQ\). Find the length of a side of this square, in cm. Give your answer as a fraction.", 3, "2.2",
          frac(fs(s1), fs(s1)),
          [r"Above the square there is a small triangle similar to \(OPQ\).",
           r"With side \(s\), the triangle at \(Q\) has legs \(s\) and \(6-s\), in the same ratio as \(8:6\)."],
          [("M", 1, r"The triangle at \(Q\) has legs \(s\) (across) and \(6-s\) (up), and is similar to \(OPQ\)."),
           ("M", 1, r"$$\frac{6-s}{s}=\frac{6}{8}\;\Rightarrow\;24-4s=3s$$"),
           ("A", 1, r"$$s=\frac{24}{7}$$")], "3"),
     part("b", r"The square in part (a) leaves two small triangles, one at \(P\) and one at \(Q\). Find the area of the triangle at \(P\) as a fraction of the area of the triangle at \(Q\).", 2, "2.2",
          frac(fs(ratio767), fs(ratio767)),
          [r"Both small triangles are similar to \(OPQ\). Which sides of the two triangles correspond?",
           r"The side of the square is the shorter leg of the triangle at \(P\) and the longer leg of the triangle at \(Q\)."],
          [("M", 1, r"The square's side \(s\) is the side of the triangle at \(P\) matching \(OQ=6\) and the side of the triangle at \(Q\) matching \(OP=8\), so the length ratio is \(\frac{8}{6}=\frac{4}{3}\)."),
           ("A", 1, r"$$\left(\frac{4}{3}\right)^2=\frac{16}{9}$$")], "4/3"),
     part("c", r"A different square has one side lying along \(PQ\), and its other two vertices on \(OP\) and \(OQ\). Find the length of a side of this square, in cm. Give your answer as a fraction.", 3, "2.2",
          frac(fs(s2), fs(s2)),
          [r"Find the height of triangle \(OPQ\) from \(O\) to \(PQ\) first.",
           r"The triangle above the square, with the top side of the square as its base, is similar to \(OPQ\) with base \(PQ\)."],
          [("M", 1, r"Height from \(O\) to \(PQ\): \(\frac{6\times8}{10}=4.8\) cm."),
           ("M", 1, r"The small triangle above the square has base \(s\) and height \(4.8-s\): \(\frac{s}{10}=\frac{4.8-s}{4.8}\)."),
           ("A", 1, r"$$4.8s=48-10s,\quad s=\frac{48}{14.8}=\frac{120}{37}$$")], "24/7")],
    [fs(s1), fs(ratio767), fs(s2)]))

# ------------------------------------------------------------------ g2-l5-768 (d4): seeing yourself in a mirror
def mirror_point(src, eye, d):
    # mirror on x = 0, Mei at x = d. Equal angles: the light seems to come from the image of
    # her eye behind the mirror at (-d, eye); the reflection point is where src -> image crosses x = 0.
    return meet((d, src), (-d, eye), (0, 0), (0, 1))[1]


low768 = mirror_point(0, 150, 2)
high768 = mirror_point(160, 150, 2)
assert (low768, high768) == (75, 155)
assert mirror_point(160, 150, 3) - mirror_point(0, 150, 3) == 80
REWRITES.append(("g2-l5-768", 4, "Seeing yourself in a mirror",
    r"Mei is 160 cm tall and her eyes are 150 cm above the floor. She stands upright 2 m in front of a flat mirror fixed to a vertical wall. Light from a point of her body hits the mirror and reflects to her eyes, and the light makes the same angle with the mirror on the way in as on the way out.",
    [part("a", r"Find the height above the floor of the lowest point of the mirror that she needs in order to see her feet, in cm.", 3, "2.3", num(fs(low768)),
          [r"Draw the light from her feet to the mirror and on to her eyes. Two right-angled triangles meet at the point on the mirror.",
           r"The triangles are similar, and both have a horizontal side of 2 m."],
          [("M", 1, r"Let the light hit the mirror \(m\) cm above the floor. The triangle below (feet, foot of the wall, mirror point) and the triangle above (mirror point, eye level on the wall, eyes) have equal angles at the mirror, so they are similar."),
           ("M", 1, r"Both have a horizontal side of 2 m, so they are congruent: \(m=150-m\)."),
           ("A", 1, r"$$m=75$$")], "80"),
     part("b", r"Find the height above the floor of the highest point of the mirror that she needs in order to see the top of her head, in cm.", 1, "2.3", num(fs(high768)),
          [r"Use the same idea as in part (a).", r"The light meets the mirror halfway between her eyes and the top of her head."],
          [("A", 1, r"$$\frac{150+160}{2}=155$$")], "160"),
     part("c", r"Find the shortest length of mirror in which she can see the whole of her body, in cm.", 2, "2.3", num(fs(high768 - low768)),
          [r"Use parts (a) and (b).", r"The mirror must run from 75 cm to 155 cm."],
          [("M", 1, r"The mirror must reach from 75 cm up to 155 cm."),
           ("A", 1, r"$$155-75=80$$")], "160"),
     part("d", r"She steps back so that she is 3 m from the mirror. Find the shortest length of mirror in which she can now see the whole of her body, in cm.", 2, "2.5", num("80"),
          [r"In part (a), did the distance of 2 m affect the answer?",
           r"The two triangles always have equal horizontal sides."],
          [("M", 1, r"The two similar triangles still have equal horizontal sides (3 m each), so the light still meets the mirror halfway in height."),
           ("A", 1, r"The mirror is still 75 cm to 155 cm: 80 cm.")], "120")],
    [low768, high768, high768 - low768, 80]))

# ------------------------------------------------------------------ g2-l4-770 (d5): three reductions of a triangle
A, B, C = (F(0), F(0)), (F(24), F(0)), (F(6), F(12))       # area 144
tri = [A, B, C]
assert area(tri) == 144
halves = [scale(tri, v, F(1, 2)) for v in tri]
covered = sum(area(hh) for hh in halves)
pair_overlaps = [intersect(halves[i], halves[j]) for i in range(3) for j in range(i + 1, 3)]
assert all(not p or area(p) == 0 for p in pair_overlaps)
none770 = 144 - covered
twothirds = [scale(tri, v, F(2, 3)) for v in tri]
ab770 = area(intersect(twothirds[0], twothirds[1]))
threeq = [scale(tri, v, F(3, 4)) for v in tri]
all770 = area(intersect(intersect(threeq[0], threeq[1]), threeq[2]))
assert (none770, ab770, all770) == (36, 16, 9)
REWRITES.append(("g2-l4-770", 5, "Three reductions of one triangle",
    r"Triangle \(ABC\) has an area of 144 cm². It is reduced three times with the same scale factor: once with centre \(A\), once with centre \(B\) and once with centre \(C\). This gives three smaller triangles inside \(ABC\).",
    [part("a", r"The scale factor is \(\frac{1}{2}\). Find the area of the part of triangle \(ABC\) that is covered by none of the three smaller triangles, in cm².", 2, "2.4", num(fs(none770)),
          [r"Each smaller triangle has a vertex at a vertex of \(ABC\) and reaches the midpoints of two sides.",
           r"The three triangles do not overlap. What area does each have?"],
          [("M", 1, r"Each smaller triangle has area \(\left(\frac{1}{2}\right)^2\times144=36\) cm², and they meet only at the midpoints of the sides."),
           ("A", 1, r"$$144-3\times36=36$$")], "72"),
     part("b", r"The scale factor is \(\frac{2}{3}\) instead. Find the area of the region covered by both the triangle reduced with centre \(A\) and the triangle reduced with centre \(B\), in cm².", 2, "2.4", num(fs(ab770)),
          [r"Along \(AB\), the first triangle covers the part from \(A\) to \(\frac{2}{3}\) of the way to \(B\); the second covers from \(B\) to \(\frac{2}{3}\) of the way to \(A\). How long is the shared part?",
           r"The overlap is a triangle on \(AB\) with its other sides parallel to \(AC\) and \(BC\), so it is similar to \(ABC\)."],
          [("M", 1, r"Along \(AB\) the two triangles share the middle third. The overlap is bounded by this piece and by sides parallel to \(BC\) and to \(AC\), so it is similar to \(ABC\) with scale factor \(\frac{1}{3}\)."),
           ("A", 1, r"$$\left(\frac{1}{3}\right)^2\times144=16$$")], "64"),
     part("c", r"The scale factor is \(\frac{3}{4}\) instead. Find the area of the region covered by all three smaller triangles, in cm².", 2, "2.4", num(fs(all770)),
          [r"The triangle reduced with centre \(A\) covers the part of \(ABC\) whose distance from \(BC\) is at least \(\frac{1}{4}\) of the height from \(A\). Describe the other two in the same way.",
           r"The region is bounded by three lines, each parallel to a side of \(ABC\) at \(\frac{1}{4}\) of the height from it. Along any line parallel to a side, how much is left in the middle?"],
          [("M", 1, r"The region covered by all three is bounded by lines parallel to the three sides, each cutting off \(\frac{1}{4}\) of the matching height. It is a triangle similar to \(ABC\) (upside down), with scale factor \(1-3\times\frac{1}{4}=\frac{1}{4}\)."),
           ("A", 1, r"$$\left(\frac{1}{4}\right)^2\times144=9$$")], "16")],
    [none770, ab770, all770]))

# ------------------------------------------------------------------ g2-l5-772 (d4): folding a corner onto a corner
C, A, B = (F(0), F(0)), (F(0), F(6)), (F(8), F(0))
M = ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)
# perpendicular bisector of AB meets BC (the x-axis): points equidistant from A and B with y = 0
N = (one(F(n, 100) for n in range(0, 801) if F(n, 100) ** 2 + 36 == (8 - F(n, 100)) ** 2), F(0))
mn2 = (M[0] - N[0]) ** 2 + (M[1] - N[1]) ** 2
mn772 = F(15, 4)
assert mn772 ** 2 == mn2
folded772 = area([A, M, N, C])
cn772 = N[0]
assert (folded772, cn772) == (F(117, 8), F(7, 4))
REWRITES.append(("g2-l5-772", 4, "Folding a corner onto a corner",
    r"A paper triangle \(ABC\) has a right angle at \(C\), with \(AC=6\) cm, \(BC=8\) cm and \(AB=10\) cm. It is folded along a straight line so that \(A\) lands exactly on \(B\). The fold line meets \(AB\) at \(M\) and \(BC\) at \(N\).",
    [part("a", r"Find the length of the fold line \(MN\), in cm. Give your answer as a fraction.", 3, "2.3", frac(fs(mn772), fs(mn772)),
          [r"Where is \(M\), and what angle does the fold line make with \(AB\)?",
           r"\(M\) is the midpoint of \(AB\) and \(MN\perp AB\). Triangle \(BMN\) is similar to triangle \(BCA\)."],
          [("M", 1, r"\(A\) lands on \(B\), so the fold line is the perpendicular bisector of \(AB\): \(BM=5\) and \(\angle BMN=90^\circ\)."),
           ("M", 1, r"Triangles \(BMN\) and \(BCA\) share \(\angle B\) and have a right angle, so they are similar: \(\frac{MN}{CA}=\frac{BM}{BC}\)."),
           ("A", 1, r"$$MN=6\times\frac{5}{8}=\frac{15}{4}$$")], "3"),
     part("b", r"After folding, find the area of the shape that the paper covers, in cm². Give your answer as a fraction.", 3, "2.5", frac(fs(folded772), fs(folded772)),
          [r"After folding, does triangle \(BMN\) stick out from under the folded part?",
           r"The folded part \(AMNC\) lands exactly on top of triangle \(BMN\) and more, so the shape has the area of \(AMNC\)."],
          [("M", 1, r"Triangle \(AMN\) folds exactly onto triangle \(BMN\), so the paper covers the folded image of \(AMNC\), which has the same area as \(AMNC\)."),
           ("M", 1, r"Area of \(BMN=\frac{1}{2}\times5\times\frac{15}{4}=\frac{75}{8}\)."),
           ("A", 1, r"$$24-\frac{75}{8}=\frac{117}{8}$$")], "75/8"),
     part("c", r"Find the length of \(CN\), in cm. Give your answer as a fraction.", 2, "2.5", frac(fs(cn772), fs(cn772)),
          [r"Use the similar triangles from part (a) to find \(BN\).",
           r"\(\frac{BN}{BA}=\frac{BM}{BC}\)."],
          [("M", 1, r"$$BN=10\times\frac{5}{8}=\frac{25}{4}$$"),
           ("A", 1, r"$$CN=8-\frac{25}{4}=\frac{7}{4}$$")], "25/4")],
    [fs(mn772), fs(folded772), fs(cn772)]))

# ------------------------------------------------------------------ g2-l4-851 (d4): photos with whole-number sides
count851 = sum(1 for L in range(1, 1000) for W in [F(10 * L, 15)] if W.denominator == 1 and L * W < 1000)
assert count851 == 12
REWRITES.append(("g2-l4-851", 4, "Mixed: prints of a photo",
    r"A rectangular photo measures 15 cm by 10 cm.",
    [part("a", r"The photo is enlarged so that its longer side becomes 24 cm. Find the scale factor of the enlargement.", 1, "2.4",
          frac("8/5", "8/5"),
          [r"Compare the longer sides.", r"\(\frac{24}{15}\)"],
          [("A", 1, r"$$\frac{24}{15}=\frac{8}{5}$$")], "5/8"),
     part("b", r"Find the area of the enlarged photo, in cm².", 2, "2.4", num("384"),
          [r"Find the shorter side of the enlarged photo first.", r"\(10\times\frac{8}{5}\)"],
          [("M", 1, r"Shorter side \(=10\times\frac{8}{5}=16\) cm."),
           ("A", 1, r"$$24\times16=384$$")], "240"),
     part("c", r"A shop prints the photo in many sizes. Every print is an enlargement or a reduction of the original photo, or the original size, and both sides of every print are whole numbers of centimetres. How many different print sizes have an area of less than 1000 cm²?", 3, "2.5",
          num(str(count851)),
          [r"If the scale factor is \(k\), both \(15k\) and \(10k\) must be whole numbers. What does that force \(k\) to be?",
           r"\(15k-10k=5k\) is a whole number, so the prints measure \(3m\) cm by \(2m\) cm for whole numbers \(m\)."],
          [("M", 1, r"\(15k\) and \(10k\) whole means \(5k=15k-10k\) is whole, so \(k=\frac{m}{5}\) and the print is \(3m\) by \(2m\)."),
           ("M", 1, r"Area \(6m^2<1000\) gives \(m^2<166.7\), so \(m\le12\)."),
           ("A", 1, r"\(m=1,2,\ldots,12\): 12 sizes")], "6")],
    ["8/5", "384", count851]))
TOPICS_OVERRIDE["g2-l4-851"] = (["G2", "N1"], ["2.4", "1.2"])


if __name__ == "__main__":
    stage3_assets.install(ASSETS)
    code = run("g2", REWRITES, TOPICS_OVERRIDE, sys.argv)
    if not code and "--verify" not in sys.argv:
        stage3_assets.mark_text_only(
            BANK / "secondary_2/g2/v1", "g2-l4-503",
            "Rewritten on 20 Dec 2026 (stage 3): every value needed is stated in the text, so it is "
            "delivered without a figure.")
    sys.exit(code)
