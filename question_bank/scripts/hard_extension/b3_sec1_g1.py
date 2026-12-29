# ruff: noqa: F405
"""Sec 1 G1 Angles, triangles and polygons: third hard extension (19 December 2026).

12 difficulty-4 and 8 difficulty-5 questions benchmarked against s2-l4-518. Each figure is
fixed by its wording, so no diagram is needed. Construction (1.7) is left out. Answers are
recomputed below with exact fractions.

    python ext3.py b3_sec1_g1
"""
from h import *  # noqa: F403

LEVEL, TOPIC = "secondary_1", "g1"
SPECS = []
EQ = ("N7", "7.4")


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


def solve(pred, values):
    def holds(v):
        try:
            return pred(v)
        except ZeroDivisionError:
            return False
    found = [v for v in values if holds(v)]
    assert len(found) == 1, found
    return found[0]


def quarters(lo, hi):
    return [F(k, 4) for k in range(4 * lo, 4 * hi + 1)]


# ============================================================ challenge (end of lesson practice)
x1 = solve(lambda x: (3 * x + 10) + (2 * x - 5) + (x + 35) + 4 * x == 360, range(0, 100))
add("challenge", spec("challenge", 4, "1.2", "Four angles at a point", "", single(
    r"Four angles meet at a point. They are \((3x+10)^\circ\), \((2x-5)^\circ\), \((x+35)^\circ\) and \(4x^\circ\). Find the size of the largest angle, in degrees.",
    4, "1.2", num("128", u="°"),
    [r"Angles at a point add up to \(360^\circ\).",
     r"Solve \(10x+40=360\), then work out all four angles."],
    [("M", 1, r"$$(3x+10)+(2x-5)+(x+35)+4x=360$$"), ("M", 1, r"$$10x+40=360\;\Rightarrow\;x=32$$"),
     ("M", 1, r"The angles are \(106^\circ\), \(59^\circ\), \(67^\circ\) and \(128^\circ\)."), ("A", 1, r"$$128$$")], "106"),
    check=[max(3 * x1 + 10, 2 * x1 - 5, x1 + 35, 4 * x1)], topics=[("G1", "1.2"), EQ]))

x2 = solve(lambda x: (5 * x - 20) + (3 * x + 40) == 180, range(0, 100))
add("challenge", spec("challenge", 4, "1.3", "Interior angles between parallel lines", "", single(
    r"Lines \(AB\) and \(CD\) are parallel. A transversal crosses them, making a pair of interior angles (on the same side of the transversal, between the parallel lines) of \((5x-20)^\circ\) and \((3x+40)^\circ\). Find the larger of these two angles, in degrees.",
    4, "1.3", num("100", u="°"),
    [r"Interior angles between parallel lines add up to \(180^\circ\).",
     r"Solve \(8x+20=180\)."],
    [("M", 1, r"$$(5x-20)+(3x+40)=180$$"), ("M", 1, r"$$8x=160\;\Rightarrow\;x=20$$"),
     ("M", 1, r"The angles are \(80^\circ\) and \(100^\circ\)."), ("A", 1, r"$$100$$")], "80"),
    check=[max(5 * x2 - 20, 3 * x2 + 40)], topics=[("G1", "1.3"), EQ]))

b3 = solve(lambda b: (2 * b + 30) + 2 * b == 180, quarters(0, 90))
add("challenge", spec("challenge", 4, "1.4", "An isosceles triangle", "", single(
    r"In triangle \(ABC\), \(AB=AC\). Angle \(A\) is \(30^\circ\) more than twice angle \(B\). Find angle \(C\), in degrees.",
    4, "1.4", num("37.5", u="°"),
    [r"\(AB=AC\), so the base angles \(B\) and \(C\) are equal.",
     r"Let \(\angle B=\angle C=b^\circ\). Then \((2b+30)+b+b=180\)."],
    [("M", 1, r"\(\angle B=\angle C=b\), \(\angle A=2b+30\)."), ("M", 1, r"$$4b+30=180$$"),
     ("M", 1, r"$$b=37.5$$"), ("A", 1, r"$$\angle C=37.5^\circ$$")], "75"),
    check=[b3], topics=[("G1", "1.4"), EQ]))

n4 = solve(lambda n: F(360, n) - F(360, n + 3) == 10, range(3, 100))
add("challenge", spec("challenge", 5, "1.6", "Two regular polygons", "", single(
    r"One regular polygon has 3 more sides than another. Each exterior angle of the polygon with fewer sides is \(10^\circ\) larger than each exterior angle of the other polygon. Find the size of each interior angle of the polygon with more sides, in degrees.",
    5, "1.6", num("150", u="°"),
    [r"A regular \(n\)-sided polygon has exterior angles of \(\frac{360}{n}\) degrees. Write \(\frac{360}{n}-\frac{360}{n+3}=10\).",
     r"Clear the fractions to get \(n(n+3)=108\). Try whole numbers for \(n\)."],
    [("M", 1, r"$$\frac{360}{n}-\frac{360}{n+3}=10$$"), ("M", 1, r"$$360(n+3)-360n=10n(n+3)\;\Rightarrow\;n(n+3)=108$$"),
     ("M", 1, r"\(n=9\), since \(9\times12=108\). The polygons have 9 and 12 sides."),
     ("M", 1, r"Each exterior angle of the 12-sided polygon is \(360\div12=30^\circ\)."), ("A", 1, r"$$180-30=150$$")], "144"),
    check=[180 - F(360, n4 + 3)], topics=[("G1", "1.6"), ("N7", "7.3")]))

# ============================================================ mock-only, batch A
def clock(h, m):
    a = abs((30 * h + F(m, 2)) - 6 * m) % 360
    return min(a, 360 - a)


add("mockA", spec("mock", 4, "1.1", "Angles on a clock face", r"The hands of a clock move steadily. The hour hand turns \(0.5^\circ\) every minute and the minute hand turns \(6^\circ\) every minute.", [
    part("a", r"Find the smaller angle between the hands at 3:40, in degrees.", 3, "1.1", num("130", u="°"),
         [r"Measure both hands clockwise from 12. At 3:40 the hour hand has moved past the 3.",
          r"Hour hand: \(90+40\times0.5\). Minute hand: \(40\times6\)."],
         [("M", 1, r"Hour hand: \(90+20=110^\circ\)."), ("M", 1, r"Minute hand: \(240^\circ\)."), ("A", 1, r"$$240-110=130$$")], "120"),
    part("b", r"Find the reflex angle between the hands at 3:40, in degrees.", 1, "1.1", num("230", u="°"),
         [r"The reflex angle and the smaller angle make a full turn.",
          r"\(360-130\)."],
         [("B", 1, r"$$360-130=230$$")], "130"),
    part("c", r"Find the smaller angle between the hands at 9:30, in degrees.", 1, "1.1", num("105", u="°"),
         [r"Hour hand: \(270+15\); minute hand: \(180\).",
          r"Subtract."],
         [("B", 1, r"$$285-180=105$$")], "90"),
], check=[clock(3, 40), 360 - clock(3, 40), clock(9, 30)]))

x_m2 = solve(lambda x: 3 * x + 20 == 5 * x - 20, range(0, 100))
aoc = 3 * x_m2 + 20
add("mockA", spec("mock", 4, "1.2", "Two crossing lines and a bisector", r"Straight lines \(AB\) and \(CD\) cross at \(O\). \(\angle AOC=(3x+20)^\circ\) and \(\angle BOD=(5x-20)^\circ\). The ray \(OE\) bisects \(\angle AOD\).", [
    part("a", r"Find \(x\).", 2, "1.2", num("20"),
         [r"\(\angle AOC\) and \(\angle BOD\) are vertically opposite.",
          r"Solve \(3x+20=5x-20\)."],
         [("M", 1, r"$$3x+20=5x-20$$"), ("A", 1, r"$$x=20$$")], "10"),
    part("b", r"Find \(\angle AOD\), in degrees.", 1, "1.2", num("100", u="°"),
         [r"\(\angle AOC=80^\circ\), and \(\angle AOC\) and \(\angle AOD\) lie on the straight line \(CD\).",
          r"\(180-80\)."],
         [("B", 1, r"$$180-80=100$$")], "80"),
    part("c", r"Find \(\angle EOC\), in degrees.", 2, "1.2", num("130", u="°"),
         [r"\(\angle AOE\) is half of \(\angle AOD\).",
          r"\(\angle EOC=\angle EOA+\angle AOC\)."],
         [("M", 1, r"\(\angle AOE=50^\circ\)."), ("A", 1, r"$$50+80=130$$")], "50"),
], check=[x_m2, 180 - aoc, (180 - aoc) / 2 + aoc], topics=[("G1", "1.2"), EQ]))

y_m3 = solve(lambda y: 2 * y + y == 120, range(0, 100))
add("mockA", spec("mock", 4, "1.3", "A bend between parallel lines", r"Lines \(AB\) and \(CD\) are parallel, with \(A\) directly above \(C\). The points \(B\) and \(D\) are to the right of \(A\) and \(C\). A point \(E\) lies between the two lines, to the left of \(B\) and \(D\), and the segments \(BE\) and \(ED\) are drawn. It may help to draw a line through \(E\) parallel to \(AB\).", [
    part("a", r"\(\angle ABE=40^\circ\) and \(\angle CDE=55^\circ\). Find \(\angle BED\), in degrees.", 3, "1.3", num("95", u="°"),
         [r"The line through \(E\) parallel to \(AB\) splits \(\angle BED\) into two parts.",
          r"Each part is an alternate angle: one equals \(\angle ABE\), the other equals \(\angle CDE\)."],
         [("M", 1, r"Upper part \(=\angle ABE=40^\circ\) (alternate angles)."), ("M", 1, r"Lower part \(=\angle CDE=55^\circ\) (alternate angles)."),
          ("A", 1, r"$$40+55=95$$")], "85"),
    part("b", r"For a different point \(E\), \(\angle BED=120^\circ\) and \(\angle ABE\) is twice \(\angle CDE\). Find \(\angle ABE\), in degrees.", 2, "1.3", num("80", u="°"),
         [r"From part (a), \(\angle BED=\angle ABE+\angle CDE\).",
          r"Let \(\angle CDE=y\): \(2y+y=120\)."],
         [("M", 1, r"$$3y=120\;\Rightarrow\;y=40$$"), ("A", 1, r"$$2\times40=80$$")], "40"),
], check=[40 + 55, 2 * y_m3], topics=[("G1", "1.3"), EQ]))

p_m4 = solve(lambda p: 4 * p == p + 66, range(0, 100))
add("mockA", spec("mock", 4, "1.4", "An exterior angle of a triangle", r"In triangle \(PQR\), \(\angle Q=66^\circ\). The side \(QR\) is extended beyond \(R\), and the exterior angle at \(R\) is 4 times \(\angle P\).", [
    part("a", r"Find the interior angle \(\angle PRQ\), in degrees.", 4, "1.4", num("92", u="°"),
         [r"An exterior angle of a triangle equals the sum of the two interior opposite angles.",
          r"Solve \(4p=p+66\), then use the straight line at \(R\)."],
         [("M", 1, r"$$4p=p+66$$"), ("M", 1, r"$$p=22$$"), ("M", 1, r"Exterior angle \(=88^\circ\)."), ("A", 1, r"$$180-88=92$$")], "88"),
    part("b", r"Find the exterior angle at \(R\), in degrees.", 1, "1.4", num("88", u="°"),
         [r"It is 4 times \(\angle P\).",
          r"\(4\times22\)."],
         [("B", 1, r"$$88$$")], "92"),
], check=[180 - 4 * p_m4, 4 * p_m4], topics=[("G1", "1.4"), EQ]))

n_t = solve(lambda n: 90 + 120 + (180 - F(360, n)) == 360, range(3, 100))
add("mockA", spec("mock", 5, "1.6", "Polygons around a point", r"Some regular polygons fit together exactly around a point, with no gaps or overlaps.", [
    part("a", r"A square, a regular hexagon and one other regular polygon fit exactly around a point. How many sides does the other polygon have?", 4, "1.6", num("12"),
         [r"The interior angles of a square and a regular hexagon are \(90^\circ\) and \(120^\circ\).",
          r"The third polygon's interior angle is \(360-210=150^\circ\), so its exterior angle is \(30^\circ\)."],
         [("M", 1, r"Square \(90^\circ\), hexagon \(120^\circ\)."), ("M", 1, r"Third interior angle \(=150^\circ\)."),
          ("M", 1, r"Exterior angle \(=30^\circ\)."), ("A", 1, r"$$n=360\div30=12$$")], "10"),
    part("b", r"Find the exterior angle of that polygon, in degrees.", 1, "1.6", num("30", u="°"),
         [r"Interior + exterior \(=180^\circ\).",
          r"\(180-150\)."],
         [("B", 1, r"$$30$$")], "150"),
    part("c", r"Two regular octagons and one other regular polygon fit exactly around a point. How many sides does the other polygon have?", 2, "1.6", num("4"),
         [r"Each interior angle of a regular octagon is \(135^\circ\).",
          r"The gap left is \(360-270\)."],
         [("M", 1, r"Gap \(=360-2\times135=90^\circ\)."), ("A", 1, r"A \(90^\circ\) angle: a square, 4 sides.")], "8"),
], check=[n_t, F(360, n_t), solve(lambda n: 2 * 135 + 180 - F(360, n) == 360, range(3, 100))]))

add("mockA", spec("mock", 5, "1.4", "Where two angle bisectors meet", r"In triangle \(ABC\), the bisectors of \(\angle B\) and \(\angle C\) meet at \(I\).", [
    part("a", r"Given that \(\angle A=60^\circ\), find \(\angle BIC\), in degrees.", 4, "1.4", num("120", u="°"),
         [r"First find \(\angle B+\angle C\) from the angle sum of triangle \(ABC\).",
          r"In triangle \(BIC\), the angles at \(B\) and \(C\) are half of \(\angle B\) and \(\angle C\)."],
         [("M", 1, r"$$\angle B+\angle C=120^\circ$$"), ("M", 1, r"$$\angle IBC+\angle ICB=\frac{1}{2}\times120=60^\circ$$"),
          ("M", 1, r"$$\angle BIC=180-60$$"), ("A", 1, r"$$120$$")], "60"),
    part("b", r"In a different triangle, \(\angle BIC=130^\circ\). Find \(\angle A\), in degrees.", 2, "1.4", num("80", u="°"),
         [r"Work backwards: \(\angle IBC+\angle ICB=180-130\).",
          r"So \(\angle B+\angle C=100^\circ\)."],
         [("M", 1, r"$$\angle B+\angle C=2\times50=100$$"), ("A", 1, r"$$\angle A=180-100=80$$")], "50"),
    part("c", r"In the triangle of part (b), \(\angle B\) is \(10^\circ\) less than \(\angle A\). Find \(\angle C\), in degrees.", 1, "1.4", num("30", u="°"),
         [r"\(\angle B=70^\circ\).",
          r"\(\angle B+\angle C=100^\circ\)."],
         [("B", 1, r"$$100-70=30$$")], "20"),
], check=[180 - F(180 - 60, 2), 180 - 2 * (180 - 130), 2 * (180 - 130) - (180 - 2 * (180 - 130) - 10)]))

ad = solve(lambda a: a + a == 12, range(1, 20))
add("mockA", spec("mock", 5, "1.5", "Bisectors in a parallelogram", r"In parallelogram \(ABCD\), \(AB=12\) cm. The bisectors of \(\angle DAB\) and \(\angle ABC\) meet at a point \(P\) that lies on the side \(CD\).", [
    part("a", r"Find \(\angle APB\), in degrees.", 2, "1.5", num("90", u="°"),
         [r"\(\angle DAB+\angle ABC=180^\circ\), since \(AD\) is parallel to \(BC\).",
          r"In triangle \(APB\), the angles at \(A\) and \(B\) are half of these."],
         [("M", 1, r"$$\angle PAB+\angle PBA=\frac{1}{2}\times180=90$$"), ("A", 1, r"$$\angle APB=90^\circ$$")], "180"),
    part("b", r"Find the length of \(AD\), in cm.", 3, "1.5", num("6", u="cm"),
         [r"\(\angle DPA=\angle PAB\) (alternate angles, \(DC\parallel AB\)), and \(\angle PAB=\angle PAD\). So triangle \(ADP\) is isosceles.",
          r"So \(DP=AD\). In the same way \(CP=BC=AD\), and \(DP+PC=12\)."],
         [("M", 1, r"\(\angle DPA=\angle PAB=\angle DAP\), so \(DP=AD\)."), ("M", 1, r"Likewise \(CP=CB=AD\)."),
          ("A", 1, r"$$2AD=12\;\Rightarrow\;AD=6$$")], "12"),
    part("c", r"Given also that \(\angle DAB=70^\circ\), find \(\angle DPA\), in degrees.", 2, "1.5", num("35", u="°"),
         [r"\(\angle DPA\) equals \(\angle PAB\).",
          r"\(\angle PAB\) is half of \(\angle DAB\)."],
         [("M", 1, r"$$\angle PAB=35^\circ$$"), ("A", 1, r"$$\angle DPA=35^\circ$$")], "70"),
], check=[90, ad, 35], topics=[("G1", "1.5"), EQ]))

n_p = solve(lambda n: (n - 1) * 165 + 150 == 180 * (n - 2), range(3, 200))
add("mockA", spec("mock", 5, "1.6", "A polygon with one smaller angle", r"A convex polygon has one interior angle of \(150^\circ\). Each of its other interior angles is \(165^\circ\).", [
    part("a", r"How many sides does the polygon have?", 4, "1.6", num("23"),
         [r"Let it have \(n\) sides. The interior angles add up to \(180(n-2)\).",
          r"Solve \(150+165(n-1)=180(n-2)\). (Or: the exterior angles are \(30^\circ\) and \(15^\circ\), adding up to \(360^\circ\).)"],
         [("M", 1, r"$$150+165(n-1)=180(n-2)$$"), ("M", 1, r"$$165n-15=180n-360$$"),
          ("M", 1, r"$$15n=345$$"), ("A", 1, r"$$n=23$$")], "24"),
    part("b", r"Find the sum of the interior angles of the polygon, in degrees.", 2, "1.6", num("3780", u="°"),
         [r"Use \(180(n-2)\).",
          r"\(180\times21\)."],
         [("M", 1, r"$$180\times(23-2)$$"), ("A", 1, r"$$3780$$")], "4140"),
    part("c", r"Find the exterior angle at the \(150^\circ\) vertex, in degrees.", 1, "1.6", num("30", u="°"),
         [r"Interior + exterior \(=180^\circ\).",
          r"\(180-150\)."],
         [("B", 1, r"$$30$$")], "15"),
], check=[n_p, 180 * (n_p - 2), 30], topics=[("G1", "1.6"), EQ]))

# ============================================================ mock-only, batch B
b_k = solve(lambda b: 70 + 2 * b + (2 * b - 50) == 360, range(0, 200))
add("mockB", spec("mock", 4, "1.5", "Angles of a kite", r"\(ABCD\) is a kite with \(AB=AD\) and \(CB=CD\). \(\angle BAD=70^\circ\), and \(\angle BCD\) is \(50^\circ\) less than twice \(\angle ABC\).", [
    part("a", r"Find \(\angle ABC\), in degrees.", 3, "1.5", num("85", u="°"),
         [r"In a kite, the angles between the unequal sides are equal: \(\angle ABC=\angle ADC\).",
          r"Let \(\angle ABC=b\): \(70+2b+(2b-50)=360\)."],
         [("M", 1, r"$$70+b+b+(2b-50)=360$$"), ("M", 1, r"$$4b=340$$"), ("A", 1, r"$$b=85$$")], "95"),
    part("b", r"Find \(\angle BCD\), in degrees.", 1, "1.5", num("120", u="°"),
         [r"\(2b-50\).",
          r"\(170-50\)."],
         [("B", 1, r"$$120$$")], "85"),
    part("c", r"The diagonal \(AC\) is drawn. Find \(\angle ACB\), in degrees.", 1, "1.5", num("60", u="°"),
         [r"The diagonal \(AC\) is a line of symmetry of the kite.",
          r"It bisects \(\angle BCD\)."],
         [("B", 1, r"$$120\div2=60$$")], "120"),
], check=[b_k, 2 * b_k - 50, F(2 * b_k - 50, 2)], topics=[("G1", "1.5"), EQ]))

x_pt = solve(lambda x: 5 * x + 100 == 540, range(0, 200))
add("mockB", spec("mock", 4, "1.6", "A pentagon's angles", r"The interior angles of a pentagon are \(x^\circ\), \((x+10)^\circ\), \((x+20)^\circ\), \((x+30)^\circ\) and \((x+40)^\circ\).", [
    part("a", r"Find the largest interior angle, in degrees.", 3, "1.6", num("128", u="°"),
         [r"The interior angles of a pentagon add up to \(3\times180=540^\circ\).",
          r"Solve \(5x+100=540\)."],
         [("M", 1, r"$$5x+100=540$$"), ("M", 1, r"$$x=88$$"), ("A", 1, r"$$88+40=128$$")], "108"),
    part("b", r"Find the exterior angle at the vertex with the smallest interior angle, in degrees.", 2, "1.6", num("92", u="°"),
         [r"The smallest interior angle is \(88^\circ\).",
          r"Interior + exterior \(=180^\circ\)."],
         [("M", 1, r"Smallest angle \(=88^\circ\)."), ("A", 1, r"$$180-88=92$$")], "52"),
], check=[x_pt + 40, 180 - x_pt], topics=[("G1", "1.6"), EQ]))

x_rh = solve(lambda x: (2 * x + 10) + (3 * x - 5) == 180, range(0, 100))
abc = 2 * x_rh + 10
add("mockB", spec("mock", 4, "1.4", "Angles in a rhombus", r"In rhombus \(ABCD\), \(\angle ABC=(2x+10)^\circ\) and \(\angle BCD=(3x-5)^\circ\).", [
    part("a", r"Find \(\angle ABC\), in degrees.", 3, "1.4", num("80", u="°"),
         [r"\(AB\parallel DC\), so \(\angle ABC\) and \(\angle BCD\) are interior angles adding up to \(180^\circ\).",
          r"Solve \(5x+5=180\)."],
         [("M", 1, r"$$5x+5=180$$"), ("M", 1, r"$$x=35$$"), ("A", 1, r"$$2(35)+10=80$$")], "100"),
    part("b", r"The diagonal \(AC\) is drawn. Find \(\angle BAC\), in degrees.", 2, "1.4", num("50", u="°"),
         [r"\(AB=BC\), so triangle \(ABC\) is isosceles.",
          r"The base angles are \(\frac{180-80}{2}\)."],
         [("M", 1, r"Triangle \(ABC\) has \(AB=BC\)."), ("A", 1, r"$$\frac{180-80}{2}=50$$")], "40"),
], check=[abc, F(180 - abc, 2)], topics=[("G1", "1.4"), EQ]))

n_156 = solve(lambda n: 180 - F(360, n) == 156, range(3, 100))
add("mockB", spec("mock", 4, "1.6", "A regular polygon with 156° angles", r"Each interior angle of a regular polygon is \(156^\circ\).", [
    part("a", r"How many sides does it have?", 2, "1.6", num("15"),
         [r"Each exterior angle is \(180-156\).",
          r"The exterior angles add up to \(360^\circ\)."],
         [("M", 1, r"Exterior angle \(=24^\circ\)."), ("A", 1, r"$$360\div24=15$$")], "13"),
    part("b", r"Find the sum of its interior angles, in degrees.", 1, "1.6", num("2340", u="°"),
         [r"Use \(180(n-2)\) or \(15\times156\).",
          r"\(180\times13\)."],
         [("B", 1, r"$$180\times13=2340$$")], "2700"),
    part("c", r"A regular polygon with one more side is drawn. By how many degrees is each of its interior angles larger?", 2, "1.6", num("1.5", u="°"),
         [r"With 16 sides, each exterior angle is \(360\div16\).",
          r"Find the new interior angle and compare it with \(156^\circ\)."],
         [("M", 1, r"Exterior \(=22.5^\circ\), interior \(=157.5^\circ\)."), ("A", 1, r"$$157.5-156=1.5$$")], "1"),
], check=[n_156, 180 * (n_156 - 2), (180 - F(360, n_156 + 1)) - 156]))

ab = solve(lambda s: 2 * s + 3 * s + (5 * s) == 300, range(0, 200))
add("mockB", spec("mock", 4, "1.2", "Four angles in a ratio", r"Four angles \(a\), \(b\), \(c\) and \(d\) meet at a point. \(a:b=2:3\), \(c=a+b\) and \(d=60^\circ\).", [
    part("a", r"Find \(b\), in degrees.", 4, "1.2", num("90", u="°"),
         [r"\(a+b+c=360-60=300\), and \(c=a+b\).",
          r"So \(a+b=150\). Share 150 in the ratio \(2:3\)."],
         [("M", 1, r"$$a+b+c=300$$"), ("M", 1, r"$$2(a+b)=300\;\Rightarrow\;a+b=150$$"),
          ("M", 1, r"$$b=\frac{3}{5}\times150$$"), ("A", 1, r"$$90$$")], "60"),
    part("b", r"Find \(c\), in degrees.", 1, "1.2", num("150", u="°"),
         [r"\(c=a+b\).",
          r"\(60+90\)."],
         [("B", 1, r"$$150$$")], "90"),
], check=[3 * ab, 5 * ab], topics=[("G1", "1.2"), ("N2", "2.3")]))

x_g = solve(lambda x: x + 4 * x == 180, range(1, 100))
add("mockB", spec("mock", 5, "1.4", "Three isosceles triangles in one", r"In triangle \(ABC\), \(AB=AC\). The point \(D\) lies on \(AC\), and \(AD=BD=BC\).", [
    part("a", r"Find \(\angle BAC\), in degrees.", 4, "1.4", num("36", u="°"),
         [r"Let \(\angle BAC=x\). Triangle \(ABD\) is isosceles with \(AD=BD\), so \(\angle ABD=x\), and the exterior angle \(\angle BDC=2x\).",
          r"Triangle \(BDC\) is isosceles with \(BD=BC\), so \(\angle BCD=2x\). And \(\angle ABC=\angle ACB=2x\)."],
         [("M", 1, r"\(\angle ABD=x\), so \(\angle BDC=2x\) (exterior angle)."), ("M", 1, r"\(BD=BC\), so \(\angle BCA=\angle BDC=2x\)."),
          ("M", 1, r"\(AB=AC\), so \(\angle ABC=2x\); in triangle \(ABC\): \(x+2x+2x=180\)."), ("A", 1, r"$$x=36$$")], "45"),
    part("b", r"Find \(\angle DBC\), in degrees.", 2, "1.4", num("36", u="°"),
         [r"\(\angle DBC=\angle ABC-\angle ABD\).",
          r"\(72-36\)."],
         [("M", 1, r"\(\angle ABC=72^\circ\), \(\angle ABD=36^\circ\)."), ("A", 1, r"$$72-36=36$$")], "72"),
    part("c", r"Find \(\angle ABC\), in degrees.", 1, "1.4", num("72", u="°"),
         [r"It is \(2x\).",
          r"\(2\times36\)."],
         [("B", 1, r"$$72$$")], "36"),
], check=[x_g, x_g, 2 * x_g], topics=[("G1", "1.4"), EQ]))

x_l = solve(lambda x: 2 * x + 3 * x + (x + 30) == 180, range(0, 100))
add("mockB", spec("mock", 5, "1.3", "A line through a vertex", r"In triangle \(ABC\), a straight line \(l\) is drawn through \(A\), parallel to \(BC\). The angle between \(l\) and \(AB\) (on the same side as \(B\)) is \(2x^\circ\). The angle between \(l\) and \(AC\) (on the same side as \(C\)) is \(3x^\circ\). Also \(\angle BAC=(x+30)^\circ\).", [
    part("a", r"Find \(x\).", 3, "1.3", num("25"),
         [r"The three angles at \(A\) lie along the straight line \(l\).",
          r"Solve \(2x+(x+30)+3x=180\)."],
         [("M", 1, r"$$2x+(x+30)+3x=180$$"), ("M", 1, r"$$6x=150$$"), ("A", 1, r"$$x=25$$")], "30"),
    part("b", r"Find \(\angle ABC\), in degrees.", 2, "1.3", num("50", u="°"),
         [r"\(\angle ABC\) and the angle between \(l\) and \(AB\) are alternate angles.",
          r"\(2x\) with \(x=25\)."],
         [("M", 1, r"\(\angle ABC=2x\) (alternate angles)."), ("A", 1, r"$$50$$")], "75"),
    part("c", r"\(BC\) is extended beyond \(C\). Find the exterior angle at \(C\), in degrees.", 2, "1.3", num("105", u="°"),
         [r"\(\angle ACB=3x=75^\circ\) (alternate angles).",
          r"The exterior angle is \(180-75\)."],
         [("M", 1, r"$$\angle ACB=75^\circ$$"), ("A", 1, r"$$180-75=105$$")], "75"),
], check=[x_l, 2 * x_l, 180 - 3 * x_l], topics=[("G1", "1.3"), EQ]))

x_r = solve(lambda x: F(x, 2) + x == 105, range(0, 200))
add("mockB", spec("mock", 5, "1.2", "Bisectors of neighbouring angles", r"Three rays \(OA\), \(OB\) and \(OC\) start from \(O\), with \(OB\) between \(OA\) and \(OC\), and \(\angle AOB+\angle BOC<360^\circ\). \(OP\) bisects \(\angle AOB\) and \(OQ\) bisects \(\angle BOC\).", [
    part("a", r"Given that \(\angle AOB=110^\circ\) and \(\angle BOC=130^\circ\), find \(\angle POQ\), in degrees.", 3, "1.2", num("120", u="°"),
         [r"\(\angle POQ=\angle POB+\angle BOQ\).",
          r"Each part is half of its angle."],
         [("M", 1, r"$$\angle POB=55^\circ$$"), ("M", 1, r"$$\angle BOQ=65^\circ$$"), ("A", 1, r"$$55+65=120$$")], "240"),
    part("b", r"Now \(\angle AOB=x^\circ\), \(\angle BOC=2x^\circ\) and \(\angle POQ=105^\circ\). Find \(x\).", 2, "1.2", num("70"),
         [r"\(\angle POQ=\frac{x}{2}+\frac{2x}{2}\).",
          r"Solve \(1.5x=105\)."],
         [("M", 1, r"$$\frac{x}{2}+x=105$$"), ("A", 1, r"$$x=70$$")], "35"),
    part("c", r"For the angles in part (b), find the angle \(\angle COA\) that does not contain \(OB\), in degrees.", 2, "1.2", num("150", u="°"),
         [r"The three angles around \(O\) add up to \(360^\circ\).",
          r"\(360-70-140\)."],
         [("M", 1, r"$$\angle AOB+\angle BOC=210$$"), ("A", 1, r"$$360-210=150$$")], "210"),
], check=[55 + 65, x_r, 360 - 3 * x_r], topics=[("G1", "1.2"), EQ]))
