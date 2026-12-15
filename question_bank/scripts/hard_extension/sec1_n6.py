"""Sec 1 N6 Functions and graphs (linear): hard extension."""
from h import *

LEVEL, TOPIC = "secondary_1", "n6"
SPECS = []

# ---------------------------------------------------------------- practice (challenge)
m = F(-2 - 7, 4 - (-2))
k = -2 + (1 - 7) / m
SPECS.append(spec("challenge", 4, "6.5", "A point on a line", "", single(
    r"A straight line passes through \(A(-2,\ 7)\) and \(B(4,\ -2)\). The point \(C(k,\ 1)\) also lies on this line. Find the value of \(k\).",
    4, "6.5", num("2"),
    [r"Find the gradient of \(AB\) first.",
     r"The gradient from \(A\) to \(C\) must be the same as the gradient of \(AB\)."],
    [("M", 1, r"$$\text{gradient of }AB=\frac{-2-7}{4-(-2)}=-\frac{3}{2}$$"),
     ("M", 1, r"$$\frac{1-7}{k-(-2)}=-\frac{3}{2}$$"),
     ("M", 1, r"$$k+2=4$$"),
     ("A", 1, r"$$k=2$$")], "-6"),
    check=[k]))

a = (F(1740, 100) - F(970, 100)) / (12 - 5)
b = F(970, 100) - 5 * a
SPECS.append(spec("challenge", 4, "6.3", "Taxi fares", "", single(
    r"A taxi fare, \(C\) dollars, for a ride of \(x\) km is given by \(C=ax+b\). A 5 km ride costs $9.70 and a 12 km ride costs $17.40. Find the fare for a 20 km ride, in dollars.",
    4, "6.3", num("26.2", accepted=["26.20"]),
    [r"The extra 7 km costs \(17.40-9.70\) dollars, which gives \(a\).",
     r"Then use the 5 km ride to find \(b\)."],
    [("M", 1, r"$$a=\frac{17.40-9.70}{12-5}=\frac{7.70}{7}=1.10$$"),
     ("M", 1, r"$$9.70=5(1.10)+b,\quad b=4.20$$"),
     ("M", 1, r"$$C=1.10(20)+4.20$$"),
     ("A", 1, r"$$26.20$$")], "22"),
    check=[a * 20 + b]))

xm = F(6 + 3, 3)
SPECS.append(spec("challenge", 5, "6.4", "Two lines and the y-axis", r"The lines \(y=2x-3\) and \(y=-x+6\) are drawn on the same axes.", [
    part("a", r"Find the \(y\)-coordinate of the point where \(y=2x-3\) crosses the \(y\)-axis.", 1, "6.4", num("-3"),
         [r"On the \(y\)-axis, \(x=0\).",
          r"Substitute \(x=0\)."],
         [("B", 1, r"$$y=2(0)-3=-3$$")], "1.5"),
    part("b", r"Find the \(x\)-coordinate of the point where the two lines meet.", 2, "6.4", num("3"),
         [r"Where the lines meet, both give the same \(y\).",
          r"Solve \(2x-3=-x+6\)."],
         [("M", 1, r"$$2x-3=-x+6$$"), ("A", 1, r"$$3x=9,\quad x=3$$")], "9"),
    part("c", r"Find the area of the triangle enclosed by the two lines and the \(y\)-axis, in square units.", 2, "6.1", num("13.5"),
         [r"One side of the triangle lies on the \(y\)-axis, between the two \(y\)-intercepts.",
          r"The height is the \(x\)-coordinate of the meeting point."],
         [("M", 1, r"The base on the \(y\)-axis runs from \(-3\) to 6, so it is 9 units. The height is 3 units."), ("A", 1, r"$$\frac{1}{2}\times9\times3=13.5$$")], "27"),
], check=[-3, xm, F(1, 2) * 9 * xm]))

A, B, Cp = (-3, -1), (3, 2), (5, -2)
mab = F(B[1] - A[1], B[0] - A[0])
c = Cp[1] - mab * Cp[0]
D = (A[0] + Cp[0] - B[0], A[1] + Cp[1] - B[1])
assert D[1] == mab * D[0] + c
SPECS.append(spec("challenge", 5, "6.5", "Gradients on a grid", r"The points \(A(-3,\ -1)\), \(B(3,\ 2)\) and \(C(5,\ -2)\) are shown on the grid.", [
    part("a", r"Find the gradient of \(AB\).", 1, "6.5", frac("1/2", r"\frac{1}{2}"),
         [r"Gradient is the vertical change divided by the horizontal change.",
          r"From \(A\) to \(B\), \(y\) rises by 3 and \(x\) increases by 6."],
         [("B", 1, r"$$\frac{2-(-1)}{3-(-3)}=\frac{3}{6}=\frac{1}{2}$$")], "2"),
    part("b", r"Find the gradient of \(BC\).", 1, "6.5", num("-2"),
         [r"From \(B\) to \(C\), \(x\) increases by 2.",
          r"\(y\) goes down, so the gradient is negative."],
         [("B", 1, r"$$\frac{-2-2}{5-3}=-2$$")], "2"),
    part("c", r"The line through \(C\) parallel to \(AB\) has equation \(y=\frac{1}{2}x+c\). Find the value of \(c\).", 2, "6.4", num("-4.5", accepted=["-9/2"]),
         [r"Parallel lines have the same gradient.",
          r"Substitute the coordinates of \(C\) into \(y=\frac{1}{2}x+c\)."],
         [("M", 1, r"$$-2=\frac{1}{2}(5)+c$$"), ("A", 1, r"$$c=-4.5$$")], "-2"),
    part("d", r"\(ABCD\) is a parallelogram, so \(D\) lies on the line in (c). Find the \(y\)-coordinate of \(D\).", 1, "6.1", num("-5"),
         [r"In a parallelogram \(ABCD\), the move from \(B\) to \(C\) is the same as the move from \(A\) to \(D\).",
          r"From \(B\) to \(C\): 2 right and 4 down."],
         [("B", 1, r"\(D=(-3+2,\ -1-4)=(-1,\ -5)\), so its \(y\)-coordinate is \(-5\).")], "1"),
], check=[mab, F(Cp[1] - B[1], Cp[0] - B[0]), c, D[1]],
    diagram=(CHART, "coordinate_points", {
        "x_min": -5, "x_max": 7, "y_min": -4, "y_max": 4, "title": "Points A, B and C",
        "alt_text": "Coordinate grid from x equals minus 5 to 7 and y equals minus 4 to 4, with points A at (minus 3, minus 1), B at (3, 2) and C at (5, minus 2).",
        "points": [{"x": -3, "y": -1, "label": "A", "dx": 14, "dy": 32},
                   {"x": 3, "y": 2, "label": "B"},
                   {"x": 5, "y": -2, "label": "C"}]}, "chart")))

# --------------------------------------------------------------------- mock reserve
kk = [k for k in range(-20, 5) if F(6 + (5 - k), 2) * 4 == 36][0]
SPECS.append(spec("mock", 4, "6.1", "A trapezium on a grid", r"The points \(A(1,\ 2)\), \(B(7,\ 2)\) and \(C(5,\ 6)\) are plotted on a coordinate grid.", [
    part("a", r"Find the length of \(AB\), in units.", 1, "6.1", num("6"),
         [r"\(A\) and \(B\) have the same \(y\)-coordinate.",
          r"Subtract the \(x\)-coordinates."],
         [("B", 1, r"$$7-1=6$$")], "5"),
    part("b", r"Find the area of triangle \(ABC\), in square units.", 2, "6.1", num("12"),
         [r"Use \(AB\) as the base.",
          r"The height is the vertical distance from \(C\) to the line \(AB\)."],
         [("M", 1, r"The height is \(6-2=4\) units."), ("A", 1, r"$$\frac{1}{2}\times6\times4=12$$")], "24"),
    part("c", r"The point \(D(k,\ 6)\), with \(k<5\), is chosen so that \(ABCD\) is a trapezium with area 36 square units. Find the value of \(k\).", 2, "6.1", num("-7"),
         [r"\(DC\) is parallel to \(AB\) and has length \(5-k\).",
          r"Use \(\frac{1}{2}(AB+DC)\times\text{height}=36\)."],
         [("M", 1, r"$$\frac{1}{2}(6+5-k)\times4=36$$"), ("A", 1, r"$$11-k=18,\quad k=-7$$")], "-3"),
], check=[6, 12, kk]))

rate = F(24 - 19, 2)
SPECS.append(spec("mock", 4, "6.3", "A burning candle", r"A candle burns at a steady rate. Its height, \(h\) cm, after \(t\) hours is given by \(h=24-at\). After 2 hours the candle is 19 cm tall.", [
    part("a", r"Find the value of \(a\).", 1, "6.3", num("2.5"),
         [r"Substitute \(t=2\) and \(h=19\).",
          r"The candle lost 5 cm in 2 hours."],
         [("B", 1, r"$$19=24-2a,\quad a=2.5$$")], "5"),
    part("b", r"Find the height of the candle after 5.5 hours, in cm.", 2, "6.3", num("10.25", u="cm"),
         [r"Substitute \(t=5.5\) into \(h=24-2.5t\).",
          r"\(2.5\times5.5=13.75\)."],
         [("M", 1, r"$$h=24-2.5(5.5)$$"), ("A", 1, r"$$24-13.75=10.25$$")], "13.75"),
    part("c", r"After how many hours has the candle burnt away completely?", 2, "6.3", num("9.6", u="h"),
         [r"The candle has burnt away when \(h=0\).",
          r"Solve \(24-2.5t=0\)."],
         [("M", 1, r"$$2.5t=24$$"), ("A", 1, r"$$t=9.6$$")], "12"),
], check=[rate, 24 - rate * F(11, 2), 24 / rate]))

mg = F(1 - 4, 6)
p = [F(n, 10) for n in range(-100, 100) if 2 * F(n, 10) == mg * F(n, 10) + 4][0]
SPECS.append(spec("mock", 4, "6.4", "A line through two points", r"A straight line passes through \((0,\ 4)\) and \((6,\ 1)\).", [
    part("a", r"Find the gradient of the line.", 1, "6.5", frac("-1/2", r"-\frac{1}{2}"),
         [r"Divide the change in \(y\) by the change in \(x\).",
          r"\(y\) falls by 3 while \(x\) rises by 6."],
         [("B", 1, r"$$\frac{1-4}{6-0}=-\frac{1}{2}$$")], "-2"),
    part("b", r"Find the \(x\)-coordinate of the point where the line crosses the \(x\)-axis.", 2, "6.4", num("8"),
         [r"The equation is \(y=-\frac{1}{2}x+4\).",
          r"On the \(x\)-axis, \(y=0\)."],
         [("M", 1, r"$$0=-\frac{1}{2}x+4$$"), ("A", 1, r"$$x=8$$")], "-8"),
    part("c", r"The point \(P(p,\ 2p)\) lies on the line. Find the value of \(p\).", 2, "6.4", num("1.6", accepted=["8/5"]),
         [r"Substitute \(x=p\) and \(y=2p\) into the equation of the line.",
          r"Collect the \(p\) terms on one side."],
         [("M", 1, r"$$2p=-\frac{1}{2}p+4$$"), ("A", 1, r"$$\frac{5}{2}p=4,\quad p=1.6$$")], "2"),
], check=[mg, -4 / mg, p]))

A_ = lambda mins: 20 + F(1, 10) * mins  # noqa: E731
B_ = lambda mins: 35 + F(4, 100) * mins  # noqa: E731
eq = [mm for mm in range(0, 1000) if A_(mm) == B_(mm)][0]
SPECS.append(spec("mock", 5, "6.3", "Comparing phone plans", r"The monthly cost, \(C\) dollars, of a phone plan for \(m\) minutes of calls is \(C=20+0.1m\) for Plan \(A\) and \(C=35+0.04m\) for Plan \(B\).", [
    part("a", r"What is the gradient of the graph of Plan \(A\)?", 1, "6.5", num("0.1"),
         [r"Compare \(C=20+0.1m\) with \(y=ax+b\).",
          r"The gradient is the cost of each extra minute."],
         [("B", 1, r"The gradient is \(0.1\), so each extra minute costs $0.10.")], "20"),
    part("b", r"Find the cost of Plan \(B\) for 500 minutes, in dollars.", 1, "6.3", num("55"),
         [r"Substitute \(m=500\).",
          r"\(0.04\times500=20\)."],
         [("B", 1, r"$$35+0.04(500)=55$$")], "70"),
    part("c", r"For how many minutes do the two plans cost the same?", 2, "6.4", num("250", u="min"),
         [r"The graphs meet where the two costs are equal.",
          r"Solve \(20+0.1m=35+0.04m\)."],
         [("M", 1, r"$$0.06m=15$$"), ("A", 1, r"$$m=250$$")], "150"),
    part("d", r"For 400 minutes, how much cheaper is Plan \(B\) than Plan \(A\), in dollars?", 2, "6.3", num("9"),
         [r"Find both costs at \(m=400\).",
          r"Subtract the cost of Plan \(B\) from the cost of Plan \(A\)."],
         [("M", 1, r"Plan \(A\): \(20+40=60\). Plan \(B\): \(35+16=51\)."), ("A", 1, r"$$60-51=9$$")], "24"),
    part("e", r"Plan \(C\) has a graph parallel to the graph of Plan \(A\), and costs $36 for 300 minutes. Find the fixed monthly charge of Plan \(C\), in dollars.", 1, "6.5", num("6"),
         [r"Parallel graphs have the same gradient, 0.1.",
          r"Write \(36=b+0.1(300)\)."],
         [("B", 1, r"$$36=b+30,\quad b=6$$")], "16"),
], check=[F(1, 10), B_(500), eq, A_(400) - B_(400), 36 - F(1, 10) * 300]))

A, B, Cq = (-2, 1), (4, 4), (6, 0)
mAB = F(B[1] - A[1], B[0] - A[0])
cAB = A[1] - mAB * A[0]
area = abs(A[0] * (B[1] - Cq[1]) + B[0] * (Cq[1] - A[1]) + Cq[0] * (A[1] - B[1])) / F(2)
SPECS.append(spec("mock", 5, "6.5", "A triangle from three points", r"The points \(A(-2,\ 1)\), \(B(4,\ 4)\) and \(C(6,\ 0)\) are plotted on a coordinate grid.", [
    part("a", r"Find the gradient of \(AB\).", 1, "6.5", frac("1/2", r"\frac{1}{2}"),
         [r"Vertical change divided by horizontal change.",
          r"From \(A\) to \(B\): up 3, right 6."],
         [("B", 1, r"$$\frac{4-1}{4-(-2)}=\frac{1}{2}$$")], "2"),
    part("b", r"Find the gradient of \(BC\).", 1, "6.5", num("-2"),
         [r"From \(B\) to \(C\), \(x\) increases by 2.",
          r"\(y\) falls by 4."],
         [("B", 1, r"$$\frac{0-4}{6-4}=-2$$")], "-0.5"),
    part("c", r"The line \(AB\) has equation \(y=mx+c\). Find the value of \(c\).", 2, "6.4", num("2"),
         [r"\(m\) is your gradient from (a).",
          r"Substitute the coordinates of \(A\) or \(B\)."],
         [("M", 1, r"$$1=\frac{1}{2}(-2)+c$$"), ("A", 1, r"$$c=2$$")], "1"),
    part("d", r"The line through \(C\) parallel to \(AB\) crosses the \(y\)-axis at \((0,\ d)\). Find \(d\).", 1, "6.4", num("-3"),
         [r"The parallel line has gradient \(\frac{1}{2}\).",
          r"Substitute \(C(6,\ 0)\) into \(y=\frac{1}{2}x+d\)."],
         [("B", 1, r"$$0=\frac{1}{2}(6)+d,\quad d=-3$$")], "3"),
    part("e", r"Find the area of triangle \(ABC\), in square units.", 3, "6.1", num("15"),
         [r"Draw the rectangle with sides parallel to the axes that just encloses the triangle.",
          r"Subtract the three right-angled triangles outside \(ABC\) from the rectangle."],
         [("M", 1, r"The rectangle runs from \(x=-2\) to \(x=6\) and from \(y=0\) to \(y=4\): area \(8\times4=32\)."),
          ("M", 1, r"Outside triangles: \(\frac{1}{2}(6)(3)=9\), \(\frac{1}{2}(2)(4)=4\) and \(\frac{1}{2}(8)(1)=4\)."),
          ("A", 1, r"$$32-9-4-4=15$$")], "17"),
], check=[mAB, F(Cq[1] - B[1], Cq[0] - B[0]), cAB, Cq[1] - mAB * Cq[0], area]))

R = lambda s: F(7, 2) * s - 10  # noqa: E731
assert [R(100), R(200), R(300)] == [340, 690, 1040]
SPECS.append(spec("mock", 5, "6.2", "Changing money", r"A money changer gives \(R\) ringgit for \(S\) Singapore dollars. Three of its exchanges, written as \((S,\ R)\), are \((100,\ 340)\), \((200,\ 690)\) and \((300,\ 1040)\). The points lie on a straight line.", [
    part("a", r"By how many ringgit does \(R\) increase for each extra 100 Singapore dollars?", 1, "6.2", num("350"),
         [r"Compare the pairs one after another.",
          r"\(690-340\)."],
         [("B", 1, r"$$690-340=350$$")], "340"),
    part("b", r"The relationship is \(R=aS-b\). Find the value of \(b\), the fee in ringgit.", 2, "6.3", num("10"),
         [r"From (a), \(a=350\div100\).",
          r"Substitute \((100,\ 340)\) into \(R=3.5S-b\)."],
         [("M", 1, r"$$a=3.5,\quad 340=3.5(100)-b$$"), ("A", 1, r"$$b=10$$")], "-10"),
    part("c", r"How many ringgit are given for 250 Singapore dollars?", 1, "6.3", num("865"),
         [r"Substitute \(S=250\) into \(R=3.5S-10\).",
          r"\(3.5\times250=875\)."],
         [("B", 1, r"$$3.5(250)-10=865$$")], "875"),
    part("d", r"How many Singapore dollars are needed to get 1740 ringgit?", 2, "6.3", num("500"),
         [r"Solve \(3.5S-10=1740\).",
          r"Add 10 first, then divide by 3.5."],
         [("M", 1, r"$$3.5S=1750$$"), ("A", 1, r"$$S=500$$")], "494.29"),
    part("e", r"A second money changer gives \(R=3.4S\) with no fee. For how many Singapore dollars do the two money changers give the same number of ringgit?", 1, "6.4", num("100"),
         [r"Solve \(3.5S-10=3.4S\).",
          r"The lines meet where the values are equal."],
         [("B", 1, r"$$0.1S=10,\quad S=100$$")], "1000"),
], check=[350, 10, R(250), F(1750) / F(7, 2), F(10) / F(1, 10)]))
