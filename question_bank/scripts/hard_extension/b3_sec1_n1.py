# ruff: noqa: F405
"""Sec 1 N1 Numbers and their operations: third hard extension (18 December 2026).

12 difficulty-4 and 8 difficulty-5 questions benchmarked against s2-l4-518. No calculator:
outcome 1.4 (calculations with a calculator) is left out. Answers are recomputed below.

    python ext3.py b3_sec1_n1
"""
from math import gcd, isqrt

from h import *  # noqa: F403

LEVEL, TOPIC = "secondary_1", "n1"
SPECS = []
EQ = ("N7", "7.4")


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


def solve(pred, values):
    found = [v for v in values if pred(v)]
    assert len(found) == 1, found
    return found[0]


def lcm(*ns):
    out = 1
    for n in ns:
        out = out * n // gcd(out, n)
    return out


def factors(n):
    return [d for d in range(1, n + 1) if n % d == 0]


def is_prime(n):
    return n > 1 and all(n % d for d in range(2, isqrt(n) + 1))


def round_half_up(x, places):
    q = F(1, 10 ** places)
    return (x / q + F(1, 2)).__floor__() * q


# ============================================================ challenge (end of lesson practice)
teens = [t for t in [(a, b, c) for a in range(13, 20) for b in range(a, 20) for c in range(b, 20)] if t[0] * t[1] * t[2] == 4080]
assert teens == [(15, 16, 17)]
add("challenge", spec("challenge", 4, "1.1", "Three teenagers' ages", "", single(
    r"The ages of three teenagers are whole numbers from 13 to 19. The product of their ages is 4080. Find the sum of their ages.",
    4, "1.1", num("48", u="years"),
    [r"Write 4080 as a product of prime factors.",
     r"\(4080=2^4\times3\times5\times17\). One age must be 17, because 17 is prime. Share the other primes between two ages from 13 to 19."],
    [("M", 1, r"$$4080=2^4\times3\times5\times17$$"), ("M", 1, r"One age is 17, and the other two multiply to \(2^4\times3\times5=240\)."),
     ("M", 1, r"From 13 to 19, only \(15\times16=240\)."), ("A", 1, r"$$15+16+17=48$$")], "40"),
    check=[sum(teens[0])]))

per = lcm(12, 18, 30)
add("challenge", spec("challenge", 4, "1.2", "Three flashing lights", "", single(
    r"Three lights flash every 12 seconds, every 18 seconds and every 30 seconds. They all flash together at exactly 8:00:00. How many times do they flash together from 8:00:00 to 9:00:00, counting both of these times?",
    4, "1.2", num("21"),
    [r"They flash together after every common multiple of 12, 18 and 30 seconds. Find the LCM using prime factors.",
     r"The LCM is 180 seconds. Count the multiples of 180 from 0 to 3600, including 0."],
    [("M", 1, r"\(12=2^2\times3\), \(18=2\times3^2\), \(30=2\times3\times5\)."), ("M", 1, r"LCM \(=2^2\times3^2\times5=180\) s."),
     ("M", 1, r"\(3600\div180=20\) more times after 8:00:00."), ("A", 1, r"$$20+1=21$$")], "20"),
    check=[3600 // per + 1]))

fall_hits = F(-9 - (-3), F(-5, 2))
rise_hours = F(-9 - (-3 - F(5, 2) * 6), F(3, 2))
below = (6 - fall_hits) + rise_hours
add("challenge", spec("challenge", 4, "1.3", "A cold night", "", single(
    r"At 6 pm the temperature is \(-3\) °C. It falls by 2.5 °C every hour until midnight. After midnight it rises by 1.5 °C every hour. For how many hours altogether, between 6 pm and 9 am the next day, is the temperature below \(-9\) °C?",
    5, "1.3", num("9.6", u="hours"),
    [r"Find when the temperature first reaches \(-9\) °C, and the temperature at midnight.",
     r"It reaches \(-9\) after \(6\div2.5\) hours. At midnight it is \(-3-15=-18\) °C; then find how long it takes to rise back to \(-9\)."],
    [("M", 1, r"Falling 6 °C takes \(6\div2.5=2.4\) hours, so it is below \(-9\) °C from 8:24 pm."),
     ("M", 1, r"At midnight: \(-3-2.5\times6=-18\) °C."),
     ("M", 1, r"Rising from \(-18\) to \(-9\) takes \(9\div1.5=6\) hours, until 6 am."),
     ("M", 1, r"From 8:24 pm to midnight is 3.6 hours."),
     ("A", 1, r"$$3.6+6=9.6$$")], "12"),
    check=[below], topics=[("N1", "1.3"), ("N4", "4.1")]))

n_cube = min(n for n in range(1, 2000) if round((588 * n) ** (1 / 3)) ** 3 == 588 * n)
add("challenge", spec("challenge", 5, "1.2", "Making a perfect cube", "", single(
    r"\(n\) is the smallest positive whole number for which \(588n\) is a perfect cube. Find the cube root of \(588n\).",
    5, "1.2", num("42"),
    [r"Write 588 as a product of prime factors.",
     r"In a perfect cube every prime appears a multiple of 3 times. \(588=2^2\times3\times7^2\)."],
    [("M", 1, r"$$588=2^2\times3\times7^2$$"), ("M", 1, r"Each power must reach 3: multiply by \(2\times3^2\times7\)."),
     ("M", 1, r"$$n=126$$"), ("M", 1, r"$$588n=2^3\times3^3\times7^3$$"), ("A", 1, r"Cube root \(=2\times3\times7=42\).")], "126"),
    check=[round(F(588 * n_cube) ** F(1, 3))]))

# ============================================================ mock-only, batch A
rem1 = solve(lambda n: all(n % d == 1 for d in range(2, 7)) and n % 7 == 0, range(1, 400))
add("mockA", spec("mock", 4, "1.2", "Remainder 1 every time", r"A whole number leaves a remainder of 1 when it is divided by 2, by 3, by 4, by 5 or by 6.", [
    part("a", r"Find the LCM of 2, 3, 4, 5 and 6.", 1, "1.2", num("60"),
         [r"Use prime factors: \(4=2^2\) and \(6=2\times3\).",
          r"Take the highest power of each prime."],
         [("B", 1, r"$$2^2\times3\times5=60$$")], "720"),
    part("b", r"The number is also divisible by 7. Find the smallest such number.", 4, "1.2", num("301"),
         [r"The number is 1 more than a multiple of 60: 61, 121, 181, …",
          r"Test each of these for division by 7."],
         [("M", 1, r"The number is \(60k+1\)."), ("M", 1, r"61, 121, 181 and 241 are not multiples of 7."),
          ("M", 1, r"$$301=7\times43$$"), ("A", 1, r"$$301$$")], "61"),
], check=[lcm(2, 3, 4, 5, 6), rem1]))

pairs = [(12 * a, 12 * b) for a in range(2, 31) for b in range(a + 1, 31)
         if gcd(a, b) == 1 and a * b == 30 and 12 * b - 12 * a == 12]
assert pairs == [(60, 72)]
add("mockA", spec("mock", 4, "1.2", "Two numbers from their HCF and LCM", r"Two whole numbers, both greater than 12, have HCF 12 and LCM 360.", [
    part("a", r"Find the product of the two numbers.", 1, "1.2", num("4320"),
         [r"For two numbers, HCF \(\times\) LCM \(=\) product of the numbers.",
          r"\(12\times360\)."],
         [("B", 1, r"$$12\times360=4320$$")], "360"),
    part("b", r"The two numbers differ by 12. Find the larger number.", 4, "1.2", num("72"),
         [r"Write the numbers as \(12a\) and \(12b\), where \(a\) and \(b\) have no common factor and \(ab=360\div12=30\).",
          r"List the pairs: \(2\times15\), \(3\times10\), \(5\times6\). Which pair gives numbers that differ by 12?"],
         [("M", 1, r"Numbers \(12a\), \(12b\) with \(ab=30\) and HCF\((a,b)=1\)."),
          ("M", 1, r"Pairs: \((2,15)\), \((3,10)\), \((5,6)\), giving \((24,180)\), \((36,120)\), \((60,72)\)."),
          ("M", 1, r"Only 60 and 72 differ by 12."), ("A", 1, r"$$72$$")], "60"),
], check=[12 * 360, pairs[0][1]]))

ali_c = solve(lambda c: 4 * c - 2 * (25 - c) == 46, range(0, 26))
mei_c = solve(lambda c: 4 * c - 2 * (22 - c) - 3 == 37, range(0, 23))
add("mockA", spec("mock", 4, "1.3", "Negative marking", r"A quiz has 25 questions. A correct answer scores 4 marks, a wrong answer scores \(-2\) marks and an unanswered question scores \(-1\) mark.", [
    part("a", r"Ali answers every question and scores 46 marks. How many does he get right?", 3, "1.3", num("16"),
         [r"If he gets \(c\) right, he gets \(25-c\) wrong.",
          r"Solve \(4c-2(25-c)=46\)."],
         [("M", 1, r"$$4c-2(25-c)=46$$"), ("M", 1, r"$$6c=96$$"), ("A", 1, r"$$c=16$$")], "23"),
    part("b", r"Mei leaves 3 questions unanswered and scores 37 marks. How many does she get right?", 2, "1.3", num("14"),
         [r"She answers 22 questions, and the 3 blanks cost her 3 marks.",
          r"Solve \(4c-2(22-c)-3=37\)."],
         [("M", 1, r"$$6c-47=37$$"), ("A", 1, r"$$c=14$$")], "15"),
], check=[ali_c, mei_c], topics=[("N1", "1.3"), EQ]))

P, Q = F(-12, 5), F(28, 5)
R = P + F(3, 8) * (Q - P)
add("mockA", spec("mock", 4, "1.5", "Dividing a gap on the number line", r"On a number line, \(P\) is at \(-2.4\) and \(Q\) is at \(5.6\).", [
    part("a", r"\(R\) lies between \(P\) and \(Q\), with \(PR:RQ=3:5\). Find the number at \(R\).", 3, "1.5", num("0.6"),
         [r"Find the distance from \(P\) to \(Q\) first.",
          r"\(PR\) is \(\frac{3}{8}\) of \(PQ\)."],
         [("M", 1, r"\(PQ=5.6-(-2.4)=8\)."), ("M", 1, r"\(PR=\frac{3}{8}\times8=3\)."), ("A", 1, r"$$-2.4+3=0.6$$")], "3"),
    part("b", r"\(Q\) is exactly halfway between \(R\) and another point \(S\). Find the number at \(S\).", 2, "1.5", num("10.6"),
         [r"From \(R\) to \(Q\) is 5 units.",
          r"\(S\) is the same distance beyond \(Q\)."],
         [("M", 1, r"\(RQ=5.6-0.6=5\)."), ("A", 1, r"$$5.6+5=10.6$$")], "8.6"),
], check=[R, 2 * Q - R], topics=[("N1", "1.5"), ("N2", "2.3")]))

times8_12 = sum(1 for t in range(0, 601) if t % 8 == 0 and t % 12 == 0 and t % 16 != 0)
k16 = solve(lambda k: lcm(8, 12, k) == 48 and 10 < k < 20, range(11, 20))
add("mockA", spec("mock", 5, "1.2", "Changing one light", r"Three lights flash every 8 seconds, every 12 seconds and every 20 seconds. They all flash together at time 0.", [
    part("a", r"After how many seconds do all three next flash together?", 2, "1.2", num("120", u="s"),
         [r"Find the LCM of 8, 12 and 20.",
          r"\(8=2^3\), \(12=2^2\times3\), \(20=2^2\times5\)."],
         [("M", 1, r"LCM \(=2^3\times3\times5\)."), ("A", 1, r"$$120$$")], "240"),
    part("b", r"The third light is changed to flash every \(k\) seconds, where \(k\) is a whole number between 10 and 20. Now all three next flash together after 48 seconds. Find \(k\).", 3, "1.2", num("16"),
         [r"\(k\) must be a factor of 48, and the LCM of 8, 12 and \(k\) must be exactly 48.",
          r"The factors of 48 between 10 and 20 are 12 and 16. Test both."],
         [("M", 1, r"\(k\) divides 48, so \(k=12\) or \(k=16\)."), ("M", 1, r"LCM\((8,12,12)=24\), not 48."),
          ("A", 1, r"LCM\((8,12,16)=48\), so \(k=16\).")], "12"),
    part("c", r"After the change, count the times from 0 to 600 seconds, including both, when the 8-second and 12-second lights flash together but the third light does not flash.", 3, "1.2", num("13"),
         [r"The first two lights flash together every 24 seconds. All three flash together every 48 seconds.",
          r"Count the multiples of 24 from 0 to 600, then take away the multiples of 48."],
         [("M", 1, r"Multiples of 24 from 0 to 600: \(25+1=26\)."), ("M", 1, r"Multiples of 48 from 0 to 600: \(12+1=13\)."),
          ("A", 1, r"$$26-13=13$$")], "26"),
], check=[lcm(8, 12, 20), k16, times8_12]))

k_sq = min(k for k in range(1, 100) if isqrt(1440 * k) ** 2 == 1440 * k)
m_cube = min(m for m in range(1, 1441) if 1440 % m == 0 and round(F(1440 // m) ** F(1, 3)) ** 3 == 1440 // m)
add("mockA", spec("mock", 5, "1.1", "Squares and cubes from 1440", "", [
    part("a", r"Write 1440 as a product of its prime factors, in index notation.", 2, "1.1", pf(1440, r"2^5 \times 3^2 \times 5"),
         [r"Divide by small primes repeatedly: \(1440=144\times10\).",
          r"\(144=2^4\times3^2\) and \(10=2\times5\)."],
         [("M", 1, r"$$1440=2^4\times3^2\times2\times5$$"), ("A", 1, r"$$2^5\times3^2\times5$$")], "2^4*3^2*5"),
    part("b", r"Find the smallest positive whole number \(k\) for which \(1440k\) is a perfect square.", 2, "1.2", num("10"),
         [r"In a perfect square every prime has an even power.",
          r"The powers of 2 and of 5 are odd."],
         [("M", 1, r"Multiply by \(2\times5\) to make the powers even."), ("A", 1, r"$$k=10$$")], "5"),
    part("c", r"Use your value of \(k\) to find the value of \(\sqrt{1440k}\).", 1, "1.2", num("120"),
         [r"\(1440k=2^6\times3^2\times5^2\).",
          r"Halve each power."],
         [("B", 1, r"$$2^3\times3\times5=120$$")], "14400"),
    part("d", r"Find the smallest positive whole number \(m\) for which \(\frac{1440}{m}\) is a perfect cube.", 3, "1.2", num("180"),
         [r"To make \(m\) as small as possible, keep the largest perfect cube that divides 1440.",
          r"From \(2^5\times3^2\times5\), the largest cube factor is \(2^3\)."],
         [("M", 1, r"The largest cube factor of 1440 is \(2^3=8\)."), ("M", 1, r"$$m=1440\div8$$"),
          ("A", 1, r"$$m=180$$")], "8"),
], check=["2^5*3^2*5", k_sq, isqrt(1440 * k_sq), m_cube]))

ali30 = solve(lambda c: 3 * c - (30 - c) == 50, range(0, 31))
ben30 = solve(lambda c: 3 * c - (25 - c) == 47, range(0, 26))
chen30 = min(c for c in range(0, 31) if 3 * c - (30 - c) >= 60)
add("mockA", spec("mock", 5, "1.3", "A test with minus marks", r"A test has 30 questions. Each correct answer scores 3 marks, each wrong answer scores \(-1\) mark, and an unanswered question scores 0.", [
    part("a", r"Ali answers every question and scores 50. How many does he get right?", 3, "1.3", num("20"),
         [r"If he gets \(c\) right, he gets \(30-c\) wrong.",
          r"Solve \(3c-(30-c)=50\)."],
         [("M", 1, r"$$3c-(30-c)=50$$"), ("M", 1, r"$$4c=80$$"), ("A", 1, r"$$c=20$$")], "16"),
    part("b", r"Ben leaves 5 questions unanswered and scores 3 marks less than Ali. How many does Ben get right?", 4, "1.3", num("18"),
         [r"Ben scores 47 from 25 answered questions.",
          r"If he gets \(c\) right, he gets \(25-c\) wrong. Solve \(3c-(25-c)=47\)."],
         [("M", 1, r"Ben scores \(50-3=47\)."), ("M", 1, r"$$3c-(25-c)=47$$"), ("M", 1, r"$$4c=72$$"),
          ("A", 1, r"$$c=18$$")], "19"),
    part("c", r"Chen answers every question. What is the least number he must get right to score at least 60?", 2, "1.3", num("23"),
         [r"Solve \(4c-30=60\) and think about whole numbers.",
          r"\(c=22.5\) is not possible, so round in the right direction."],
         [("M", 1, r"$$4c-30\ge60\;\Rightarrow\;c\ge22.5$$"), ("A", 1, r"$$c=23$$")], "22"),
], check=[ali30, ben30, chen30], topics=[("N1", "1.3"), EQ]))

cands = [n for n in range(300, 400) if round_half_up(F(n, 10), 0) * 10 == 340 and n < 350 and n % 7 == 0 and n % 2]
assert cands == [343]
sq = 343 ** 2
add("mockA", spec("mock", 5, "1.7", "A number from its roundings", r"A whole number \(n\) is 340 when rounded to the nearest ten, and 300 when rounded to the nearest hundred.", [
    part("a", r"Find the smallest possible value of \(n\).", 1, "1.7", num("335"),
         [r"Which whole numbers round to 340 to the nearest ten?",
          r"335 rounds up to 340."],
         [("B", 1, r"\(n\) is from 335 to 344, so the smallest is 335.")], "340"),
    part("b", r"\(n\) is also an odd multiple of 7. Find \(n\).", 3, "1.7", num("343"),
         [r"List the multiples of 7 from 335 to 344.",
          r"Check that 300 to the nearest hundred still holds, and choose the odd one."],
         [("M", 1, r"\(n\) is from 335 to 344 (all of these round to 300)."), ("M", 1, r"Multiples of 7: 336 and 343."),
          ("A", 1, r"The odd one is 343.")], "336"),
    part("c", r"Find \(n^2\), correct to 3 significant figures.", 3, "1.7", num("118000"),
         [r"\(343^2=343\times343\). Work it out by splitting: \(343\times300+343\times43\).",
          r"Then round to 3 significant figures."],
         [("M", 1, r"$$343\times300=102\,900,\quad343\times43=14\,749$$"), ("M", 1, r"$$n^2=117\,649$$"),
          ("A", 1, r"$$118\,000$$")], "117000"),
], check=[335, cands[0], 118000]))
assert sq == 117649 and round_half_up(F(sq, 1000), 0) * 1000 == 118000

# ============================================================ mock-only, batch B
A_ = range(-5, 4)
B_ = range(-4, 7)
add("mockB", spec("mock", 4, "1.6", "Extreme values from inequalities", r"\(a\) and \(b\) are integers with \(-5\le a\le3\) and \(-4\le b\le6\).", [
    part("a", r"Find the greatest possible value of \(a-b\).", 1, "1.6", num("7"),
         [r"Make \(a\) as large as possible and \(b\) as small as possible.",
          r"\(3-(-4)\)."],
         [("B", 1, r"$$3-(-4)=7$$")], "9"),
    part("b", r"Find the least possible value of \(ab\).", 2, "1.6", num("-30"),
         [r"For a negative product, \(a\) and \(b\) must have opposite signs.",
          r"Compare \(-5\times6\) with \(3\times(-4)\)."],
         [("M", 1, r"\(-5\times6=-30\) and \(3\times(-4)=-12\)."), ("A", 1, r"$$-30$$")], "-12"),
    part("c", r"Find the greatest possible value of \(a^2-b\).", 2, "1.6", num("29"),
         [r"\(a^2\) is largest when \(a\) is furthest from 0.",
          r"Then subtract the smallest possible \(b\)."],
         [("M", 1, r"Largest \(a^2=(-5)^2=25\); smallest \(b=-4\)."), ("A", 1, r"$$25-(-4)=29$$")], "21"),
], check=[max(a - b for a in A_ for b in B_), min(a * b for a in A_ for b in B_), max(a * a - b for a in A_ for b in B_)],
    topics=[("N1", "1.6"), ("N5", "5.3")]))

add("mockB", spec("mock", 4, "1.7", "Estimates and roundings", "", [
    part("a", r"By rounding each number to 1 significant figure, estimate \(\frac{\sqrt{48.7\times2.03}}{0.198}\).", 2, "1.7", num("50"),
         [r"Round to 50, 2 and 0.2.",
          r"\(\sqrt{50\times2}=\sqrt{100}\)."],
         [("M", 1, r"$$\frac{\sqrt{50\times2}}{0.2}=\frac{10}{0.2}$$"), ("A", 1, r"$$50$$")], "5"),
    part("b", r"Ali rounds 3.4467 to 2 decimal places, and then rounds his answer to 1 decimal place. Ben rounds 3.4467 straight to 1 decimal place. Find Ali's answer minus Ben's answer.", 2, "1.7", num("0.1"),
         [r"Ali gets 3.45 first. What does 3.45 round to?",
          r"Ben looks only at the hundredths digit of 3.4467."],
         [("M", 1, r"Ali: \(3.45\to3.5\). Ben: \(3.4467\to3.4\)."), ("A", 1, r"$$3.5-3.4=0.1$$")], "0"),
    part("c", r"Find the smallest whole number that is 3500 when rounded to 2 significant figures.", 1, "1.7", num("3450"),
         [r"2 significant figures here means rounding to the nearest hundred.",
          r"Which numbers round up to 3500?"],
         [("B", 1, r"$$3450$$")], "3499"),
], check=[F(10) / F(1, 5), round_half_up(round_half_up(F(34467, 10000), 2), 1) - round_half_up(F(34467, 10000), 1), 3450]))

q_pr = solve(lambda q: is_prime(q) and is_prime(q + 15), range(2, 200))
k_p = min(k for k in range(1, 200) if isqrt(8 * (q_pr + 15) * k) ** 2 == 8 * (q_pr + 15) * k)
add("mockB", spec("mock", 4, "1.1", "Two primes 15 apart", r"\(p\) and \(q\) are prime numbers, and \(p-q=15\).", [
    part("a", r"Find \(p\).", 2, "1.1", num("17"),
         [r"15 is odd. What happens when you subtract two odd numbers?",
          r"One of the primes must be even, so it is 2."],
         [("M", 1, r"Odd \(-\) odd is even, so one prime is 2; it must be \(q\)."), ("A", 1, r"$$p=2+15=17$$")], "15"),
    part("b", r"Find the smallest positive whole number \(k\) for which \(2^3\times p\times k\) is a perfect square.", 3, "1.1", num("34"),
         [r"Write the number as \(2^3\times17\times k\).",
          r"Every prime needs an even power."],
         [("M", 1, r"The power of 2 is odd: one more 2 is needed."), ("M", 1, r"The power of 17 is odd: one more 17 is needed."),
          ("A", 1, r"$$k=2\times17=34$$")], "17"),
], check=[q_pr + 15, k_p]))

readings = [F(-5), F(3, 2), F(-7, 2), F(1, 2)]
fifth = 5 * F(-12, 5) - sum(readings)
new_mean = (sum(readings) + fifth + 7) / 5
add("mockB", spec("mock", 4, "1.3", "Average of temperatures", r"The mean of five temperature readings is \(-2.4\) °C. Four of the readings are \(-5\) °C, \(1.5\) °C, \(-3.5\) °C and \(0.5\) °C.", [
    part("a", r"Find the fifth reading, in °C.", 3, "1.3", num("-5.5", u="°C"),
         [r"The five readings add up to \(5\times(-2.4)\).",
          r"Subtract the sum of the four known readings."],
         [("M", 1, r"Total \(=5\times(-2.4)=-12\)."), ("M", 1, r"Four readings: \(-5+1.5-3.5+0.5=-6.5\)."),
          ("A", 1, r"$$-12-(-6.5)=-5.5$$")], "5.5"),
    part("b", r"The reading of \(-3.5\) °C should have been \(3.5\) °C. Find the correct mean, in °C.", 2, "1.3", num("-1", u="°C"),
         [r"The correction raises the total by 7.",
          r"Divide the new total by 5."],
         [("M", 1, r"New total \(=-12+7=-5\)."), ("A", 1, r"$$-5\div5=-1$$")], "-3.8"),
], check=[fifth, new_mean]))

ns = [n for n in range(1, 30) if F(3, 7) < F(n, 20) < F(5, 9)]
add("mockB", spec("mock", 4, "1.6", "Fractions between two fractions", r"\(n\) is a whole number with \(\frac{3}{7}<\frac{n}{20}<\frac{5}{9}\).", [
    part("a", r"How many possible values does \(n\) have?", 3, "1.6", num("3"),
         [r"Multiply each part by 20 to find the range for \(n\).",
          r"\(\frac{60}{7}\approx8.57\) and \(\frac{100}{9}\approx11.1\)."],
         [("M", 1, r"$$\frac{60}{7}<n<\frac{100}{9}$$"), ("M", 1, r"$$8.57\ldots<n<11.1\ldots$$"),
          ("A", 1, r"\(n=9,10,11\): 3 values.")], "2"),
    part("b", r"Find the sum of all the possible values of \(n\).", 2, "1.6", num("30"),
         [r"Use your values from part (a).",
          r"Add them."],
         [("M", 1, r"$$9+10+11$$"), ("A", 1, r"$$30$$")], "21"),
], check=[len(ns), sum(ns)], topics=[("N1", "1.6"), ("N2", "2.1")]))

X, Y = range(-3, 2), range(0, 5)
add("mockB", spec("mock", 5, "1.6", "Pairs of integers", r"\(x\) and \(y\) are integers with \(-3\le x<2\) and \(-1<y\le4\).", [
    part("a", r"Find the greatest possible value of \(x-y\).", 2, "1.6", num("1"),
         [r"List the possible values: \(x\) is from \(-3\) to 1 and \(y\) is from 0 to 4.",
          r"Take care: \(x<2\) means \(x\) cannot be 2, and \(y>-1\) means \(y\) cannot be \(-1\)."],
         [("M", 1, r"Largest \(x=1\), smallest \(y=0\)."), ("A", 1, r"$$1-0=1$$")], "3"),
    part("b", r"Find the least possible value of \(xy\).", 2, "1.6", num("-12"),
         [r"For a negative product use a negative \(x\) and a positive \(y\).",
          r"Use the most negative \(x\) and the largest \(y\)."],
         [("M", 1, r"\(x=-3\), \(y=4\)."), ("A", 1, r"$$-12$$")], "-15"),
    part("c", r"How many pairs \((x,\,y)\) have \(x+y=0\)?", 3, "1.6", num("4"),
         [r"\(x+y=0\) means \(y=-x\). \(y\) is never negative, so \(x\le0\).",
          r"Check each \(x\) from \(-3\) to 0."],
         [("M", 1, r"\(y=-x\) with \(0\le y\le4\), so \(x\le0\)."), ("M", 1, r"Pairs: \((-3,3)\), \((-2,2)\), \((-1,1)\), \((0,0)\)."),
          ("A", 1, r"$$4$$")], "5"),
], check=[max(x - y for x in X for y in Y), min(x * y for x in X for y in Y), sum(1 for x in X for y in Y if x + y == 0)]))


def step(x):
    return -2 * x + 3


start = solve(lambda x: step(step(x)) == -13, [F(k, 2) for k in range(-40, 40)])
fixed = solve(lambda x: step(x) == x, [F(k, 2) for k in range(-40, 40)])
add("mockB", spec("mock", 5, "1.3", "Multiply by minus two, add three", r"A number machine multiplies its input by \(-2\) and then adds 3.", [
    part("a", r"The input is \(-4\). The output is put back in as a new input. Find the second output.", 2, "1.3", num("-19"),
         [r"First output: \(-2\times(-4)+3\).",
          r"Put 11 back in."],
         [("M", 1, r"First output \(=8+3=11\)."), ("A", 1, r"$$-2\times11+3=-19$$")], "11"),
    part("b", r"A number is put through the machine twice and the final output is \(-13\). Find the number.", 3, "1.3", num("-2.5"),
         [r"Work backwards: undo \(+3\), then undo \(\times(-2)\). Do this twice.",
          r"\((-13-3)\div(-2)=8\)."],
         [("M", 1, r"$$(-13-3)\div(-2)=8$$"), ("M", 1, r"$$(8-3)\div(-2)$$"), ("A", 1, r"$$-2.5$$")], "8"),
    part("c", r"Find the input that gives an output equal to itself.", 2, "1.3", num("1"),
         [r"Solve \(-2x+3=x\).",
          r"Collect the \(x\) terms."],
         [("M", 1, r"$$3=3x$$"), ("A", 1, r"$$x=1$$")], "-1"),
], check=[step(step(-4)), start, fixed], topics=[("N1", "1.3"), EQ]))

lockers = [n for n in range(1, 101) if len(factors(n)) % 2]
most = max(len(factors(n)) for n in range(1, 101))
add("mockB", spec("mock", 5, "1.1", "Lockers in a corridor", r"A corridor has 100 closed lockers, numbered 1 to 100. Student 1 opens every locker. Student 2 changes every 2nd locker (closing it if open, opening it if closed). Student 3 changes every 3rd locker, and so on, until student 100 changes locker 100.", [
    part("a", r"How many times is locker 36 changed?", 2, "1.1", num("9"),
         [r"Locker 36 is changed by student \(k\) exactly when \(k\) is a factor of 36.",
          r"\(36=2^2\times3^2\). List or count its factors."],
         [("M", 1, r"Factors: 1, 2, 3, 4, 6, 9, 12, 18, 36."), ("A", 1, r"9 times.")], "8"),
    part("b", r"After all 100 students have passed, how many lockers are open?", 3, "1.1", num("10"),
         [r"A locker ends up open if it is changed an odd number of times.",
          r"Factors come in pairs, except when a number is a perfect square."],
         [("M", 1, r"Open lockers have an odd number of factors."), ("M", 1, r"Only perfect squares have an odd number of factors."),
          ("A", 1, r"The squares 1, 4, 9, …, 100: 10 lockers.")], "50"),
    part("c", r"Find the greatest number of times any one locker is changed.", 2, "1.1", num("12"),
         [r"Look for numbers up to 100 with many small prime factors, such as 60, 72, 90 or 96.",
          r"\(60=2^2\times3\times5\) has \(3\times2\times2\) factors."],
         [("M", 1, r"For example \(60\): 1, 2, 3, 4, 5, 6, 10, 12, 15, 20, 30, 60."), ("A", 1, r"12 times (no number up to 100 has more factors).")], "10"),
], check=[len(factors(36)), len(lockers), most]))
