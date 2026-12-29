"""Sec 2 N6 Quadratic functions and graphs: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_2", "n6"
SPECS = []


def roots(a, b, c):
    return sorted(x for x in range(-50, 51) if a * x * x + b * x + c == 0)


# ---------------------------------------------------------------- practice (challenge)
y1 = lambda x: (x + 1) * (x - 7)  # noqa: E731
SPECS.append(spec("challenge", 4, "6.7", "The lowest point from the roots", "", single(
    r"The graph of \(y=x^2+bx+c\) cuts the \(x\)-axis at \(x=-1\) and \(x=7\). Find the minimum value of \(y\).",
    4, "6.7", num("-16"),
    [r"The graph is symmetrical about the vertical line halfway between the two roots.",
     r"Write \(y=(x+1)(x-7)\) and substitute the \(x\)-value of the line of symmetry."],
    [("M", 1, r"$$y=(x+1)(x-7)$$"),
     ("M", 1, r"The line of symmetry is \(x=\frac{-1+7}{2}=3\)."),
     ("M", 1, r"$$y=(3+1)(3-7)$$"),
     ("A", 1, r"$$-16$$")], "-7"),
    check=[min(y1(F(n, 2)) for n in range(-40, 40))]))

k = 3 - 2 + 12
y2 = lambda x: 2 * x * x - 12 * x + k  # noqa: E731
SPECS.append(spec("challenge", 4, "6.6", "Finding a constant, then the minimum", "", single(
    r"The graph of \(y=2x^2-12x+k\) passes through the point \((1,\ 3)\). Find the minimum value of \(y\).",
    4, "6.6", num("-5"),
    [r"Substitute \(x=1\), \(y=3\) to find \(k\).",
     r"When \(x=0\) and when \(x=6\), \(2x^2-12x=0\), so these two points have the same \(y\). The minimum is halfway between them."],
    [("M", 1, r"$$3=2-12+k,\quad k=13$$"),
     ("M", 1, r"\(y\) is the same at \(x=0\) and \(x=6\), so the line of symmetry is \(x=3\)."),
     ("M", 1, r"$$y=2(3)^2-12(3)+13$$"),
     ("A", 1, r"$$18-36+13=-5$$")], "13"),
    check=[min(y2(F(n, 2)) for n in range(-40, 40))]))

y3 = lambda x: -(x + 2) * (x - 4)  # noqa: E731
SPECS.append(spec("challenge", 5, "6.7", "Reading a quadratic graph", r"The graph shows \(y=-(x+2)(x-4)\).", [
    part("a", r"The line of symmetry of the graph is \(x=p\). Find \(p\).", 1, "6.7", num("1"),
         [r"The line of symmetry is halfway between the two roots.",
          r"The roots are \(-2\) and 4."],
         [("B", 1, r"$$p=\frac{-2+4}{2}=1$$")], "2"),
    part("b", r"Find the maximum value of \(y\).", 2, "6.7", num("9"),
         [r"The maximum point lies on the line of symmetry.",
          r"Substitute your value of \(p\)."],
         [("M", 1, r"$$y=-(1+2)(1-4)$$"), ("A", 1, r"$$-(3)(-3)=9$$")], "8"),
    part("c", r"Find the \(y\)-coordinate of the point where the graph crosses the \(y\)-axis.", 1, "6.6", num("8"),
         [r"On the \(y\)-axis, \(x=0\).",
          r"\(-(2)(-4)\)."],
         [("B", 1, r"$$y=-(0+2)(0-4)=8$$")], "-8"),
    part("d", r"The line \(y=5\) meets the graph at two points. Find the distance between them.", 2, "6.7", num("4"),
         [r"Solve \(-(x+2)(x-4)=5\), which is \(x^2-2x-3=0\).",
          r"Factorise, then subtract the two \(x\)-values."],
         [("M", 1, r"$$x^2-2x-3=0,\quad (x+1)(x-3)=0$$"), ("A", 1, r"\(x=-1\) or \(x=3\), so the distance is \(3-(-1)=4\).")], "6"),
], check=[1, y3(1), y3(0), (lambda r: r[-1] - r[0])(roots(1, -2, -3))],
    diagram=(CHART, "quadratic_graph", {
        "roots": [-2, 4], "a": -1, "x_min": -4, "x_max": 6, "title": "y = -(x + 2)(x - 4)",
        "show_symmetry": False, "clear_labels": True,
        "alt_text": "A parabola opening downwards that crosses the x-axis at x equals minus 2 and x equals 4."}, "chart")))

h = lambda t: 20 * t - 5 * t * t  # noqa: E731
SPECS.append(spec("challenge", 5, "6.6", "The height of a thrown ball", r"A ball is thrown upwards. Its height, \(h\) m, after \(t\) seconds is \(h=20t-5t^2\).", [
    part("a", r"Find the height of the ball after 1 second, in m.", 1, "6.6", num("15", u="m"),
         [r"Substitute \(t=1\).",
          r"\(20-5\)."],
         [("B", 1, r"$$h=20(1)-5(1)^2=15$$")], "25"),
    part("b", r"The ball is at the height in (a) at two different times. Find the later time, in seconds.", 2, "6.6", num("3", u="s"),
         [r"Solve \(20t-5t^2=15\), which is \(t^2-4t+3=0\).",
          r"Factorise and take the larger root."],
         [("M", 1, r"$$t^2-4t+3=0,\quad (t-1)(t-3)=0$$"), ("A", 1, r"$$t=3$$")], "1"),
    part("c", r"Find the greatest height of the ball, in m.", 1, "6.7", num("20", u="m"),
         [r"By symmetry the greatest height is halfway between \(t=1\) and \(t=3\).",
          r"Substitute \(t=2\)."],
         [("B", 1, r"$$h=40-20=20$$")], "15"),
    part("d", r"After how many seconds does the ball land?", 1, "6.6", num("4", u="s"),
         [r"The ball lands when \(h=0\).",
          r"\(20t-5t^2=5t(4-t)\)."],
         [("B", 1, r"\(5t(4-t)=0\), and \(t\ne0\), so \(t=4\).")], "2"),
], check=[h(1), roots(1, -4, 3)[-1], h(2), roots(-5, 20, 0)[-1]]))

# --------------------------------------------------------------------- mock reserve
f = lambda x: x * x - 4 * x - 5  # noqa: E731
SPECS.append(spec("mock", 4, "6.6", "Features of a quadratic", r"Consider the graph of \(y=x^2-4x-5\).", [
    part("a", r"Find the value of \(y\) when \(x=-2\).", 1, "6.6", num("7"),
         [r"Substitute \(x=-2\).",
          r"\((-2)^2=4\) and \(-4(-2)=8\)."],
         [("B", 1, r"$$4+8-5=7$$")], "-17"),
    part("b", r"Find the \(x\)-coordinates of the points where the graph meets the \(x\)-axis. Give them in increasing order.", 2, "6.6", lst([-1, 5]),
         [r"Factorise \(x^2-4x-5\).",
          r"Two numbers that multiply to \(-5\) and add to \(-4\)."],
         [("M", 1, r"$$(x-5)(x+1)=0$$"), ("A", 1, r"$$x=-1,\ 5$$")], "[-5,1]"),
    part("c", r"Find the minimum value of \(y\).", 2, "6.7", num("-9"),
         [r"The minimum is on the line of symmetry, halfway between the roots.",
          r"Substitute \(x=2\)."],
         [("M", 1, r"The line of symmetry is \(x=\frac{-1+5}{2}=2\)."), ("A", 1, r"$$y=4-8-5=-9$$")], "-5"),
], check=[f(-2), "[-1,5]", f(2)]))

kk = [k for k in range(-20, 20) if F(3 - k, 2) == 1][0]
g = lambda x: (x - 3) * (x + kk)  # noqa: E731
SPECS.append(spec("mock", 4, "6.7", "Using the line of symmetry", r"The graph of \(y=(x-3)(x+k)\) has the line \(x=1\) as its line of symmetry.", [
    part("a", r"Find the value of \(k\).", 2, "6.7", num("1"),
         [r"The roots are \(3\) and \(-k\).",
          r"Halfway between them is \(x=1\)."],
         [("M", 1, r"$$\frac{3+(-k)}{2}=1$$"), ("A", 1, r"$$k=1$$")], "-1"),
    part("b", r"Find the minimum value of \(y\).", 2, "6.7", num("-4"),
         [r"Substitute \(x=1\) into \(y=(x-3)(x+1)\).",
          r"\((1-3)(1+1)\)."],
         [("M", 1, r"$$y=(1-3)(1+1)$$"), ("A", 1, r"$$-4$$")], "-3"),
    part("c", r"Find the \(y\)-coordinate of the point where the graph crosses the \(y\)-axis.", 1, "6.6", num("-3"),
         [r"Substitute \(x=0\).",
          r"\((0-3)(0+1)\)."],
         [("B", 1, r"$$(0-3)(0+1)=-3$$")], "3"),
], check=[kk, g(1), g(0)]))

A = lambda x: x * (40 - 2 * x)  # noqa: E731
SPECS.append(spec("mock", 4, "6.6", "Fencing a pen against a wall", r"A farmer uses 40 m of fencing to make three sides of a rectangular pen. The fourth side is a long wall. The two sides at right angles to the wall are each \(x\) m long.", [
    part("a", r"Find the area of the pen when \(x=8\), in m².", 1, "6.6", num("192", u="m²"),
         [r"The side parallel to the wall is \((40-2x)\) m.",
          r"Area is \(x(40-2x)\)."],
         [("B", 1, r"$$8(40-16)=192$$")], "256"),
    part("b", r"Find the two values of \(x\) for which the area is 150 m². Give them in increasing order.", 2, "6.6", lst([5, 15]),
         [r"Solve \(x(40-2x)=150\).",
          r"Divide by 2 to get \(x^2-20x+75=0\), then factorise."],
         [("M", 1, r"$$x^2-20x+75=0,\quad (x-5)(x-15)=0$$"), ("A", 1, r"$$x=5,\ 15$$")], "[3,25]"),
    part("c", r"Find the greatest possible area of the pen, in m².", 2, "6.7", num("200", u="m²"),
         [r"By symmetry, the greatest area is halfway between the two values in (b).",
          r"Substitute \(x=10\)."],
         [("M", 1, r"The line of symmetry is \(x=10\)."), ("A", 1, r"$$10(40-20)=200$$")], "150"),
], check=[A(8), "[5,15]", max(A(x) for x in range(0, 21))]))

q = lambda x: -x * x + 6 * x + 7  # noqa: E731
SPECS.append(spec("mock", 5, "6.7", "A downward-opening graph", r"Consider the graph of \(y=-x^2+6x+7\).", [
    part("a", r"Find the \(x\)-coordinates of the points where the graph meets the \(x\)-axis. Give them in increasing order.", 2, "6.6", lst([-1, 7]),
         [r"Solve \(-x^2+6x+7=0\), which is \(x^2-6x-7=0\).",
          r"Factorise."],
         [("M", 1, r"$$(x-7)(x+1)=0$$"), ("A", 1, r"$$x=-1,\ 7$$")], "[-7,1]"),
    part("b", r"The line of symmetry is \(x=s\). Find \(s\).", 1, "6.7", num("3"),
         [r"Halfway between the two roots.",
          r"\(\frac{-1+7}{2}\)."],
         [("B", 1, r"$$s=3$$")], "6"),
    part("c", r"Find the maximum value of \(y\).", 1, "6.7", num("16"),
         [r"Substitute your value of \(s\).",
          r"\(-9+18+7\)."],
         [("B", 1, r"$$y=-9+18+7=16$$")], "7"),
    part("d", r"Find the \(y\)-coordinate of the point where the graph crosses the \(y\)-axis.", 1, "6.6", num("7"),
         [r"Substitute \(x=0\).",
          r"Only the constant term is left."],
         [("B", 1, r"$$y=7$$")], "-7"),
    part("e", r"The point \((m,\ 7)\), with \(m\ne0\), also lies on the graph. Find \(m\).", 1, "6.7", num("6"),
         [r"\((0,\ 7)\) is on the graph. Use symmetry about your line in (b).",
          r"\(m\) is as far to the right of the line as 0 is to the left."],
         [("B", 1, r"\(0\) is 3 to the left of \(x=3\), so \(m=3+3=6\).")], "3"),
    part("f", r"Find the area of the triangle whose vertices are the two points in (a) and the maximum point, in square units.", 2, "6.7", num("64"),
         [r"The base lies on the \(x\)-axis between the two roots.",
          r"The height is the maximum value of \(y\)."],
         [("M", 1, r"Base: \(7-(-1)=8\). Height: 16."), ("A", 1, r"$$\frac{1}{2}\times8\times16=64$$")], "128"),
], check=["[-1,7]", 3, q(3), q(0), [x for x in range(1, 20) if q(x) == 7][0], F(1, 2) * 8 * q(3)]))

P = lambda x: -2 * x * x + 80 * x - 600  # noqa: E731
SPECS.append(spec("mock", 5, "6.6", "Choosing a selling price", r"A shop's weekly profit, \(P\) dollars, when it sells a toy at \(x\) dollars is \(P=-2x^2+80x-600\).", [
    part("a", r"Find the profit when the price is $15.", 1, "6.6", num("150"),
         [r"Substitute \(x=15\).",
          r"\(-2(225)=-450\)."],
         [("B", 1, r"$$-450+1200-600=150$$")], "1050"),
    part("b", r"Find the two prices at which the profit is zero. Give them in increasing order.", 2, "6.6", lst([10, 30]),
         [r"Solve \(-2x^2+80x-600=0\). Divide by \(-2\) first.",
          r"\(x^2-40x+300=0\)."],
         [("M", 1, r"$$x^2-40x+300=0,\quad (x-10)(x-30)=0$$"), ("A", 1, r"$$x=10,\ 30$$")], "[20,30]"),
    part("c", r"Find the price that gives the greatest profit, in dollars.", 1, "6.7", num("20"),
         [r"Use symmetry: halfway between the two prices in (b).",
          r"\(\frac{10+30}{2}\)."],
         [("B", 1, r"$$\frac{10+30}{2}=20$$")], "40"),
    part("d", r"Find the greatest profit, in dollars.", 1, "6.7", num("200"),
         [r"Substitute your price from (c).",
          r"\(-2(400)+1600-600\)."],
         [("B", 1, r"$$-800+1600-600=200$$")], "150"),
    part("e", r"Apart from $15, at what other price is the profit the same as in (a), in dollars?", 2, "6.7", num("25"),
         [r"The graph is symmetrical about the line through the best price.",
          r"$15 is $5 below the best price."],
         [("M", 1, r"$15 is 5 dollars below the line of symmetry at $20."), ("A", 1, r"$$20+5=25$$")], "5"),
], check=[P(15), "[10,30]", 20, P(20), [x for x in range(16, 60) if P(x) == P(15)][0]]))

r = lambda x: (x - 1) * (x - 5)  # noqa: E731
SPECS.append(spec("mock", 5, "6.7", "Shifting a parabola", r"The graph shows \(y=(x-1)(x-5)\).", [
    part("a", r"Find the \(y\)-coordinate of the point where the graph crosses the \(y\)-axis.", 1, "6.6", num("5"),
         [r"Substitute \(x=0\).",
          r"\((-1)(-5)\)."],
         [("B", 1, r"$$(0-1)(0-5)=5$$")], "-5"),
    part("b", r"The line of symmetry is \(x=s\). Find \(s\).", 1, "6.7", num("3"),
         [r"Halfway between the roots 1 and 5.",
          r"Add and halve."],
         [("B", 1, r"$$\frac{1+5}{2}=3$$")], "2"),
    part("c", r"Find the minimum value of \(y\).", 1, "6.7", num("-4"),
         [r"Substitute your value of \(s\).",
          r"\((3-1)(3-5)\)."],
         [("B", 1, r"$$(2)(-2)=-4$$")], "4"),
    part("d", r"The line \(y=5\) meets the graph at \((0,\ 5)\) and at one other point. Find its \(x\)-coordinate.", 1, "6.7", num("6"),
         [r"Use the line of symmetry.",
          r"0 is 3 to the left of \(x=3\)."],
         [("B", 1, r"$$3+3=6$$")], "5"),
    part("e", r"The graph of \(y=(x-1)(x-5)+c\) just touches the \(x\)-axis. Find \(c\).", 2, "6.7", num("4"),
         [r"Adding \(c\) moves the whole graph up by \(c\).",
          r"The lowest point must move up to the \(x\)-axis."],
         [("M", 1, r"The minimum value \(-4\) must become 0."), ("A", 1, r"$$c=4$$")], "-4"),
    part("f", r"How many integer values of \(x\) make \(y=(x-1)(x-5)\) negative?", 1, "6.7", num("3"),
         [r"The graph is below the \(x\)-axis between the roots.",
          r"Count the integers strictly between 1 and 5."],
         [("B", 1, r"\(x=2,\ 3,\ 4\), so there are 3 values.")], "5"),
], check=[r(0), 3, r(3), [x for x in range(1, 20) if r(x) == 5][0], -min(r(x) for x in range(0, 7)), sum(r(x) < 0 for x in range(-10, 20))],
    diagram=(CHART, "quadratic_graph", {
        "roots": [1, 5], "a": 1, "x_min": -1, "x_max": 7, "title": "y = (x - 1)(x - 5)",
        "show_symmetry": False, "clear_labels": True,
        "alt_text": "A parabola opening upwards that crosses the x-axis at x equals 1 and x equals 5."}, "chart")))
