"""Sec 2 N5 Algebraic expressions and formulae: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_2", "n5"
SPECS = []


def ex(e, latex, variables, form="expanded", constraints=()):
    return alg("symbolic_equivalence", e, latex, variables=variables, config={"form": form},
               constraints=constraints)


# ---------------------------------------------------------------- practice (challenge)
s, p = 9, 14
SPECS.append(spec("challenge", 4, "5.12", "Using identities", "", single(
    r"Given that \(x+y=9\) and \(xy=14\), find the value of \((x-y)^2\).",
    4, "5.12", num("25"),
    [r"Use \((x+y)^2=x^2+2xy+y^2\) to find \(x^2+y^2\).",
     r"Then use \((x-y)^2=x^2-2xy+y^2\)."],
    [("M", 1, r"$$81=x^2+y^2+2(14)$$"),
     ("M", 1, r"$$x^2+y^2=53$$"),
     ("M", 1, r"$$(x-y)^2=53-2(14)$$"),
     ("A", 1, r"$$25$$")], "53"),
    check=[s * s - 4 * p]))

SPECS.append(spec("challenge", 4, "5.10", "Making x the subject", "", single(
    r"Make \(x\) the subject of the formula \(y=\dfrac{3x+2}{x-4}\).",
    4, "5.10", ex("(4*y+2)/(y-3)", r"\frac{4y+2}{y-3}", ["y"], "any", ["y-3 != 0"]),
    [r"Multiply both sides by \(x-4\) first.",
     r"Collect the terms with \(x\) on one side, then factorise out \(x\)."],
    [("M", 1, r"$$y(x-4)=3x+2$$"),
     ("M", 1, r"$$xy-3x=4y+2$$"),
     ("M", 1, r"$$x(y-3)=4y+2$$"),
     ("A", 1, r"$$x=\frac{4y+2}{y-3}$$")], "(4*y-2)/(y-3)"),
    check=["(4*y+2)/(y-3)"]))

xs = [x for x in range(1, 50) if 2 * ((x + 3) + (x + 4)) == 38][0]
SPECS.append(spec("challenge", 5, "5.14", "A rectangle from a quadratic", r"A rectangle has an area of \((x^2+7x+12)\) cm², where \(x>0\). Its length is \((x+4)\) cm.", [
    part("a", r"Factorise \(x^2+7x+12\).", 1, "5.14", ex("(x+3)*(x+4)", r"(x+3)(x+4)", ["x"], "factorised"),
         [r"Find two numbers that multiply to 12 and add to 7.",
          r"Try 3 and 4."],
         [("B", 1, r"$$(x+3)(x+4)$$")], "(x+2)(x+6)"),
    part("b", r"Find an expression for the perimeter of the rectangle, in cm.", 2, "5.14", ex("4*x+14", r"4x+14", ["x"]),
         [r"The width is the other factor from (a).",
          r"Perimeter is twice the sum of the length and the width."],
         [("M", 1, r"Width: \((x+3)\) cm."), ("A", 1, r"$$2(x+4+x+3)=4x+14$$")], "2x+7"),
    part("c", r"The perimeter is 38 cm. Find the area of the rectangle, in cm².", 2, "5.11", num("90", u="cm²"),
         [r"Solve \(4x+14=38\).",
          r"Then substitute into \((x+3)(x+4)\)."],
         [("M", 1, r"$$4x=24,\quad x=6$$"), ("A", 1, r"$$(6+3)(6+4)=90$$")], "42"),
], check=["(x+3)*(x+4)", "4*x+14", (xs + 3) * (xs + 4)]))

f = lambda x: F(x + 5, (x - 3) * (x + 1))  # noqa: E731
assert all(F(2, x - 3) - F(1, x + 1) == f(x) for x in (5, 6, 7, -2))
SPECS.append(spec("challenge", 5, "5.16", "Subtracting algebraic fractions", r"Work with the expression \(\dfrac{2}{x-3}-\dfrac{1}{x+1}\), where \(x\ne3\) and \(x\ne-1\).", [
    part("a", r"Write it as a single fraction in its simplest form.", 3, "5.16", ex("(x+5)/((x-3)*(x+1))", r"\frac{x+5}{(x-3)(x+1)}", ["x"], "simplified_fraction", ["x-3 != 0", "x+1 != 0"]),
         [r"Use the common denominator \((x-3)(x+1)\).",
          r"The numerator is \(2(x+1)-(x-3)\). Take care with the minus sign."],
         [("M", 1, r"$$\frac{2(x+1)-(x-3)}{(x-3)(x+1)}$$"), ("M", 1, r"$$=\frac{2x+2-x+3}{(x-3)(x+1)}$$"), ("A", 1, r"$$\frac{x+5}{(x-3)(x+1)}$$")], "(x-1)/((x-3)*(x+1))"),
    part("b", r"Find its value when \(x=5\). Give your answer as a fraction in its simplest form.", 1, "5.16", frac("5/6", r"\frac{5}{6}"),
         [r"Substitute into your answer to (a).",
          r"\((5-3)(5+1)=12\)."],
         [("B", 1, r"$$\frac{10}{12}=\frac{5}{6}$$")], "10/12"),
    part("c", r"Simplify \(\dfrac{x+5}{(x-3)(x+1)}\div\dfrac{x+5}{x^2-9}\), where also \(x\ne-3\) and \(x\ne-5\).", 2, "5.15", ex("(x+3)/(x+1)", r"\frac{x+3}{x+1}", ["x"], "simplified_fraction", ["x+1 != 0"]),
         [r"Dividing by a fraction is multiplying by its reciprocal.",
          r"Factorise \(x^2-9\) as \((x-3)(x+3)\), then cancel."],
         [("M", 1, r"$$\frac{x+5}{(x-3)(x+1)}\times\frac{(x-3)(x+3)}{x+5}$$"), ("A", 1, r"$$\frac{x+3}{x+1}$$")], "(x-3)/(x+1)"),
], check=["(x+5)/((x-3)*(x+1))", f(5), "(x+3)/(x+1)"]))

# --------------------------------------------------------------------- mock reserve
g = lambda x: (x + 4) ** 2 - (x - 2) * (x + 2)  # noqa: E731
assert all(g(x) == 8 * x + 20 for x in range(-5, 5))
SPECS.append(spec("mock", 4, "5.9", "Expanding to calculate", r"Expand and simplify where asked.", [
    part("a", r"Expand \((2x-3)(x+5)\).", 2, "5.9", ex("2*x^2+7*x-15", r"2x^2+7x-15", ["x"]),
         [r"Multiply each term in the first bracket by each term in the second.",
          r"Collect the two \(x\) terms."],
         [("M", 1, r"$$2x^2+10x-3x-15$$"), ("A", 1, r"$$2x^2+7x-15$$")], "2x^2-15"),
    part("b", r"Expand and simplify \((x+4)^2-(x-2)(x+2)\).", 2, "5.12", ex("8*x+20", r"8x+20", ["x"]),
         [r"\((x+4)^2=x^2+8x+16\) and \((x-2)(x+2)=x^2-4\).",
          r"Subtract the second from the first."],
         [("M", 1, r"$$x^2+8x+16-(x^2-4)$$"), ("A", 1, r"$$8x+20$$")], "8x+12"),
    part("c", r"Hence, without a calculator, find the value of \(104^2-98\times102\).", 2, "5.12", num("820"),
         [r"Choose \(x\) so that \(x+4=104\).",
          r"Then \(x-2=98\) and \(x+2=102\)."],
         [("M", 1, r"With \(x=100\), the expression is \(8(100)+20\)."), ("A", 1, r"$$820$$")], "816"),
], check=["2*x^2+7*x-15", "8*x+20", 104**2 - 98 * 102]))

SPECS.append(spec("mock", 4, "5.13", "Factorising by grouping", r"Factorise, then use your factors.", [
    part("a", r"Factorise \(6ax-9ay+4bx-6by\).", 2, "5.13", ex("(3*a+2*b)*(2*x-3*y)", r"(3a+2b)(2x-3y)", ["a", "b", "x", "y"], "factorised"),
         [r"Group the first two terms and the last two terms.",
          r"\(3a(2x-3y)+2b(2x-3y)\)."],
         [("M", 1, r"$$3a(2x-3y)+2b(2x-3y)$$"), ("A", 1, r"$$(3a+2b)(2x-3y)$$")], "(3a+2b)(2x+3y)"),
    part("b", r"Hence find the value of \(6ax-9ay+4bx-6by\) when \(a=2\), \(b=1.5\), \(x=5\) and \(y=3\).", 2, "5.13", num("9"),
         [r"Substitute into the factorised form.",
          r"Work out \(3a+2b\) and \(2x-3y\) separately, then multiply."],
         [("M", 1, r"$$(3(2)+2(1.5))(2(5)-3(3))=9\times1$$"), ("A", 1, r"$$9$$")], "27"),
    part("c", r"Factorise completely \(12p^2q-18pq^2\).", 1, "5.13", ex("6*p*q*(2*p-3*q)", r"6pq(2p-3q)", ["p", "q"], "factorised_completely"),
         [r"Find the HCF of 12 and 18.",
          r"Both terms contain \(p\) and \(q\)."],
         [("B", 1, r"$$6pq(2p-3q)$$")], "6(2p^2q-3pq^2)"),
], check=["(3*a+2*b)*(2*x-3*y)", 6 * 2 * 5 - 9 * 2 * 3 + 4 * F(3, 2) * 5 - 6 * F(3, 2) * 3, "6*p*q*(2*p-3*q)"]))

S = lambda n, a, d: F(n, 2) * (2 * a + (n - 1) * d)  # noqa: E731
d1 = [d for d in range(-20, 20) if S(10, 2, d) == 155][0]
a1 = [a for a in range(-50, 50) if S(11, a, -2) == 0][0]
SPECS.append(spec("mock", 4, "5.11", "A formula for a sum", r"The formula \(S=\dfrac{n}{2}\big(2a+(n-1)d\big)\) gives the sum of \(n\) numbers in a pattern that starts at \(a\) and goes up by \(d\) each time.", [
    part("a", r"Find \(S\) when \(n=20\), \(a=3\) and \(d=4\).", 2, "5.11", num("820"),
         [r"Work out the bracket first.",
          r"\(2(3)+19(4)=82\)."],
         [("M", 1, r"$$S=10\big(6+19\times4\big)=10\times82$$"), ("A", 1, r"$$820$$")], "800"),
    part("b", r"Find \(d\) when \(S=155\), \(n=10\) and \(a=2\).", 2, "5.11", num("3"),
         [r"Substitute and simplify: \(155=5(4+9d)\).",
          r"Divide by 5 first."],
         [("M", 1, r"$$31=4+9d$$"), ("A", 1, r"$$d=3$$")], "17"),
    part("c", r"Find \(a\) when \(S=0\), \(n=11\) and \(d=-2\).", 1, "5.11", num("10"),
         [r"\(S=0\), so the bracket must be 0.",
          r"Solve \(2a+10(-2)=0\)."],
         [("B", 1, r"$$2a-20=0,\quad a=10$$")], "-10"),
], check=[S(20, 3, 4), d1, a1]))

xq = F(28 - 15, 10 - 7)
SPECS.append(spec("mock", 5, "5.14", "Factorise, then simplify", r"Work with the expressions \(2x^2-5x-12\) and \(x^2-16\).", [
    part("a", r"Factorise \(2x^2-5x-12\).", 2, "5.14", ex("(2*x+3)*(x-4)", r"(2x+3)(x-4)", ["x"], "factorised"),
         [r"Look for \((2x+p)(x+q)\) with \(pq=-12\).",
          r"The middle term is \(2q+p=-5\)."],
         [("M", 1, r"\(p=3\) and \(q=-4\) give \(2(-4)+3=-5\)."), ("A", 1, r"$$(2x+3)(x-4)$$")], "(2x-3)(x+4)"),
    part("b", r"Factorise \(x^2-16\).", 1, "5.14", ex("(x+4)*(x-4)", r"(x+4)(x-4)", ["x"], "factorised"),
         [r"This is a difference of two squares.",
          r"\(16=4^2\)."],
         [("B", 1, r"$$(x+4)(x-4)$$")], "(x-4)^2"),
    part("c", r"Simplify \(\dfrac{2x^2-5x-12}{x^2-16}\), where \(x\ne\pm4\).", 2, "5.15", ex("(2*x+3)/(x+4)", r"\frac{2x+3}{x+4}", ["x"], "simplified_fraction", ["x+4 != 0"]),
         [r"Use your factors from (a) and (b).",
          r"Cancel the common factor."],
         [("M", 1, r"$$\frac{(2x+3)(x-4)}{(x+4)(x-4)}$$"), ("A", 1, r"$$\frac{2x+3}{x+4}$$")], "(2x+3)/(x-4)"),
    part("d", r"Find the value of the expression when \(x=6\). Give your answer as a fraction in its simplest form.", 1, "5.11", frac("3/2", r"\frac{3}{2}"),
         [r"Substitute into your simplified fraction.",
          r"\(\frac{15}{10}\)."],
         [("B", 1, r"$$\frac{2(6)+3}{6+4}=\frac{15}{10}=\frac{3}{2}$$")], "15/2"),
    part("e", r"Find the value of \(x\) for which the expression equals \(\frac{7}{5}\). Give your answer as a fraction.", 2, "5.11", frac("13/3", r"\frac{13}{3}"),
         [r"Solve \(\frac{2x+3}{x+4}=\frac{7}{5}\).",
          r"Cross-multiply: \(5(2x+3)=7(x+4)\)."],
         [("M", 1, r"$$10x+15=7x+28$$"), ("A", 1, r"$$x=\frac{13}{3}$$")], "13"),
], check=["(2*x+3)*(x-4)", "(x+4)*(x-4)", "(2*x+3)/(x+4)", F(15, 10), xq]))

v = lambda u, f: F(u * f, u - f)  # noqa: E731
assert F(1, 12) == F(1, 30) + F(1, v(30, 12))
SPECS.append(spec("mock", 5, "5.10", "The lens formula", r"For a lens, \(\dfrac{1}{f}=\dfrac{1}{u}+\dfrac{1}{v}\), where \(u\), \(v\) and \(f\) are positive and \(u\ne f\).", [
    part("a", r"Make \(v\) the subject of the formula.", 3, "5.10", ex("u*f/(u-f)", r"\frac{uf}{u-f}", ["u", "f"], "any", ["u-f != 0"]),
         [r"First write \(\frac{1}{v}=\frac{1}{f}-\frac{1}{u}\).",
          r"Combine the right-hand side into one fraction, then take the reciprocal."],
         [("M", 1, r"$$\frac{1}{v}=\frac{1}{f}-\frac{1}{u}$$"), ("M", 1, r"$$\frac{1}{v}=\frac{u-f}{uf}$$"), ("A", 1, r"$$v=\frac{uf}{u-f}$$")], "u*f/(f-u)"),
    part("b", r"Find \(v\) when \(u=30\) and \(f=12\).", 1, "5.11", num("20"),
         [r"Substitute into your formula from (a).",
          r"\(30\times12=360\) and \(30-12=18\)."],
         [("B", 1, r"$$v=\frac{360}{18}=20$$")], "18"),
    part("c", r"Given that \(f=12\) and \(v=3f\), find \(u\).", 2, "5.11", num("18"),
         [r"Substitute \(v=36\) and \(f=12\) into the original formula.",
          r"\(\frac{1}{u}=\frac{1}{12}-\frac{1}{36}\)."],
         [("M", 1, r"$$\frac{1}{u}=\frac{3}{36}-\frac{1}{36}=\frac{2}{36}$$"), ("A", 1, r"$$u=18$$")], "24"),
    part("d", r"Find \(v\) when \(f=15\) and \(u=2f\).", 1, "5.11", num("30"),
         [r"Find \(u\) from \(u=2f\) first.",
          r"Substitute \(u\) and \(f\) into your formula from (a)."],
         [("B", 1, r"$$v=\frac{30\times15}{30-15}=30$$")], "15"),
], check=["u*f/(u-f)", v(30, 12), 1 / (F(1, 12) - F(1, 36)), v(30, 15)]))

h = lambda x: F(x * x - 9, 2 * x + 4) * F(x + 2, x * x + 3 * x)  # noqa: E731
assert all(h(x) == F(x - 3, 2 * x) for x in (1, 2, 5, 7))
xs = [x for x in range(1, 50) if F(x - 3, 2 * x) == F(1, 4)][0]
SPECS.append(spec("mock", 5, "5.15", "Multiplying and adding algebraic fractions", r"In this question \(x\) is not \(0\), \(2\), \(-2\) or \(-3\).", [
    part("a", r"Simplify \(\dfrac{x^2-9}{2x+4}\times\dfrac{x+2}{x^2+3x}\).", 3, "5.15", ex("(x-3)/(2*x)", r"\frac{x-3}{2x}", ["x"], "simplified_fraction", ["x != 0"]),
         [r"Factorise every numerator and denominator first.",
          r"\(x^2-9=(x-3)(x+3)\), \(2x+4=2(x+2)\) and \(x^2+3x=x(x+3)\)."],
         [("M", 1, r"$$\frac{(x-3)(x+3)}{2(x+2)}\times\frac{x+2}{x(x+3)}$$"), ("M", 1, r"Cancel \((x+3)\) and \((x+2)\)."), ("A", 1, r"$$\frac{x-3}{2x}$$")], "(x+3)/(2*x)"),
    part("b", r"Write \(\dfrac{3}{x+2}+\dfrac{2}{x-2}\) as a single fraction in its simplest form.", 2, "5.16", ex("(5*x-2)/((x+2)*(x-2))", r"\frac{5x-2}{(x+2)(x-2)}", ["x"], "simplified_fraction", ["x+2 != 0", "x-2 != 0"]),
         [r"Use the common denominator \((x+2)(x-2)\).",
          r"The numerator is \(3(x-2)+2(x+2)\)."],
         [("M", 1, r"$$\frac{3(x-2)+2(x+2)}{(x+2)(x-2)}$$"), ("A", 1, r"$$\frac{5x-2}{(x+2)(x-2)}$$")], "(5*x+2)/((x+2)*(x-2))"),
    part("c", r"Find the value of your answer to (b) when \(x=4\). Give it as a fraction in its simplest form.", 1, "5.16", frac("3/2", r"\frac{3}{2}"),
         [r"Substitute \(x=4\).",
          r"\((4+2)(4-2)=12\)."],
         [("B", 1, r"$$\frac{18}{12}=\frac{3}{2}$$")], "18/12"),
    part("d", r"Find the value of \(x\) for which your answer to (a) equals \(\frac{1}{4}\).", 2, "5.11", num("6"),
         [r"Solve \(\frac{x-3}{2x}=\frac{1}{4}\).",
          r"Cross-multiply: \(4(x-3)=2x\)."],
         [("M", 1, r"$$4x-12=2x$$"), ("A", 1, r"$$x=6$$")], "3"),
], check=["(x-3)/(2*x)", "(5*x-2)/((x+2)*(x-2))", F(3, 6) + F(2, 2), xs]))
