"""Sec 1 G5 Mensuration: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_1", "g5"
SPECS = []
P = F(22, 7)

# ---------------------------------------------------------------- practice (challenge)
k = F(12 * 12, F(3 + 5, 2) * 9)
SPECS.append(spec("challenge", 4, "5.1", "A trapezium and a parallelogram", "", single(
    r"The parallel sides of a trapezium are in the ratio \(3:5\) and the distance between them is 9 cm. The trapezium has the same area as a parallelogram with base 12 cm and height 12 cm. Find the length of the longer parallel side of the trapezium, in cm.",
    4, "5.1", num("20", u="cm"),
    [r"Let the parallel sides be \(3k\) cm and \(5k\) cm.",
     r"The area of a trapezium is \(\frac{1}{2}\times(\text{sum of parallel sides})\times\text{height}\). Set it equal to the area of the parallelogram."],
    [("M", 1, r"Area of the parallelogram: \(12\times12=144\) cm²."),
     ("M", 1, r"$$\frac{1}{2}(3k+5k)\times9=144$$"),
     ("M", 1, r"$$36k=144,\quad k=4$$"),
     ("A", 1, r"The longer side is \(5\times4=20\) cm.")], "12"),
    check=[5 * k]))

SPECS.append(spec("challenge", 4, "5.4", "Filling a tank", "", single(
    r"A rectangular tank measures 2.4 m by 1.5 m by 80 cm. It is empty, and water flows in at 12 litres per minute. How many hours does it take to fill the tank? (1 litre is 1000 cm³.)",
    4, "5.4", num("4", u="h"),
    [r"Use the same unit for all three lengths before you multiply.",
     r"1 m³ is 1 000 000 cm³, which is 1000 litres."],
    [("M", 1, r"Volume: \(2.4\times1.5\times0.8=2.88\) m³."),
     ("M", 1, r"\(2.88\) m³ is \(2.88\times1000=2880\) litres."),
     ("M", 1, r"Time: \(2880\div12=240\) minutes."),
     ("A", 1, r"$$240\div60=4$$")], "240"),
    check=[F(24 * 15 * 8, 1000) * 1000 / 12 / 60]))

SPECS.append(spec("challenge", 5, "5.3", "Water in a tin", r"A cylindrical tin, open at the top, has diameter 14 cm and height 20 cm. Take \(\pi=\frac{22}{7}\).", [
    part("a", r"Find the capacity of the tin, in cm³.", 2, "5.3", num("3080", u="cm³"),
         [r"The volume of a cylinder is \(\pi r^2h\).",
          r"The radius is half of the diameter."],
         [("M", 1, r"$$\frac{22}{7}\times7^2\times20$$"), ("A", 1, r"$$3080$$")], "12320"),
    part("b", r"A paper label covers the whole curved surface of the tin. Find the area of the label, in cm².", 2, "5.3", num("880", u="cm²"),
         [r"The curved surface of a cylinder opens out into a rectangle.",
          r"Its length is the circumference \(2\pi r\) and its width is the height."],
         [("M", 1, r"$$2\times\frac{22}{7}\times7\times20$$"), ("A", 1, r"$$880$$")], "440"),
    part("c", r"The tin holds water to a depth of 15 cm. A metal block measuring 11 cm by 7 cm by 4 cm sinks to the bottom and is completely covered. Find the new depth of the water, in cm.", 2, "5.3", num("17", u="cm"),
         [r"The water rises by the volume of the block divided by the area of the base of the tin.",
          r"The base of the tin has area \(\frac{22}{7}\times7^2\) cm²."],
         [("M", 1, r"Block: \(11\times7\times4=308\) cm³. Base: \(154\) cm². Rise: \(308\div154=2\) cm."),
          ("A", 1, r"$$15+2=17$$")], "2"),
], check=[P * 49 * 20, 2 * P * 7 * 20, 15 + F(11 * 7 * 4) / (P * 49)]))

hole = P * F(7, 2) ** 2 * 7
SPECS.append(spec("challenge", 5, "5.5", "A block with a hole", r"A cuboid measures 10 cm by 10 cm by 7 cm. A cylindrical hole of diameter 7 cm is drilled straight through it, from the centre of one 10 cm by 10 cm face to the centre of the opposite face. Take \(\pi=\frac{22}{7}\).", [
    part("a", r"Find the volume of the solid that is left, in cm³.", 2, "5.5", num("430.5", u="cm³"),
         [r"Subtract the volume of the cylinder from the volume of the cuboid.",
          r"The cylinder has radius 3.5 cm and length 7 cm."],
         [("M", 1, r"$$10\times10\times7-\frac{22}{7}\times3.5^2\times7=700-269.5$$"), ("A", 1, r"$$430.5$$")], "269.5"),
    part("b", r"Find the total surface area of the solid that is left, including the inside of the hole, in cm².", 3, "5.5", num("557", u="cm²"),
         [r"Start with the surface area of the whole cuboid. Two circles are cut away, and the curved inside of the hole is added.",
          r"The curved surface of the hole is \(2\pi rh\), with \(r=3.5\) and \(h=7\)."],
         [("M", 1, r"Cuboid: \(2(10\times10)+4(10\times7)=480\) cm². Two circles: \(2\times\frac{22}{7}\times3.5^2=77\) cm²."),
          ("M", 1, r"Inside of the hole: \(2\times\frac{22}{7}\times3.5\times7=154\) cm²."),
          ("A", 1, r"$$480-77+154=557$$")], "480"),
], check=[700 - hole, 480 - 2 * P * F(7, 2) ** 2 + 2 * P * F(7, 2) * 7]))

# --------------------------------------------------------------------- mock reserve
per = 2 * 80 + P * 42
SPECS.append(spec("mock", 4, "5.2", "Running round a field", r"A field is made of a rectangle 80 m long and 42 m wide, with a semicircle on each of its 42 m sides. Take \(\pi=\frac{22}{7}\).", [
    part("a", r"Find the perimeter of the field, in m.", 2, "5.2", num("292", u="m"),
         [r"The two semicircles together make one full circle of diameter 42 m.",
          r"The perimeter is the two straight 80 m sides plus the circumference of that circle."],
         [("M", 1, r"$$2\times80+\frac{22}{7}\times42$$"), ("A", 1, r"$$160+132=292$$")], "376"),
    part("b", r"Find the area of the field, in m².", 2, "5.2", num("4746", u="m²"),
         [r"Add the area of the rectangle to the area of one full circle.",
          r"The circle has radius 21 m."],
         [("M", 1, r"$$80\times42+\frac{22}{7}\times21^2=3360+1386$$"), ("A", 1, r"$$4746$$")], "3360"),
    part("c", r"Ali runs round the edge of the field. What is the smallest number of complete laps he must run to cover at least 2 km?", 2, "5.2", num("7"),
         [r"Change 2 km into metres.",
          r"Divide by the length of one lap. A part lap does not reach 2 km, so round up."],
         [("M", 1, r"\(2000\div292\approx6.8\), and 6 laps give only \(1752\) m."), ("A", 1, r"So he needs 7 laps.")], "6"),
], check=[per, 80 * 42 + P * 21 ** 2, math.ceil(2000 / per)]))

SPECS.append(spec("mock", 4, "5.3", "Filling a swimming pool", r"A swimming pool is 25 m long and 10 m wide. Its floor slopes evenly, so the water is 1 m deep at the shallow end and 3 m deep at the deep end. The pool is a prism whose cross-section is the trapezium seen from the side.", [
    part("a", r"Find the area of the cross-section, in m².", 2, "5.1", num("50", u="m²"),
         [r"The parallel sides of the trapezium are the depths at the two ends.",
          r"The distance between them is the length of the pool."],
         [("M", 1, r"$$\frac{1}{2}(1+3)\times25$$"), ("A", 1, r"$$50$$")], "100"),
    part("b", r"Find the volume of water in the full pool, in m³.", 1, "5.3", num("500", u="m³"),
         [r"Volume of a prism is cross-section area times length.",
          r"Here the length of the prism is the width of the pool."],
         [("B", 1, r"$$50\times10=500$$")], "1250"),
    part("c", r"Water is pumped into the empty pool at 2500 litres per minute. How many minutes does it take to fill the pool? (1 m³ is 1000 litres.)", 2, "5.4", num("200", u="min"),
         [r"Change the volume into litres first.",
          r"Then divide by the rate of flow."],
         [("M", 1, r"\(500\) m³ is \(500\,000\) litres."), ("A", 1, r"$$500\,000\div2500=200$$")], "0.2"),
], topics=[("G5", "5.3"), ("N4", "4.3")], check=[50, 500, F(500 * 1000, 2500)]))

SPECS.append(spec("mock", 4, "5.4", "An open water tank", r"An open rectangular tank has no lid. Its base measures 1.5 m by 1.2 m and it is 90 cm high.", [
    part("a", r"Find the capacity of the tank, in cm³.", 1, "5.4", num("1620000", u="cm³"),
         [r"Change every length into centimetres first.",
          r"1.5 m is 150 cm."],
         [("B", 1, r"$$150\times120\times90=1\,620\,000$$")], "1620"),
    part("b", r"Find the capacity of the tank in litres. (1 litre is 1000 cm³.)", 1, "5.4", num("1620", u="litres"),
         [r"Divide the capacity in cm³ by 1000.",
          r"Use your answer to (a)."],
         [("B", 1, r"$$1\,620\,000\div1000=1620$$")], "1620000"),
    part("c", r"Find the total area of the inside of the tank, the base and four walls, in m².", 2, "5.4", num("6.66", u="m²"),
         [r"Work in metres. There is no lid, so count only five faces.",
          r"The tank is 0.9 m high. Two walls are 1.5 m long and two are 1.2 m long."],
         [("M", 1, r"Base: \(1.5\times1.2=1.8\) m². Walls: \(2(1.5\times0.9)+2(1.2\times0.9)=4.86\) m²."),
          ("A", 1, r"$$1.8+4.86=6.66$$")], "8.46"),
    part("d", r"Water is poured in until the tank is \(\frac{3}{4}\) full. Find the depth of the water, in cm.", 1, "5.4", num("67.5", u="cm"),
         [r"The base stays the same, so the depth is \(\frac{3}{4}\) of the height.",
          r"The height is 90 cm."],
         [("B", 1, r"$$\frac{3}{4}\times90=67.5$$")], "22.5"),
], check=[150 * 120 * 90, F(150 * 120 * 90, 1000), F(18, 10) + 2 * F(15 * 9, 100) + 2 * F(12 * 9, 100), F(3, 4) * 90]))

vol = 20 * 20 * 5 + P * 49 * 10
SPECS.append(spec("mock", 5, "5.5", "A cylinder on a block", r"A solid metal ornament is made of a cylinder of radius 7 cm and height 10 cm standing on top of a cuboid 20 cm long, 20 cm wide and 5 cm high. The base of the cylinder lies completely on the top face of the cuboid. Take \(\pi=\frac{22}{7}\).", [
    part("a", r"Find the volume of the ornament, in cm³.", 2, "5.5", num("3540", u="cm³"),
         [r"Add the volume of the cuboid to the volume of the cylinder.",
          r"The cylinder has volume \(\pi r^2h\)."],
         [("M", 1, r"$$20\times20\times5+\frac{22}{7}\times7^2\times10=2000+1540$$"), ("A", 1, r"$$3540$$")], "2000"),
    part("b", r"Find the total surface area of the ornament, in cm².", 3, "5.5", num("1640", u="cm²"),
         [r"The base of the cylinder hides a circle of the cuboid's top face, but the top of the cylinder shows an equal circle.",
          r"So the total is the cuboid's surface area plus the curved surface of the cylinder."],
         [("M", 1, r"Cuboid: \(2(20\times20)+4(20\times5)=1200\) cm²."),
          ("M", 1, r"Curved surface of the cylinder: \(2\times\frac{22}{7}\times7\times10=440\) cm²."),
          ("A", 1, r"$$1200+440=1640$$")], "1948"),
    part("c", r"The metal has a mass of 8 g per cm³. Find the mass of the ornament, in kg.", 1, "5.4", num("28.32", u="kg"),
         [r"Multiply the volume by 8 to get the mass in grams.",
          r"1 kg is 1000 g."],
         [("B", 1, r"\(3540\times8=28\,320\) g, which is \(28.32\) kg.")], "28320"),
    part("d", r"The ornament is melted down and made into solid cubes of edge 3 cm. What is the greatest number of complete cubes that can be made?", 2, "5.5", num("131"),
         [r"Each cube has volume \(3^3\) cm³.",
          r"Divide the volume of metal by the volume of one cube and round down."],
         [("M", 1, r"\(3540\div27\approx131.1\)"), ("A", 1, r"131 complete cubes can be made.")], "132"),
], check=[vol, 1200 + 2 * P * 7 * 10, vol * 8 / 1000, int(vol // 27)]))

SPECS.append(spec("mock", 5, "5.3", "Water through a pipe", r"A metal pipe is a hollow cylinder 2 m long. Its outer diameter is 10 cm and its inner diameter is 8 cm. Leave your answers in terms of \(\pi\) where needed.", [
    part("a", r"Find the area of the ring-shaped cross-section of the metal, in cm².", 2, "5.2", surd(r"9\pi", r"9\pi"),
         [r"Subtract the area of the inner circle from the area of the outer circle.",
          r"The radii are 5 cm and 4 cm."],
         [("M", 1, r"$$\pi\times5^2-\pi\times4^2$$"), ("A", 1, r"$$9\pi$$")], r"41\pi"),
    part("b", r"Find the volume of metal in the pipe, in cm³.", 1, "5.3", surd(r"1800\pi", r"1800\pi"),
         [r"The pipe is a prism with the ring as its cross-section.",
          r"Its length is 2 m, which is 200 cm."],
         [("B", 1, r"$$9\pi\times200=1800\pi$$")], r"18\pi"),
    part("c", r"Water flows through the inside of the pipe at 0.5 m/s. How many litres of water flow out in one minute? (1 litre is 1000 cm³.)", 2, "5.3", surd(r"48\pi", r"48\pi"),
         [r"In one minute the water moves \(0.5\times60\) m along the pipe.",
          r"Volume is the area of the inner circle times that distance, in cm."],
         [("M", 1, r"In one minute the water moves 30 m, which is 3000 cm. Volume: \(\pi\times4^2\times3000=48\,000\pi\) cm³."),
          ("A", 1, r"$$48\,000\pi\div1000=48\pi$$")], r"75\pi"),
    part("d", r"The water fills an empty cylindrical tank of radius 40 cm. How many minutes does it take for the water in the tank to reach a depth of 60 cm?", 2, "5.3", num("2", u="min"),
         [r"Find the volume of water needed in the tank, in litres.",
          r"Divide by your answer to (c)."],
         [("M", 1, r"Tank: \(\pi\times40^2\times60=96\,000\pi\) cm³, which is \(96\pi\) litres."),
          ("A", 1, r"$$\frac{96\pi}{48\pi}=2$$")], "20"),
], topics=[("G5", "5.3"), ("N4", "4.3")], check=[r"9\pi", r"1800\pi", r"48\pi", F(1600 * 60, 16 * 3000)]))

area = F(32 + 18, 2) * 12
SPECS.append(spec("mock", 5, "5.1", "A garden with a path", r"A garden \(ABCD\) is a trapezium with \(AB\) parallel to \(DC\). \(AB=32\) m, \(DC=18\) m, \(AD=13\) m, \(BC=15\) m, and the perpendicular distance between \(AB\) and \(DC\) is 12 m. A straight path crosses the garden from \(AB\) to \(DC\). Its edges are parallel to \(AD\), and it meets \(AB\) and \(DC\) along lengths of 2 m each.", [
    part("a", r"Find the area of the garden, in m².", 2, "5.1", num("300", u="m²"),
         [r"Use the area of a trapezium.",
          r"The parallel sides are 32 m and 18 m, and the height is 12 m."],
         [("M", 1, r"$$\frac{1}{2}(32+18)\times12$$"), ("A", 1, r"$$300$$")], "600"),
    part("b", r"Find the area of the path, in m².", 2, "5.1", num("24", u="m²"),
         [r"The path is a parallelogram.",
          r"Take the 2 m edge on \(AB\) as its base. Its height is the distance between \(AB\) and \(DC\)."],
         [("M", 1, r"Area of a parallelogram is base times perpendicular height."), ("A", 1, r"$$2\times12=24$$")], "26"),
    part("c", r"The rest of the garden is turfed. Turf costs $5 per m². Find the cost of the turf, in dollars.", 2, "5.2", num("1380"),
         [r"Subtract the area of the path from the area of the garden.",
          r"Then multiply by the cost per square metre."],
         [("M", 1, r"Turfed area: \(300-24=276\) m²."), ("A", 1, r"$$276\times5=1380$$")], "1500"),
    part("d", r"A fence is built around the edge of the garden, leaving gaps where the path meets \(AB\) and \(DC\). Find the length of the fence, in m.", 1, "5.2", num("74", u="m"),
         [r"Add the four sides of the trapezium.",
          r"Subtract the two 2 m gaps."],
         [("B", 1, r"$$32+18+13+15-2-2=74$$")], "78"),
], check=[area, 24, (area - 24) * 5, 32 + 18 + 13 + 15 - 4]))
