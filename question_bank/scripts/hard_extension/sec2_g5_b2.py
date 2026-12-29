# ruff: noqa: F403, F405, E741
"""Sec 2 G5 Mensuration (pyramid, cone, sphere): second hard extension (18 December 2026).

12 difficulty-4 and 8 difficulty-5 questions on the scale benchmarked against s2-l4-518. Four
single-part questions end the lesson practice pool (challenge-b002); 16 are mock-only
(mock-b002 and mock-b003).

    python sec2_g5_b2.py            # plan (first run only), write, pools, packets, verify
    python sec2_g5_b2.py --verify   # verify only
"""
from __future__ import annotations

import sys

from batch2 import run, solve
from h import *

LEVEL, TOPIC = "secondary_2", "g5"
SPECS = []
O = "5.6"
CH, MA, MB = "challenge-b002", "mock-b002", "mock-b003"
SQ = [F(i, 2) for i in range(1, 200)]  # candidate lengths 0.5, 1, ..., 99.5


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


def pis(n):
    n = F(n)
    return (str(n.numerator) if n.denominator == 1 else str(n.numerator / n.denominator)) + "\\pi"


def pi(n):
    """An exact multiple of pi, for example pi(324) -> '324\\pi'."""
    return surd(pis(n), pis(n))


def cone(r, h):
    return F(1, 3) * r * r * h


def sphere(r):
    return F(4, 3) * r**3


def root(sq):
    """The rational square root of ``sq``."""
    return solve(lambda x: x * x == sq, SQ)


# ============================================================ practice: lesson 6 (challenge)
rA = solve(lambda r: cone(r, 12) == sphere(r) / 2, SQ)
add(CH, spec("challenge", 4, O, "A cone and a hemisphere", "", single(
    r"A solid cone and a solid hemisphere have the same base radius and the same volume. The height of the cone is 12 cm. Find the total surface area of the solid hemisphere, including its flat face. Leave your answer in terms of \(\pi\).",
    4, O, pi(3 * rA**2),
    [r"Let the common radius be \(r\) cm. Set \(\frac{1}{3}\pi r^2(12)=\frac{2}{3}\pi r^3\).",
     r"The total surface area of a solid hemisphere is \(2\pi r^2+\pi r^2=3\pi r^2\)."],
    [("M", 1, r"$$\frac{1}{3}\pi r^2(12)=\frac{2}{3}\pi r^3$$"), ("M", 1, r"$$4r^2=\frac{2}{3}r^3,\quad r=6$$"),
     ("M", 1, r"$$2\pi(6)^2+\pi(6)^2$$"), ("A", 1, r"$$108\pi$$")], "72\\pi"),
    check=[pis(3 * rA**2)]))

sC = solve(lambda s: F(1, 3) * s * s * F(2, 3) * s == 162, range(1, 50))
hC = F(2, 3) * sC
slC = root(hC**2 + F(sC, 2) ** 2)
add(CH, spec("challenge", 4, O, "A pyramid from its volume", "", single(
    r"A solid pyramid has a square base. Its perpendicular height is \(\frac{2}{3}\) of the length of a side of the base, and its volume is 162 cm³. Find the total surface area of the pyramid, in cm².",
    5, O, num("216", u="cm²"),
    [r"Let the base side be \(s\) cm. Then \(\frac{1}{3}s^2\left(\frac{2}{3}s\right)=162\).",
     r"Find the slant height of a triangular face from the height and half the base side, using Pythagoras' theorem."],
    [("M", 1, r"$$\frac{2}{9}s^3=162,\quad s^3=729$$"), ("M", 1, r"\(s=9\), so the height is 6 cm."),
     ("M", 1, r"Slant height \(=\sqrt{6^2+4.5^2}=7.5\) cm."), ("M", 1, r"$$81+4\times\frac{1}{2}\times9\times7.5$$"),
     ("A", 1, r"$$81+135=216$$")], "162"),
    check=[sC**2 + 2 * sC * slC]))

hE = solve(lambda h: sphere(6) / 2 + cone(6, h) == 10 * sphere(3), range(1, 100))
add(CH, spec("challenge", 4, O, "Melting two solids", "", single(
    r"A solid metal hemisphere of radius 6 cm and a solid metal cone of base radius 6 cm and height \(h\) cm are melted down together. The metal is recast into 10 solid spheres, each of radius 3 cm. No metal is lost. Find \(h\).",
    4, O, num("18"),
    [r"The total volume before melting equals the total volume of the 10 spheres.",
     r"Hemisphere: \(\frac{2}{3}\pi(6)^3\). Cone: \(\frac{1}{3}\pi(6)^2h\). One sphere: \(\frac{4}{3}\pi(3)^3\)."],
    [("M", 1, r"Hemisphere: \(144\pi\). Cone: \(12\pi h\)."), ("M", 1, r"Spheres: \(10\times36\pi=360\pi\)."),
     ("M", 1, r"$$144\pi+12\pi h=360\pi$$"), ("A", 1, r"$$h=18$$")], "30"),
    check=[hE]))

rZ = solve(lambda r: r * 13 + 2 * r * r == 444, range(1, 100))
hZ = root(13**2 - rZ**2)
add(CH, spec("challenge", 5, O, "A spinning top", "", single(
    r"A solid toy is made by joining a cone and a hemisphere of the same radius \(r\) cm, flat face to flat face. The slant height of the cone is 13 cm. The total surface area of the toy is \(444\pi\) cm². Find the volume of the toy. Leave your answer in terms of \(\pi\).",
    6, O, pi(cone(rZ, hZ) + sphere(rZ) / 2),
    [r"Only the two curved surfaces are exposed: \(\pi r(13)+2\pi r^2=444\pi\).",
     r"Solve the quadratic, then find the height of the cone with Pythagoras' theorem."],
    [("M", 1, r"$$13r+2r^2=444$$"), ("M", 1, r"$$2r^2+13r-444=0,\quad (2r+37)(r-12)=0$$"),
     ("M", 1, r"\(r=12\), so the height of the cone is \(\sqrt{13^2-12^2}=5\) cm."),
     ("M", 1, r"Cone: \(\frac{1}{3}\pi(12)^2(5)=240\pi\)."), ("M", 1, r"Hemisphere: \(\frac{2}{3}\pi(12)^3=1\,152\pi\)."),
     ("A", 1, r"$$1\,392\pi$$")], "1152\\pi"),
    check=[pis(cone(rZ, hZ) + sphere(rZ) / 2)]))

# ============================================================ mock-only: batch b002
rD = solve(lambda r: sphere(r) == 2 * 4 * r * r, range(1, 100))
add(MA, spec("mock", 4, O, "A sphere cut in half", r"The volume of a solid sphere, in cm³, is twice its surface area, in cm².", [
    part("a", r"Find the radius of the sphere, in cm.", 3, O, num("6", u="cm"),
         [r"Set \(\frac{4}{3}\pi r^3=2\times4\pi r^2\).",
          r"Divide both sides by \(\pi r^2\)."],
         [("M", 1, r"$$\frac{4}{3}\pi r^3=8\pi r^2$$"), ("M", 1, r"$$\frac{4}{3}r=8$$"), ("A", 1, r"$$r=6$$")], "2"),
    part("b", r"The sphere is cut into two equal hemispheres. Find the total surface area of the two hemispheres. Leave your answer in terms of \(\pi\).", 2, O, pi(6 * rD**2),
         [r"Each hemisphere has a curved surface \(2\pi r^2\) and a new flat face \(\pi r^2\).",
          r"Double the total for one hemisphere."],
         [("M", 1, r"One hemisphere: \(3\pi(6)^2=108\pi\)."), ("A", 1, r"$$2\times108\pi=216\pi$$")], "144\\pi"),
], check=[rD, pis(6 * rD**2)]))

rF = solve(lambda r: cone(r, F(4, 3) * r) + sphere(r) / 2 == 240, range(1, 50))
hF = F(4, 3) * rF
lF = root(rF**2 + hF**2)
add(MA, spec("mock", 4, O, "An ice-cream shape", r"A solid is made from a cone and a hemisphere, each of radius \(r\) cm, joined flat face to flat face. The height of the cone is \(\frac{4}{3}r\) cm. The volume of the solid is \(240\pi\) cm³.", [
    part("a", r"Find \(r\).", 4, O, num("6"),
         [r"Write both volumes in terms of \(r\): the cone is \(\frac{1}{3}\pi r^2\left(\frac{4}{3}r\right)\).",
          r"Add them and set the total equal to \(240\pi\)."],
         [("M", 1, r"Cone: \(\frac{4}{9}\pi r^3\). Hemisphere: \(\frac{2}{3}\pi r^3=\frac{6}{9}\pi r^3\)."),
          ("M", 1, r"$$\frac{10}{9}\pi r^3=240\pi$$"), ("M", 1, r"$$r^3=216$$"), ("A", 1, r"$$r=6$$")], "8"),
    part("b", r"Find the total surface area of the solid. Leave your answer in terms of \(\pi\).", 2, O, pi(rF * lF + 2 * rF**2),
         [r"The height of the cone is 8 cm. Find its slant height.",
          r"Add the curved surface of the cone, \(\pi rl\), and the curved surface of the hemisphere, \(2\pi r^2\)."],
         [("M", 1, r"Slant height \(=\sqrt{6^2+8^2}=10\) cm."), ("A", 1, r"$$60\pi+72\pi=132\pi$$")], "168\\pi"),
], check=[rF, pis(rF * lF + 2 * rF**2)]))

rG = F(9 * 8, 24)
add(MA, spec("mock", 4, O, "A lampshade", r"A solid cone has base radius 9 cm and height 24 cm. The top 8 cm of the cone is cut off by a cut parallel to the base, leaving a frustum.", [
    part("a", r"Find the radius of the small cone that is cut off, in cm.", 2, O, num("3", u="cm"),
         [r"The small cone is similar to the whole cone.",
          r"Its height is \(\frac{8}{24}=\frac{1}{3}\) of the whole height."],
         [("M", 1, r"$$\frac{r}{9}=\frac{8}{24}$$"), ("A", 1, r"$$r=3$$")], "6"),
    part("b", r"Find the volume of the frustum. Leave your answer in terms of \(\pi\).", 3, O, pi(cone(9, 24) - cone(rG, 8)),
         [r"Volume of frustum = volume of whole cone \(-\) volume of small cone.",
          r"Use the vertical heights 24 cm and 8 cm."],
         [("M", 1, r"Whole cone: \(\frac{1}{3}\pi(9)^2(24)=648\pi\)."), ("M", 1, r"Small cone: \(\frac{1}{3}\pi(3)^2(8)=24\pi\)."),
          ("A", 1, r"$$648\pi-24\pi=624\pi$$")], "432\\pi"),
], check=[rG, pis(cone(9, 24) - cone(rG, 8))]))

slH = 3  # the slant height of each triangle is 3*sqrt(5)
assert 6**2 + 3**2 == 45 == (slH**2) * 5
assert abs(5 * 36 + 4 * 0.5 * 6 * math.sqrt(6**2 + 3**2) - (180 + 36 * math.sqrt(5))) < 1e-9
add(MA, spec("mock", 4, O, "A cube with a pyramid removed", r"A solid cube has edges of 6 cm. A pyramid is cut out of it. The base of the pyramid is the top face of the cube, and its vertex is the centre of the bottom face.", [
    part("a", r"Find the volume of the solid that is left, in cm³.", 2, O, num("144", u="cm³"),
         [r"The pyramid has base area \(6\times6\) and height 6 cm.",
          r"Subtract its volume from the volume of the cube."],
         [("M", 1, r"Pyramid: \(\frac{1}{3}(36)(6)=72\) cm³."), ("A", 1, r"$$216-72=144$$")], "72"),
    part("b", r"Find the total surface area of the solid that is left. Give your answer in the form \(a+b\sqrt{5}\).", 4, O, surd("180+36\\sqrt{5}", "180+36\\sqrt{5}"),
         [r"The solid keeps 5 faces of the cube. The top face is replaced by the 4 triangular faces of the pyramid.",
          r"The height of each triangle runs from the centre of the bottom face to the middle of a top edge: 6 cm up and 3 cm across."],
         [("M", 1, r"Five square faces: \(5\times36=180\) cm²."), ("M", 1, r"Height of each triangle: \(\sqrt{6^2+3^2}=\sqrt{45}=3\sqrt{5}\) cm."),
          ("M", 1, r"Four triangles: \(4\times\frac{1}{2}\times6\times3\sqrt{5}=36\sqrt{5}\) cm²."), ("A", 1, r"$$180+36\sqrt{5}$$")], "216+36\\sqrt{5}"),
], check=[6**3 - 72, "180+36\\sqrt{5}"]))

fJ = solve(lambda p: F(5, 4) ** 2 * (1 - F(p, 100)) == 1, range(0, 100))
hJ = F(75, 2) * (1 - F(fJ, 100))
lJ = root(10**2 + hJ**2)
add(MA, spec("mock", 4, O, "Reshaping a cone", r"The base radius of a cone is increased by 25%. Its height is changed so that its volume stays the same.", [
    part("a", r"Find the percentage decrease in the height.", 3, O, num("36", u="%"),
         [r"The volume is \(\frac{1}{3}\pi r^2h\). The radius is multiplied by \(1.25\), so \(r^2\) is multiplied by \(1.25^2\).",
          r"The height must be multiplied by \(\frac{1}{1.5625}\)."],
         [("M", 1, r"\(r^2\) is multiplied by \(1.5625=\frac{25}{16}\)."), ("M", 1, r"The height is multiplied by \(\frac{16}{25}=0.64\)."),
          ("A", 1, r"Decrease: \(36\%\).")], "20"),
    part("b", r"The original cone had base radius 8 cm and height \(37.5\) cm. Find the curved surface area of the new cone. Leave your answer in terms of \(\pi\).", 3, O, pi(10 * lJ),
         [r"The new radius is 10 cm. Find the new height using part (a).",
          r"Find the new slant height, then use \(\pi rl\)."],
         [("M", 1, r"New height: \(0.64\times37.5=24\) cm."), ("M", 1, r"Slant height: \(\sqrt{10^2+24^2}=26\) cm."),
          ("A", 1, r"$$\pi(10)(26)=260\pi$$")], "208\\pi"),
], check=[fJ, pis(10 * lJ)]))

nP = solve(lambda n: n * sphere(3) == 81 * 4, range(1, 100))
hP = solve(lambda h: cone(6, h) == 81 * 2, SQ)
add(MA, spec("mock", 4, O, "Raising the water level", r"A cylindrical tank of radius 9 cm stands upright and holds water to a depth of 10 cm. Identical solid metal spheres of radius 3 cm are dropped into the tank and sink.", [
    part("a", r"How many spheres must be dropped in to raise the water level to 14 cm?", 3, O, num("9"),
         [r"Raising the level by 4 cm needs a volume equal to a cylinder of radius 9 cm and height 4 cm.",
          r"Each sphere has volume \(\frac{4}{3}\pi(3)^3=36\pi\) cm³."],
         [("M", 1, r"Extra volume: \(\pi(9)^2(4)=324\pi\) cm³."), ("M", 1, r"One sphere: \(36\pi\) cm³."), ("A", 1, r"$$\frac{324\pi}{36\pi}=9$$")], "4"),
    part("b", r"A solid cone of base radius 6 cm is then lowered into the water until it is completely under water. The water level rises from 14 cm to 16 cm. Find the height of the cone, in cm.", 3, O, num("13.5", u="cm"),
         [r"The volume of the cone equals the volume of water raised by 2 cm.",
          r"Solve \(\frac{1}{3}\pi(6)^2h=\pi(9)^2(2)\)."],
         [("M", 1, r"Raised volume: \(162\pi\) cm³."), ("M", 1, r"$$12\pi h=162\pi$$"), ("A", 1, r"$$h=13.5$$")], "4.5"),
], check=[nP, hP]))

rR = solve(lambda r: r * 15 == F(216, 360) * 15**2, range(1, 50))
hR = root(15**2 - rR**2)
add(MA, spec("mock", 4, O, "Rolling a sector into a cone", r"A sector of a circle has radius 15 cm and angle \(216^\circ\). It is rolled up, without overlap, to make the curved surface of an open cone.", [
    part("a", r"Find the base radius of the cone, in cm.", 3, O, num("9", u="cm"),
         [r"The area of the sector becomes the curved surface area of the cone, \(\pi rl\), with \(l=15\).",
          r"The area of the sector is \(\frac{216}{360}\times\pi(15)^2\)."],
         [("M", 1, r"Sector area: \(\frac{3}{5}\times225\pi=135\pi\) cm²."), ("M", 1, r"$$\pi r(15)=135\pi$$"), ("A", 1, r"$$r=9$$")], "15"),
    part("b", r"Find the volume of the cone. Leave your answer in terms of \(\pi\).", 3, O, pi(cone(rR, hR)),
         [r"The radius of the sector is the slant height of the cone.",
          r"Use Pythagoras' theorem to find the height."],
         [("M", 1, r"Height: \(\sqrt{15^2-9^2}=12\) cm."), ("M", 1, r"$$\frac{1}{3}\pi(9)^2(12)$$"), ("A", 1, r"$$324\pi$$")], "405\\pi"),
], check=[rR, pis(cone(rR, hR))]))

# ============================================================ mock-only: batch b003
kV = solve(lambda k: k * k == F(64, 100), [F(i, 10) for i in range(1, 10)])
vV = solve(lambda v: v / kV**3 - v == 122, range(1, 1000))
add(MB, spec("mock", 4, O, "Two similar pyramids", r"Two solid pyramids are similar. Their total surface areas are 64 cm² and 100 cm². The volume of the larger pyramid is 122 cm³ more than the volume of the smaller one.", [
    part("a", r"Find the volume of the smaller pyramid, in cm³.", 4, O, num("128", u="cm³"),
         [r"The ratio of the areas is \(64:100\), so the ratio of the lengths is \(8:10=4:5\).",
          r"The ratio of the volumes is \(4^3:5^3=64:125\). The difference of 61 parts is 122 cm³."],
         [("M", 1, r"Length ratio \(4:5\)."), ("M", 1, r"Volume ratio \(64:125\)."), ("M", 1, r"61 parts \(=122\), so 1 part \(=2\)."),
          ("A", 1, r"$$64\times2=128$$")], "250"),
    part("b", r"The smaller pyramid has a perpendicular height of 6 cm. Find the area of its base, in cm².", 2, O, num("64", u="cm²"),
         [r"Use \(V=\frac{1}{3}\times\text{base area}\times h\).",
          r"Solve \(128=\frac{1}{3}A(6)\)."],
         [("M", 1, r"$$128=2A$$"), ("A", 1, r"$$A=64$$")], "21.3"),
], check=[vV, vV * 3 / 6]))

kX = solve(lambda k: k**3 == F(54, 250), [F(i, 5) for i in range(1, 5)])
add(MB, spec("mock", 4, O, "A cone-shaped glass", r"A glass is in the shape of a cone, held with its vertex down. It is 15 cm deep and holds 250 ml when full.", [
    part("a", r"Water is poured in to a depth of 12 cm. Find the volume of the water, in ml.", 2, O, num("128", u="ml"),
         [r"The water forms a cone similar to the glass, with depth ratio \(\frac{12}{15}=\frac{4}{5}\).",
          r"Volumes scale by the cube of the length ratio."],
         [("M", 1, r"$$\left(\frac{4}{5}\right)^3=\frac{64}{125}$$"), ("A", 1, r"$$250\times\frac{64}{125}=128$$")], "200"),
    part("b", r"Siti then drinks 74 ml of the water. Find the new depth of the water, in cm.", 3, O, num("9", u="cm"),
         [r"\(128-74=54\) ml is left. Find what fraction of the full glass this is.",
          r"Take the cube root of the volume ratio to find the depth ratio."],
         [("M", 1, r"$$\frac{54}{250}=\frac{27}{125}$$"), ("M", 1, r"Depth ratio: \(\sqrt[3]{\frac{27}{125}}=\frac{3}{5}\)."),
          ("A", 1, r"$$\frac{3}{5}\times15=9$$")], "6"),
], check=[250 * F(4, 5) ** 3, 15 * kX]))

rM = solve(lambda r: 13 * r + r * r == 90, range(1, 50))
hM = root(13**2 - rM**2)
add(MB, spec("mock", 5, O, "A closed cone and a smaller copy", r"A solid cone has slant height 13 cm and base radius \(r\) cm. Its total surface area, including the base, is \(90\pi\) cm².", [
    part("a", r"Find \(r\).", 4, O, num("5"),
         [r"Total surface area \(=\pi rl+\pi r^2\), with \(l=13\).",
          r"Form a quadratic equation in \(r\) and factorise it."],
         [("M", 1, r"$$13\pi r+\pi r^2=90\pi$$"), ("M", 1, r"$$r^2+13r-90=0$$"), ("M", 1, r"$$(r+18)(r-5)=0$$"),
          ("A", 1, r"\(r>0\), so \(r=5\).")], "18"),
    part("b", r"Find the volume of the cone. Leave your answer in terms of \(\pi\).", 2, O, pi(cone(rM, hM)),
         [r"Find the height from the slant height and radius.",
          r"\(h=\sqrt{13^2-5^2}\)."],
         [("M", 1, r"\(h=12\) cm."), ("A", 1, r"$$\frac{1}{3}\pi(5)^2(12)=100\pi$$")], "325\\pi"),
    part("c", r"A smaller cone is similar to this cone and has total surface area \(22.5\pi\) cm². Find the volume of the smaller cone. Leave your answer in terms of \(\pi\).", 2, O, pi(cone(rM, hM) * F(1, 8)),
         [r"The area ratio is \(\frac{22.5}{90}=\frac{1}{4}\). Find the length ratio.",
          r"The volume ratio is the cube of the length ratio."],
         [("M", 1, r"Length ratio \(\frac{1}{2}\), so volume ratio \(\frac{1}{8}\)."), ("A", 1, r"$$100\pi\times\frac{1}{8}=12.5\pi$$")], "25\\pi"),
], check=[rM, pis(cone(rM, hM)), pis(cone(rM, hM) / 8)]))

rN = solve(lambda r: 2 * r * 20 == 240, range(1, 50))
LN = 20 - 2 * rN
add(MB, spec("mock", 5, O, "A capsule", r"A capsule is made from a cylinder with a hemisphere on each end. All three parts have radius \(r\) cm. The total length of the capsule, from end to end, is 20 cm, and its total surface area is \(240\pi\) cm².", [
    part("a", r"Find \(r\).", 4, O, num("6"),
         [r"Let the cylinder have length \(L\) cm, so \(2r+L=20\). The surface is two hemispheres (\(4\pi r^2\)) and the curved cylinder (\(2\pi rL\)).",
          r"\(4\pi r^2+2\pi rL=2\pi r(2r+L)\). Use \(2r+L=20\)."],
         [("M", 1, r"$$4\pi r^2+2\pi rL=240\pi$$"), ("M", 1, r"$$2\pi r(2r+L)=240\pi$$"), ("M", 1, r"$$2\pi r(20)=240\pi$$"),
          ("A", 1, r"$$r=6$$")], "4"),
    part("b", r"Find the volume of the capsule. Leave your answer in terms of \(\pi\).", 3, O, pi(sphere(rN) + rN**2 * LN),
         [r"The cylinder has length \(20-2(6)=8\) cm.",
          r"The two hemispheres make one sphere of radius 6 cm."],
         [("M", 1, r"Sphere: \(\frac{4}{3}\pi(6)^3=288\pi\)."), ("M", 1, r"Cylinder: \(\pi(6)^2(8)=288\pi\)."),
          ("A", 1, r"$$576\pi$$")], "288\\pi"),
], check=[rN, pis(sphere(rN) + rN**2 * LN)]))

xO = solve(lambda x: x * x + 2 * x * 17 == 800, range(1, 100))
hO = root(17**2 - F(xO, 2) ** 2)
vO = F(1, 3) * xO**2 * hO
cutO = hO * solve(lambda k: k**3 == (vO - 1120) / vO, [F(i, 10) for i in range(1, 10)])
add(MB, spec("mock", 5, O, "Cutting a pyramid", r"A solid pyramid has a square base of side \(x\) cm. The slant height of each triangular face is 17 cm. The total surface area of the pyramid is 800 cm².", [
    part("a", r"Find \(x\).", 4, O, num("16"),
         [r"Total surface area = base \(+\) four triangles \(=x^2+4\times\frac{1}{2}\times x\times17\).",
          r"Form a quadratic equation and factorise it."],
         [("M", 1, r"$$x^2+34x=800$$"), ("M", 1, r"$$x^2+34x-800=0$$"), ("M", 1, r"$$(x+50)(x-16)=0$$"), ("A", 1, r"\(x>0\), so \(x=16\).")], "50"),
    part("b", r"Find the volume of the pyramid, in cm³.", 2, O, num("1280", r"1\,280", u="cm³"),
         [r"The height, half the base side and the slant height form a right-angled triangle.",
          r"\(h=\sqrt{17^2-8^2}\)."],
         [("M", 1, r"\(h=15\) cm."), ("A", 1, r"$$\frac{1}{3}(256)(15)=1\,280$$")], "1360"),
    part("c", r"The top of the pyramid is cut off by a cut parallel to the base. The part left at the bottom has volume \(1\,120\) cm³. Find the height of the small pyramid that is cut off, in cm.", 3, O, num("7.5", u="cm"),
         [r"The small pyramid has volume \(1\,280-1\,120=160\) cm³ and is similar to the whole pyramid.",
          r"Find the volume ratio, then take its cube root."],
         [("M", 1, r"$$\frac{160}{1\,280}=\frac{1}{8}$$"), ("M", 1, r"Length ratio \(\frac{1}{2}\)."), ("A", 1, r"$$\frac{1}{2}\times15=7.5$$")], "1.875"),
], check=[xO, vO, cutO]))

rU = solve(lambda r: (8 - r) * 6 == 10 * r, SQ)
add(MB, spec("mock", 5, O, "A ball inside a cone", r"A hollow cone stands on its base. Its base radius is 6 cm and its height is 8 cm. A ball fits exactly inside: it touches the base of the cone and touches the curved surface all the way round.", [
    part("a", r"Find the slant height of the cone, in cm.", 1, O, num("10", u="cm"),
         [r"The height, radius and slant height form a right-angled triangle.",
          r"\(\sqrt{6^2+8^2}\)."],
         [("B", 1, r"$$\sqrt{36+64}=10$$")], "14"),
    part("b", r"Find the radius of the ball, in cm.", 4, O, num("3", u="cm"),
         [r"Cut the cone through its axis. Let the ball have radius \(r\); its centre is on the axis, \(r\) cm above the base and \((8-r)\) cm below the vertex.",
          r"The radius drawn to the slanting side is perpendicular to it. This gives a small right-angled triangle similar to the triangle with sides 6, 8 and 10: \(\frac{r}{8-r}=\frac{6}{10}\)."],
         [("M", 1, r"The small triangle has hypotenuse \(8-r\) and the side opposite the vertex angle is \(r\)."),
          ("M", 1, r"$$\frac{r}{8-r}=\frac{6}{10}$$"), ("M", 1, r"$$10r=48-6r$$"), ("A", 1, r"$$r=3$$")], "4"),
    part("c", r"Find the volume of the space inside the cone that is not taken up by the ball. Leave your answer in terms of \(\pi\).", 2, O, pi(cone(6, 8) - sphere(rU)),
         [r"Volume of the cone \(-\) volume of the ball.",
          r"Cone: \(\frac{1}{3}\pi(6)^2(8)\). Ball: \(\frac{4}{3}\pi(3)^3\)."],
         [("M", 1, r"Cone \(96\pi\), ball \(36\pi\)."), ("A", 1, r"$$60\pi$$")], "132\\pi"),
], topics=[("G5", O), ("G2", "2.3")], check=[10, rU, pis(cone(6, 8) - sphere(rU))]))

RW = solve(lambda R: sphere(R) - sphere(R - 3) == 252, range(4, 50))
hW = solve(lambda h: cone(RW, h) == 252, range(1, 100))
add(MB, spec("mock", 5, O, "A hollow metal ball", r"A hollow metal ball has walls 3 cm thick. The outer radius is \(R\) cm. The volume of metal in the ball is \(252\pi\) cm³.", [
    part("a", r"Find \(R\).", 5, O, num("6"),
         [r"Volume of metal = volume of the outer sphere \(-\) volume of the inner sphere, of radius \(R-3\).",
          r"\(R^3-(R-3)^3=9R^2-27R+27\). The \(R^3\) terms cancel and leave a quadratic."],
         [("M", 1, r"$$\frac{4}{3}\pi R^3-\frac{4}{3}\pi(R-3)^3=252\pi$$"), ("M", 1, r"$$R^3-(R-3)^3=189$$"),
          ("M", 1, r"$$9R^2-27R+27=189,\quad R^2-3R-18=0$$"), ("M", 1, r"$$(R-6)(R+3)=0$$"), ("A", 1, r"\(R>0\), so \(R=6\).")], "3"),
    part("b", r"Find the volume of the space inside the ball. Leave your answer in terms of \(\pi\).", 1, O, pi(sphere(RW - 3)),
         [r"The inner radius is \(R-3\).",
          r"\(\frac{4}{3}\pi(3)^3\)."],
         [("B", 1, r"$$\frac{4}{3}\pi(3)^3=36\pi$$")], "288\\pi"),
    part("c", r"The ball is melted down and the metal is recast into a solid cone of base radius 6 cm. Find the height of the cone, in cm.", 2, O, num("21", u="cm"),
         [r"The cone has the same volume as the metal, \(252\pi\) cm³.",
          r"Solve \(\frac{1}{3}\pi(6)^2h=252\pi\)."],
         [("M", 1, r"$$12\pi h=252\pi$$"), ("A", 1, r"$$h=21$$")], "7"),
], check=[RW, pis(sphere(RW - 3)), hW]))

corner = F(1, 3) * F(1, 2) * 3 * 3 * 3
_side = math.sqrt(3**2 + 3**2)
assert abs(6 * (36 - 4 * 4.5) + 8 * math.sqrt(3) / 4 * _side**2 - (108 + 36 * math.sqrt(3))) < 1e-9
add(MB, spec("mock", 5, O, "Cutting the corners off a cube", r"A solid cube has edges of 6 cm. Each of its 8 corners is cut off by a flat cut through the three points on the edges that are 3 cm from that corner.", [
    part("a", r"Find the volume of one corner piece, in cm³.", 2, O, num("4.5", u="cm³"),
         [r"A corner piece is a pyramid. Its base is a right-angled triangle with shorter sides 3 cm, and its height is 3 cm.",
          r"\(V=\frac{1}{3}\times\text{base area}\times\text{height}\)."],
         [("M", 1, r"Base area: \(\frac{1}{2}\times3\times3=4.5\) cm²."), ("A", 1, r"$$\frac{1}{3}\times4.5\times3=4.5$$")], "13.5"),
    part("b", r"Find the volume of the solid that is left, in cm³.", 2, O, num("180", u="cm³"),
         [r"Eight corner pieces are removed from the cube.",
          r"The cube has volume \(6^3\)."],
         [("M", 1, r"$$216-8\times4.5$$"), ("A", 1, r"$$180$$")], "211.5"),
    part("c", r"Find the total surface area of the solid that is left. Give your answer in the form \(a+b\sqrt{3}\).", 4, O, surd("108+36\\sqrt{3}", "108+36\\sqrt{3}"),
         [r"Each face of the cube loses four corner triangles and becomes a square of area 18 cm². Each cut makes a new equilateral triangle face.",
          r"The side of each new triangle is \(\sqrt{3^2+3^2}=3\sqrt{2}\) cm. An equilateral triangle of side \(a\) has height \(\frac{\sqrt{3}}{2}a\)."],
         [("M", 1, r"Square faces: \(6\times(36-4\times4.5)=108\) cm²."), ("M", 1, r"Side of a triangle: \(3\sqrt{2}\) cm, height \(\frac{\sqrt{3}}{2}\times3\sqrt{2}=\frac{3\sqrt{6}}{2}\) cm."),
          ("M", 1, r"Area of one triangle: \(\frac{1}{2}\times3\sqrt{2}\times\frac{3\sqrt{6}}{2}=\frac{9\sqrt{3}}{2}\) cm²."), ("A", 1, r"$$108+8\times\frac{9\sqrt{3}}{2}=108+36\sqrt{3}$$")], "216+36\\sqrt{3}"),
], topics=[("G5", O), ("G4", "4.1")], check=[corner, 216 - 8 * corner, "108+36\\sqrt{3}"]))

# all eight edges 6: half-diagonal 3*sqrt(2), height sqrt(36-18) = 3*sqrt(2)
assert 6**2 - 2 * 3**2 == 2 * 3**2
_h = math.sqrt(6**2 - (math.sqrt(72) / 2) ** 2)
assert abs(_h - 3 * math.sqrt(2)) < 1e-9 and abs(36 * _h / 3 - 36 * math.sqrt(2)) < 1e-9
assert abs(36 + 4 * 0.5 * 6 * math.sqrt(27) - (36 + 36 * math.sqrt(3))) < 1e-9
add(MB, spec("mock", 5, O, "A pyramid with equal edges", r"A solid pyramid has a square base. All 8 of its edges are 6 cm long.", [
    part("a", r"Find the perpendicular height of the pyramid. Give your answer in the form \(a\sqrt{2}\).", 3, O, surd("3\\sqrt{2}", "3\\sqrt{2}"),
         [r"The vertex is directly above the centre of the base. Find the distance from the centre of the base to a corner: half the diagonal.",
          r"The height, half the diagonal and a sloping edge (6 cm) form a right-angled triangle."],
         [("M", 1, r"Diagonal: \(\sqrt{6^2+6^2}=6\sqrt{2}\), so half is \(3\sqrt{2}\)."), ("M", 1, r"$$h^2=6^2-(3\sqrt{2})^2=18$$"),
          ("A", 1, r"$$h=\sqrt{18}=3\sqrt{2}$$")], "3\\sqrt{3}"),
    part("b", r"Find the volume of the pyramid. Give your answer in the form \(a\sqrt{2}\).", 2, O, surd("36\\sqrt{2}", "36\\sqrt{2}"),
         [r"\(V=\frac{1}{3}\times\text{base area}\times h\).",
          r"The base area is 36 cm²."],
         [("M", 1, r"$$\frac{1}{3}\times36\times3\sqrt{2}$$"), ("A", 1, r"$$36\sqrt{2}$$")], "108\\sqrt{2}"),
    part("c", r"Find the total surface area of the pyramid. Give your answer in the form \(a+b\sqrt{3}\).", 3, O, surd("36+36\\sqrt{3}", "36+36\\sqrt{3}"),
         [r"Each triangular face is equilateral with side 6 cm.",
          r"The height of each triangle is \(\sqrt{6^2-3^2}=3\sqrt{3}\) cm."],
         [("M", 1, r"Triangle height: \(3\sqrt{3}\) cm."), ("M", 1, r"Four triangles: \(4\times\frac{1}{2}\times6\times3\sqrt{3}=36\sqrt{3}\) cm²."),
          ("A", 1, r"$$36+36\sqrt{3}$$")], "36\\sqrt{3}"),
], topics=[("G5", O), ("G4", "4.1")], check=["3\\sqrt{2}", "36\\sqrt{2}", "36+36\\sqrt{3}"]))


if __name__ == "__main__":
    sys.exit(run(LEVEL, TOPIC, SPECS, "--verify" in sys.argv))
