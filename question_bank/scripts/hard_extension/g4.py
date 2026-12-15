import hashlib
from lib import *
from question_bank.diagrams.questions import render_question_asset

ASSETS = BANK / "secondary_2/g4/v1/assets"


def with_diagram(q, template, inputs):
    key = q["stable_key"]
    stub = {"asset_key": f"{key}-diagram", "generation_spec": {
        "renderer": "nextscholar-composite-figure-svg-v1", "template": template, "inputs": inputs}}
    diagram = render_question_asset(q, stub)
    path = ASSETS / f"{key}-diagram.svg"
    path.write_text(diagram.svg)
    asset = {"asset_key": f"{key}-diagram", "kind": "geometry", "format": "svg",
             "path": f"assets/{key}-diagram.svg", "alt_text": diagram.alt_text,
             "generation_spec": diagram.generation_spec,
             "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
             "width": diagram.width, "height": diagram.height}
    q["assets"] = [asset]
    q["stem"].append({"type": "asset_ref", "asset_key": asset["asset_key"]})
    if diagram.content_findings:
        print("FINDINGS", key, diagram.content_findings)
    return q


Q = []
# ----------------------------------------------------------------- practice (challenge batch)
Q.append(question("g4-l4-517", "4.1", "A diagonal path on a map", r"A map is drawn to a scale of 1 : 50 000. On the map, a rectangular park measures 6 cm by 8 cm. A straight path crosses the park from one corner to the opposite corner.", [
    part("a", r"Find the actual length of the path, in km.", 2, "4.1", num("5", u="km"),
         [r"Find the length of the diagonal on the map first.",
          r"The map diagonal is \(\sqrt{6^2+8^2}\) cm, and 1 cm on the map is 50 000 cm on the ground."],
         [("M", 1, r"The map diagonal is \(\sqrt{36+64}=10\) cm, so the actual length is \(10\times50\,000=500\,000\) cm."), ("A", 1, r"$$5$$")], "50"),
    part("b", r"Find the actual area of the park, in km².", 2, "4.1", num("12", u="km²"),
         [r"Change each side to an actual length in km before multiplying.",
          r"1 cm on the map stands for 0.5 km."],
         [("M", 1, r"The actual sides are \(6\times0.5=3\) km and \(8\times0.5=4\) km."), ("A", 1, r"$$3\times4=12$$")], "48"),
    part("c", r"Mei jogs at 10 km/h. How many minutes does she save by jogging along the path instead of along two sides of the park?", 2, "4.1", num("12", u="min"),
         [r"Compare the distance along two sides with the length of the path.",
          r"Find the extra distance, then the time it takes at 10 km/h, in minutes."],
         [("M", 1, r"Along two sides she runs \(3+4=7\) km, which is \(7-5=2\) km further."), ("A", 1, r"$$\frac{2}{10}\times60=12$$")], "2"),
], topics=[("G4", "4.1"), ("N2", "2.4"), ("N4", "4.3")]))

Q.append(question("g4-l5-506", "4.1", "Concrete for a ramp", r"A concrete ramp is a prism. Its cross-section is a triangle \(ABC\) with a right angle at \(B\). The vertical edge \(BC\) is 0.7 m, the sloping edge \(AC\) is 2.5 m and the ramp is 1.5 m wide. The concrete is made by mixing cement, sand and gravel in the ratio 1 : 2 : 3 by mass, and 1 m³ of concrete has a mass of 2400 kg.", [
    part("a", r"Find the length of the horizontal edge \(AB\), in m.", 2, "4.1", num("2.4", u="m"),
         [r"\(AC\) is the hypotenuse of the right-angled triangle.",
          r"Work out \(2.5^2-0.7^2\) first."],
         [("M", 1, r"$$AB^2=2.5^2-0.7^2=6.25-0.49=5.76$$"), ("A", 1, r"$$AB=2.4$$")], "2.6"),
    part("b", r"Find the volume of the ramp, in m³.", 2, "4.1", num("1.26", u="m³"),
         [r"The volume of a prism is the area of its cross-section multiplied by its length.",
          r"The cross-section is a right-angled triangle with base \(AB\) and height \(BC\)."],
         [("M", 1, r"$$\frac{1}{2}\times2.4\times0.7\times1.5$$"), ("A", 1, r"$$1.26$$")], "2.52"),
    part("c", r"Cement is sold in 40 kg bags. What is the smallest number of bags of cement needed?", 2, "4.1", num("13"),
         [r"Find the mass of the concrete, then the mass of cement, which is 1 part out of \(1+2+3\).",
          r"Divide by 40 kg. Part of a bag is not enough, so round up."],
         [("M", 1, r"Concrete: \(1.26\times2400=3024\) kg. Cement: \(\frac{1}{6}\times3024=504\) kg."),
          ("A", 1, r"\(504\div40=12.6\), so 13 bags are needed.")], "12"),
], topics=[("G4", "4.1"), ("G5", "5.3"), ("N2", "2.3")]))

Q.append(question("g4-l4-518", "4.3", "Two ramps of the same height", r"Ramp 1 is a straight slope 15 m long that rises at an angle \(\theta\) to the horizontal, where \(\sin\theta=\frac{3}{5}\). Ramp 2 rises through the same height at an angle \(\alpha\) to the horizontal, where \(\tan\alpha=\frac{9}{40}\).", [
    part("a", r"Find the height that Ramp 1 rises, in m.", 1, "4.3", num("9", u="m"),
         [r"\(\sin\theta\) is the opposite side divided by the hypotenuse.",
          r"Multiply the length of the ramp by \(\sin\theta\)."],
         [("B", 1, r"$$15\times\frac{3}{5}=9$$")], "12"),
    part("b", r"How much longer, in m, is the horizontal distance covered by Ramp 2 than by Ramp 1?", 3, "4.3", num("28", u="m"),
         [r"Find each horizontal distance: Pythagoras' theorem for Ramp 1 and the tangent ratio for Ramp 2.",
          r"For Ramp 2, the horizontal distance is the height divided by \(\tan\alpha\)."],
         [("M", 1, r"Ramp 1: \(\sqrt{15^2-9^2}=12\) m."), ("M", 1, r"Ramp 2: \(9\div\frac{9}{40}=40\) m."), ("A", 1, r"$$40-12=28$$")], "40"),
    part("c", r"Find the length of Ramp 2, in m.", 2, "4.1", num("41", u="m"),
         [r"Ramp 2 is the hypotenuse of a right-angled triangle.",
          r"Its other two sides are the height and the horizontal distance of Ramp 2."],
         [("M", 1, r"$$\sqrt{40^2+9^2}=\sqrt{1681}$$"), ("A", 1, r"$$41$$")], "49"),
]))

Q.append(question("g4-l5-507", "4.3", "Looking up at a tower", r"A vertical tower \(TF\) stands on level ground, with \(F\) at its foot. Point \(A\) is on the ground, 40 m from \(F\). The angle of elevation of \(T\) from \(A\) is \(\alpha\), where \(\tan\alpha=\frac{3}{4}\).", [
    part("a", r"Find the height of the tower, in m.", 1, "4.3", num("30", u="m"),
         [r"\(\tan\alpha=\frac{TF}{AF}\).",
          r"Multiply \(AF\) by \(\tan\alpha\)."],
         [("B", 1, r"$$40\times\frac{3}{4}=30$$")], "40"),
    part("b", r"Point \(B\) lies on \(AF\). The angle of elevation of \(T\) from \(B\) is \(\beta\), where \(\tan\beta=\frac{3}{2}\). Find the distance \(AB\), in m.", 2, "4.3", num("20", u="m"),
         [r"In triangle \(TFB\), \(\tan\beta=\frac{TF}{FB}\).",
          r"Find \(FB\) first, then subtract it from \(AF\)."],
         [("M", 1, r"\(FB=30\div\frac{3}{2}=20\) m."), ("A", 1, r"$$AB=40-20=20$$")], "10"),
    part("c", r"A drone flies in a straight line from \(A\) to \(T\) at a steady 2 m/s. How many seconds does the flight take?", 2, "4.1", num("25", u="s"),
         [r"Find the length \(AT\) first.",
          r"\(AT\) is the hypotenuse of the right-angled triangle \(TFA\)."],
         [("M", 1, r"\(AT=\sqrt{40^2+30^2}=50\) m."), ("A", 1, r"$$50\div2=25$$")], "35"),
    part("d", r"Point \(C\) is on the ground on the other side of the tower, with \(A\), \(F\) and \(C\) in a straight line. The angle of elevation of \(T\) from \(C\) is \(45^\circ\). Find the distance \(AC\), in m.", 1, "4.3", num("70", u="m"),
         [r"In a right-angled triangle with a \(45^\circ\) angle, the two shorter sides are equal.",
          r"So \(FC\) equals the height of the tower, and \(A\) and \(C\) are on opposite sides of \(F\)."],
         [("B", 1, r"\(\tan45^\circ=1\), so \(FC=TF=30\) m and \(AC=40+30=70\) m.")], "10"),
], topics=[("G4", "4.3"), ("N4", "4.3")]))

# --------------------------------------------------------------------- mock reserve
Q.append(question("g4-l4-751", "4.1", "Equal distances on a grid", r"The points \(A(-3,\ 2)\) and \(B(5,\ 8)\) are plotted on a coordinate grid. The point \(C(k,\ 2)\), where \(k>-3\), is such that \(BC=AB\).", [
    part("a", r"Find the length of \(AB\), in units.", 2, "4.1", num("10"),
         [r"Draw a right-angled triangle with \(AB\) as the hypotenuse and its other sides parallel to the axes.",
          r"The horizontal side is \(5-(-3)\) and the vertical side is \(8-2\)."],
         [("M", 1, r"$$AB^2=8^2+6^2=100$$"), ("A", 1, r"$$AB=10$$")], "14"),
    part("b", r"Find the value of \(k\).", 2, "4.1", num("13"),
         [r"\(C\) is level with \(A\), so the vertical distance from \(B\) to \(C\) is also 6 units.",
          r"Use Pythagoras' theorem for the horizontal distance from \(B\) to \(C\). \(C\) is not the point \(A\)."],
         [("M", 1, r"The horizontal distance from \(B\) to \(C\) is \(\sqrt{10^2-6^2}=8\). Since \(C\) is not \(A\), it is 8 units to the right of \(B\)."), ("A", 1, r"$$k=5+8=13$$")], "-3"),
    part("c", r"Find the area of triangle \(ABC\), in square units.", 2, "4.1", num("48"),
         [r"Use \(AC\), which is horizontal, as the base.",
          r"The height is the vertical distance from \(B\) to the line \(AC\)."],
         [("M", 1, r"\(AC=13-(-3)=16\) and the height is \(8-2=6\)."), ("A", 1, r"$$\frac{1}{2}\times16\times6=48$$")], "96"),
], topics=[("G4", "4.1"), ("N6", "6.1")]))

Q.append(question("g4-l4-752", "4.1", "An ant on a box", r"A closed box is a cuboid measuring 20 cm by 12 cm by 9 cm.", [
    part("a", r"Find the length of the diagonal of a 12 cm by 9 cm face.", 1, "4.1", num("15", u="cm"),
         [r"The diagonal of a rectangular face is the hypotenuse of a right-angled triangle.",
          r"Work out \(12^2+9^2\)."],
         [("B", 1, r"$$\sqrt{12^2+9^2}=\sqrt{225}=15$$")], "21"),
    part("b", r"Find the length of the longest straight rod that fits inside the box.", 2, "4.1", num("25", u="cm"),
         [r"The longest rod joins a corner to the opposite corner through the inside of the box.",
          r"Use a right-angled triangle with sides 20 cm and your face diagonal from (a)."],
         [("M", 1, r"$$\sqrt{20^2+15^2}=\sqrt{625}$$"), ("A", 1, r"$$25$$")], "41"),
    part("c", r"An ant walks on the outside surface of the box from one corner to the opposite corner. Find the length of its shortest possible route.", 3, "4.1", num("29", u="cm"),
         [r"Unfold two faces that share an edge so that they lie flat. The shortest route is then a straight line.",
          r"There are three ways to unfold. Each straight route is the hypotenuse of a triangle whose sides are one edge and the sum of the other two edges."],
         [("M", 1, r"The three unfoldings give \(\sqrt{(12+9)^2+20^2}\), \(\sqrt{(20+9)^2+12^2}\) and \(\sqrt{(20+12)^2+9^2}\)."),
          ("M", 1, r"These are \(\sqrt{841}\), \(\sqrt{985}\) and \(\sqrt{1105}\). The smallest is \(\sqrt{841}\)."),
          ("A", 1, r"$$29$$")], "25"),
], topics=[("G4", "4.1"), ("G5", "5.3")]))

Q.append(with_diagram(question("g4-l5-753", "4.1", "Three circles in a rectangle", r"In the diagram, \(ABCD\) is a rectangle with \(AD=18\) cm. The large circle, centre \(P\), touches \(AB\), \(AD\) and \(DC\). Each small circle has radius 4 cm. The circle with centre \(Q\) touches \(AB\), \(BC\) and the large circle. The circle with centre \(S\) touches \(DC\), \(BC\) and the large circle.", [
    part("a", r"Find the length of \(PQ\).", 1, "4.1", num("13", u="cm"),
         [r"When two circles touch, the line joining their centres passes through the point where they touch.",
          r"Add the two radii. The diameter of the large circle is \(AD\)."],
         [("B", 1, r"The large circle has radius \(18\div2=9\) cm, so \(PQ=9+4=13\) cm.")], "5"),
    part("b", r"Find the length of \(AB\).", 4, "4.1", num("25", u="cm"),
         [r"Draw a right-angled triangle with hypotenuse \(PQ\), one side horizontal and one side vertical.",
          r"The vertical side is the difference between the heights of \(P\) and \(Q\) above \(AB\)."],
         [("M", 1, r"\(P\) is 9 cm above \(AB\) and \(Q\) is 4 cm above \(AB\), so the vertical side is 5 cm."),
          ("M", 1, r"$$\text{horizontal side}=\sqrt{13^2-5^2}=\sqrt{144}=12$$"),
          ("M", 1, r"\(P\) is 9 cm from \(AD\) and \(Q\) is 4 cm from \(BC\)."),
          ("A", 1, r"$$AB=9+12+4=25$$")], "21"),
    part("c", r"Find the shortest distance between the two small circles.", 2, "4.1", num("2", u="cm"),
         [r"Both small circles touch \(BC\), so \(Q\) and \(S\) lie on the same line parallel to \(BC\).",
          r"Find \(QS\) from the heights of \(Q\) and \(S\) above \(AB\), then subtract both radii."],
         [("M", 1, r"\(Q\) is 4 cm above \(AB\) and \(S\) is \(18-4=14\) cm above \(AB\), so \(QS=10\) cm."), ("A", 1, r"$$10-4-4=2$$")], "10"),
    part("d", r"Find the area of the rectangle that is not covered by the three circles. Leave your answer in terms of \(\pi\).", 3, "4.1", surd(r"450-113\pi", r"450-113\pi"),
         [r"Subtract the areas of all three circles from the area of the rectangle.",
          r"Use your length of \(AB\) from (b) and \(AD=18\) cm."],
         [("M", 1, r"Rectangle: \(18\times25=450\) cm²."),
          ("M", 1, r"Circles: \(\pi\times9^2+2\times\pi\times4^2=81\pi+32\pi=113\pi\) cm²."),
          ("A", 1, r"$$450-113\pi$$")], r"450-97\pi"),
], topics=[("G4", "4.1"), ("G5", "5.2")]), "circles_in_rectangle",
    {"height": {"value": 18, "unit": "cm"}, "small_radius": {"value": 4, "unit": "cm"}}))

Q.append(with_diagram(question("g4-l5-754", "4.1", "Perpendiculars in a right-angled triangle", r"In the diagram, triangle \(ABC\) has a right angle at \(B\), \(AB=15\) cm and \(BC=20\) cm. \(D\) is the point on \(AC\) such that \(BD\) is perpendicular to \(AC\). \(E\) is the point on \(BC\) such that \(DE\) is perpendicular to \(BC\).", [
    part("a", r"Find the length of \(BD\).", 2, "4.1", num("12", u="cm"),
         [r"Find \(AC\) first. Then write the area of triangle \(ABC\) in two ways.",
          r"The area is \(\frac{1}{2}\times AB\times BC\), and also \(\frac{1}{2}\times AC\times BD\)."],
         [("M", 1, r"\(AC=\sqrt{15^2+20^2}=25\) cm, and \(\frac{1}{2}\times25\times BD=\frac{1}{2}\times15\times20\)."), ("A", 1, r"$$BD=\frac{300}{25}=12$$")], "12.5"),
    part("b", r"Find the length of \(AD\).", 2, "4.1", num("9", u="cm"),
         [r"Triangle \(ABD\) has a right angle at \(D\).",
          r"Use \(AB\) as the hypotenuse, with your answer to (a)."],
         [("M", 1, r"$$AD=\sqrt{15^2-12^2}=\sqrt{81}$$"), ("A", 1, r"$$AD=9$$")], "16"),
    part("c", r"Find the ratio of the area of triangle \(ABD\) to the area of triangle \(CBD\).", 2, "4.1", ratio("9:16"),
         [r"The two triangles have the same height \(BD\).",
          r"So their areas are in the same ratio as their bases \(AD\) and \(DC\)."],
         [("M", 1, r"\(DC=25-9=16\) cm, and both triangles have height \(BD\)."), ("A", 1, r"$$9:16$$")], "3:4"),
    part("d", r"Find the length of \(DE\).", 2, "4.1", num("9.6", u="cm", accepted=["48/5"]),
         [r"\(DE\) and \(AB\) are both perpendicular to \(BC\), so \(DE\) is parallel to \(AB\).",
          r"Triangle \(CDE\) is similar to triangle \(CAB\). Use the ratio \(\frac{CD}{CA}\)."],
         [("M", 1, r"$$\frac{DE}{15}=\frac{16}{25}$$"), ("A", 1, r"$$DE=9.6$$")], "12"),
], topics=[("G4", "4.1"), ("G2", "2.3")]), "altitude_foot_perpendicular",
    {"ab": {"value": 15, "unit": "cm"}, "bc": {"value": 20, "unit": "cm"}}))

Q.append(question("g4-l4-755", "4.2", "Paths in a park", r"Three straight paths join the points \(P\), \(Q\) and \(R\) in a park. \(PQ=20\) m, \(QR=21\) m and \(PR=29\) m.", [
    part("a", r"Find the area of the triangle \(PQR\) enclosed by the paths, in m².", 2, "4.2", num("210", u="m²"),
         [r"Check whether the triangle is right-angled by comparing \(PQ^2+QR^2\) with \(PR^2\).",
          r"If it is right-angled, the two shorter sides are its base and height."],
         [("M", 1, r"\(20^2+21^2=400+441=841=29^2\), so angle \(PQR\) is a right angle."), ("A", 1, r"$$\frac{1}{2}\times20\times21=210$$")], "420"),
    part("b", r"A new straight path is built from \(P\) to the point \(T\) on \(QR\) with \(QT=15\) m. Find the length of \(PT\), in m.", 2, "4.1", num("25", u="m"),
         [r"Triangle \(PQT\) has the same right angle at \(Q\).",
          r"Use \(PQ\) and \(QT\) as the two shorter sides."],
         [("M", 1, r"$$PT^2=20^2+15^2=625$$"), ("A", 1, r"$$PT=25$$")], "35"),
    part("c", r"Find the area of triangle \(PTR\), in m².", 2, "4.1", num("60", u="m²"),
         [r"Take \(TR\), which lies along \(QR\), as the base.",
          r"The perpendicular height from \(P\) to the line \(QR\) is \(PQ\)."],
         [("M", 1, r"\(TR=21-15=6\) m and the height is \(PQ=20\) m."), ("A", 1, r"$$\frac{1}{2}\times6\times20=60$$")], "150"),
]))

Q.append(question("g4-l5-756", "4.3", "A right-angled trapezium", r"\(ABCD\) is a trapezium with \(AB\) parallel to \(DC\) and \(\angle DAB=\angle ADC=90^\circ\). \(AB=25\) cm, \(DC=16\) cm and \(AD=12\) cm.", [
    part("a", r"Find the length of \(BC\).", 2, "4.1", num("15", u="cm"),
         [r"Draw the perpendicular from \(C\) to \(AB\), meeting \(AB\) at \(E\).",
          r"\(CE=AD\) and \(EB=AB-DC\)."],
         [("M", 1, r"\(CE=12\) cm and \(EB=25-16=9\) cm."), ("A", 1, r"$$BC=\sqrt{12^2+9^2}=15$$")], "20"),
    part("b", r"Find \(\sin\angle ABC\). Give your answer as a fraction in its simplest form.", 1, "4.3", frac("4/5", r"\frac{4}{5}"),
         [r"Use the right-angled triangle \(CEB\), where \(E\) is the foot of the perpendicular from \(C\) to \(AB\).",
          r"\(\sin\angle ABC=\frac{CE}{BC}\)."],
         [("B", 1, r"$$\sin\angle ABC=\frac{12}{15}=\frac{4}{5}$$")], "3/5"),
    part("c", r"Find \(\tan\angle CAB\). Give your answer as a fraction in its simplest form.", 2, "4.3", frac("3/4", r"\frac{3}{4}"),
         [r"Use the right-angled triangle \(CEA\).",
          r"\(AE\) is equal to \(DC\)."],
         [("M", 1, r"\(AE=DC=16\) cm and \(CE=12\) cm."), ("A", 1, r"$$\tan\angle CAB=\frac{12}{16}=\frac{3}{4}$$")], "4/3"),
    part("d", r"Find the length of \(AC\).", 1, "4.1", num("20", u="cm"),
         [r"\(AC\) is the hypotenuse of triangle \(CEA\).",
          r"Use \(AE\) and \(CE\) from (c)."],
         [("B", 1, r"$$AC=\sqrt{16^2+12^2}=\sqrt{400}=20$$")], "25"),
    part("e", r"A point is chosen at random inside the trapezium. Find the probability that it lies inside triangle \(ABC\). Give your answer as a fraction in its simplest form.", 2, "4.3", frac("25/41", r"\frac{25}{41}"),
         [r"The probability is the area of triangle \(ABC\) divided by the area of the trapezium.",
          r"Triangle \(ABC\) has base \(AB\) and height \(AD\)."],
         [("M", 1, r"Trapezium: \(\frac{1}{2}\times(25+16)\times12=246\) cm². Triangle \(ABC\): \(\frac{1}{2}\times25\times12=150\) cm²."),
          ("A", 1, r"$$\frac{150}{246}=\frac{25}{41}$$")], "16/41"),
], topics=[("G4", "4.3"), ("G5", "5.1"), ("S2", "2.2")]))

if __name__ == "__main__":
    for q in Q:
        print(write(q).name, q["total_marks"])
