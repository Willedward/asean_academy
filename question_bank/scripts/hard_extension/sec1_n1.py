"""Sec 1 N1 Numbers and their operations: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_1", "n1"
SPECS = []

# ---------------------------------------------------------------- practice (challenge)
lcm = math.lcm(12, 18, 30)
SPECS.append(spec("challenge", 4, "1.2", "Three bus services", "", single(
    r"Buses on three routes leave the same interchange every 12 minutes, every 18 minutes and every 30 minutes. Buses on all three routes leave together at 7:00 a.m. How many times do buses on all three routes leave together from 7:00 a.m. to 7:00 p.m., counting both of these times?",
    4, "1.2", num("5"),
    [r"Buses leave together again after a whole number of each waiting time. Find the lowest common multiple of 12, 18 and 30.",
     r"Use prime factorisation: \(12=2^2\times3\), \(18=2\times3^2\) and \(30=2\times3\times5\)."],
    [("M", 1, r"$$\text{LCM}=2^2\times3^2\times5=180$$"),
     ("M", 1, r"So they leave together every 180 minutes, which is every 3 hours."),
     ("M", 1, r"From 7:00 a.m. to 7:00 p.m. is 12 hours, which is \(12\div3=4\) gaps."),
     ("A", 1, r"Counting both ends, they leave together \(4+1=5\) times.")], "4"),
    check=[12 * 60 // lcm + 1]))

val = (F(-9, 4) + F(3, 4)) / F(-1, 2) ** 3 / -3
SPECS.append(spec("challenge", 4, "1.3", "Working with negative fractions", "", single(
    r"Without using a calculator, evaluate \(\left(-2\tfrac{1}{4}+0.75\right)\div\left(-\tfrac{1}{2}\right)^3\div(-3)\).",
    4, "1.3", num("-4"),
    [r"Work out the bracket first, then the cube, then divide from left to right. Write \(-2\tfrac{1}{4}\) as \(-\tfrac{9}{4}\).",
     r"\(0.75=\frac{3}{4}\), and the cube of a negative number is negative."],
    [("M", 1, r"$$-\tfrac{9}{4}+\tfrac{3}{4}=-\tfrac{3}{2}$$"),
     ("M", 1, r"$$\left(-\tfrac{1}{2}\right)^3=-\tfrac{1}{8}$$"),
     ("M", 1, r"$$-\tfrac{3}{2}\div\left(-\tfrac{1}{8}\right)=\tfrac{3}{2}\times8=12$$"),
     ("A", 1, r"$$12\div(-3)=-4$$")], "4"),
    check=[val]))

A, B = 2**4 * 3 * 7**2, 2**2 * 3**3 * 7
SPECS.append(spec("challenge", 5, "1.2", "Using prime factors", r"\(A=2^4\times3\times7^2\) and \(B=2^2\times3^3\times7\).", [
    part("a", r"Find the highest common factor of \(A\) and \(B\).", 2, "1.2", num("84"),
         [r"Take each prime that appears in both numbers.",
          r"Use the lower power of each common prime."],
         [("M", 1, r"$$\text{HCF}=2^2\times3\times7$$"), ("A", 1, r"$$84$$")], "21168"),
    part("b", r"Find the lowest common multiple of \(A\) and \(B\). Give your answer as a product of prime factors in index notation.", 2, "1.2", pf(math.lcm(A, B), r"2^4 \times 3^3 \times 7^2"),
         [r"Take every prime that appears in either number.",
          r"Use the higher power of each prime."],
         [("M", 1, r"The higher powers are \(2^4\), \(3^3\) and \(7^2\)."), ("A", 1, r"$$2^4\times3^3\times7^2$$")], "2^2*3*7"),
    part("c", r"Find the smallest positive integer \(k\) such that \(Ak\) is a perfect square.", 1, "1.2", num("3"),
         [r"In a perfect square every prime has an even index.",
          r"Look for the prime in \(A\) whose index is odd."],
         [("B", 1, r"\(2^4\) and \(7^2\) already have even indices, so \(k=3\) and \(3A=2^4\times3^2\times7^2\).")], "21"),
    part("d", r"Find the smallest positive integer \(m\) such that \(Bm\) is a perfect cube.", 1, "1.2", num("98"),
         [r"In a perfect cube every prime has an index that is a multiple of 3.",
          r"Raise \(2^2\) to \(2^3\) and \(7\) to \(7^3\)."],
         [("B", 1, r"\(m=2\times7^2=98\), giving \(Bm=2^3\times3^3\times7^3\).")], "14"),
], check=[math.gcd(A, B), "2^4*3^3*7^2", 3, 98]))
assert math.isqrt(A * 3) ** 2 == A * 3 and round((B * 98) ** (1 / 3)) ** 3 == B * 98

SPECS.append(spec("challenge", 5, "1.7", "Estimating and rounding", r"Answer these without a calculator.", [
    part("a", r"Round \(0.049827\) to 3 significant figures.", 1, "1.7", num("0.0498"),
         [r"The first significant figure is the first non-zero digit.",
          r"Count three significant figures from the 4, then look at the next digit."],
         [("B", 1, r"The significant figures start at 4: \(0.0498|27\), so the answer is \(0.0498\).")], "0.050"),
    part("b", r"By rounding each number to 1 significant figure, estimate the value of \(\dfrac{3.98\times61.2}{0.0198}\).", 3, "1.7", num("12000"),
         [r"Round 3.98, 61.2 and 0.0198 to 1 significant figure each.",
          r"Dividing by 0.02 is the same as multiplying by 50."],
         [("M", 1, r"$$\frac{4\times60}{0.02}$$"), ("M", 1, r"$$=\frac{240}{0.02}$$"), ("A", 1, r"$$12\,000$$")], "1200"),
    part("c", r"A length is 6.4 m, correct to 2 significant figures. Find the smallest length it could have been, in m.", 1, "1.7", num("6.35", u="m"),
         [r"Lengths that round to 6.4 m lie within half of 0.1 m of 6.4 m.",
          r"Subtract 0.05 m from 6.4 m."],
         [("B", 1, r"$$6.4-0.05=6.35$$")], "6.3"),
], check=[F(498, 10000), F(4 * 60) / F(2, 100), F(635, 100)]))

# --------------------------------------------------------------------- mock reserve
SPECS.append(spec("mock", 4, "1.1", "Prime factors of two numbers", r"\(3003=3\times7\times11\times13\).", [
    part("a", r"Write 1386 as a product of its prime factors, in index notation.", 2, "1.1", pf(1386, r"2 \times 3^2 \times 7 \times 11"),
         [r"Divide repeatedly by the smallest prime that goes in exactly.",
          r"Start with 2, then 3, and so on."],
         [("M", 1, r"\(1386=2\times693=2\times3\times231=2\times3\times3\times77\)"), ("A", 1, r"$$2\times3^2\times7\times11$$")], "2*3*7*33"),
    part("b", r"Find the highest common factor of 1386 and 3003.", 2, "1.2", num("231"),
         [r"Use your factorisation from (a) and the one given for 3003.",
          r"Multiply the primes that appear in both, each to its lower power."],
         [("M", 1, r"The common primes are 3, 7 and 11."), ("A", 1, r"$$3\times7\times11=231$$")], "21"),
    part("c", r"Find the smallest positive integer \(n\) such that \(1386n\) is a perfect square.", 1, "1.2", num("154"),
         [r"In a perfect square every prime has an even index.",
          r"Find the primes in 1386 whose indices are odd."],
         [("B", 1, r"2, 7 and 11 have odd indices, so \(n=2\times7\times11=154\).")], "77"),
], check=["2*3^2*7*11", math.gcd(1386, 3003), 154]))
assert math.isqrt(1386 * 154) ** 2 == 1386 * 154

xm = [x for x in range(-20, 20) if (-3 + 2 - 5 - 1 + x) == -2 * 5][0]
SPECS.append(spec("mock", 4, "1.3", "Night-time temperatures", r"The temperatures at midnight on five nights were \(-3^\circ\)C, \(2^\circ\)C, \(-5^\circ\)C, \(-1^\circ\)C and \(x^\circ\)C. The mean of the five temperatures was \(-2^\circ\)C.", [
    part("a", r"Find the value of \(x\).", 2, "1.3", num("-3"),
         [r"The mean is the total divided by 5, so the total is \(5\times(-2)\).",
          r"Add the four known temperatures, then find what \(x\) must be."],
         [("M", 1, r"Total: \(5\times(-2)=-10\). Known temperatures add up to \(-3+2-5-1=-7\)."), ("A", 1, r"$$x=-10-(-7)=-3$$")], "3"),
    part("b", r"Find the difference between the highest and the lowest of the five temperatures, in °C.", 1, "1.3", num("7", u="°C"),
         [r"The highest is \(2^\circ\)C and the lowest is \(-5^\circ\)C.",
          r"Subtract the lowest from the highest."],
         [("B", 1, r"$$2-(-5)=7$$")], "3"),
    part("c", r"A freezer is at \(-18^\circ\)C when its power is cut. Its temperature then rises by \(2.5^\circ\)C every 10 minutes. How many minutes after the cut does it reach \(2^\circ\)C?", 2, "1.3", num("80", u="min"),
         [r"Find the total rise needed, from \(-18^\circ\)C to \(2^\circ\)C.",
          r"Divide by 2.5 to count the 10-minute periods."],
         [("M", 1, r"Rise: \(2-(-18)=20^\circ\)C, which takes \(20\div2.5=8\) periods."), ("A", 1, r"$$8\times10=80$$")], "64"),
], check=[xm, 2 - (-5), F(2 + 18, F(5, 2)) * 10]))

pairs = [(a, b) for a in range(-3, 3) for b in range(-4, 2)]
SPECS.append(spec("mock", 4, "1.6", "Bounds on two integers", r"\(a\) and \(b\) are integers such that \(-3\le a\le2\) and \(-4\le b\le1\).", [
    part("a", r"Find the largest possible value of \(a-b\).", 1, "1.6", num("6"),
         [r"Make \(a\) as large as possible.",
          r"Subtracting the most negative \(b\) adds the most."],
         [("B", 1, r"$$2-(-4)=6$$")], "1"),
    part("b", r"Find the smallest possible value of \(ab\).", 2, "1.6", num("-8"),
         [r"For a negative product, \(a\) and \(b\) need opposite signs.",
          r"Compare the products \(2\times(-4)\) and \((-3)\times1\)."],
         [("M", 1, r"The negative products with the largest size are \(2\times(-4)=-8\) and \((-3)\times1=-3\)."), ("A", 1, r"The smallest is \(-8\).")], "-3"),
    part("c", r"Find the largest possible value of \(a^2-b\).", 1, "1.6", num("13"),
         [r"\(a^2\) is largest when \(a\) is furthest from 0.",
          r"Then make \(b\) as small as possible."],
         [("B", 1, r"$$(-3)^2-(-4)=9+4=13$$")], "8"),
    part("d", r"Find the smallest possible value of \(a^2+b^2\).", 1, "1.6", num("0"),
         [r"Squares are never negative.",
          r"Check whether 0 is allowed for both letters."],
         [("B", 1, r"\(a=0\) and \(b=0\) are both allowed, so the smallest value is \(0\).")], "1"),
], check=[max(a - b for a, b in pairs), min(a * b for a, b in pairs), max(a * a - b for a, b in pairs), min(a * a + b * b for a, b in pairs)]))

side = math.gcd(420, 360)
big = math.lcm(42, 36)
SPECS.append(spec("mock", 5, "1.2", "Tiling a floor", r"A rectangular floor measures 4.2 m by 3.6 m.", [
    part("a", r"Write 420 as a product of its prime factors, in index notation.", 1, "1.1", pf(420, r"2^2 \times 3 \times 5 \times 7"),
         [r"Divide repeatedly by primes, starting with 2.",
          r"\(420=2\times210\)."],
         [("B", 1, r"$$420=2^2\times3\times5\times7$$")], "4*3*5*7"),
    part("b", r"The floor is covered exactly by identical square tiles, with no cutting. Find the side of the largest possible tile, in cm.", 2, "1.2", num("60", u="cm"),
         [r"The side must divide both 420 cm and 360 cm exactly.",
          r"Find the HCF of 420 and \(360=2^3\times3^2\times5\)."],
         [("M", 1, r"$$\text{HCF}=2^2\times3\times5$$"), ("A", 1, r"$$60$$")], "12"),
    part("c", r"How many of these largest tiles are needed?", 1, "1.2", num("42"),
         [r"Count the tiles along each side.",
          r"\(420\div60\) along one side and \(360\div60\) along the other."],
         [("B", 1, r"$$7\times6=42$$")], "13"),
    part("d", r"The tiles are sold in boxes of 8. How many boxes must be bought?", 1, "1.2", num("6"),
         [r"Divide the number of tiles by 8.",
          r"A part box cannot be bought, so round up."],
         [("B", 1, r"\(42\div8=5.25\), so 6 boxes are needed.")], "5"),
    part("e", r"Rectangular tiles 42 cm by 36 cm, all placed the same way round, are used to cover a square floor exactly. Find the number of tiles needed for the smallest such square.", 2, "1.2", num("42"),
         [r"The side of the square must be a multiple of both 42 cm and 36 cm.",
          r"Find the LCM of 42 and 36, then count the tiles along each side."],
         [("M", 1, r"\(42=2\times3\times7\) and \(36=2^2\times3^2\), so the LCM is \(2^2\times3^2\times7=252\) cm."),
          ("A", 1, r"$$\frac{252}{42}\times\frac{252}{36}=6\times7=42$$")], "252"),
], check=["2^2*3*5*7", side, (420 // side) * (360 // side), math.ceil(42 / 8), (big // 42) * (big // 36)]))

c = [c for c in range(0, 25) if 4 * c - 2 * (24 - c) - 1 == -7][0]
d = [c for c in range(0, 26) if 4 * c - 2 * (25 - c) == 34][0]
SPECS.append(spec("mock", 5, "1.3", "Scoring a quiz", r"A quiz has 25 questions. A correct answer scores 4 points, a wrong answer scores \(-2\) points and a question left blank scores \(-1\) point.", [
    part("a", r"Bala gets 18 correct, 5 wrong and leaves 2 blank. Find his score.", 1, "1.3", num("60"),
         [r"Multiply each count by its points.",
          r"Add the three results, taking care with the negative numbers."],
         [("B", 1, r"$$18(4)+5(-2)+2(-1)=72-10-2=60$$")], "64"),
    part("b", r"Chen leaves 1 question blank and scores \(-7\). How many questions does Chen get correct?", 2, "1.3", num("7"),
         [r"Let Chen get \(c\) correct, so \(24-c\) are wrong.",
          r"Write \(4c-2(24-c)-1=-7\) and solve."],
         [("M", 1, r"$$4c-48+2c-1=-7$$"), ("A", 1, r"$$6c=42,\quad c=7$$")], "17"),
    part("c", r"Dev answers every question and scores 34. How many does Dev get wrong?", 2, "1.3", num("11"),
         [r"Let Dev get \(c\) correct and \(25-c\) wrong.",
          r"Solve \(4c-2(25-c)=34\), then find the number wrong."],
         [("M", 1, r"$$6c-50=34,\quad c=14$$"), ("A", 1, r"Dev gets \(25-14=11\) wrong.")], "14"),
    part("d", r"Find the mean score of Bala, Chen and Dev.", 1, "1.3", num("29"),
         [r"Add the three scores, one of which is negative.",
          r"Divide by 3."],
         [("B", 1, r"$$\frac{60+(-7)+34}{3}=\frac{87}{3}=29$$")], "33.67"),
    part("e", r"Find the lowest possible score in the quiz.", 1, "1.3", num("-50"),
         [r"Which choice for each question gives the fewest points?",
          r"A wrong answer is worse than a blank."],
         [("B", 1, r"All 25 wrong gives \(25\times(-2)=-50\).")], "-25"),
], topics=[("N1", "1.3"), ("N7", "7.4")], check=[18 * 4 - 10 - 2, c, 25 - d, F(60 - 7 + 34, 3), -50]))

exact = F(1980) * F(48, 100)
SPECS.append(spec("mock", 5, "1.7", "Ordering exercise books", r"A school orders 1980 exercise books at $0.48 each.", [
    part("a", r"By rounding both numbers to 1 significant figure, estimate the total cost, in dollars.", 2, "1.7", num("1000"),
         [r"1980 rounds to 2000 and $0.48 rounds to $0.50.",
          r"Multiply the rounded numbers."],
         [("M", 1, r"$$2000\times0.5$$"), ("A", 1, r"$$1000$$")], "950.4"),
    part("b", r"Work out the exact total cost, in dollars.", 2, "1.3", num("950.4", accepted=["950.40"]),
         [r"Work out \(1980\times48\), then divide by 100.",
          r"\(1980\times48=2000\times48-20\times48\)."],
         [("M", 1, r"$$1980\times48=96\,000-960=95\,040$$"), ("A", 1, r"$$95\,040\div100=950.40$$")], "1000"),
    part("c", r"By how many dollars is the estimate too high?", 1, "1.7", num("49.6", accepted=["49.60"]),
         [r"Subtract the exact cost from the estimate.",
          r"Use your answers to (a) and (b)."],
         [("B", 1, r"$$1000-950.40=49.60$$")], "50"),
    part("d", r"Round the exact cost to 2 significant figures.", 1, "1.7", num("950"),
         [r"The first two significant figures are 9 and 5.",
          r"Look at the third figure to decide whether to round up."],
         [("B", 1, r"\(950.40\) to 2 significant figures is 950.")], "960"),
    part("e", r"The books come in boxes of 36. How many boxes are delivered?", 1, "1.3", num("55"),
         [r"Divide 1980 by 36.",
          r"\(36\times50=1800\)."],
         [("B", 1, r"$$1980\div36=55$$")], "54"),
], check=[1000, exact, 1000 - exact, 950, F(1980, 36)]))
