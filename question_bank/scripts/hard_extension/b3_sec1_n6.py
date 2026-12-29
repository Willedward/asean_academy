# ruff: noqa: F405
"""Sec 1 N6 Functions and graphs: third hard extension (18 December 2026).

12 difficulty-4 and 8 difficulty-5 questions benchmarked against s2-l4-518 (set up and solve
an equation from the conditions). Answers are recomputed below with exact fractions.

    python ext3.py b3_sec1_n6
"""
from h import *  # noqa: F403

LEVEL, TOPIC = "secondary_1", "n6"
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


def grad(p, q):
    return F(q[1] - p[1], q[0] - p[0])


def thirds(lo, hi, step):
    """Fractions from lo to hi in small steps, for searching exact answers."""
    v = F(lo)
    while v <= hi:
        yield v
        v += step


# ============================================================ challenge (end of lesson practice)
A, B = (-2, 7), (3, -3)
k_col = solve(lambda k: grad(A, (k, 2 * k)) == grad(A, B), thirds(-20, 20, F(1, 4)))
add("challenge", spec("challenge", 4, "6.5", "A point on a line", "", single(
    r"The points \(A(-2,\,7)\), \(B(3,\,-3)\) and \(C(k,\,2k)\) lie on the same straight line. Find \(k\). Give your answer as a fraction.",
    4, "6.5", frac("3/4", r"\frac{3}{4}"),
    [r"Find the gradient of \(AB\) first. The gradient from \(A\) to \(C\) must be the same.",
     r"The gradient of \(AB\) is \(-2\), so the line is \(y=-2x+3\). Put \(x=k\), \(y=2k\) into it."],
    [("M", 1, r"Gradient of \(AB=\frac{-3-7}{3-(-2)}=-2\)."), ("M", 1, r"The line is \(y=-2x+3\)."),
     ("M", 1, r"$$2k=-2k+3$$"), ("A", 1, r"$$k=\frac{3}{4}$$")], "3/2"),
    check=[k_col], topics=[("N6", "6.5"), EQ]))

px = solve(lambda x: 3 * x - 5 == -2 * x + 10, range(-20, 20))
py = 3 * px - 5
area_c2 = F(1, 2) * (5 - F(5, 3)) * py
add("challenge", spec("challenge", 4, "6.4", "A triangle under two lines", "", single(
    r"The lines \(y=3x-5\) and \(y=-2x+10\) meet at the point \(P\). Find the area of the triangle formed by the two lines and the \(x\)-axis. Give your answer as a fraction.",
    5, "6.4", frac("20/3", r"\frac{20}{3}"),
    [r"Find \(P\) by solving \(3x-5=-2x+10\). Its \(y\)-coordinate is the height of the triangle.",
     r"Each line meets the \(x\)-axis where \(y=0\). The base runs between those two points."],
    [("M", 1, r"$$5x=15\;\Rightarrow\;P(3,\,4)$$"), ("M", 1, r"\(y=3x-5\) meets the \(x\)-axis at \(x=\frac{5}{3}\)."),
     ("M", 1, r"\(y=-2x+10\) meets the \(x\)-axis at \(x=5\)."),
     ("M", 1, r"Base \(=5-\frac{5}{3}=\frac{10}{3}\), height \(=4\)."),
     ("A", 1, r"$$\frac{1}{2}\times\frac{10}{3}\times4=\frac{20}{3}$$")], "10"),
    check=[area_c2], topics=[("N6", "6.4"), EQ]))

a_c3 = F(-6, 4)
b_c3 = 11 - a_c3 * (-2)
x_c3 = solve(lambda x: a_c3 * x + b_c3 == -4, range(-50, 50))
add("challenge", spec("challenge", 4, "6.3", "Reading a linear function", "", single(
    r"For the linear function \(y=ax+b\), when \(x\) increases by 4, \(y\) decreases by 6. When \(x=-2\), \(y=11\). Find the value of \(x\) for which \(y=-4\).",
    4, "6.3", num("8"),
    [r"\(a\) is the change in \(y\) for each increase of 1 in \(x\).",
     r"\(a=-\frac{6}{4}\). Then use \(x=-2\), \(y=11\) to find \(b\)."],
    [("M", 1, r"$$a=\frac{-6}{4}=-1.5$$"), ("M", 1, r"$$11=-1.5(-2)+b\;\Rightarrow\;b=8$$"),
     ("M", 1, r"$$-4=-1.5x+8$$"), ("A", 1, r"$$x=8$$")], "-8"),
    check=[x_c3], topics=[("N6", "6.3"), EQ]))

# Square ABCD with A(1, 2), B(4, 6): turning AB through a right angle gives BC = (-4, 3).
Ap, Bp = (1, 2), (4, 6)
Cp = (Bp[0] - 4, Bp[1] + 3)
Dp = (Ap[0] - 4, Ap[1] + 3)
assert Dp[0] < 0 and (Cp[0] - Dp[0], Cp[1] - Dp[1]) == (Bp[0] - Ap[0], Bp[1] - Ap[1])
add("challenge", spec("challenge", 5, "6.1", "Completing a square on a grid", "", single(
    r"\(ABCD\) is a square, with its vertices labelled in order. \(A\) is the point \((1,\,2)\), \(B\) is the point \((4,\,6)\), and \(D\) has a negative \(x\)-coordinate. Find the gradient of the diagonal \(BD\). Give your answer as a fraction.",
    5, "6.1", frac("1/7", r"\frac{1}{7}"),
    [r"To go from \(A\) to \(B\) you move 3 right and 4 up. The side \(AD\) is the same length and at right angles to \(AB\).",
     r"Turn the step through a right angle: from \(A\) to \(D\) you move 4 left and 3 up."],
    [("M", 1, r"From \(A\) to \(B\): 3 right, 4 up."), ("M", 1, r"From \(A\) to \(D\): 4 left, 3 up, at right angles to \(AB\)."),
     ("M", 1, r"\(D\) is \((-3,\,5)\)."), ("M", 1, r"$$\text{gradient of }BD=\frac{5-6}{-3-4}$$"),
     ("A", 1, r"$$\frac{-1}{-7}=\frac{1}{7}$$")], "-1/7"),
    check=[grad(Bp, Dp)]))

# ============================================================ mock-only, batch A
k_rect = solve(lambda k: 8 * (k - 1) == 40, range(2, 50))
y_cross = 1 + grad((-2, 1), (6, k_rect)) * 2
add("mockA", spec("mock", 4, "6.1", "A rectangle and its diagonal", r"\(ABCD\) is a rectangle with \(A(-2,\,1)\), \(B(6,\,1)\) and \(C(6,\,k)\), where \(k>1\). The area of the rectangle is 40 square units.", [
    part("a", r"Find \(k\).", 2, "6.1", num("6"),
         [r"\(AB\) is horizontal, so its length is the difference of the \(x\)-coordinates.",
          r"\(AB=8\), so \(BC=40\div8\)."],
         [("M", 1, r"\(AB=8\), so \(BC=5\)."), ("A", 1, r"$$k=1+5=6$$")], "5"),
    part("b", r"The diagonal \(AC\) crosses the \(y\)-axis. Find the \(y\)-coordinate of the crossing point. Give your answer as a fraction.", 3, "6.1", frac("9/4", r"\frac{9}{4}"),
         [r"Find the gradient of \(AC\) from \(A(-2,\,1)\) to \(C(6,\,6)\).",
          r"From \(A\) to the \(y\)-axis, \(x\) increases by 2, so \(y\) increases by \(2\times\) the gradient."],
         [("M", 1, r"Gradient of \(AC=\frac{5}{8}\)."), ("M", 1, r"$$y=1+2\times\frac{5}{8}$$"),
          ("A", 1, r"$$y=\frac{9}{4}$$")], "5/4"),
], check=[k_rect, y_cross], topics=[("N6", "6.1"), ("G5", "5.2")]))

g2 = grad((1, 7), (3, 13))
c2 = 7 - g2
p_pairs = solve(lambda p: g2 * p + c2 == 22, range(-20, 30))
r_pairs = solve(lambda r: 2 * r == g2 * r + c2, range(-20, 20))
add("mockA", spec("mock", 4, "6.2", "Points on a straight-line graph", r"The points \((1,\,7)\), \((3,\,13)\), \((p,\,22)\) and \((8,\,q)\) all lie on the same straight-line graph.", [
    part("a", r"Find \(p\).", 3, "6.2", num("6"),
         [r"Find how much \(y\) goes up for each increase of 1 in \(x\).",
          r"\(y\) goes up by 3 for each 1 across, so the rule is \(y=3x+4\)."],
         [("M", 1, r"Gradient \(=\frac{13-7}{3-1}=3\)."), ("M", 1, r"The rule is \(y=3x+4\)."),
          ("A", 1, r"$$3p+4=22\;\Rightarrow\;p=6$$")], "7"),
    part("b", r"Find \(q\).", 1, "6.2", num("28"),
         [r"Use \(y=3x+4\).",
          r"Put \(x=8\)."],
         [("B", 1, r"$$q=3(8)+4=28$$")], "25"),
    part("c", r"The point \((r,\,2r)\) also lies on the graph. Find \(r\).", 2, "6.2", num("-4"),
         [r"Put \(x=r\) and \(y=2r\) into \(y=3x+4\).",
          r"Solve \(2r=3r+4\)."],
         [("M", 1, r"$$2r=3r+4$$"), ("A", 1, r"$$r=-4$$")], "4"),
], check=[p_pairs, g2 * 8 + c2, r_pairs], topics=[("N6", "6.2"), EQ]))

a_m3 = solve(lambda a: 4 * 2 - 3 == a * 2 + 9, range(-20, 20))
add("mockA", spec("mock", 4, "6.3", "Two functions that meet", r"The graphs of \(y=4x-3\) and \(y=ax+9\) meet at the point where \(x=2\).", [
    part("a", r"Find \(a\).", 2, "6.3", num("-2"),
         [r"At \(x=2\), both rules give the same \(y\).",
          r"\(4(2)-3=5\), so solve \(2a+9=5\)."],
         [("M", 1, r"$$2a+9=5$$"), ("A", 1, r"$$a=-2$$")], "2"),
    part("b", r"Find the area of the triangle formed by the two graphs and the \(y\)-axis.", 3, "6.3", num("12"),
         [r"The \(y\)-intercepts are \(-3\) and 9. They give the base of the triangle on the \(y\)-axis.",
          r"The height is the distance of the meeting point from the \(y\)-axis."],
         [("M", 1, r"Base \(=9-(-3)=12\)."), ("M", 1, r"Height \(=2\)."), ("A", 1, r"$$\frac{1}{2}\times12\times2=12$$")], "24"),
], check=[a_m3, F(1, 2) * 12 * 2], topics=[("N6", "6.3"), EQ]))

m_eq = solve(lambda m: F(2, 10) * m + 15 == F(35, 100) * m, range(1, 1000))
add("mockA", spec("mock", 4, "6.4", "Comparing two phone plans", r"For \(m\) minutes of calls in a month, plan \(A\) costs \(C=0.2m+15\) dollars and plan \(B\) costs \(C=0.35m\) dollars. The graphs of both are straight lines.", [
    part("a", r"Find the number of minutes at which the two graphs meet.", 3, "6.4", num("100", u="minutes"),
         [r"The graphs meet where the two costs are equal.",
          r"Solve \(0.2m+15=0.35m\)."],
         [("M", 1, r"$$0.2m+15=0.35m$$"), ("M", 1, r"$$0.15m=15$$"), ("A", 1, r"$$m=100$$")], "75"),
    part("b", r"Siti makes 160 minutes of calls in a month. How much does she save by choosing the cheaper plan, in dollars?", 2, "6.4", num("9", u="$"),
         [r"Find each cost when \(m=160\).",
          r"Plan \(A\) costs \(32+15\); plan \(B\) costs \(0.35\times160\)."],
         [("M", 1, r"Plan \(A\): $47. Plan \(B\): $56."), ("A", 1, r"$$56-47=9$$")], "47"),
], check=[m_eq, F(35, 100) * 160 - (F(2, 10) * 160 + 15)], topics=[("N6", "6.4"), EQ]))

# L through (-3, 0) and (0, 6); C on L at x = 4; M through C with gradient -1/2.
yC = 2 * 4 + 6
xM = solve(lambda x: yC + F(-1, 2) * (x - 4) == 0, range(-100, 100))
area_lm = F(1, 2) * (xM - (-3)) * yC
add("mockA", spec("mock", 5, "6.4", "Two lines and the x-axis", r"Line \(L\) passes through \(A(-3,\,0)\) and \(B(0,\,6)\). The point \(C\) on line \(L\) has \(x\)-coordinate 4.", [
    part("a", r"Write \(y\) in terms of \(x\) for line \(L\).", 2, "6.4", expr("2*x+6", "2x+6", "x"),
         [r"The gradient of \(L\) is \(\frac{6-0}{0-(-3)}\).",
          r"\(B\) gives the \(y\)-intercept."],
         [("M", 1, r"Gradient \(=2\), \(y\)-intercept \(=6\)."), ("A", 1, r"$$y=2x+6$$")], "3*x+6"),
    part("b", r"Find the \(y\)-coordinate of \(C\).", 1, "6.4", num("14"),
         [r"Put \(x=4\) into your rule.",
          r"\(2(4)+6\)."],
         [("B", 1, r"$$2(4)+6=14$$")], "10"),
    part("c", r"Line \(M\) passes through \(C\) and has gradient \(-\frac{1}{2}\). Find the \(x\)-coordinate of the point where \(M\) meets the \(x\)-axis.", 3, "6.4", num("32"),
         [r"From \(C\), \(y\) must fall by 14 to reach the \(x\)-axis.",
          r"With gradient \(-\frac{1}{2}\), \(y\) falls by 1 for every 2 units across."],
         [("M", 1, r"\(y\) falls by 14 from \(C(4,\,14)\)."), ("M", 1, r"\(x\) increases by \(14\times2=28\)."),
          ("A", 1, r"$$4+28=32$$")], "11"),
    part("d", r"Find the area of the triangle formed by lines \(L\) and \(M\) and the \(x\)-axis.", 2, "6.4", num("245"),
         [r"The base runs along the \(x\)-axis from \(A(-3,\,0)\) to \((32,\,0)\).",
          r"The height is the \(y\)-coordinate of \(C\)."],
         [("M", 1, r"Base \(=32-(-3)=35\), height \(=14\)."), ("A", 1, r"$$\frac{1}{2}\times35\times14=245$$")], "490"),
], check=["2*x+6", yC, xM, area_lm], topics=[("N6", "6.4"), EQ]))

a_p = solve(lambda a: grad((a, 2 * a), (9, 3)) == F(-1, 2), [v for v in range(-20, 20) if v != 9])
R = (0 + 9 - a_p, 0 + 3 - 2 * a_p)
add("mockA", spec("mock", 5, "6.5", "A point fixed by two gradients", r"\(O\) is the origin \((0,\,0)\) and \(Q\) is the point \((9,\,3)\). The point \(P(a,\,b)\) is such that the gradient of \(OP\) is 2 and the gradient of \(PQ\) is \(-\frac{1}{2}\).", [
    part("a", r"Find \(a\).", 4, "6.5", num("3"),
         [r"The gradient of \(OP\) is \(\frac{b}{a}=2\), so \(b=2a\).",
          r"Then the gradient of \(PQ\) is \(\frac{3-2a}{9-a}=-\frac{1}{2}\). Cross-multiply."],
         [("M", 1, r"$$b=2a$$"), ("M", 1, r"$$\frac{3-2a}{9-a}=-\frac{1}{2}$$"),
          ("M", 1, r"$$6-4a=-9+a$$"), ("A", 1, r"$$a=3$$")], "-3"),
    part("b", r"Find \(b\).", 1, "6.5", num("6"),
         [r"Use \(b=2a\).",
          r"\(a=3\)."],
         [("B", 1, r"$$b=6$$")], "3"),
    part("c", r"\(OPQR\) is a parallelogram, with its vertices in that order. Find the \(y\)-coordinate of \(R\).", 2, "6.5", num("-3"),
         [r"In a parallelogram \(OPQR\), the step from \(P\) to \(Q\) is the same as the step from \(O\) to \(R\).",
          r"From \(P(3,\,6)\) to \(Q(9,\,3)\): 6 right, 3 down."],
         [("M", 1, r"From \(O\), move 6 right and 3 down."), ("A", 1, r"\(R\) is \((6,\,-3)\), so its \(y\)-coordinate is \(-3\).")], "3"),
], check=[a_p, 2 * a_p, R[1]], topics=[("N6", "6.5"), ("N7", "7.3")]))


def costs(d):
    return {"A": 30 + F(1, 2) * d, "B": F(8, 10) * d, "C": 45 + F(3, 10) * d}


d_ab = solve(lambda d: costs(d)["A"] == costs(d)["B"], range(0, 500))
d_ac = solve(lambda d: costs(d)["A"] == costs(d)["C"], range(0, 500))
longest_b = max(d for d in range(0, 500) if costs(d)["B"] < min(costs(d)["A"], costs(d)["C"]))
add("mockA", spec("mock", 5, "6.3", "Three car hire firms", r"The cost, \(C\) dollars, of hiring a car to drive \(d\) km is \(C=30+0.5d\) for firm \(A\), \(C=0.8d\) for firm \(B\) and \(C=45+0.3d\) for firm \(C\).", [
    part("a", r"Find the distance at which firms \(A\) and \(B\) charge the same.", 2, "6.3", num("100", u="km"),
         [r"Set the two costs equal.",
          r"Solve \(30+0.5d=0.8d\)."],
         [("M", 1, r"$$0.3d=30$$"), ("A", 1, r"$$d=100$$")], "60"),
    part("b", r"Find the distance at which firms \(A\) and \(C\) charge the same.", 2, "6.3", num("75", u="km"),
         [r"Set the two costs equal.",
          r"Solve \(30+0.5d=45+0.3d\)."],
         [("M", 1, r"$$0.2d=15$$"), ("A", 1, r"$$d=75$$")], "100"),
    part("c", r"Firm \(B\) is the cheapest of the three for short distances. Find the longest whole number of km for which firm \(B\) is cheaper than both other firms.", 3, "6.3", num("89", u="km"),
         [r"\(B\) is cheaper than \(A\) when \(d<100\). Find when \(B\) is cheaper than \(C\) too.",
          r"Solve \(0.8d<45+0.3d\). Both conditions must hold."],
         [("M", 1, r"\(B\) is cheaper than \(C\) when \(0.5d<45\), that is \(d<90\)."),
          ("M", 1, r"Both hold when \(d<90\)."), ("A", 1, r"The longest whole number is 89 km.")], "99"),
    part("d", r"Find the lowest cost of hiring a car to drive 80 km, in dollars.", 1, "6.3", num("64", u="$"),
         [r"Work out all three costs for \(d=80\).",
          r"80 is less than 90, so part (c) tells you which firm is cheapest."],
         [("B", 1, r"\(A\): $70, \(B\): $64, \(C\): $69. The lowest is $64.")], "69"),
], check=[d_ab, d_ac, longest_b, min(costs(80).values())], topics=[("N6", "6.3"), EQ]))

k_trap = solve(lambda k: F(1, 2) * (10 + (7 - k)) * 6 == 48, range(-10, 7))
e_x = solve(lambda e: grad((k_trap, 6), (e, 0)) == grad((10, 0), (7, 6)), [v for v in range(-20, 30) if v != k_trap])
add("mockA", spec("mock", 5, "6.1", "A trapezium on a grid", r"\(ABCD\) is a trapezium with \(A(0,\,0)\), \(B(10,\,0)\), \(C(7,\,6)\) and \(D(k,\,6)\), where \(k<7\). Its area is 48 square units.", [
    part("a", r"Find \(k\).", 3, "6.1", num("1"),
         [r"The parallel sides are \(AB\) and \(DC\). The height is 6.",
          r"\(DC=7-k\). Use area \(=\frac{1}{2}(\text{sum of parallel sides})\times\text{height}\)."],
         [("M", 1, r"$$\frac{1}{2}(10+7-k)\times6=48$$"), ("M", 1, r"$$17-k=16$$"), ("A", 1, r"$$k=1$$")], "3"),
    part("b", r"Find the gradient of \(BD\). Give your answer as a fraction.", 1, "6.1", frac("-2/3", r"-\frac{2}{3}"),
         [r"\(B\) is \((10,\,0)\) and \(D\) is \((1,\,6)\).",
          r"Gradient \(=\frac{\text{change in }y}{\text{change in }x}\)."],
         [("B", 1, r"$$\frac{6-0}{1-10}=-\frac{2}{3}$$")], "2/3"),
    part("c", r"The point \(E\) lies on the \(x\)-axis, and \(DE\) is parallel to \(CB\). Find the \(x\)-coordinate of \(E\).", 3, "6.1", num("4"),
         [r"Parallel lines have the same gradient. Find the gradient of \(CB\).",
          r"From \(C\) to \(B\) you go 3 right and 6 down. Do the same kind of step from \(D\) down to the \(x\)-axis."],
         [("M", 1, r"Gradient of \(CB=\frac{0-6}{10-7}=-2\)."), ("M", 1, r"From \(D(1,\,6)\), falling 6 needs 3 to the right."),
          ("A", 1, r"\(E\) is \((4,\,0)\).")], "10"),
], check=[k_trap, grad((10, 0), (k_trap, 6)), e_x], topics=[("N6", "6.1"), ("G5", "5.1")]))

# ============================================================ mock-only, batch B
k_m5 = solve(lambda k: grad((2, 5), (6, k)) == F(-3, 2), range(-30, 30))
c_m5 = solve(lambda c: grad((2, 5), (c, 0)) == F(5, 4), [v for v in range(-30, 30) if v != 2])
add("mockB", spec("mock", 4, "6.5", "Gradients to find points", r"\(A\) is the point \((2,\,5)\).", [
    part("a", r"The point \(B(6,\,k)\) is such that the gradient of \(AB\) is \(-\frac{3}{2}\). Find \(k\).", 2, "6.5", num("-1"),
         [r"Write the gradient as \(\frac{k-5}{6-2}\).",
          r"Solve \(\frac{k-5}{4}=-\frac{3}{2}\)."],
         [("M", 1, r"$$k-5=-6$$"), ("A", 1, r"$$k=-1$$")], "11"),
    part("b", r"The point \(C\) lies on the \(x\)-axis, and the gradient of \(AC\) is \(\frac{5}{4}\). Find the \(x\)-coordinate of \(C\).", 3, "6.5", num("-2"),
         [r"Let \(C\) be \((c,\,0)\). The gradient is \(\frac{0-5}{c-2}\).",
          r"Solve \(\frac{-5}{c-2}=\frac{5}{4}\)."],
         [("M", 1, r"$$\frac{-5}{c-2}=\frac{5}{4}$$"), ("M", 1, r"$$c-2=-4$$"), ("A", 1, r"$$c=-2$$")], "6"),
], check=[k_m5, c_m5], topics=[("N6", "6.5"), ("N7", "7.3")]))

h_tri = solve(lambda h: F(1, 2) * 8 * (h + 2) == 36, range(0, 30))
y_e = -2 + grad((5, -2), (1, h_tri)) * (3 - 5)
add("mockB", spec("mock", 4, "6.1", "A triangle with a missing vertex", r"Triangle \(ABC\) has \(A(-3,\,-2)\), \(B(5,\,-2)\) and \(C(1,\,h)\), where \(h>0\). Its area is 36 square units.", [
    part("a", r"Find \(h\).", 3, "6.1", num("7"),
         [r"\(AB\) is horizontal, so use it as the base. The height is the vertical distance from \(C\) to \(AB\).",
          r"The height is \(h-(-2)=h+2\)."],
         [("M", 1, r"Base \(AB=8\)."), ("M", 1, r"$$\frac{1}{2}\times8\times(h+2)=36$$"), ("A", 1, r"$$h+2=9\;\Rightarrow\;h=7$$")], "9"),
    part("b", r"The point \(E\) on \(BC\) has \(x\)-coordinate 3. Find its \(y\)-coordinate.", 2, "6.1", num("2.5"),
         [r"Find the gradient of \(BC\), from \(B(5,\,-2)\) to \(C(1,\,7)\).",
          r"From \(B\) to \(E\), \(x\) decreases by 2."],
         [("M", 1, r"Gradient of \(BC=\frac{9}{-4}=-\frac{9}{4}\)."), ("A", 1, r"$$y=-2+\frac{9}{4}\times2=2.5$$")], "4.5"),
], check=[h_tri, y_e], topics=[("N6", "6.1"), EQ]))

alt = solve(lambda h: 28 - F(6, 1000) * h == 10, range(0, 10000))
hours = solve(lambda t: 28 - F(6, 1000) * (400 + 300 * t) == 13, range(0, 50))
add("mockB", spec("mock", 4, "6.3", "Temperature on a mountain", r"On a mountain, the temperature \(T\) °C at a height of \(h\) metres is given by the linear function \(T=28-0.006h\).", [
    part("a", r"At what height is the temperature 10 °C, in metres?", 2, "6.3", num("3000", u="m"),
         [r"Put \(T=10\).",
          r"Solve \(0.006h=18\)."],
         [("M", 1, r"$$0.006h=18$$"), ("A", 1, r"$$h=3000$$")], "300"),
    part("b", r"A climber starts at a height of 400 m and climbs 300 m higher every hour. After how many hours does she reach a temperature of 13 °C?", 3, "6.3", num("7", u="hours"),
         [r"After \(t\) hours her height is \(400+300t\).",
          r"Solve \(28-0.006(400+300t)=13\)."],
         [("M", 1, r"Height at 13 °C: \(0.006h=15\), so \(h=2500\)."), ("M", 1, r"$$400+300t=2500$$"), ("A", 1, r"$$t=7$$")], "8.3"),
], check=[alt, hours], topics=[("N6", "6.3"), EQ]))

k_ax = solve(lambda k: F(1, 2) * 6 * k == 27, range(1, 50))
m_ax = F(-6, k_ax)
x_meet = solve(lambda x: x == m_ax * x + 6, thirds(0, 10, F(1, 5)))
add("mockB", spec("mock", 4, "6.4", "A line that cuts off a triangle", r"A straight line passes through \((0,\,6)\) and meets the positive \(x\)-axis at \((k,\,0)\). The line and the two axes enclose a triangle of area 27 square units.", [
    part("a", r"Find \(k\).", 2, "6.4", num("9"),
         [r"The triangle has a right angle at the origin.",
          r"\(\frac{1}{2}\times6\times k=27\)."],
         [("M", 1, r"$$3k=27$$"), ("A", 1, r"$$k=9$$")], "4.5"),
    part("b", r"Write \(y\) in terms of \(x\) for the line.", 2, "6.4", expr("-2*x/3+6", r"-\frac{2}{3}x+6", "x"),
         [r"From \((0,\,6)\) to \((9,\,0)\), \(y\) falls 6 while \(x\) rises 9.",
          r"The gradient is \(-\frac{6}{9}\) and the \(y\)-intercept is 6."],
         [("M", 1, r"Gradient \(=-\frac{2}{3}\)."), ("A", 1, r"$$y=-\frac{2}{3}x+6$$")], "-3*x/2+6"),
    part("c", r"The line meets the line \(y=x\) at the point \(P\). Find the \(x\)-coordinate of \(P\). Give your answer as a fraction.", 2, "6.4", frac("18/5", r"\frac{18}{5}"),
         [r"At \(P\), \(y=x\), so put \(y=x\) into your rule.",
          r"Solve \(x=-\frac{2}{3}x+6\); multiply by 3 first."],
         [("M", 1, r"$$3x=-2x+18$$"), ("A", 1, r"$$x=\frac{18}{5}$$")], "18"),
], check=[k_ax, "-2*x/3+6", x_meet], topics=[("N6", "6.4"), EQ]))
assert all(F(-2, 3) * v + 6 == m_ax * v + 6 for v in range(5))

steps = F(360, 15)
add("mockB", spec("mock", 4, "6.5", "Steps on a staircase", r"Each step of a staircase is 18 cm high and 24 cm deep.", [
    part("a", r"Find the gradient of the staircase. Give your answer as a fraction in its simplest form.", 1, "6.5", frac("3/4", r"\frac{3}{4}"),
         [r"Gradient \(=\frac{\text{vertical change}}{\text{horizontal change}}\).",
          r"\(\frac{18}{24}\)."],
         [("B", 1, r"$$\frac{18}{24}=\frac{3}{4}$$")], "4/3"),
    part("b", r"A new staircase has steps 15 cm high. It rises 3.6 m in total and has gradient \(\frac{3}{5}\). How deep is each step, in cm?", 4, "6.5", num("25", u="cm"),
         [r"Use the gradient to find the total horizontal distance: \(3.6\div\frac{3}{5}\).",
          r"Count the steps from the total rise, then share the horizontal distance among them."],
         [("M", 1, r"Horizontal distance \(=3.6\div0.6=6\) m \(=600\) cm."), ("M", 1, r"Number of steps \(=360\div15=24\)."),
          ("M", 1, r"$$600\div24$$"), ("A", 1, r"$$25$$")], "9"),
], check=[F(18, 24), F(600) / steps]))

ali_ben = solve(lambda t: 4 * t == 18 - 6 * t, thirds(0, 5, F(1, 10)))
chen_ben = solve(lambda t: 6 * (t - 1) == 18 - 6 * t, thirds(1, 5, F(1, 10)))
chen_ali = solve(lambda t: 6 * (t - 1) == 4 * t, thirds(1, 10, F(1, 10)))
add("mockB", spec("mock", 5, "6.4", "Three walkers on one road", r"Towns \(P\) and \(Q\) are 18 km apart on a straight road. Ali leaves \(P\) at noon and walks towards \(Q\) at 4 km/h. At the same time Ben leaves \(Q\) and walks towards \(P\) at 6 km/h. One hour later, Chen leaves \(P\) and cycles towards \(Q\) at 6 km/h. Let \(t\) be the number of hours after noon and \(d\) be the distance from \(P\) in km, so Ali's graph is \(d=4t\) and Ben's is \(d=18-6t\).", [
    part("a", r"Find \(t\) when Ali and Ben meet.", 2, "6.4", num("1.8", u="hours"),
         [r"They meet when they are the same distance from \(P\).",
          r"Solve \(4t=18-6t\)."],
         [("M", 1, r"$$10t=18$$"), ("A", 1, r"$$t=1.8$$")], "3"),
    part("b", r"How far from \(P\) do Ali and Ben meet, in km?", 1, "6.4", num("7.2", u="km"),
         [r"Use Ali's graph.",
          r"\(d=4\times1.8\)."],
         [("B", 1, r"$$d=7.2$$")], "10.8"),
    part("c", r"Chen's graph is \(d=6(t-1)\). Find \(t\) when Chen meets Ben.", 2, "6.4", num("2", u="hours"),
         [r"Chen has been cycling for \(t-1\) hours.",
          r"Solve \(6(t-1)=18-6t\)."],
         [("M", 1, r"$$12t=24$$"), ("A", 1, r"$$t=2$$")], "1.5"),
    part("d", r"Chen catches up with Ali. How far from \(P\) does this happen, in km?", 3, "6.4", num("12", u="km"),
         [r"Solve \(6(t-1)=4t\) to find when.",
          r"Then use either graph to find \(d\)."],
         [("M", 1, r"$$6t-6=4t$$"), ("M", 1, r"$$t=3$$"), ("A", 1, r"$$d=4\times3=12$$")], "6"),
], check=[ali_ben, 4 * ali_ben, chen_ben, 4 * chen_ali], topics=[("N6", "6.4"), ("N4", "4.3")]))

gAB = grad((1, 1), (5, 3))
k_bc = solve(lambda k: grad((5, 3), (k, 7)) == 2 * gAB, [v for v in range(-20, 30) if v != 5])
d_y = solve(lambda d: grad((0, d), (k_bc, 7)) == gAB, thirds(-10, 10, F(1, 2)))
pts = [(1, 1), (5, 3), (k_bc, 7), (0, d_y)]
shoelace = abs(sum(F(pts[i][0]) * pts[(i + 1) % 4][1] - F(pts[(i + 1) % 4][0]) * pts[i][1] for i in range(4))) / 2
add("mockB", spec("mock", 5, "6.5", "Building a trapezium from gradients", r"\(A\) is the point \((1,\,1)\) and \(B\) is the point \((5,\,3)\).", [
    part("a", r"Find the gradient of \(AB\). Give your answer as a fraction.", 1, "6.5", frac("1/2", r"\frac{1}{2}"),
         [r"Gradient \(=\frac{\text{change in }y}{\text{change in }x}\).",
          r"\(\frac{3-1}{5-1}\)."],
         [("B", 1, r"$$\frac{2}{4}=\frac{1}{2}$$")], "2"),
    part("b", r"The point \(C(k,\,7)\) is such that the gradient of \(BC\) is twice the gradient of \(AB\). Find \(k\).", 2, "6.5", num("9"),
         [r"The gradient of \(BC\) is 1.",
          r"Solve \(\frac{7-3}{k-5}=1\)."],
         [("M", 1, r"$$\frac{4}{k-5}=1$$"), ("A", 1, r"$$k=9$$")], "7"),
    part("c", r"The point \(D\) lies on the \(y\)-axis, and \(DC\) has the same gradient as \(AB\). Find the \(y\)-coordinate of \(D\).", 2, "6.5", num("2.5"),
         [r"Let \(D\) be \((0,\,d)\). From \(D\) to \(C(9,\,7)\), \(x\) increases by 9.",
          r"\(y\) must increase by \(9\times\frac{1}{2}\)."],
         [("M", 1, r"$$7-d=\frac{9}{2}$$"), ("A", 1, r"$$d=2.5$$")], "4.5"),
    part("d", r"Find the area of the quadrilateral \(ABCD\).", 3, "6.5", num("13"),
         [r"Draw the rectangle from \(x=0\) to \(x=9\) and from \(y=1\) to \(y=7\) around \(ABCD\). Its area is 54.",
          r"Subtract the pieces of the rectangle outside \(ABCD\): a small triangle at the bottom left, the region below \(AB\) and \(BC\), and the triangle above \(DC\)."],
         [("M", 1, r"Rectangle: \(9\times6=54\)."),
          ("M", 1, r"Bottom left: \(\frac{1}{2}\times1\times1.5=0.75\). Below \(AB\) and \(BC\): \(\frac{1}{2}\times4\times2+\frac{1}{2}(2+6)\times4=4+16=20\). Above \(DC\): \(\frac{1}{2}\times9\times4.5=20.25\)."),
          ("A", 1, r"$$54-(0.75+20+20.25)=13$$")], "21"),
], check=[gAB, k_bc, d_y, shoelace], topics=[("N6", "6.5"), ("G5", "5.2")]))

# Lines y = ax + b and y = bx + a always meet where x = 1.
f_a, f_b = 5, 2
x_int_g = F(-f_a, f_b)
area_fg = F(1, 2) * abs(f_a - f_b) * 1
add("mockB", spec("mock", 5, "6.3", "Swapping the numbers in a linear function", r"The graphs of \(y=ax+b\) and \(y=bx+a\) are drawn, where \(a\) and \(b\) are different numbers.", [
    part("a", r"Find the \(x\)-coordinate of the point where the two graphs meet.", 2, "6.3", num("1"),
         [r"Set \(ax+b=bx+a\) and collect the terms in \(x\).",
          r"\(ax-bx=a-b\). Since \(a\neq b\), divide by \(a-b\)."],
         [("M", 1, r"$$(a-b)x=a-b$$"), ("A", 1, r"$$x=1$$")], "0"),
    part("b", r"The graphs meet at a point with \(y\)-coordinate 7, and \(y=ax+b\) has gradient 5. Find the \(x\)-coordinate of the point where \(y=bx+a\) meets the \(x\)-axis. Give your answer as a fraction.", 3, "6.3", frac("-5/2", r"-\frac{5}{2}"),
         [r"At \(x=1\), \(y=a+b=7\), and \(a=5\).",
          r"So the second graph is \(y=2x+5\). Put \(y=0\)."],
         [("M", 1, r"$$a+b=7,\;a=5\;\Rightarrow\;b=2$$"), ("M", 1, r"$$2x+5=0$$"), ("A", 1, r"$$x=-\frac{5}{2}$$")], "-2/5"),
    part("c", r"Find the area of the triangle formed by the two graphs and the \(y\)-axis.", 2, "6.3", num("1.5"),
         [r"The \(y\)-intercepts are 2 and 5, and the graphs meet at \(x=1\).",
          r"Base along the \(y\)-axis \(=5-2\); height \(=1\)."],
         [("M", 1, r"Base \(=3\), height \(=1\)."), ("A", 1, r"$$\frac{1}{2}\times3\times1=1.5$$")], "3"),
], check=[solve(lambda x: f_a * x + f_b == f_b * x + f_a, range(-10, 10)), x_int_g, area_fg],
    topics=[("N6", "6.3"), EQ]))
