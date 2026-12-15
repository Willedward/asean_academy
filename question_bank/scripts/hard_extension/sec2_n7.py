"""Sec 2 N7 Inequalities, simultaneous and quadratic equations: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_2", "n7"
SPECS = []


def solve2(a1, b1, c1, a2, b2, c2):
    """Solve a1 x + b1 y = c1 and a2 x + b2 y = c2 exactly."""
    det = F(a1 * b2 - a2 * b1)
    return (c1 * b2 - c2 * b1) / det, (a1 * c2 - a2 * c1) / det


def qroots(a, b, c):
    return sorted({F(n, 2) for n in range(-200, 201) if a * F(n, 2) ** 2 + b * F(n, 2) + c == 0})


# ---------------------------------------------------------------- practice (challenge)
SPECS.append(spec("challenge", 4, "7.6", "The largest integer solution", "", single(
    r"Find the largest integer \(x\) such that \(3(x-2)-2(4-x)<7\).",
    4, "7.6", num("4"),
    [r"Expand both brackets, taking care with \(-2\times(-x)\).",
     r"Solve the inequality, then pick the largest integer that fits."],
    [("M", 1, r"$$3x-6-8+2x<7$$"),
     ("M", 1, r"$$5x<21$$"),
     ("M", 1, r"$$x<4.2$$"),
     ("A", 1, r"The largest integer is 4.")], "5"),
    check=[max(x for x in range(-20, 20) if 3 * (x - 2) - 2 * (4 - x) < 7)]))

SPECS.append(spec("challenge", 4, "7.9", "Consecutive odd numbers", "", single(
    r"The product of two consecutive odd positive integers is 143. Find the larger integer.",
    4, "7.9", num("13"),
    [r"Let the integers be \(n\) and \(n+2\).",
     r"Solve \(n(n+2)=143\) by factorising \(n^2+2n-143\)."],
    [("M", 1, r"$$n^2+2n-143=0$$"),
     ("M", 1, r"$$(n+13)(n-11)=0$$"),
     ("M", 1, r"\(n\) is positive, so \(n=11\)."),
     ("A", 1, r"The larger integer is \(11+2=13\).")], "11"),
    check=[max(r for r in qroots(1, 2, -143) if r > 0) + 2]))

a, c = solve2(2, 3, 47, 3, 2, 53)
SPECS.append(spec("challenge", 5, "7.10", "Ticket prices", r"Two adult tickets and three child tickets to a museum cost $47. Three adult tickets and two child tickets cost $53.", [
    part("a", r"Find the price of an adult ticket, in dollars.", 2, "7.10", num("13"),
         [r"Let an adult ticket cost \(a\) dollars and a child ticket \(c\) dollars. Write two equations.",
          r"Add the equations to get \(5a+5c=100\), or eliminate one letter another way."],
         [("M", 1, r"$$2a+3c=47,\quad 3a+2c=53$$"), ("A", 1, r"Adding gives \(a+c=20\); subtracting gives \(a-c=6\). So \(a=13\).")], "7"),
    part("b", r"Find the price of a child ticket, in dollars.", 1, "7.10", num("7"),
         [r"Use \(a+c=20\).",
          r"Substitute your answer to (a)."],
         [("B", 1, r"$$c=20-13=7$$")], "13"),
    part("c", r"A group has twice as many children as adults and pays $135. How many people are in the group?", 2, "7.10", num("15"),
         [r"Let there be \(x\) adults and \(2x\) children.",
          r"Solve \(13x+7(2x)=135\)."],
         [("M", 1, r"$$27x=135,\quad x=5$$"), ("A", 1, r"$$5+10=15$$")], "5"),
], check=[a, c, 3 * F(135, a + 2 * c)]))

x0, y0 = solve2(2, 3, 12, 1, -1, 1)
SPECS.append(spec("challenge", 5, "7.8", "Two lines and the x-axis", r"The lines \(2x+3y=12\) and \(x-y=1\) are drawn on the same axes.", [
    part("a", r"Find the \(x\)-coordinate of the point where the lines meet.", 2, "7.8", num("3"),
         [r"From the second equation, \(y=x-1\).",
          r"Substitute into the first equation."],
         [("M", 1, r"$$2x+3(x-1)=12$$"), ("A", 1, r"$$5x=15,\quad x=3$$")], "2"),
    part("b", r"Find the \(y\)-coordinate of the point where the lines meet.", 1, "7.8", num("2"),
         [r"Use \(y=x-1\).",
          r"Substitute your value of \(x\)."],
         [("B", 1, r"$$y=3-1=2$$")], "3"),
    part("c", r"Find the area of the triangle formed by the two lines and the \(x\)-axis, in square units.", 2, "7.7", num("5"),
         [r"Find where each line crosses the \(x\)-axis by putting \(y=0\).",
          r"The height of the triangle is the \(y\)-coordinate from (b)."],
         [("M", 1, r"\(2x+3y=12\) crosses at \(x=6\); \(x-y=1\) crosses at \(x=1\). Base: 5 units."), ("A", 1, r"$$\frac{1}{2}\times5\times2=5$$")], "10"),
], topics=[("N7", "7.8"), ("N6", "6.1")], check=[x0, y0, F(1, 2) * (6 - 1) * y0]))

# --------------------------------------------------------------------- mock reserve
kk = F(24, 7)
SPECS.append(spec("mock", 4, "7.7", "A line and the axes", r"The line \(L\) has equation \(3x+4y=24\).", [
    part("a", r"Find the \(x\)-coordinate of the point where \(L\) crosses the \(x\)-axis.", 1, "7.7", num("8"),
         [r"On the \(x\)-axis, \(y=0\).",
          r"Solve \(3x=24\)."],
         [("B", 1, r"$$3x=24,\quad x=8$$")], "6"),
    part("b", r"Find the \(y\)-coordinate of the point where \(L\) crosses the \(y\)-axis.", 1, "7.7", num("6"),
         [r"On the \(y\)-axis, \(x=0\).",
          r"Solve \(4y=24\)."],
         [("B", 1, r"$$4y=24,\quad y=6$$")], "8"),
    part("c", r"Find the gradient of \(L\).", 1, "7.7", frac("-3/4", r"-\frac{3}{4}"),
         [r"Rearrange into the form \(y=mx+c\).",
          r"\(4y=-3x+24\)."],
         [("B", 1, r"$$y=-\frac{3}{4}x+6$$")], "3/4"),
    part("d", r"Find the area of the triangle formed by \(L\) and the two axes, in square units.", 1, "7.7", num("24"),
         [r"The triangle has a right angle at the origin.",
          r"Use the two intercepts as base and height."],
         [("B", 1, r"$$\frac{1}{2}\times8\times6=24$$")], "48"),
    part("e", r"The point \((k,\ k)\) lies on \(L\). Find \(k\), as a fraction.", 1, "7.7", frac("24/7", r"\frac{24}{7}"),
         [r"Substitute \(x=k\) and \(y=k\).",
          r"\(3k+4k=24\)."],
         [("B", 1, r"$$7k=24,\quad k=\frac{24}{7}$$")], "24"),
], check=[8, 6, F(-3, 4), 24, kk]))

SPECS.append(spec("mock", 4, "7.6", "Inequalities in context", r"Answer each part. In each part \(x\) is an integer.", [
    part("a", r"A taxi charges $3.60, plus $0.50 for each km. Find the greatest whole number of km that can be travelled for at most $20.", 2, "7.6", num("32", u="km"),
         [r"Write \(3.60+0.50x\le20\).",
          r"Solve, then take the largest whole number."],
         [("M", 1, r"$$0.5x\le16.4,\quad x\le32.8$$"), ("A", 1, r"$$32$$")], "33"),
    part("b", r"How many integers \(x\) satisfy \(-3<2x+5\le11\)?", 2, "7.6", num("7"),
         [r"Subtract 5 from every part, then divide by 2.",
          r"Count the integers from just above \(-4\) up to 3."],
         [("M", 1, r"$$-8<2x\le6,\quad -4<x\le3$$"), ("A", 1, r"The integers are \(-3,-2,\dots,3\): 7 of them.")], "8"),
    part("c", r"Find the smallest integer \(x\) such that \(5-2x<-8\).", 1, "7.6", num("7"),
         [r"Dividing by a negative number reverses the inequality sign.",
          r"\(-2x<-13\)."],
         [("B", 1, r"\(-2x<-13\), so \(x>6.5\). The smallest integer is 7.")], "6"),
], check=[max(x for x in range(0, 100) if F(36, 10) + F(1, 2) * x <= 20),
          sum(1 for x in range(-20, 20) if -3 < 2 * x + 5 <= 11), min(x for x in range(-20, 20) if 5 - 2 * x < -8)]))

w = max(r for r in qroots(1, 3, -108) if r > 0)
SPECS.append(spec("mock", 4, "7.9", "A rectangle from its area", r"A rectangle is 3 cm longer than it is wide. Its area is 108 cm².", [
    part("a", r"Find the width of the rectangle, in cm.", 3, "7.9", num("9", u="cm"),
         [r"Let the width be \(x\) cm, so the length is \((x+3)\) cm.",
          r"Solve \(x(x+3)=108\) by factorising."],
         [("M", 1, r"$$x^2+3x-108=0$$"), ("M", 1, r"$$(x+12)(x-9)=0$$"), ("A", 1, r"\(x\) is positive, so \(x=9\).")], "12"),
    part("b", r"Find the perimeter of the rectangle, in cm.", 1, "7.9", num("42", u="cm"),
         [r"The length is \(9+3\) cm.",
          r"Perimeter is \(2(\text{length}+\text{width})\)."],
         [("B", 1, r"$$2(12+9)=42$$")], "21"),
    part("c", r"Find the length of a diagonal of the rectangle, in cm.", 1, "7.9", num("15", u="cm"),
         [r"Use Pythagoras' theorem.",
          r"\(9^2+12^2\)."],
         [("B", 1, r"$$\sqrt{81+144}=\sqrt{225}=15$$")], "21"),
], topics=[("N7", "7.9"), ("G4", "4.1")], check=[w, 2 * (2 * w + 3), math.isqrt(int(w * w + (w + 3) ** 2))]))

px, fy = solve2(3, 2, F(21, 2), 5, 4, F(191, 10))
SPECS.append(spec("mock", 5, "7.10", "Pens and files", r"At a bookshop, 3 pens and 2 files cost $10.50, and 5 pens and 4 files cost $19.10.", [
    part("a", r"Find the price of one pen, in dollars.", 3, "7.10", num("1.9", accepted=["1.90"]),
         [r"Let a pen cost \(x\) dollars and a file \(y\) dollars. Write two equations.",
          r"Double the first equation, then subtract it from the second."],
         [("M", 1, r"$$3x+2y=10.50,\quad 5x+4y=19.10$$"), ("M", 1, r"$$6x+4y=21.00$$"), ("A", 1, r"$$x=21.00-19.10=1.90$$")], "2.4"),
    part("b", r"Find the price of one file, in dollars.", 1, "7.10", num("2.4", accepted=["2.40"]),
         [r"Substitute your value of \(x\) into \(3x+2y=10.50\).",
          r"\(3\times1.90=5.70\)."],
         [("B", 1, r"$$2y=10.50-5.70=4.80,\quad y=2.40$$")], "1.9"),
    part("c", r"Ali has $20. He buys 4 files and then as many pens as he can. How many pens does he buy?", 2, "7.10", num("5"),
         [r"Find how much money is left after the files.",
          r"Divide by the price of a pen and round down."],
         [("M", 1, r"Left: \(20-4\times2.40=10.40\) dollars."), ("A", 1, r"\(10.40\div1.90\approx5.5\), so he buys 5 pens.")], "6"),
    part("d", r"How much change does Ali get, in dollars?", 1, "7.10", num("0.9", accepted=["0.90"]),
         [r"Five pens cost \(5\times1.90\).",
          r"Subtract from what was left."],
         [("B", 1, r"$$10.40-9.50=0.90$$")], "1.4"),
], check=[px, fy, int((20 - 4 * fy) // px), 20 - 4 * fy - 5 * px]))

eq = qroots(2, -35, 62)
SPECS.append(spec("mock", 5, "7.9", "A path inside a garden", r"A rectangular garden is 20 m long and 15 m wide. A path of width \(x\) m runs all the way round the inside edge of the garden. The area of the garden inside the path is 176 m².", [
    part("a", r"The equation for \(x\) can be written as \(2x^2-35x+c=0\). Find the value of \(c\).", 2, "7.9", num("62"),
         [r"The inner rectangle is \((20-2x)\) m by \((15-2x)\) m.",
          r"Expand \((20-2x)(15-2x)=176\), collect terms, then divide by 2."],
         [("M", 1, r"$$300-70x+4x^2=176$$"), ("A", 1, r"Dividing \(4x^2-70x+124=0\) by 2 gives \(c=62\).")], "124"),
    part("b", r"Solve the equation. Give both solutions in increasing order.", 2, "7.9", lst([2, 15.5], r"2,\;15.5"),
         [r"Factorise \(2x^2-35x+62\).",
          r"Look for \((2x+p)(x+q)\) with \(pq=62\)."],
         [("M", 1, r"$$(2x-31)(x-2)=0$$"), ("A", 1, r"$$x=2\text{ or }x=15.5$$")], "[2,31]"),
    part("c", r"Find the width of the path, in m.", 1, "7.9", num("2", u="m"),
         [r"The path must leave a garden inside it.",
          r"\(15-2x\) must be positive."],
         [("B", 1, r"\(x=15.5\) would make \(15-2x\) negative, so \(x=2\).")], "15.5"),
    part("d", r"The path is paved at $25 per m². Find the cost of paving it, in dollars.", 2, "7.9", num("3100"),
         [r"The area of the path is the garden minus the inner part.",
          r"\(300-176\)."],
         [("M", 1, r"Path area: \(300-176=124\) m²."), ("A", 1, r"$$124\times25=3100$$")], "4400"),
], check=[62, "[2,15.5]", min(eq), (300 - 176) * 25]))

xi, yi = solve2(-2, 1, -1, 3, 2, 12)
cc = 0 - 2 * 4
SPECS.append(spec("mock", 5, "7.8", "Three lines", r"Line \(L_1\) has equation \(y=2x-1\) and line \(L_2\) has equation \(3x+2y=12\).", [
    part("a", r"Find the \(x\)-coordinate of the point where \(L_1\) and \(L_2\) meet.", 2, "7.8", num("2"),
         [r"Substitute \(y=2x-1\) into \(3x+2y=12\).",
          r"\(3x+4x-2=12\)."],
         [("M", 1, r"$$3x+2(2x-1)=12$$"), ("A", 1, r"$$7x=14,\quad x=2$$")], "3"),
    part("b", r"Find the \(y\)-coordinate of that point.", 1, "7.8", num("3"),
         [r"Use \(y=2x-1\).",
          r"Substitute your value of \(x\)."],
         [("B", 1, r"$$y=2(2)-1=3$$")], "2"),
    part("c", r"Line \(L_3\) is parallel to \(L_1\) and meets \(L_2\) on the \(x\)-axis. \(L_3\) has equation \(y=2x+c\). Find \(c\).", 2, "7.7", num("-8"),
         [r"Find where \(L_2\) crosses the \(x\)-axis: put \(y=0\).",
          r"Then substitute that point into \(y=2x+c\)."],
         [("M", 1, r"\(L_2\) meets the \(x\)-axis where \(3x=12\), at \((4,\ 0)\)."), ("A", 1, r"$$0=2(4)+c,\quad c=-8$$")], "8"),
    part("d", r"Find the area of the triangle formed by \(L_1\), \(L_2\) and the \(x\)-axis, in square units.", 2, "7.7", num("5.25"),
         [r"\(L_1\) crosses the \(x\)-axis where \(2x-1=0\).",
          r"The height is the \(y\)-coordinate from (b)."],
         [("M", 1, r"\(L_1\) crosses at \(x=0.5\) and \(L_2\) at \(x=4\), so the base is 3.5 units."), ("A", 1, r"$$\frac{1}{2}\times3.5\times3=5.25$$")], "6"),
], check=[xi, yi, cc, F(1, 2) * (4 - F(1, 2)) * yi]))
