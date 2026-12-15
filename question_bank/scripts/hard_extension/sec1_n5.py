"""Sec 1 N5 Algebraic expressions and formulae: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_1", "n5"
SPECS = []


def ex(e, latex, variables, form="expanded"):
    return alg("symbolic_equivalence", e, latex, variables=variables, config={"form": form})


# ---------------------------------------------------------------- practice (challenge)
T = lambda n: 5 * n + 2  # noqa: E731
assert [T(1), T(2), T(3)] == [7, 12, 17]
SPECS.append(spec("challenge", 4, "5.5", "Stick patterns", "", single(
    r"Figure 1 of a pattern is made with 7 sticks, Figure 2 with 12 sticks and Figure 3 with 17 sticks. The pattern continues in the same way. How many more sticks does Figure 40 use than Figure 25?",
    4, "5.5", num("75"),
    [r"Find how many sticks are added each time, then write an expression for the number of sticks in Figure \(n\).",
     r"Figure \(n\) uses \(5n+2\) sticks. Work out Figures 40 and 25."],
    [("M", 1, r"Each figure uses 5 more sticks than the one before."),
     ("M", 1, r"Figure \(n\) uses \(5n+2\) sticks."),
     ("M", 1, r"Figure 40 uses \(202\) sticks and Figure 25 uses \(127\) sticks."),
     ("A", 1, r"$$202-127=75$$")], "15"),
    check=[T(40) - T(25)]))

SPECS.append(spec("challenge", 4, "5.8", "Factorising completely", "", single(
    r"Factorise completely \(12a^2b-18ab^2+6ab\).",
    3, "5.8", ex("6*a*b*(2*a-3*b+1)", r"6ab(2a-3b+1)", ["a", "b"], "factorised_completely"),
    [r"Find the highest common factor of 12, 18 and 6, and the letters common to all three terms.",
     r"Every term contains \(a\) and \(b\). Remember the \(+1\) left when you take out the whole of the last term."],
    [("M", 1, r"The HCF of 12, 18 and 6 is 6."),
     ("M", 1, r"Each term has a factor \(ab\), so the common factor is \(6ab\)."),
     ("A", 1, r"$$6ab(2a-3b+1)$$")], "6ab(2a-3b)"),
    check=["6*a*b*(2*a-3*b+1)"]))

SPECS.append(spec("challenge", 5, "5.4", "Pens and notebooks", r"A pen costs \(x\) cents. A notebook costs 20 cents less than three times the cost of a pen.", [
    part("a", r"Write an expression, in terms of \(x\), for the cost of a notebook in cents.", 1, "5.4", ex("3*x-20", r"3x-20", ["x"]),
         [r"Start with three times the cost of a pen.",
          r"Then take away 20 cents."],
         [("B", 1, r"$$3x-20$$")], "20-3x"),
    part("b", r"Find, in its simplest form, an expression for the total cost in cents of 5 pens and 4 notebooks.", 2, "5.6", ex("17*x-80", r"17x-80", ["x"]),
         [r"Add \(5x\) to 4 lots of your answer to (a).",
          r"Expand the bracket, then collect like terms."],
         [("M", 1, r"$$5x+4(3x-20)=5x+12x-80$$"), ("A", 1, r"$$17x-80$$")], "17x-20"),
    part("c", r"A pen costs 60 cents. Find the change, in cents, from a $10 note when buying 5 pens and 4 notebooks.", 2, "5.3", num("60", u="cents"),
         [r"Substitute \(x=60\) into your expression from (b).",
          r"$10 is 1000 cents."],
         [("M", 1, r"$$17(60)-80=940$$"), ("A", 1, r"$$1000-940=60$$")], "940"),
], check=["3*x-20", "17*x-80", 1000 - (17 * 60 - 80)]))

SPECS.append(spec("challenge", 5, "5.7", "Simplifying and evaluating", r"Work with the expressions below.", [
    part("a", r"Simplify \(3(2x-5)-2(x-4)\).", 2, "5.7", ex("4*x-7", r"4x-7", ["x"]),
         [r"Expand each bracket. Take care with \(-2\times(-4)\).",
          r"Then collect the \(x\) terms and the number terms."],
         [("M", 1, r"$$6x-15-2x+8$$"), ("A", 1, r"$$4x-7$$")], "4x-23"),
    part("b", r"Write \(\dfrac{x+3}{4}-\dfrac{x-1}{6}\) as a single fraction in its simplest form.", 2, "5.7", ex("(x+11)/12", r"\frac{x+11}{12}", ["x"], "simplified_fraction"),
         [r"Use the common denominator 12.",
          r"The second numerator becomes \(-2(x-1)=-2x+2\)."],
         [("M", 1, r"$$\frac{3(x+3)-2(x-1)}{12}=\frac{3x+9-2x+2}{12}$$"), ("A", 1, r"$$\frac{x+11}{12}$$")], "(x+7)/12"),
    part("c", r"Find the value of the expression in (b) when \(x=13\).", 1, "5.3", num("2"),
         [r"Substitute into your simplified fraction.",
          r"\(13+11=24\)."],
         [("B", 1, r"$$\frac{13+11}{12}=2$$")], "1"),
], check=["4*x-7", "(x+11)/12", F(13 + 11, 12)]))

# --------------------------------------------------------------------- mock reserve
C = lambda h, n: 150 + 40 * h + F(5, 2) * n  # noqa: E731
n = [n for n in range(0, 500) if C(5, n) == 600][0]
SPECS.append(spec("mock", 4, "5.3", "Hiring a hall", r"The cost, \(C\) dollars, of hiring a hall for \(h\) hours for \(n\) guests is given by the formula \(C=150+40h+2.5n\).", [
    part("a", r"Find \(C\) when \(h=3.5\) and \(n=80\).", 2, "5.3", num("490"),
         [r"Substitute both values into the formula.",
          r"\(40\times3.5=140\) and \(2.5\times80=200\)."],
         [("M", 1, r"$$C=150+40(3.5)+2.5(80)=150+140+200$$"), ("A", 1, r"$$490$$")], "290"),
    part("b", r"A party lasts 5 hours and costs $600. How many guests are there?", 2, "5.3", num("100"),
         [r"Substitute \(h=5\) and \(C=600\).",
          r"Find what \(2.5n\) must be, then divide by 2.5."],
         [("M", 1, r"$$600=150+200+2.5n,\quad 2.5n=250$$"), ("A", 1, r"$$n=100$$")], "250"),
    part("c", r"By how many dollars does \(C\) increase when \(h\) increases by 2 and \(n\) increases by 10?", 1, "5.2", num("105"),
         [r"The fixed $150 does not change.",
          r"Find the extra \(40\times2\) and the extra \(2.5\times10\)."],
         [("B", 1, r"$$40\times2+2.5\times10=80+25=105$$")], "255"),
], check=[C(F(7, 2), 80), n, C(7, 10) - C(5, 0)]))

first = [4 * k - 1 for k in range(1, 1000) if 4 * k - 1 > 2026][0]
SPECS.append(spec("mock", 4, "5.5", "Terms of a sequence", r"The first four terms of a sequence are 3, 7, 11, 15.", [
    part("a", r"Write an expression for the \(n\)th term.", 2, "5.5", ex("4*n-1", r"4n-1", ["n"]),
         [r"The terms go up by 4 each time, so the \(n\)th term starts with \(4n\).",
          r"Compare \(4n\) with the actual terms when \(n=1\)."],
         [("M", 1, r"The common difference is 4, so the \(n\)th term is \(4n+c\)."), ("A", 1, r"When \(n=1\), \(4+c=3\), so the \(n\)th term is \(4n-1\).")], "n+4"),
    part("b", r"Find the 50th term.", 1, "5.5", num("199"),
         [r"Substitute \(n=50\).",
          r"Use your expression from (a)."],
         [("B", 1, r"$$4(50)-1=199$$")], "200"),
    part("c", r"Find the first term of the sequence that is greater than 2026.", 2, "5.5", num("2027"),
         [r"Every term is 1 less than a multiple of 4.",
          r"Find the smallest number above 2026 that is 1 less than a multiple of 4."],
         [("M", 1, r"\(4n-1>2026\) means \(4n>2027\), so the smallest whole \(n\) is 507."), ("A", 1, r"$$4(507)-1=2027$$")], "2030"),
], check=["4*n-1", 199, first]))

SPECS.append(spec("mock", 4, "5.8", "Factorise, then work it out", r"Answer each part without a calculator.", [
    part("a", r"Factorise completely \(15xy-25y\).", 2, "5.8", ex("5*y*(3*x-5)", r"5y(3x-5)", ["x", "y"], "factorised_completely"),
         [r"Find the highest common factor of the two terms.",
          r"Both terms contain 5 and \(y\)."],
         [("M", 1, r"The common factor is \(5y\)."), ("A", 1, r"$$5y(3x-5)$$")], "5(3xy-5y)"),
    part("b", r"Hence find the value of \(15\times7\times1.2-25\times1.2\).", 2, "5.8", num("96"),
         [r"This is \(15xy-25y\) with \(x=7\) and \(y=1.2\).",
          r"Substitute into your factorised form from (a)."],
         [("M", 1, r"$$5(1.2)(3\times7-5)=6\times16$$"), ("A", 1, r"$$96$$")], "126"),
    part("c", r"Expand and simplify \(2(3a-b)-3(a-2b)\).", 1, "5.7", ex("3*a+4*b", r"3a+4b", ["a", "b"]),
         [r"Expand both brackets.",
          r"\(-3\times(-2b)=+6b\)."],
         [("B", 1, r"$$6a-2b-3a+6b=3a+4b$$")], "3a-8b"),
], check=["5*y*(3*x-5)", F(15 * 7 * 12 - 25 * 12, 10), "3*a+4*b"]))

SPECS.append(spec("mock", 5, "5.4", "A rectangle and a square", r"A rectangle is \((2x+5)\) cm long and \((x-1)\) cm wide, where \(x>1\). A square has the same perimeter as the rectangle.", [
    part("a", r"Find an expression, in its simplest form, for the perimeter of the rectangle in cm.", 2, "5.4", ex("6*x+8", r"6x+8", ["x"]),
         [r"The perimeter is twice the length plus twice the width.",
          r"Expand \(2(2x+5)+2(x-1)\), then collect like terms."],
         [("M", 1, r"$$2(2x+5)+2(x-1)=4x+10+2x-2$$"), ("A", 1, r"$$6x+8$$")], "3x+4"),
    part("b", r"Find an expression for the length of one side of the square in cm.", 2, "5.7", ex("(3*x+4)/2", r"\frac{3x+4}{2}", ["x"], "any"),
         [r"A square has four equal sides.",
          r"Divide your answer to (a) by 4 and simplify."],
         [("M", 1, r"$$\frac{6x+8}{4}$$"), ("A", 1, r"$$\frac{3x+4}{2}$$")], "6*x+4"),
    part("c", r"When \(x=4\), find the area of the square in cm².", 2, "5.3", num("64", u="cm²"),
         [r"Substitute \(x=4\) into your answer to (b).",
          r"Then square the side."],
         [("M", 1, r"$$\text{side}=\frac{3(4)+4}{2}=8$$"), ("A", 1, r"$$8^2=64$$")], "32"),
    part("d", r"When \(x=4\), how many cm² larger is the area of the square than the area of the rectangle?", 1, "5.3", num("25", u="cm²"),
         [r"Find the length and width of the rectangle when \(x=4\).",
          r"Subtract its area from your answer to (c)."],
         [("B", 1, r"The rectangle is 13 cm by 3 cm, with area 39 cm². \(64-39=25\).")], "39"),
], check=["6*x+8", "(3*x+4)/2", F(3 * 4 + 4, 2) ** 2, F(16, 2) ** 2 - 13 * 3]))

grey = lambda n: 3 * (n + 2) - n  # noqa: E731
nn = [n for n in range(1, 200) if grey(n) == 106][0]
SPECS.append(spec("mock", 5, "5.5", "White tiles with a grey border", r"Pattern \(n\) is a rectangle of tiles, 3 tiles high and \((n+2)\) tiles long. The middle row has \(n\) white tiles in a line, and every other tile is grey.", [
    part("a", r"How many grey tiles are there in Pattern 1?", 1, "5.5", num("8"),
         [r"Pattern 1 is 3 tiles by 3 tiles.",
          r"Only the centre tile is white."],
         [("B", 1, r"$$3\times3-1=8$$")], "9"),
    part("b", r"Write an expression for the number of grey tiles in Pattern \(n\).", 2, "5.5", ex("2*n+6", r"2n+6", ["n"]),
         [r"Find the total number of tiles, then subtract the white ones.",
          r"The total is \(3(n+2)\)."],
         [("M", 1, r"$$3(n+2)-n=3n+6-n$$"), ("A", 1, r"$$2n+6$$")], "3n+6"),
    part("c", r"Write an expression for the total number of tiles in Pattern \(n\).", 1, "5.5", ex("3*n+6", r"3n+6", ["n"]),
         [r"The rectangle is 3 tiles high and \(n+2\) tiles long.",
          r"Expand \(3(n+2)\)."],
         [("B", 1, r"$$3(n+2)=3n+6$$")], "2n+6"),
    part("d", r"One pattern has 106 grey tiles. How many white tiles does it have?", 2, "5.5", num("50"),
         [r"Use your expression from (b).",
          r"Find \(n\) when \(2n+6=106\). The pattern has \(n\) white tiles."],
         [("M", 1, r"$$2n=100$$"), ("A", 1, r"\(n=50\), so there are 50 white tiles.")], "53"),
    part("e", r"How many tiles altogether are there in that pattern?", 1, "5.5", num("156"),
         [r"Add the white tiles and the grey tiles.",
          r"Or use your expression from (c)."],
         [("B", 1, r"$$3(50)+6=156$$")], "106"),
], check=[grey(1), "2*n+6", "3*n+6", nn, 3 * nn + 6]))

fx = lambda x: F(x, 3) + F(x - 2, 4) - F(x + 1, 6)  # noqa: E731
assert all(fx(x) == F(5 * x - 8, 12) for x in range(-5, 6))
SPECS.append(spec("mock", 5, "5.7", "Simplifying with brackets and fractions", r"Work with the expressions below.", [
    part("a", r"Simplify \(4(3x-2y)-(5x-7y)\).", 2, "5.7", ex("7*x-y", r"7x-y", ["x", "y"]),
         [r"The minus sign in front of the second bracket changes both signs inside it.",
          r"\(-(5x-7y)=-5x+7y\)."],
         [("M", 1, r"$$12x-8y-5x+7y$$"), ("A", 1, r"$$7x-y$$")], "7x-15y"),
    part("b", r"Write \(\dfrac{x}{3}+\dfrac{x-2}{4}-\dfrac{x+1}{6}\) as a single fraction in its simplest form.", 3, "5.7", ex("(5*x-8)/12", r"\frac{5x-8}{12}", ["x"], "simplified_fraction"),
         [r"Use the common denominator 12.",
          r"The numerators become \(4x\), \(3(x-2)\) and \(-2(x+1)\)."],
         [("M", 1, r"$$\frac{4x+3(x-2)-2(x+1)}{12}$$"), ("M", 1, r"$$=\frac{4x+3x-6-2x-2}{12}$$"), ("A", 1, r"$$\frac{5x-8}{12}$$")], "(5*x-4)/12"),
    part("c", r"Find the value of the expression in (b) when \(x=4\).", 1, "5.3", num("1"),
         [r"Substitute into your single fraction.",
          r"\(5(4)-8=12\)."],
         [("B", 1, r"$$\frac{5(4)-8}{12}=\frac{12}{12}=1$$")], "2"),
    part("d", r"Find the value of the expression in (a) when \(x=-2\) and \(y=-5\).", 1, "5.3", num("-9"),
         [r"Substitute into \(7x-y\).",
          r"Subtracting \(-5\) is the same as adding 5."],
         [("B", 1, r"$$7(-2)-(-5)=-14+5=-9$$")], "-19"),
], check=["7*x-y", "(5*x-8)/12", fx(4), 7 * -2 + 5]))
