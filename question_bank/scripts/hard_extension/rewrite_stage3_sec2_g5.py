"""Stage 3: rewrite overrated Secondary 2 G5 hard questions (20 December 2026).

Every answer below is recomputed by brute force or exact arithmetic, independently of the
worked solutions. Keys, outcomes, marks and number of parts are kept. Two questions already
met their anchor and are only relabelled (g5-l5-767, g5-l5-769).

    python rewrite_stage3_sec2_g5.py            # verify, write, metadata, packets, mock pins
    python rewrite_stage3_sec2_g5.py --verify   # verify only
"""
from __future__ import annotations

import sys
from fractions import Fraction as F
from math import isqrt

from lib import alg, frac, num, part
from stage3_sec2_common import one, run

REWRITES = []  # (key, difficulty, title, stem, parts, check); title None = kept as it is
TOPICS_OVERRIDE = {}


def pi_ans(n):
    n = F(n)
    s = str(n.numerator) if n.denominator == 1 else f"{n.numerator}/{n.denominator}"
    return alg("exact_surd", f"{s}\\pi", f"{s}\\pi")


def pi_str(n):
    assert F(n).denominator == 1
    return f"{F(n).numerator}\\pi"


def sqrt_exact(x):
    x = F(x)
    r = F(isqrt(x.numerator), isqrt(x.denominator))
    assert r * r == x, x
    return r


# Volumes and areas below are in units of pi where the name ends in _pi.
def sphere_vol_pi(r):
    return F(4, 3) * r ** 3


def cone_vol_pi(r, h):
    return F(1, 3) * r * r * h


# ------------------------------------------------------------------ g5-l4-519 (d4): a sphere cut in eight
def eighths_area_pi(r):
    # each piece: 1/8 of the sphere's surface plus three quarter-circles
    return 8 * (F(1, 8) * 4 * r * r + 3 * F(1, 4) * r * r)

r519 = one(r for r in range(1, 50) if eighths_area_pi(r) == 360)
REWRITES.append(("g5-l4-519", 4, "A sphere cut into eight",
    r"A solid sphere is cut into 8 identical pieces by three flat cuts through its centre, each cut at right angles to the other two. The total surface area of the 8 pieces is \(360\pi\) cm².",
    [part("a", r"Find the volume of the sphere. Leave your answer in terms of \(\pi\).", 4, "5.6",
          pi_ans(sphere_vol_pi(r519)),
          [r"Each cut makes new flat faces. What shape are they, and how big are they?",
           r"Each cut adds two circles of radius \(r\) to the surface area."],
          [("M", 1, r"Each cut adds two flat circles of radius \(r\), so the three cuts add \(3\times2\pi r^2=6\pi r^2\)."),
           ("M", 1, r"$$4\pi r^2+6\pi r^2=360\pi\;\Rightarrow\;r^2=36$$"),
           ("M", 1, r"$$r=6$$"),
           ("A", 1, r"$$V=\frac{4}{3}\pi\times6^3=288\pi$$")], "972\\pi")],
    [pi_str(sphere_vol_pi(r519))]))

# ------------------------------------------------------------------ g5-l4-521 (d4): many small balls
# n balls of radius R/k need n = k^3; their total surface area is n/k^2 = k times the original.
n521 = one(k ** 3 for k in range(1, 30) if F(k ** 3, k * k) == 4)
REWRITES.append(("g5-l4-521", 3, "Recasting into small balls",
    r"A solid metal sphere is melted down and recast into \(n\) identical smaller solid spheres. No metal is lost. The total surface area of the \(n\) small spheres is 4 times the surface area of the original sphere.",
    [part("a", r"Find \(n\).", 4, "5.6", num(str(n521)),
          [r"Let the radii be \(R\) and \(r\). Write one equation for the volumes and one for the surface areas.",
           r"Divide one equation by the other to compare \(r\) with \(R\)."],
          [("M", 1, r"Volumes: \(n\times\frac{4}{3}\pi r^3=\frac{4}{3}\pi R^3\), so \(nr^3=R^3\)."),
           ("M", 1, r"Surface areas: \(n\times4\pi r^2=4\times4\pi R^2\), so \(nr^2=4R^2\)."),
           ("M", 1, r"Dividing: \(r=\frac{R^3}{4R^2}=\frac{R}{4}\)."),
           ("A", 1, r"\(n=\frac{R^3}{r^3}=4^3=64\)")], "16")],
    [n521]))

# ------------------------------------------------------------------ g5-l5-508 (d5): a cone and a cylinder
rh508 = one((r, h) for r in range(1, 300) for h in range(1, 300)
            if r * r * h - cone_vol_pi(r, h) == 192 and isqrt(r * r + h * h) ** 2 == r * r + h * h)
l508 = isqrt(rh508[0] ** 2 + rh508[1] ** 2)
tsa508 = rh508[0] * l508 + rh508[0] ** 2
REWRITES.append(("g5-l5-508", 4, "A cone and a cylinder",
    r"A solid cylinder and a solid cone have the same base radius, \(r\) cm, and the same height, \(h\) cm, where \(r\) and \(h\) are whole numbers. The volume of the cylinder is \(192\pi\) cm³ more than the volume of the cone. The slant height of the cone is also a whole number of cm.",
    [part("a", r"Find the total surface area of the cone, including its base. Leave your answer in terms of \(\pi\).", 6, "5.6",
          pi_ans(tsa508),
          [r"The cone's volume is \(\frac{1}{3}\) of the cylinder's. Use the difference to find \(r^2h\).",
           r"\(r^2h=288=2^5\times3^2\), so \(r^2\) must divide 288. Try each possible \(r\) and check the slant height."],
          [("M", 1, r"\(\pi r^2h-\frac{1}{3}\pi r^2h=\frac{2}{3}\pi r^2h=192\pi\), so \(r^2h=288\)."),
           ("M", 1, r"\(288=2^5\times3^2\), so \(r^2\) divides 288 when \(r=1,2,3,4,6\) or 12."),
           ("M", 1, r"The heights are then 288, 72, 32, 18, 8 and 2."),
           ("M", 1, r"\(r^2+h^2\) must be a perfect square, and only \(6^2+8^2=100\) is."),
           ("M", 1, r"So \(r=6\), \(h=8\) and the slant height is 10 cm."),
           ("A", 1, r"$$\pi\times6\times10+\pi\times6^2=96\pi$$")], "60\\pi")],
    [pi_str(tsa508)]))

# ------------------------------------------------------------------ g5-l4-757 (d4): a cone inside a sphere
R757 = one(F(t, 10) for t in range(1, 500) if (16 - F(t, 10)) ** 2 + 8 ** 2 == F(t, 10) ** 2)
share757 = cone_vol_pi(8, 16) / sphere_vol_pi(R757)
REWRITES.append(("g5-l4-757", 4, "A cone inside a sphere",
    r"A solid cone has base radius 8 cm and height 16 cm. Its vertex and the whole circle of its base lie on the surface of a sphere.",
    [part("a", r"Find the radius of the sphere, in cm.", 3, "5.6", num(str(R757), u="cm"),
          [r"Draw the cross-section through the vertex and the centre of the base. The centre of the sphere lies on the cone's axis.",
           r"If the sphere's radius is \(R\), its centre is \(16-R\) cm above the centre of the base. Join the centre to the edge of the base."],
          [("M", 1, r"The centre \(O\) of the sphere is on the axis, \(R\) cm below the vertex, so \(16-R\) cm above the centre of the base."),
           ("M", 1, r"\(O\) is \(R\) cm from the edge of the base: \((16-R)^2+8^2=R^2\)."),
           ("A", 1, r"\(256-32R+64=0\), so \(R=10\).")], "8"),
     part("b", r"What fraction of the volume of the sphere does the cone take up? Give your answer as a fraction in its simplest form.", 2, "5.6",
          frac(f"{share757.numerator}/{share757.denominator}", rf"\frac{{{share757.numerator}}}{{{share757.denominator}}}"),
          [r"Find the volume of the cone and the volume of the sphere, both in terms of \(\pi\).",
           r"Cone: \(\frac{1}{3}\pi\times8^2\times16\). Sphere: \(\frac{4}{3}\pi\times10^3\)."],
          [("M", 1, r"$$\frac{\frac{1}{3}\pi\times64\times16}{\frac{4}{3}\pi\times1\,000}=\frac{1\,024}{4\,000}$$"),
           ("A", 1, r"$$\frac{32}{125}$$")], "8/25")],
    [R757, f"{share757.numerator}/{share757.denominator}"]))
TOPICS_OVERRIDE["g5-l4-757"] = (["G5", "G4"], ["5.6", "4.1"])

# ------------------------------------------------------------------ g5-l4-758 (d4): a burning candle
def burnt(height_left):
    """Fraction of the candle burnt when height_left cm remain (the burnt part is a top cone)."""
    return cone_vol_pi(F(12 - height_left), 12 - height_left) / cone_vol_pi(F(12), 12)

total758 = 10 / burnt(6)
more758 = total758 - 10
t758 = burnt(3) * total758
REWRITES.append(("g5-l4-758", 4, "A burning candle",
    r"A candle is a solid cone 12 cm tall, standing on its base with its vertex at the top. When lit, it burns down from the top, using up the same volume of wax every minute. The top of the part that is left is always flat and parallel to the base. It takes 10 minutes for the height of the candle to fall from 12 cm to 6 cm.",
    [part("a", r"How many more minutes does it take for the rest of the candle to burn away?", 4, "5.6",
          num(str(more758), u="min"),
          [r"The wax burnt in the first 10 minutes is a small cone at the top. How does its volume compare with the whole candle?",
           r"The small cone has half the height of the candle and the same shape."],
          [("M", 1, r"The wax burnt is a cone of height 6 cm, similar to the whole candle, with half its height."),
           ("M", 1, r"So it is \(\left(\frac{1}{2}\right)^3=\frac{1}{8}\) of the candle."),
           ("M", 1, r"\(\frac{1}{8}\) of the candle burns in 10 minutes, so the whole candle burns in 80 minutes."),
           ("A", 1, r"\(80-10=70\) more minutes.")], "10"),
     part("b", r"How many minutes after it is lit is the candle 3 cm tall?", 2, "5.6", num(str(float(t758)), u="min"),
          [r"When the candle is 3 cm tall, the wax burnt is a cone 9 cm tall.",
           r"What fraction of the candle is a similar cone 9 cm tall?"],
          [("M", 1, r"The burnt cone is 9 cm tall, so it is \(\left(\frac{9}{12}\right)^3=\frac{27}{64}\) of the candle."),
           ("A", 1, r"$$\frac{27}{64}\times80=33.75$$")], "15")],
    [more758, t758]))

# ------------------------------------------------------------------ g5-l4-759 (d4): a cylinder inside a cone
def cone_radius_at(y):          # cone of radius 6, height 12, at height y above the base
    return 6 * (12 - F(y)) / 12

h759 = one(F(t, 10) for t in range(1, 120) if cone_radius_at(F(t, 10)) == 2)
x759 = one(F(t, 10) for t in range(1, 60)
           if 2 * F(t, 10) * one(F(u, 10) for u in range(0, 121) if cone_radius_at(F(u, 10)) == F(t, 10)) == 36)
REWRITES.append(("g5-l4-759", 3, "A cylinder inside a cone",
    r"A solid cone has base radius 6 cm and height 12 cm. A cylinder stands on the base of the cone, with the same axis as the cone, and the circle at the top of the cylinder touches the curved surface of the cone all the way round.",
    [part("a", r"The cylinder has radius 2 cm. Find its height, in cm.", 2, "5.6", num(str(h759), u="cm"),
          [r"Look at the cross-section through the axis. The top corner of the cylinder lies on the slant edge of the cone.",
           r"Going up the cone, its radius shrinks by 1 cm for every 2 cm of height."],
          [("M", 1, r"By similar triangles, at height \(h\) the cone's radius is \(6-\frac{h}{2}\)."),
           ("A", 1, r"\(6-\frac{h}{2}=2\), so \(h=8\).")], "4"),
     part("b", r"A different cylinder, fitted inside the cone in the same way, has a curved surface area of \(36\pi\) cm². Find its radius, in cm.", 3, "5.6",
          num(str(x759), u="cm"),
          [r"As in part (a), write the height of a cylinder of radius \(x\) in terms of \(x\).",
           r"A cylinder of radius \(x\) has height \(12-2x\). Its curved surface area is \(2\pi\times\text{radius}\times\text{height}\)."],
          [("M", 1, r"Height \(=12-2x\), so \(2\pi x(12-2x)=36\pi\)."),
           ("M", 1, r"$$x^2-6x+9=0\;\Rightarrow\;(x-3)^2=0$$"),
           ("A", 1, r"$$x=3$$")], "6")],
    [h759, x759]))
TOPICS_OVERRIDE["g5-l4-759"] = (["G5", "G2", "N7"], ["5.6", "2.3", "7.9"])

# ------------------------------------------------------------------ g5-l4-762 (d4): a leaning pyramid
P = {"A": (0, 0, 0), "B": (6, 0, 0), "C": (6, 15, 0), "D": (0, 15, 0), "V": (0, 0, 8)}

def tri_area(p, q, r):
    u = [q[i] - p[i] for i in range(3)]
    v = [r[i] - p[i] for i in range(3)]
    c = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
    return sqrt_exact(sum(x * x for x in c)) / 2

vbc = tri_area(P["V"], P["B"], P["C"])
tsa762 = (vbc + tri_area(P["V"], P["A"], P["B"]) + tri_area(P["V"], P["A"], P["D"])
          + tri_area(P["V"], P["C"], P["D"]) + 6 * 15)
REWRITES.append(("g5-l4-762", 4, "A pyramid leaning over a corner",
    r"A solid pyramid \(VABCD\) has a rectangular base \(ABCD\) with \(AB=6\) cm and \(BC=15\) cm. Its vertex \(V\) is directly above the corner \(A\), with \(VA=8\) cm.",
    [part("a", r"Find the area of triangle \(VBC\), in cm².", 3, "5.6", num(str(vbc), u="cm²"),
          [r"Find \(VB\) and \(VC\). Then check whether triangle \(VBC\) has a right angle.",
           r"Compare \(VB^2+BC^2\) with \(VC^2\)."],
          [("M", 1, r"\(VB=\sqrt{8^2+6^2}=10\), and \(VC^2=VA^2+AC^2=64+(36+225)=325\)."),
           ("M", 1, r"\(VB^2+BC^2=100+225=325=VC^2\), so angle \(VBC=90^\circ\)."),
           ("A", 1, r"Area \(=\frac{1}{2}\times15\times10=75\) cm².")], "60"),
     part("b", r"Find the total surface area of the pyramid, in cm².", 3, "5.6", num(str(tsa762), u="cm²"),
          [r"The pyramid has five faces. Two of the triangles have a right angle at \(A\).",
           r"Triangle \(VCD\) has a right angle at \(D\), just as triangle \(VBC\) has one at \(B\)."],
          [("M", 1, r"\(VAB=\frac{1}{2}\times6\times8=24\), \(VAD=\frac{1}{2}\times15\times8=60\), base \(=6\times15=90\)."),
           ("M", 1, r"\(VD=\sqrt{8^2+15^2}=17\) and angle \(VDC=90^\circ\), so \(VCD=\frac{1}{2}\times6\times17=51\)."),
           ("A", 1, r"$$24+60+75+51+90=300$$")], "270")],
    [vbc, tsa762]))
TOPICS_OVERRIDE["g5-l4-762"] = (["G5", "G4"], ["5.6", "4.2"])

# ------------------------------------------------------------------ g5-l4-765 (d4): a rolling cone
l765 = sqrt_exact(6 ** 2 + 8 ** 2)
trips765 = min(k for k in range(1, 100) if (k * 2 * l765 / (2 * 6)).denominator == 1)
REWRITES.append(("g5-l4-765", 4, "A rolling cone",
    r"A solid cone has base radius 6 cm and height 8 cm. It lies on its side on a flat table and rolls without slipping, with its vertex staying at the same point on the table.",
    [part("a", r"As the cone rolls once all the way round, its curved surface touches a region of the table. Find the area of this region. Leave your answer in terms of \(\pi\).", 2, "5.6",
          pi_ans(l765 ** 2),
          [r"The cone touches the table along a straight line from its vertex to the edge of its base. How long is that line?",
           r"The region is a circle, and its radius is the slant height of the cone."],
          [("M", 1, r"The cone touches the table along a slant height, \(\sqrt{6^2+8^2}=10\) cm, which sweeps round the vertex."),
           ("A", 1, r"Area \(=\pi\times10^2=100\pi\) cm².")], "60\\pi"),
     part("b", r"At the start, a point \(P\) on the edge of the base touches the table. What is the smallest number of complete trips round that the cone must make for \(P\) to touch the table again at the same point where it started?", 3, "5.6",
          num(str(trips765)),
          [r"In one trip round, the edge of the base rolls along a circle of radius 10 cm. Compare that distance with the circumference of the base.",
           r"Find how many times the base turns in one trip."],
          [("M", 1, r"In one trip, the edge of the base rolls \(2\pi\times10=20\pi\) cm."),
           ("M", 1, r"The base has circumference \(12\pi\) cm, so it turns \(\frac{20\pi}{12\pi}=\frac{5}{3}\) times in each trip."),
           ("A", 1, r"\(P\) is back at its starting point when the number of turns is a whole number: after 3 trips (5 turns).")], "5")],
    [pi_str(l765 ** 2), trips765]))
TOPICS_OVERRIDE["g5-l4-765"] = (["G5", "G4"], ["5.6", "4.1"])

# ------------------------------------------------------------------ g5-l5-755 (d4): a lampshade
def frustum_curved_pi(s):       # radii 6 and 9: whole cone slant L with L/9 = (L - s)/6
    L = 9 * s / 3
    return 9 * L - 6 * (L - s)

s755 = one(F(t, 10) for t in range(1, 200) if frustum_curved_pi(F(t, 10)) == 75)
h755 = sqrt_exact(s755 ** 2 - 3 ** 2)
H755 = h755 * 9 / (9 - 6)
small755 = cone_vol_pi(6, H755 - h755)
frustum755 = cone_vol_pi(9, H755) - small755
REWRITES.append(("g5-l5-755", 4, "A lampshade",
    r"A lampshade is the curved surface of a frustum: a cone with its top cut off by a cut parallel to its base. The top circle of the lampshade has radius 6 cm and the bottom circle has radius 9 cm. The area of the curved surface is \(75\pi\) cm². Leave your answers in terms of \(\pi\) where needed.",
    [part("a", r"Find the slant length of the lampshade (the distance between its two circles, measured along the surface), in cm.", 3, "5.6",
          num(str(s755), u="cm"),
          [r"Complete the cone. The small cone that was cut off is similar to the whole cone.",
           r"If the slant length is \(s\), the whole cone has slant height \(3s\) and the small cone \(2s\)."],
          [("M", 1, r"The two cones are similar with radii 6 and 9, so their slant heights are \(2s\) and \(3s\)."),
           ("M", 1, r"$$\pi\times9\times3s-\pi\times6\times2s=15\pi s=75\pi$$"),
           ("A", 1, r"$$s=5$$")], "3"),
     part("b", r"Find the height of the lampshade, in cm.", 1, "5.6", num(str(h755), u="cm"),
          [r"In the cross-section, the slant side is 5 cm and the radius changes by 3 cm.",
           r"Use Pythagoras' theorem."],
          [("B", 1, r"$$\sqrt{5^2-(9-6)^2}=4$$")], "5"),
     part("c", r"Find the height of the whole cone before its top was cut off, in cm.", 1, "5.6", num(str(H755), u="cm"),
          [r"The whole cone's slant height is 3 times the slant length of the lampshade.",
           r"Heights scale in the same way as slant heights."],
          [("B", 1, r"The whole cone's slant height is \(3\times5=15\) cm, so its height is \(3\times4=12\) cm.")], "8"),
     part("d", r"Find the volume of the small cone that was cut off.", 1, "5.6", pi_ans(small755),
          [r"The small cone has radius 6 cm.",
           r"Its height is the height of the whole cone minus the height of the lampshade."],
          [("B", 1, r"Height \(12-4=8\) cm: \(\frac{1}{3}\pi\times6^2\times8=96\pi\) cm³.")], "324\\pi"),
     part("e", r"Find the volume of the space inside the lampshade, between its two circles.", 2, "5.6", pi_ans(frustum755),
          [r"Subtract the small cone from the whole cone.",
           r"The whole cone has radius 9 cm and height 12 cm."],
          [("M", 1, r"Whole cone: \(\frac{1}{3}\pi\times9^2\times12=324\pi\) cm³."),
           ("A", 1, r"$$324\pi-96\pi=228\pi$$")], "312\\pi")],
    [s755, h755, H755, pi_str(small755), pi_str(frustum755)]))

# ------------------------------------------------------------------ g5-l5-766 (d5): a triangle spun about its hypotenuse
AC, BC, AB = 15, 20, 25
assert AC ** 2 + BC ** 2 == AB ** 2
d766 = F(AC * BC, AB)                                       # distance from C to AB
cut = F(AC * AC, AB)                                       # foot of the perpendicular, from A
vol766 = cone_vol_pi(d766, cut) + cone_vol_pi(d766, AB - cut)
sa766 = d766 * AC + d766 * BC
diff766 = cone_vol_pi(BC, AC) - vol766
REWRITES.append(("g5-l5-766", 4, "A triangle spun about its longest side",
    r"Triangle \(ABC\) has a right angle at \(C\), with \(AC=15\) cm, \(BC=20\) cm and \(AB=25\) cm. The triangle is turned through a full circle about the line \(AB\), so that it sweeps out a solid. Leave your answers in terms of \(\pi\).",
    [part("a", r"Find the volume of the solid.", 4, "5.6", pi_ans(vol766),
          [r"The solid is two cones joined base to base. Their common radius is the distance from \(C\) to \(AB\).",
           r"Find that distance using two ways of writing the area of triangle \(ABC\)."],
          [("M", 1, r"The solid is two cones with a common circular base, whose radius is the perpendicular distance \(d\) from \(C\) to \(AB\)."),
           ("M", 1, r"Area of the triangle: \(\frac{1}{2}\times25\times d=\frac{1}{2}\times15\times20\), so \(d=12\)."),
           ("M", 1, r"The two heights add up to \(AB=25\), so the volume is \(\frac{1}{3}\pi\times12^2\times25\)."),
           ("A", 1, r"$$1\,200\pi$$")], "1875\\pi"),
     part("b", r"Find the surface area of the solid.", 2, "5.6", pi_ans(sa766),
          [r"The surface is made of the curved surfaces of the two cones.",
           r"Their slant heights are 15 cm and 20 cm."],
          [("M", 1, r"$$\pi\times12\times15+\pi\times12\times20$$"),
           ("A", 1, r"$$420\pi$$")], "300\\pi"),
     part("c", r"Instead, the triangle is turned through a full circle about \(AC\). How much greater is the volume of this solid than the volume of the solid in part (a)?", 2, "5.6",
          pi_ans(diff766),
          [r"Turning about \(AC\) gives a single cone. What are its radius and height?",
           r"Its radius is \(BC\) and its height is \(AC\)."],
          [("M", 1, r"A cone of radius 20 cm and height 15 cm: \(\frac{1}{3}\pi\times20^2\times15=2\,000\pi\)."),
           ("A", 1, r"$$2\,000\pi-1\,200\pi=800\pi$$")], "300\\pi")],
    [pi_str(vol766), pi_str(sa766), pi_str(diff766)]))
TOPICS_OVERRIDE["g5-l5-766"] = (["G5", "G4"], ["5.6", "4.1"])

# ------------------------------------------------------------------ g5-l5-767 (d4): kept, relabelled
r767 = one(r for r in range(1, 10) if 4 * r * r + 2 * r * (20 - 2 * r) == 240)
REWRITES.append(("g5-l5-767", 4, None, None, None,
    [r767, pi_str(sphere_vol_pi(r767) + r767 ** 2 * (20 - 2 * r767))]))

# ------------------------------------------------------------------ g5-l5-768 (d4): a pyramid cut into three
V768 = F(1, 3) * 18 ** 2 * 12
top = [V768 * F(t, 12) ** 3 for t in (4, 8)]
middle768 = top[1] - top[0]
slant768 = sqrt_exact(12 ** 2 + 9 ** 2)
tsa_top768 = 6 ** 2 + 4 * F(1, 2) * 6 * (slant768 / 3)
extra768 = 2 * (6 ** 2 + 12 ** 2)
REWRITES.append(("g5-l5-768", 4, "A pyramid cut into three",
    r"A solid pyramid has a square base of side 18 cm, and its vertex is 12 cm directly above the centre of the base. It is cut by two cuts parallel to its base into three pieces of equal height: a small pyramid at the top, a middle piece and a bottom piece.",
    [part("a", r"Find the volume of the middle piece, in cm³.", 4, "5.6", num(str(middle768), u="cm³"),
          [r"Each cut leaves a pyramid above it that is similar to the whole pyramid.",
           r"The top two pieces together form a pyramid with \(\frac{2}{3}\) of the height of the whole pyramid."],
          [("M", 1, r"Whole pyramid: \(\frac{1}{3}\times18^2\times12=1\,296\) cm³."),
           ("M", 1, r"The pyramids above the cuts are similar to it, with heights 4 cm and 8 cm, so they are \(\frac{1}{27}\) and \(\frac{8}{27}\) of its volume."),
           ("M", 1, r"That is 48 cm³ and 384 cm³."),
           ("A", 1, r"$$384-48=336$$")], "432"),
     part("b", r"Find the total surface area of the small pyramid at the top, in cm².", 2, "5.6", num(str(tsa_top768), u="cm²"),
          [r"The small pyramid is \(\frac{1}{3}\) the size of the whole pyramid. Find the slant height of the whole pyramid first.",
           r"The slant height of a face of the whole pyramid is \(\sqrt{12^2+9^2}\) cm."],
          [("M", 1, r"The whole pyramid's slant height is \(\sqrt{12^2+9^2}=15\) cm, so the small pyramid has base side 6 cm and slant height 5 cm."),
           ("A", 1, r"$$6^2+4\times\frac{1}{2}\times6\times5=96$$")], "60"),
     part("c", r"How much greater is the total surface area of the three pieces together than the total surface area of the whole pyramid, in cm²?", 3, "5.6",
          num(str(extra768), u="cm²"),
          [r"Cutting does not change the outside surface. What new faces does each cut make?",
           r"Each cut makes two square faces, one on each piece it separates."],
          [("M", 1, r"Each cut makes two new square faces, one on each side of the cut."),
           ("M", 1, r"The cuts are squares of side 6 cm and 12 cm, \(\frac{1}{3}\) and \(\frac{2}{3}\) of 18 cm."),
           ("A", 1, r"\(2\times(36+144)=360\) cm²")], "180")],
    [middle768, tsa_top768, extra768]))
TOPICS_OVERRIDE["g5-l5-768"] = (["G5", "G2", "G4"], ["5.6", "2.3", "4.1"])

# ------------------------------------------------------------------ g5-l5-769 (d4): kept, relabelled
# Inscribed circle of the 10-10-12 cross-section: radius = area / half-perimeter.
slant769 = sqrt_exact(6 ** 2 + 8 ** 2)
ball769 = F(12 * 8, 2) / F(10 + 10 + 12, 2)
REWRITES.append(("g5-l5-769", 4, None, None, None,
    [slant769, ball769, pi_str(cone_vol_pi(6, 8) - sphere_vol_pi(ball769))]))

# ------------------------------------------------------------------ g5-l5-770 (d4): a hollow metal ball
Rr770 = one((F(a, 2), F(b, 2)) for a in range(1, 60) for b in range(1, a)
            if F(a, 2) ** 3 - F(b, 2) ** 3 == 7 * F(b, 2) ** 3 and 4 * (F(a, 2) ** 2 - F(b, 2) ** 2) == 108)
metal770 = sphere_vol_pi(Rr770[0]) - sphere_vol_pi(Rr770[1])
h770 = one(h for h in range(1, 200) if cone_vol_pi(6, h) == metal770)
REWRITES.append(("g5-l5-770", 3, "A hollow metal ball",
    r"A hollow metal ball has outer radius \(R\) cm. The hollow space inside it is a sphere of radius \(r\) cm with the same centre. The volume of the metal is 7 times the volume of the hollow space. The outer surface area of the ball is \(108\pi\) cm² more than the inner surface area.",
    [part("a", r"Find the thickness of the metal, \(R-r\), in cm.", 5, "5.6", num(str(Rr770[0] - Rr770[1]), u="cm"),
          [r"The whole ball, hollow included, has a volume 8 times that of the hollow space. What does that tell you about \(R\) and \(r\)?",
           r"\(R^3=8r^3\). Now use the surface areas."],
          [("M", 1, r"Metal and hollow together make the whole ball, so \(\frac{4}{3}\pi R^3=8\times\frac{4}{3}\pi r^3\)."),
           ("M", 1, r"\(R^3=8r^3\), so \(R=2r\)."),
           ("M", 1, r"\(4\pi R^2-4\pi r^2=108\pi\), so \(R^2-r^2=27\)."),
           ("M", 1, r"\(4r^2-r^2=27\), so \(r=3\) and \(R=6\)."),
           ("A", 1, r"Thickness \(=6-3=3\) cm.")], "6"),
     part("b", r"Find the volume of the metal. Leave your answer in terms of \(\pi\).", 1, "5.6", pi_ans(metal770),
          [r"The hollow is a sphere of radius 3 cm.",
           r"The metal is 7 times the hollow space."],
          [("B", 1, r"\(7\times\frac{4}{3}\pi\times3^3=252\pi\) cm³")], "288\\pi"),
     part("c", r"The ball is melted down and all the metal is recast into a solid cone with base radius 6 cm. Find the height of the cone, in cm.", 2, "5.6",
          num(str(h770), u="cm"),
          [r"The cone's volume equals the volume of the metal.",
           r"The volume of a cone is \(\frac{1}{3}\pi r^2h\), with \(r=6\) here."],
          [("M", 1, r"\(\frac{1}{3}\pi\times6^2\times h=252\pi\), so \(12h=252\)."),
           ("A", 1, r"$$h=21$$")], "7")],
    [Rr770[0] - Rr770[1], pi_str(metal770), h770]))

# ------------------------------------------------------------------ g5-l5-771 (d5): a tetrahedron cut from a cube
# Cube [0,6]^3 keeps corners O(0,0,0), (6,6,0), (6,0,6), (0,6,6); the face opposite O is x+y+z=12.
corner771 = F(1, 3) * F(1, 2) * 6 * 6 * 6
left771 = 6 ** 3 - 4 * corner771
dist_sq = F(12 ** 2, 3)                                    # distance from O to x+y+z=12, squared
assert dist_sq == 48                                       # = (4*sqrt3)^2
face_sq = F(1, 4) * 72 * (72 - 18)                          # (half base x height)^2, side^2 = 72
assert face_sq == F(3, 16) * 72 ** 2
assert F(1, 9) * face_sq * dist_sq == left771 ** 2         # V = (1/3) * face * distance
REWRITES.append(("g5-l5-771", 5, "A tetrahedron cut from a cube",
    r"A solid cube has edges of 6 cm. Four of its corners are chosen so that no two of them are at the two ends of the same edge. Each of the other four corners is sliced off by a flat cut through the three chosen corners nearest to it. The solid that is left has four faces, and each face is an equilateral triangle.",
    [part("a", r"Find the volume of one of the pieces that is sliced off, in cm³.", 2, "5.6", num(str(corner771), u="cm³"),
          [r"Each piece is a pyramid. Its base can be taken as a right-angled triangle on one face of the cube.",
           r"The base is half of a face of the cube, and the height is an edge of the cube."],
          [("M", 1, r"Base \(=\frac{1}{2}\times6\times6=18\) cm², height \(=6\) cm."),
           ("A", 1, r"$$\frac{1}{3}\times18\times6=36$$")], "72"),
     part("b", r"Find the volume of the solid that is left, in cm³.", 2, "5.6", num(str(left771), u="cm³"),
          [r"Four pieces are sliced off the cube.",
           r"Subtract the four pieces from the volume of the cube."],
          [("M", 1, r"$$6^3-4\times36$$"),
           ("A", 1, r"$$=72$$")], "144"),
     part("c", r"The perpendicular distance from one corner of the solid that is left to the face opposite it is \(d\) cm. Find \(d^2\).", 4, "5.6",
          num(str(dist_sq)),
          [r"Find the square of the area of one face, then use the volume from part (b).",
           r"Volume \(=\frac{1}{3}\times\text{area of a face}\times d\), so \(d=\frac{3\times72}{\text{area}}\). Square both sides."],
          [("M", 1, r"Each edge of the solid is a diagonal of a face of the cube, so its square is \(6^2+6^2=72\)."),
           ("M", 1, r"Each face is equilateral: (height)\(^2=72-18=54\), so (area)\(^2=\frac{1}{4}\times72\times54=972\)."),
           ("M", 1, r"\(\frac{1}{3}\times\text{area}\times d=72\), so \(d=\frac{216}{\text{area}}\) and \(d^2=\frac{216^2}{972}=\frac{46\,656}{972}\)."),
           ("A", 1, r"$$d^2=48$$")], "108")],
    [corner771, left771, dist_sq]))

# ------------------------------------------------------------------ g5-l5-772 (d4): a cone inside a pyramid
side772, height772 = one((s, h) for s in range(1, 40) for h in range(1, 40)
                         if F(1, 3) * s * s * h == 384 and s == 12)
slant772 = sqrt_exact(height772 ** 2 + (F(side772) / 2) ** 2)
assert 4 * F(1, 2) * side772 * slant772 == 240             # the faces in part (b)
r772 = F(side772, 2)
cone772 = cone_vol_pi(r772, height772)
curved772 = r772 * slant772
left_rational, left_pi = 240 + side772 ** 2, -r772 ** 2 + curved772
REWRITES.append(("g5-l5-772", 4, "A cone inside a pyramid",
    r"A solid pyramid has a square base, and its vertex is directly above the centre of the base. A cone has the same vertex as the pyramid. The base of the cone is the largest circle that fits inside the square base of the pyramid, so it touches all four sides of the square.",
    [part("a", r"The volume of the pyramid is 384 cm³. Find the volume of the cone. Leave your answer in terms of \(\pi\).", 3, "5.6",
          pi_ans(cone772),
          [r"The cone and the pyramid have the same height. Compare the areas of their bases.",
           r"If the square has side \(2r\), the circle has radius \(r\)."],
          [("M", 1, r"The heights are equal, so the volumes are in the same ratio as the base areas."),
           ("M", 1, r"A square of side \(2r\) has area \(4r^2\) and the circle has area \(\pi r^2\): the ratio is \(\pi:4\)."),
           ("A", 1, r"$$384\times\frac{\pi}{4}=96\pi$$")], "128\\pi"),
     part("b", r"The four triangular faces of the pyramid have a total area of 240 cm². Find the curved surface area of the cone. Leave your answer in terms of \(\pi\).", 2, "5.6",
          pi_ans(curved772),
          [r"Where the cone's base touches a side of the square, the cone's slant height lies in a face of the pyramid. Compare it with the slant height of that face.",
           r"They are equal, so compare \(\pi rl\) with \(4\times\frac{1}{2}\times2r\times l\)."],
          [("M", 1, r"The cone's slant height equals the slant height \(l\) of each face: both run from the vertex to the midpoint of a side. Faces: \(4\times\frac{1}{2}\times2r\times l=4rl\); cone: \(\pi rl\)."),
           ("A", 1, r"$$240\times\frac{\pi}{4}=60\pi$$")], "120\\pi"),
     part("c", r"The base of the pyramid has sides of 12 cm. The cone is drilled out of the solid pyramid, leaving a hollow. Find the total surface area of the solid that is left, inside and out. Give your answer in the form \(a+b\pi\).", 3, "5.6",
          alg("exact_surd", f"{left_rational}+{left_pi}\\pi", f"{left_rational}+{left_pi}\\pi"),
          [r"The solid has the four triangular faces, a base with a circular hole in it, and the curved surface of the hollow.",
           r"The base with the hole has area \(12^2-\pi\times6^2\)."],
          [("M", 1, r"Base with the hole: \(144-36\pi\) cm²."),
           ("M", 1, r"The surface of the hollow is the cone's curved surface, \(60\pi\) cm², and the outer faces are 240 cm²."),
           ("A", 1, r"$$240+144-36\pi+60\pi=384+24\pi$$")], "384+60\\pi")],
    [pi_str(cone772), pi_str(curved772), f"{left_rational}+{left_pi}\\pi"]))
TOPICS_OVERRIDE["g5-l5-772"] = None                         # no longer uses Pythagoras' theorem


if __name__ == "__main__":
    sys.exit(run("g5", REWRITES, TOPICS_OVERRIDE, sys.argv))
