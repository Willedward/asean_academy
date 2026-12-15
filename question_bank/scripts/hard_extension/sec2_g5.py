"""Sec 2 G5 Mensuration (pyramid, cone, sphere): hard extension."""
from h import *

LEVEL, TOPIC = "secondary_2", "g5"
SPECS = []
O = "5.6"


def pi(n):
    """An exact multiple of pi, for example pi(324) -> '324\\pi'."""
    n = F(n)
    text = str(n.numerator) if n.denominator == 1 else str(n.numerator / n.denominator)
    return surd(text + r"\pi", text + r"\pi")


def pis(n):
    n = F(n)
    return (str(n.numerator) if n.denominator == 1 else str(n.numerator / n.denominator)) + "\\pi"


# ---------------------------------------------------------------- practice (challenge)
h = F(4, 3) * 6**3 / (F(1, 3) * 6**2)
SPECS.append(spec("challenge", 4, O, "Recasting a sphere as a cone", "", single(
    r"A solid metal sphere of radius 6 cm is melted down and recast into a solid cone with base radius 6 cm. No metal is lost. Find the height of the cone, in cm.",
    4, O, num("24", u="cm"),
    [r"The volume of the cone equals the volume of the sphere.",
     r"Volume of a sphere is \(\frac{4}{3}\pi r^3\); volume of a cone is \(\frac{1}{3}\pi r^2h\)."],
    [("M", 1, r"Sphere: \(\frac{4}{3}\pi(6)^3=288\pi\) cm³."),
     ("M", 1, r"$$\frac{1}{3}\pi(6)^2h=288\pi$$"),
     ("M", 1, r"$$12h=288$$"),
     ("A", 1, r"$$h=24$$")], "8"),
    check=[h]))

ch = math.isqrt(15**2 - 9**2)
SPECS.append(spec("challenge", 4, O, "Volume from the slant height", "", single(
    r"A cone has base radius 9 cm and slant height 15 cm. Find its volume, in cm³. Leave your answer in terms of \(\pi\).",
    4, O, pi(F(1, 3) * 81 * ch),
    [r"The height, the radius and the slant height form a right-angled triangle.",
     r"Find the height with Pythagoras' theorem, then use \(\frac{1}{3}\pi r^2h\)."],
    [("M", 1, r"$$h=\sqrt{15^2-9^2}=\sqrt{144}=12$$"),
     ("M", 1, r"$$V=\frac{1}{3}\pi(9)^2(12)$$"),
     ("M", 1, r"$$=\frac{1}{3}\times81\times12\,\pi$$"),
     ("A", 1, r"$$324\pi$$")], r"405\pi"),
    check=[pis(F(1, 3) * 81 * ch)]))

SPECS.append(spec("challenge", 5, O, "A cone on a hemisphere", r"A solid toy is made of a cone of base radius 3 cm and height 4 cm, fixed on top of a hemisphere of radius 3 cm so that the flat faces fit exactly. Leave your answers in terms of \(\pi\).", [
    part("a", r"Find the slant height of the cone, in cm.", 1, O, num("5", u="cm"),
         [r"Use the right-angled triangle formed by the radius, the height and the slant height.",
          r"\(3^2+4^2\)."],
         [("B", 1, r"$$\sqrt{3^2+4^2}=5$$")], "7"),
    part("b", r"Find the total surface area of the toy, in cm².", 2, O, pi(15 + 18),
         [r"The flat faces are joined, so only the curved surfaces show.",
          r"Curved cone: \(\pi rl\). Curved hemisphere: \(2\pi r^2\)."],
         [("M", 1, r"$$\pi(3)(5)+2\pi(3)^2=15\pi+18\pi$$"), ("A", 1, r"$$33\pi$$")], r"42\pi"),
    part("c", r"Find the volume of the toy, in cm³.", 2, O, pi(12 + 18),
         [r"Add the volume of the cone and the volume of the hemisphere.",
          r"A hemisphere is half of \(\frac{4}{3}\pi r^3\)."],
         [("M", 1, r"$$\frac{1}{3}\pi(3)^2(4)+\frac{2}{3}\pi(3)^3=12\pi+18\pi$$"), ("A", 1, r"$$30\pi$$")], r"48\pi"),
], check=[5, pis(33), pis(30)]))

slant = math.isqrt(8**2 + 6**2)
SPECS.append(spec("challenge", 5, O, "A square-based pyramid", r"A right pyramid has a square base of side 12 cm, and its apex is 8 cm vertically above the centre of the base.", [
    part("a", r"Find the volume of the pyramid, in cm³.", 1, O, num("384", u="cm³"),
         [r"Volume of a pyramid is \(\frac{1}{3}\times\text{base area}\times\text{height}\).",
          r"The base area is \(12\times12\)."],
         [("B", 1, r"$$\frac{1}{3}\times144\times8=384$$")], "1152"),
    part("b", r"Find the height of each triangular face, from the apex to the midpoint of a base edge, in cm.", 2, O, num("10", u="cm"),
         [r"The centre of the base is 6 cm from the midpoint of each edge.",
          r"Use a right-angled triangle with sides 8 cm and 6 cm."],
         [("M", 1, r"$$\sqrt{8^2+6^2}=\sqrt{100}$$"), ("A", 1, r"$$10$$")], "14"),
    part("c", r"Find the total surface area of the pyramid, in cm².", 2, O, num("384", u="cm²"),
         [r"The surface is the square base and four equal triangles.",
          r"Each triangle has base 12 cm and height from (b)."],
         [("M", 1, r"$$144+4\times\frac{1}{2}\times12\times10$$"), ("A", 1, r"$$144+240=384$$")], "240"),
], check=[F(1, 3) * 144 * 8, slant, 144 + 2 * 12 * slant]))

# --------------------------------------------------------------------- mock reserve
cone = F(1, 3) * 36 * 12
SPECS.append(spec("mock", 4, O, "Emptying a conical container", r"An inverted cone-shaped container has base radius 6 cm and height 12 cm. It is full of water.", [
    part("a", r"All the water is poured into an empty cylinder of radius 4 cm. Find the depth of water in the cylinder, in cm.", 3, O, num("9", u="cm"),
         [r"The volume of water stays the same.",
          r"Find the volume of the cone, then divide by the area of the base of the cylinder."],
         [("M", 1, r"Cone: \(\frac{1}{3}\pi(6)^2(12)=144\pi\) cm³."),
          ("M", 1, r"$$\pi(4)^2d=144\pi$$"),
          ("A", 1, r"$$d=144\div16=9$$")], "27"),
    part("b", r"The cylinder is 27 cm tall. How many full containers of water are needed to fill the empty cylinder exactly?", 2, O, num("3"),
         [r"Find the volume of the cylinder in terms of \(\pi\).",
          r"Divide by the volume of one container."],
         [("M", 1, r"Cylinder: \(\pi(4)^2(27)=432\pi\) cm³."), ("A", 1, r"$$\frac{432\pi}{144\pi}=3$$")], "9"),
], check=[cone / 16, F(16 * 27) / cone]))

bowl = F(2, 3) * 9**3
SPECS.append(spec("mock", 4, O, "A hemispherical bowl", r"A hemispherical bowl has an internal radius of 9 cm and an external radius of 10 cm. Leave answers in terms of \(\pi\) where needed.", [
    part("a", r"Find the capacity of the bowl, in cm³.", 2, O, pi(bowl),
         [r"The capacity uses the internal radius.",
          r"Volume of a hemisphere is \(\frac{2}{3}\pi r^3\)."],
         [("M", 1, r"$$\frac{2}{3}\pi(9)^3=\frac{2}{3}\times729\,\pi$$"), ("A", 1, r"$$486\pi$$")], r"972\pi"),
    part("b", r"A full bowl of water is poured into cylindrical glasses of radius 3 cm and height 6 cm. How many glasses can be filled completely?", 2, O, num("9"),
         [r"Find the volume of one glass in terms of \(\pi\).",
          r"Divide the capacity of the bowl by it."],
         [("M", 1, r"One glass: \(\pi(3)^2(6)=54\pi\) cm³."), ("A", 1, r"$$\frac{486\pi}{54\pi}=9$$")], "27"),
    part("c", r"Find the area of the curved outer surface of the bowl, in cm².", 1, O, pi(2 * 100),
         [r"Use the external radius.",
          r"The curved surface of a hemisphere is \(2\pi r^2\)."],
         [("B", 1, r"$$2\pi(10)^2=200\pi$$")], r"400\pi"),
], check=[pis(bowl), bowl / 54, pis(200)]))

hp = F(160 * 3, 60)
SPECS.append(spec("mock", 4, O, "Wax pyramids", r"A solid wax pyramid has a rectangular base 10 cm by 6 cm and a volume of 160 cm³.", [
    part("a", r"Find the height of the pyramid, in cm.", 2, O, num("8", u="cm"),
         [r"Use \(V=\frac{1}{3}\times\text{base area}\times h\).",
          r"The base area is 60 cm²."],
         [("M", 1, r"$$160=\frac{1}{3}\times60\times h$$"), ("A", 1, r"$$h=8$$")], "2.67"),
    part("b", r"A cuboid has the same base and the same height as the pyramid. Find the volume of the cuboid, in cm³.", 1, O, num("480", u="cm³"),
         [r"A pyramid has one third of the volume of a prism with the same base and height.",
          r"Or multiply \(60\times8\)."],
         [("B", 1, r"$$60\times8=480$$")], "160"),
    part("c", r"A block of wax measures 20 cm by 12 cm by 8 cm. How many of these pyramids can be made from it if no wax is wasted?", 2, O, num("12"),
         [r"Find the volume of the block.",
          r"Divide by 160 cm³."],
         [("M", 1, r"Block: \(20\times12\times8=1920\) cm³."), ("A", 1, r"$$1920\div160=12$$")], "4"),
], check=[hp, 60 * hp, F(20 * 12 * 8, 160)]))

ball = F(4, 3) * F(3, 2) ** 3
more = (16 - 13) * 36 / ball
SPECS.append(spec("mock", 5, O, "Ball bearings in a cylinder", r"A cylinder of radius 6 cm and height 20 cm stands on a level table. It contains water to a depth of 10 cm. Steel ball bearings, each a sphere of radius 1.5 cm, are dropped in and sink. Leave answers in terms of \(\pi\) where needed.", [
    part("a", r"Find the volume of the water, in cm³.", 1, O, pi(360),
         [r"The water is a cylinder of radius 6 cm and height 10 cm.",
          r"\(V=\pi r^2h\)."],
         [("B", 1, r"$$\pi(6)^2(10)=360\pi$$")], r"120\pi"),
    part("b", r"Find the volume of one ball bearing, in cm³.", 2, O, pi(ball),
         [r"Use \(\frac{4}{3}\pi r^3\) with \(r=1.5\).",
          r"\(1.5^3=3.375\)."],
         [("M", 1, r"$$\frac{4}{3}\pi(1.5)^3=\frac{4}{3}\times3.375\,\pi$$"), ("A", 1, r"$$4.5\pi$$")], r"9\pi"),
    part("c", r"24 ball bearings are dropped in. Find the new depth of the water, in cm.", 2, O, num("13", u="cm"),
         [r"The water rises by the total volume of the bearings divided by the area of the base.",
          r"The base has area \(36\pi\) cm²."],
         [("M", 1, r"Rise: \(\frac{24\times4.5\pi}{36\pi}=\frac{108\pi}{36\pi}=3\) cm."), ("A", 1, r"$$10+3=13$$")], "3"),
    part("d", r"How many more ball bearings must be dropped in to raise the water to a depth of 16 cm?", 2, O, num("24"),
         [r"The water must rise another 3 cm.",
          r"Find that volume, then divide by the volume of one bearing."],
         [("M", 1, r"Extra volume: \(36\pi\times3=108\pi\) cm³."), ("A", 1, r"$$\frac{108\pi}{4.5\pi}=24$$")], "48"),
    part("e", r"Find the surface area of one ball bearing, in cm².", 1, O, pi(4 * F(9, 4)),
         [r"Surface area of a sphere is \(4\pi r^2\).",
          r"\(1.5^2=2.25\)."],
         [("B", 1, r"$$4\pi(1.5)^2=9\pi$$")], r"4.5\pi"),
], check=[pis(360), pis(ball), 10 + 24 * ball / 36, more, pis(9)]))

R, H = 9, 12
hs = 4
rs = F(R * hs, H)
SPECS.append(spec("mock", 5, O, "Cutting the top off a cone", r"A solid cone has base radius 9 cm and height 12 cm. A small cone of height 4 cm is cut off the top by a cut parallel to the base, leaving a frustum. Leave answers in terms of \(\pi\) where needed.", [
    part("a", r"Find the base radius of the small cone, in cm.", 2, O, num("3", u="cm"),
         [r"The small cone is similar to the whole cone.",
          r"Its height is \(\frac{4}{12}\) of the whole height."],
         [("M", 1, r"$$\frac{r}{9}=\frac{4}{12}$$"), ("A", 1, r"$$r=3$$")], "6"),
    part("b", r"Find the volume of the small cone, in cm³.", 1, O, pi(F(1, 3) * 9 * 4),
         [r"Use \(\frac{1}{3}\pi r^2h\) with \(r=3\) and \(h=4\).",
          r"\(3^2=9\)."],
         [("B", 1, r"$$\frac{1}{3}\pi(3)^2(4)=12\pi$$")], r"36\pi"),
    part("c", r"Find the volume of the frustum, in cm³.", 2, O, pi(F(1, 3) * 81 * 12 - 12),
         [r"Subtract the small cone from the whole cone.",
          r"The whole cone has volume \(\frac{1}{3}\pi(9)^2(12)\)."],
         [("M", 1, r"Whole cone: \(324\pi\) cm³."), ("A", 1, r"$$324\pi-12\pi=312\pi$$")], r"336\pi"),
    part("d", r"Find the slant height of the whole cone, in cm.", 1, O, num("15", u="cm"),
         [r"The radius, height and slant height form a right-angled triangle.",
          r"\(9^2+12^2\)."],
         [("B", 1, r"$$\sqrt{9^2+12^2}=\sqrt{225}=15$$")], "21"),
    part("e", r"Find the area of the curved surface of the frustum, in cm².", 2, O, pi(9 * 15 - 3 * 5),
         [r"Subtract the curved surface of the small cone from that of the whole cone.",
          r"The small cone has slant height \(\frac{1}{3}\times15\)."],
         [("M", 1, r"$$\pi(9)(15)-\pi(3)(5)=135\pi-15\pi$$"), ("A", 1, r"$$120\pi$$")], r"135\pi"),
], topics=[("G5", O), ("G2", "2.3")], check=[rs, pis(F(1, 3) * rs**2 * hs), pis(F(1, 3) * 81 * 12 - F(1, 3) * rs**2 * hs), 15, pis(9 * 15 - rs * 5)]))

SPECS.append(spec("mock", 5, O, "Blowing up a balloon", r"A spherical balloon of radius 10 cm is blown up until its radius has increased by 20%. Leave answers in terms of \(\pi\) where needed.", [
    part("a", r"Find the new radius, in cm.", 1, O, num("12", u="cm"),
         [r"An increase of 20% means multiplying by 1.2.",
          r"\(10\times1.2\)."],
         [("B", 1, r"$$10\times1.2=12$$")], "30"),
    part("b", r"Find the percentage increase in the surface area of the balloon.", 2, O, num("44", u="%"),
         [r"Work out \(4\pi r^2\) for both radii.",
          r"Compare the increase with the original area."],
         [("M", 1, r"Before: \(400\pi\) cm². After: \(576\pi\) cm²."), ("A", 1, r"$$\frac{176\pi}{400\pi}\times100\%=44\%$$")], "20"),
    part("c", r"Find the percentage increase in the volume of the balloon.", 2, O, num("72.8", u="%"),
         [r"Volume is \(\frac{4}{3}\pi r^3\). The factor \(\frac{4}{3}\pi\) cancels when you compare.",
          r"Compare \(12^3\) with \(10^3\)."],
         [("M", 1, r"$$\frac{12^3-10^3}{10^3}=\frac{1728-1000}{1000}$$"), ("A", 1, r"$$72.8\%$$")], "60"),
    part("d", r"Another balloon has a surface area of \(144\pi\) cm². Find its volume, in cm³.", 2, O, pi(F(4, 3) * 216),
         [r"Solve \(4\pi r^2=144\pi\) for \(r\).",
          r"Then use \(\frac{4}{3}\pi r^3\)."],
         [("M", 1, r"$$r^2=36,\quad r=6$$"), ("A", 1, r"$$\frac{4}{3}\pi(6)^3=288\pi$$")], r"864\pi"),
], topics=[("G5", O), ("N3", "3.4")], check=[12, F(576 - 400, 400) * 100, F(1728 - 1000, 1000) * 100, pis(288)]))
