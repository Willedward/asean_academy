# ruff: noqa: F405
"""Sec 1 G5 Mensuration: third hard extension (19 December 2026).

12 difficulty-4 and 8 difficulty-5 questions benchmarked against s2-l4-518. No calculator:
circles use pi = 22/7 with radii that are multiples of 7. Answers are recomputed below.

    python ext3.py b3_sec1_g5
"""
from h import *  # noqa: F403

LEVEL, TOPIC = "secondary_1", "g5"
SPECS = []
EQ = ("N7", "7.4")
PI = F(22, 7)
TAKE = r"Take \(\pi\) as \(\frac{22}{7}\)."


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


def solve(pred, values):
    found = [v for v in values if pred(v)]
    assert len(found) == 1, found
    return found[0]


# ============================================================ challenge (end of lesson practice)
x1 = solve(lambda x: F(x + x + 6, 2) * 8 == 104, range(1, 100))
add("challenge", spec("challenge", 4, "5.1", "A trapezium from its area", "", single(
    r"A trapezium has parallel sides of lengths \(x\) cm and \((x+6)\) cm, and the distance between them is 8 cm. Its area is 104 cm². Find the length of the longer parallel side, in cm.",
    4, "5.1", num("16", u="cm"),
    [r"Area of a trapezium \(=\frac{1}{2}\times(\text{sum of parallel sides})\times\text{height}\).",
     r"Solve \(\frac{1}{2}(2x+6)\times8=104\)."],
    [("M", 1, r"$$\frac{1}{2}(x+x+6)\times8=104$$"), ("M", 1, r"$$4(2x+6)=104\;\Rightarrow\;2x+6=26$$"),
     ("M", 1, r"$$x=10$$"), ("A", 1, r"Longer side \(=10+6=16\).")], "10"),
    check=[x1 + 6], topics=[("G5", "5.1"), EQ]))

xl = solve(lambda x: (x + 4) * 14 - 10 * x == 136, range(1, 200))
add("challenge", spec("challenge", 4, "5.2", "A path around a lawn", "", single(
    r"A rectangular lawn is \(x\) m long and 10 m wide. A path 2 m wide runs all the way around the outside of the lawn. The area of the path is 136 m². Find \(x\).",
    4, "5.2", num("20"),
    [r"The lawn and path together form a rectangle \((x+4)\) m by 14 m.",
     r"Path area = outer rectangle \(-\) lawn: \(14(x+4)-10x=136\)."],
    [("M", 1, r"Outer rectangle: \((x+4)\) m by \(14\) m."), ("M", 1, r"$$14(x+4)-10x=136$$"),
     ("M", 1, r"$$4x+56=136$$"), ("A", 1, r"$$x=20$$")], "34"),
    check=[xl], topics=[("G5", "5.2"), EQ]))

h3 = solve(lambda h: 2 * (40 + 8 * h + 5 * h) == 236, range(1, 100))
add("challenge", spec("challenge", 4, "5.3", "A cuboid from its surface area", "", single(
    r"A closed cuboid has a base 8 cm by 5 cm. Its total surface area is 236 cm². Find its volume, in cm³.",
    5, "5.3", num("240", u="cm³"),
    [r"Let the height be \(h\) cm. The six faces come in three pairs: \(8\times5\), \(8\times h\) and \(5\times h\).",
     r"Solve \(2(40+8h+5h)=236\), then find the volume."],
    [("M", 1, r"$$2(40+8h+5h)=236$$"), ("M", 1, r"$$80+26h=236$$"), ("M", 1, r"$$h=6$$"),
     ("M", 1, r"$$V=8\times5\times6$$"), ("A", 1, r"$$240$$")], "236"),
    check=[40 * h3], topics=[("G5", "5.3"), EQ]))

h4 = solve(lambda h: 14 * 14 * 10 + PI * 49 * h == 3500, range(1, 100))
sa4 = 2 * (196 + 140 + 140) - PI * 49 + 2 * PI * 7 * h4 + PI * 49
add("challenge", spec("challenge", 5, "5.5", "A cylinder on a block", "", single(
    r"A solid is made by standing a cylinder of radius 7 cm on top of a cuboid 14 cm by 14 cm by 10 cm tall, so the base of the cylinder is centred on the top of the cuboid. The volume of the solid is 3500 cm³. Find the total surface area of the solid, in cm². " + TAKE,
    6, "5.5", num("1392", u="cm²"),
    [r"Use the volume to find the cylinder's height first: \(1960+\pi(7^2)h=3500\).",
     r"The cylinder covers a circle on top of the cuboid, but its own top replaces that circle. So add only the curved surface to the cuboid's surface area."],
    [("M", 1, r"$$1960+154h=3500\;\Rightarrow\;h=10$$"), ("M", 1, r"Cuboid surface \(=2(196+140+140)=952\)."),
     ("M", 1, r"Curved surface \(=2\times\frac{22}{7}\times7\times10=440\)."),
     ("M", 1, r"The covered circle (154) is replaced by the cylinder's top (154)."),
     ("M", 1, r"$$952+440$$"), ("A", 1, r"$$1392$$")], "1546"),
    check=[sa4], topics=[("G5", "5.5"), EQ]))

# ============================================================ mock-only, batch A
h_pg = F(10 * 9, 12)
a_tr = solve(lambda a: F(a + a + 4, 2) * h_pg == 90, range(1, 100))
add("mockA", spec("mock", 4, "5.1", "A parallelogram's two heights", r"A parallelogram has sides 12 cm and 10 cm. The distance between the two 10 cm sides is 9 cm.", [
    part("a", r"Find the distance between the two 12 cm sides, in cm.", 3, "5.1", num("7.5", u="cm"),
         [r"Find the area using the 10 cm side as the base.",
          r"Then the same area \(=12\times h\)."],
         [("M", 1, r"Area \(=10\times9=90\) cm²."), ("M", 1, r"$$12h=90$$"), ("A", 1, r"$$h=7.5$$")], "10.8"),
    part("b", r"A trapezium has the same area and a height of 7.5 cm. One of its parallel sides is 4 cm longer than the other. Find the length of the longer parallel side, in cm.", 3, "5.1", num("14", u="cm"),
         [r"Let the shorter side be \(a\) cm. Then \(\frac{1}{2}(2a+4)\times7.5=90\).",
          r"\((a+2)\times7.5=90\)."],
         [("M", 1, r"$$\frac{1}{2}(a+a+4)\times7.5=90$$"), ("M", 1, r"$$a+2=12\;\Rightarrow\;a=10$$"),
          ("A", 1, r"$$10+4=14$$")], "12"),
], check=[h_pg, a_tr + 4], topics=[("G5", "5.1"), EQ]))

L = solve(lambda L: 2 * L + PI * 70 == 420, range(1, 500))
add("mockA", spec("mock", 4, "5.2", "A running track", r"A running track is made of two straight sides of length \(L\) m and two semicircular ends, each with a diameter of 70 m. The inner edge of the track measures 420 m. " + TAKE, [
    part("a", r"Find \(L\).", 3, "5.2", num("100", u="m"),
         [r"The two semicircles make one whole circle of diameter 70 m.",
          r"Solve \(2L+\pi\times70=420\)."],
         [("M", 1, r"Two semicircles: \(\frac{22}{7}\times70=220\) m."), ("M", 1, r"$$2L+220=420$$"), ("A", 1, r"$$L=100$$")], "200"),
    part("b", r"Find the area enclosed by the inner edge, in m².", 2, "5.2", num("10850", u="m²"),
         [r"It is a 100 m by 70 m rectangle plus a circle of radius 35 m.",
          r"\(\frac{22}{7}\times35^2=3850\)."],
         [("M", 1, r"$$7000+\frac{22}{7}\times35\times35$$"), ("A", 1, r"$$7000+3850=10\,850$$")], "14700"),
], check=[L, L * 70 + PI * 35 ** 2], topics=[("G5", "5.2"), EQ]))

hc = solve(lambda h: PI * 49 * h == 1540, range(1, 100))
add("mockA", spec("mock", 4, "5.3", "Water in a cylinder", r"A cylinder of radius 7 cm holds 1540 cm³ of water when full. " + TAKE, [
    part("a", r"Find the height of the cylinder, in cm.", 2, "5.3", num("10", u="cm"),
         [r"Volume \(=\pi r^2h\).",
          r"\(\frac{22}{7}\times49=154\), so solve \(154h=1540\)."],
         [("M", 1, r"$$154h=1540$$"), ("A", 1, r"$$h=10$$")], "20"),
    part("b", r"Find the curved surface area of the cylinder, in cm².", 2, "5.3", num("440", u="cm²"),
         [r"Curved surface area \(=2\pi rh\).",
          r"\(2\times\frac{22}{7}\times7\times10\)."],
         [("M", 1, r"$$2\times22\times10$$"), ("A", 1, r"$$440$$")], "220"),
    part("c", r"All the water is poured into an empty cuboid tank with a base 20 cm by 11 cm. Find the depth of the water, in cm.", 1, "5.3", num("7", u="cm"),
         [r"The volume stays 1540 cm³.",
          r"Divide by the base area \(20\times11\)."],
         [("B", 1, r"$$1540\div220=7$$")], "14"),
], check=[hc, 2 * PI * 7 * hc, F(1540, 220)]))

vol_m3 = F(12, 10) * F(8, 10) * F(5, 10)
add("mockA", spec("mock", 4, "5.4", "Filling a tank", r"A cuboid tank is 1.2 m long, 80 cm wide and 50 cm deep.", [
    part("a", r"Find the volume of the tank, in m³.", 2, "5.4", num("0.48", u="m³"),
         [r"Change every length to metres first.",
          r"\(1.2\times0.8\times0.5\)."],
         [("M", 1, r"80 cm \(=0.8\) m, 50 cm \(=0.5\) m."), ("A", 1, r"$$1.2\times0.8\times0.5=0.48$$")], "480"),
    part("b", r"Water flows into the empty tank at 4 litres per minute. How many minutes does it take to fill the tank?", 2, "5.4", num("120", u="minutes"),
         [r"1 m³ \(=1000\) litres.",
          r"0.48 m³ is 480 litres."],
         [("M", 1, r"0.48 m³ \(=480\) litres."), ("A", 1, r"$$480\div4=120$$")], "12"),
    part("c", r"Find the area of the base of the tank, in cm².", 1, "5.4", num("9600", u="cm²"),
         [r"Use centimetres: 120 cm by 80 cm.",
          r"\(120\times80\)."],
         [("B", 1, r"$$120\times80=9600$$")], "0.96"),
], check=[vol_m3, vol_m3 * 1000 / 4, 120 * 80]))

depth_b = F(PI * 49 * 20, PI * 196)
rise = F(11 * 7 * 8) / (PI * 196)
more = PI * 196 * (15 - depth_b - rise)
add("mockA", spec("mock", 5, "5.3", "Pouring between cylinders", r"Cylinder \(A\) has radius 7 cm and height 20 cm, and is full of water. Cylinder \(B\) is empty, with radius 14 cm and height 15 cm. " + TAKE, [
    part("a", r"All the water in \(A\) is poured into \(B\). Find the depth of the water in \(B\), in cm.", 3, "5.3", num("5", u="cm"),
         [r"The volume of water stays the same.",
          r"\(B\)'s radius is twice \(A\)'s, so its base area is 4 times as large."],
         [("M", 1, r"Water: \(\frac{22}{7}\times49\times20=3080\) cm³."), ("M", 1, r"Base of \(B\): \(\frac{22}{7}\times196=616\) cm²."),
          ("A", 1, r"$$3080\div616=5$$")], "10"),
    part("b", r"A solid metal cuboid 11 cm by 7 cm by 8 cm is then placed in \(B\), and is completely covered by the water. By how many cm does the water level rise?", 3, "5.3", num("1", u="cm"),
         [r"The water rises by the volume of the cuboid divided by the base area of \(B\).",
          r"The cuboid's volume is \(11\times7\times8\)."],
         [("M", 1, r"Cuboid: 616 cm³."), ("M", 1, r"$$616\div616$$"), ("A", 1, r"$$1$$")], "8"),
    part("c", r"How much more water, in cm³, is needed to fill \(B\) to the top?", 2, "5.3", num("5544", u="cm³"),
         [r"The water is now 6 cm deep, so 9 cm of height is left.",
          r"Multiply the base area by 9."],
         [("M", 1, r"$$15-6=9\text{ cm}$$"), ("A", 1, r"$$616\times9=5544$$")], "6160"),
], check=[depth_b, rise, more], topics=[("G5", "5.3"), ("N2", "2.3")]))

x_tr = solve(lambda x: F(x + 4 + 2 * x, 2) * 8 == 14 * x, range(1, 100))
add("mockA", spec("mock", 5, "5.1", "A trapezium and a parallelogram", r"A trapezium \(ABCD\) has \(AB\) parallel to \(DC\), with \(AB=(x+4)\) cm and \(DC=2x\) cm, where \(x>4\). The distance between \(AB\) and \(DC\) is 8 cm. A parallelogram with base \(x\) cm and height 14 cm has the same area as the trapezium.", [
    part("a", r"Find \(x\).", 3, "5.1", num("8"),
         [r"Write both areas in terms of \(x\) and set them equal.",
          r"\(\frac{1}{2}(3x+4)\times8=14x\)."],
         [("M", 1, r"$$4(3x+4)=14x$$"), ("M", 1, r"$$12x+16=14x$$"), ("A", 1, r"$$x=8$$")], "4"),
    part("b", r"Find the area of the trapezium, in cm².", 1, "5.1", num("112", u="cm²"),
         [r"Use the parallelogram: base \(\times\) height.",
          r"\(8\times14\)."],
         [("B", 1, r"$$8\times14=112$$")], "96"),
    part("c", r"A line is drawn from \(A\) parallel to \(BC\), meeting \(DC\) at \(E\). This cuts the trapezium into the parallelogram \(ABCE\) and the triangle \(AED\). Find the area of triangle \(AED\), in cm².", 3, "5.1", num("16", u="cm²"),
         [r"\(EC=AB=12\) cm, because \(ABCE\) is a parallelogram.",
          r"So \(DE=16-12\), and the triangle has height 8 cm."],
         [("M", 1, r"\(AB=12\), \(DC=16\), so \(DE=4\) cm."), ("M", 1, r"$$\frac{1}{2}\times4\times8$$"), ("A", 1, r"$$16$$")], "48"),
], check=[x_tr, x_tr * 14, F(1, 2) * (2 * x_tr - (x_tr + 4)) * 8], topics=[("G5", "5.1"), EQ]))

xb = solve(lambda x: 600 - 4 * x * x == 536, range(1, 10))
vbox = (30 - 2 * xb) * (20 - 2 * xb) * xb
add("mockA", spec("mock", 5, "5.2", "Folding an open box", r"A rectangular card is 30 cm by 20 cm. A square of side \(x\) cm is cut from each corner, and the sides are folded up to make an open box. The card left after cutting has an area of 536 cm².", [
    part("a", r"Find \(x\).", 3, "5.2", num("4", u="cm"),
         [r"The four squares removed have a total area of \(600-536\).",
          r"\(4x^2=64\)."],
         [("M", 1, r"$$600-4x^2=536$$"), ("M", 1, r"$$x^2=16$$"), ("A", 1, r"$$x=4$$")], "16"),
    part("b", r"Find the volume of the box, in cm³.", 3, "5.2", num("1056", u="cm³"),
         [r"The base of the box is \((30-2x)\) by \((20-2x)\), and its height is \(x\).",
          r"\(22\times12\times4\)."],
         [("M", 1, r"Base: 22 cm by 12 cm."), ("M", 1, r"$$22\times12\times4$$"), ("A", 1, r"$$1056$$")], "2400"),
    part("c", r"How many litres does the box hold?", 1, "5.4", num("1.056", u="litres"),
         [r"1 litre \(=1000\) cm³.",
          r"Divide by 1000."],
         [("B", 1, r"$$1056\div1000=1.056$$")], "10.56"),
], check=[xb, vbox, F(vbox, 1000)], topics=[("G5", "5.2"), ("N1", "1.2")]))

# ============================================================ mock-only, batch B
add("mockB", spec("mock", 4, "5.5", "An L-shaped prism", r"A prism has an L-shaped cross-section: a rectangle 10 cm by 6 cm with a rectangle 4 cm by 3 cm cut from one corner. The prism is 15 cm long.", [
    part("a", r"Find the volume of the prism, in cm³.", 2, "5.5", num("720", u="cm³"),
         [r"Volume = area of cross-section \(\times\) length.",
          r"Cross-section: \(60-12\)."],
         [("M", 1, r"Cross-section \(=60-12=48\) cm²."), ("A", 1, r"$$48\times15=720$$")], "900"),
    part("b", r"Find the total surface area of the prism, in cm².", 3, "5.5", num("576", u="cm²"),
         [r"The perimeter of the L-shape is the same as the perimeter of the 10 by 6 rectangle.",
          r"Surface area = 2 cross-sections + perimeter \(\times\) length."],
         [("M", 1, r"Perimeter \(=2(10+6)=32\) cm."), ("M", 1, r"$$2\times48+32\times15$$"), ("A", 1, r"$$96+480=576$$")], "528"),
], check=[48 * 15, 2 * 48 + 32 * 15]))

l_tp = solve(lambda length: 2 * 24 + (6 + 8 + 10) * length == 288, range(1, 100))
add("mockB", spec("mock", 4, "5.3", "A triangular prism", r"A prism has a cross-section that is a right-angled triangle with sides 6 cm, 8 cm and 10 cm. Its total surface area is 288 cm².", [
    part("a", r"Find the length of the prism, in cm.", 3, "5.3", num("10", u="cm"),
         [r"The triangle has area \(\frac{1}{2}\times6\times8\), and there are two of them.",
          r"The three rectangles together have area (perimeter of triangle) \(\times\) length."],
         [("M", 1, r"Triangles: \(2\times24=48\)."), ("M", 1, r"$$48+24l=288$$"), ("A", 1, r"$$l=10$$")], "12"),
    part("b", r"Find the volume of the prism, in cm³.", 2, "5.3", num("240", u="cm³"),
         [r"Volume = area of cross-section \(\times\) length.",
          r"\(24\times10\)."],
         [("M", 1, r"$$24\times10$$"), ("A", 1, r"$$240$$")], "480"),
], check=[l_tp, 24 * l_tp], topics=[("G5", "5.3"), EQ]))

a_t = solve(lambda a: F(a + 2 * a, 2) * 6 == 54, range(1, 100))
add("mockB", spec("mock", 4, "5.1", "Same area, different shapes", r"A trapezium has a height of 6 cm and an area of 54 cm². One of its parallel sides is twice as long as the other.", [
    part("a", r"Find the length of the longer parallel side, in cm.", 3, "5.1", num("12", u="cm"),
         [r"Let the shorter side be \(a\) cm, so the longer is \(2a\) cm.",
          r"Solve \(\frac{1}{2}(3a)\times6=54\)."],
         [("M", 1, r"$$\frac{1}{2}(a+2a)\times6=54$$"), ("M", 1, r"$$9a=54\;\Rightarrow\;a=6$$"), ("A", 1, r"$$2a=12$$")], "6"),
    part("b", r"A parallelogram has the same area, and its base is equal to the longer parallel side of the trapezium. Find its height, in cm.", 2, "5.1", num("4.5", u="cm"),
         [r"Area of a parallelogram = base \(\times\) height.",
          r"Solve \(12h=54\)."],
         [("M", 1, r"$$12h=54$$"), ("A", 1, r"$$h=4.5$$")], "9"),
], check=[2 * a_t, F(54, 2 * a_t)], topics=[("G5", "5.1"), EQ]))

area_m2 = 600 * 250
bags = F(area_m2 * 40, 1000 * 25)
add("mockB", spec("mock", 4, "5.4", "Fertilising a field", r"A rectangular field is 0.6 km long and 250 m wide.", [
    part("a", r"Find the area of the field, in km².", 2, "5.4", num("0.15", u="km²"),
         [r"Change 250 m to km.",
          r"\(0.6\times0.25\)."],
         [("M", 1, r"250 m \(=0.25\) km."), ("A", 1, r"$$0.6\times0.25=0.15$$")], "150"),
    part("b", r"Fertiliser is spread at 40 g per m². It is sold in 25 kg bags. How many bags are needed?", 3, "5.4", num("240"),
         [r"The area is \(600\times250\) m².",
          r"Find the total mass in kg, then divide by 25."],
         [("M", 1, r"Area \(=150\,000\) m²."), ("M", 1, r"Fertiliser \(=150\,000\times40\text{ g}=6000\) kg."), ("A", 1, r"$$6000\div25=240$$")], "24"),
], check=[F(6, 10) * F(25, 100), bags]))

shaded = 14 * 14 - PI * 14 * 14 / 4
perim = 14 + 14 + 2 * PI * 14 / 4
add("mockB", spec("mock", 4, "5.2", "A square without a quarter circle", r"A square \(ABCD\) has sides of 14 cm. A quarter circle with centre \(A\) and radius 14 cm is drawn inside the square, from \(B\) to \(D\). The region of the square outside the quarter circle is shaded. " + TAKE, [
    part("a", r"Find the area of the shaded region, in cm².", 2, "5.2", num("42", u="cm²"),
         [r"Shaded area = square \(-\) quarter circle.",
          r"Quarter circle: \(\frac{1}{4}\times\frac{22}{7}\times14^2\)."],
         [("M", 1, r"Quarter circle \(=154\) cm²."), ("A", 1, r"$$196-154=42$$")], "154"),
    part("b", r"Find the perimeter of the shaded region, in cm.", 3, "5.2", num("50", u="cm"),
         [r"The shaded region is bounded by \(BC\), \(CD\) and the arc \(BD\).",
          r"The arc is a quarter of the circumference \(2\pi\times14\)."],
         [("M", 1, r"Arc \(=\frac{1}{4}\times2\times\frac{22}{7}\times14=22\) cm."), ("M", 1, r"$$14+14+22$$"), ("A", 1, r"$$50$$")], "78"),
], check=[shaded, perim]))

block = 20 * 20 * 14 - PI * 49 * 14
sa_block = 2 * 400 + 4 * 20 * 14 - 2 * PI * 49 + 2 * PI * 7 * 14
add("mockB", spec("mock", 5, "5.5", "A block with a hole", r"A cuboid block is 20 cm by 20 cm by 14 cm tall. A cylindrical hole of radius 7 cm is drilled straight down through the middle, from the top face to the bottom face. " + TAKE, [
    part("a", r"Find the volume of the block that is left, in cm³.", 2, "5.5", num("3444", u="cm³"),
         [r"Subtract the cylinder's volume from the cuboid's.",
          r"Cylinder: \(\frac{22}{7}\times49\times14\)."],
         [("M", 1, r"$$5600-2156$$"), ("A", 1, r"$$3444$$")], "2156"),
    part("b", r"Find the total surface area of the block that is left, including the inside of the hole, in cm².", 4, "5.5", num("2228", u="cm²"),
         [r"Start with the cuboid's surface area, then remove the two circles cut from the top and bottom.",
          r"Then add the curved surface of the hole, \(2\pi rh\)."],
         [("M", 1, r"Cuboid: \(2(400)+4(280)=1920\)."), ("M", 1, r"Remove two circles: \(1920-2\times154=1612\)."),
          ("M", 1, r"Inside of the hole: \(2\times\frac{22}{7}\times7\times14=616\)."), ("A", 1, r"$$1612+616=2228$$")], "1612"),
    part("c", r"The metal has a mass of 2 g per cm³. Find the mass of the block, in g.", 1, "5.5", num("6888", u="g"),
         [r"Mass = volume \(\times\) mass per cm³.",
          r"\(3444\times2\)."],
         [("B", 1, r"$$3444\times2=6888$$")], "1722"),
], check=[block, sa_block, 2 * block], topics=[("G5", "5.5"), EQ]))

h_cyl = solve(lambda h: 2 * PI * 49 + 2 * PI * 7 * h == 748, range(1, 100))
half = PI * 7 * h_cyl + PI * 49 + 14 * h_cyl
add("mockB", spec("mock", 5, "5.3", "Cutting a cylinder in half", r"A closed cylinder has radius 7 cm and a total surface area of 748 cm². " + TAKE, [
    part("a", r"Find the height of the cylinder, in cm.", 3, "5.3", num("10", u="cm"),
         [r"Total surface area \(=2\pi r^2+2\pi rh\).",
          r"\(2\pi r^2=308\) and \(2\pi r=44\), so solve \(308+44h=748\)."],
         [("M", 1, r"$$308+44h=748$$"), ("M", 1, r"$$44h=440$$"), ("A", 1, r"$$h=10$$")], "17"),
    part("b", r"Find the volume of the cylinder, in cm³.", 2, "5.3", num("1540", u="cm³"),
         [r"Volume \(=\pi r^2h\).",
          r"\(154\times10\)."],
         [("M", 1, r"$$154\times10$$"), ("A", 1, r"$$1540$$")], "770"),
    part("c", r"The cylinder is cut in half along its length, through the centres of both circular ends. Find the total surface area of one half, in cm².", 3, "5.3", num("514", u="cm²"),
         [r"One half has half the curved surface, two semicircles, and a new flat rectangle.",
          r"The rectangle is the diameter by the height: \(14\times10\)."],
         [("M", 1, r"Half curved surface \(=220\); two semicircles \(=154\)."), ("M", 1, r"Rectangle \(=14\times10=140\)."),
          ("A", 1, r"$$220+154+140=514$$")], "374"),
], check=[h_cyl, PI * 49 * h_cyl, half], topics=[("G5", "5.3"), EQ]))

rain = F(12) * 8 * F(1, 100)
add("mockB", spec("mock", 5, "5.4", "Collecting rain from a roof", r"1 cm of rain falls on a flat roof 12 m by 8 m. All of the rain runs into an empty cuboid tank whose base is 1.2 m by 0.8 m.", [
    part("a", r"Find the volume of rain that falls on the roof, in m³.", 2, "5.4", num("0.96", u="m³"),
         [r"Change 1 cm to metres.",
          r"\(12\times8\times0.01\)."],
         [("M", 1, r"1 cm \(=0.01\) m."), ("A", 1, r"$$12\times8\times0.01=0.96$$")], "96"),
    part("b", r"How many litres is this?", 1, "5.4", num("960", u="litres"),
         [r"1 m³ \(=1000\) litres.",
          r"\(0.96\times1000\)."],
         [("B", 1, r"$$960$$")], "96"),
    part("c", r"Find the depth of water in the tank, in cm.", 2, "5.4", num("100", u="cm"),
         [r"Depth = volume \(\div\) base area.",
          r"The base area is \(1.2\times0.8=0.96\) m²."],
         [("M", 1, r"$$0.96\div0.96=1\text{ m}$$"), ("A", 1, r"$$1\text{ m}=100\text{ cm}$$")], "1"),
    part("d", r"The tank is 1.5 m deep. Starting from empty, how many cm of rain on the roof would fill it exactly?", 2, "5.4", num("1.5", u="cm"),
         [r"Each 1 cm of rain raises the tank's water by 1 m.",
          r"So the tank's depth in m equals the rain needed in cm."],
         [("M", 1, r"1 cm of rain \(\to\) 1 m in the tank."), ("A", 1, r"1.5 m needs 1.5 cm of rain.")], "150"),
], check=[rain, rain * 1000, rain / (F(12, 10) * F(8, 10)) * 100, F(3, 2) / (rain / (F(12, 10) * F(8, 10)))],
    topics=[("G5", "5.4"), ("N2", "2.3")]))

v_house = 10 * 8 * 6 + F(1, 2) * 8 * 3 * 10
sa_house = 80 + 2 * 60 + 2 * 48 + 2 * 5 * 10 + 2 * 12
add("mockB", spec("mock", 5, "5.5", "A model house", r"A shed is a cuboid 10 m long, 8 m wide and 6 m high, with a roof shaped as a triangular prism on top. The roof's triangular ends have a base of 8 m, a height of 3 m and sloping sides of 5 m, and the roof is 10 m long.", [
    part("a", r"Find the volume of the shed, in m³.", 2, "5.5", num("600", u="m³"),
         [r"Add the cuboid and the triangular prism.",
          r"Prism: \(\frac{1}{2}\times8\times3\times10\)."],
         [("M", 1, r"$$480+120$$"), ("A", 1, r"$$600$$")], "720"),
    part("b", r"Find the total outside surface area of the shed, including the floor, in m².", 4, "5.5", num("420", u="m²"),
         [r"Faces: the floor, four walls, two sloping roof rectangles and two triangular ends. The top of the cuboid is hidden.",
          r"Walls: two of \(10\times6\) and two of \(8\times6\). Roof: two of \(5\times10\) and two triangles of area 12."],
         [("M", 1, r"Floor 80; walls \(120+96=216\)."), ("M", 1, r"Roof rectangles \(2\times50=100\)."),
          ("M", 1, r"Triangular ends \(2\times12=24\)."), ("A", 1, r"$$80+216+100+24=420$$")], "500"),
    part("c", r"Everything except the floor is painted. One litre of paint covers 10 m². How many litres are needed?", 2, "5.5", num("34", u="litres"),
         [r"Subtract the floor from the total.",
          r"\(340\div10\)."],
         [("M", 1, r"$$420-80=340$$"), ("A", 1, r"$$34$$")], "42"),
], check=[v_house, sa_house, F(sa_house - 80, 10)]))
