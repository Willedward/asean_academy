# ruff: noqa: F405
"""Sec 1 N5 Algebraic expressions and formulae: third hard extension (18 December 2026).

12 difficulty-4 and 8 difficulty-5 questions benchmarked against s2-l4-518 (set up and solve
an equation from the conditions). Answers are recomputed below with exact fractions;
expression answers are compared with a direct model of the situation at several values.

    python ext3.py b3_sec1_n5
"""
from h import *  # noqa: F403

LEVEL, TOPIC = "secondary_1", "n5"
SPECS = []


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


def solve(pred, values=range(1, 1000)):
    found = [v for v in values if pred(v)]
    assert len(found) == 1, found
    return found[0]


def same(text, model, names=("x",)):
    """Assert that the expression ``text`` equals ``model`` at several values; return text."""
    for trial in range(1, 8):
        values = {n: F(trial * (i + 2), 3) + i for i, n in enumerate(names)}
        assert eval(text, {}, values) == model(*values.values()), (text, trial)
    return text


def ex2(e, latex, a, b):
    return alg("symbolic_equivalence", e, latex, variables=[a, b], config={"form": "any"})


EQ = ("N7", "7.4")

# ============================================================ challenge (end of lesson practice)
Q = same("103-3*n", lambda n: 100 - 3 * (n - 1), ("n",))
first = min(n for n in range(1, 100) if 5 * n + 2 > 103 - 3 * n)
add("challenge", spec("challenge", 4, "5.5", "Two sequences cross", "", single(
    r"Sequence \(P\) is 7, 12, 17, 22, … and sequence \(Q\) is 100, 97, 94, 91, … Both sequences continue in the same way. Find the smallest value of \(n\) for which the \(n\)th term of \(P\) is greater than the \(n\)th term of \(Q\).",
    5, "5.5", num("13"),
    [r"Find the \(n\)th term of each sequence. \(Q\) goes down by 3 each time, so its rule starts with \(-3n\).",
     r"The rules are \(5n+2\) and \(103-3n\). Find where they are equal; the answer to \(8n=101\) is not a whole number, so take the next whole number."],
    [("M", 1, r"\(n\)th term of \(P\): \(5n+2\)."), ("M", 1, r"\(n\)th term of \(Q\): \(103-3n\)."),
     ("M", 1, r"$$5n+2=103-3n\;\Rightarrow\;8n=101$$"), ("M", 1, r"$$n=12.625$$"),
     ("A", 1, r"The smallest whole number above 12.625 is 13. (The 13th terms are 67 and 64.)")], "12"),
    check=[first], topics=[("N5", "5.5"), EQ]))

age = solve(lambda x: 4 * x + 6 == (x + 6) + (x + 3 + 6) + 15)
S6 = same("2*x+15", lambda x: (x + 6) + (x + 3 + 6))
add("challenge", spec("challenge", 4, "5.4", "Ages in six years", "", single(
    r"Mei is \(x\) years old. Her brother is 3 years older than Mei, and their mother is 4 times as old as Mei. In 6 years' time, their mother's age will be 15 more than the sum of the ages of Mei and her brother. Find Mei's age now.",
    5, "5.4", num("12", u="years"),
    [r"Write each age in 6 years' time in terms of \(x\): Mei \(x+6\), her brother \(x+9\), their mother \(4x+6\).",
     r"Solve \(4x+6=(x+6)+(x+9)+15\)."],
    [("M", 1, r"In 6 years: Mei \(x+6\), brother \(x+9\), mother \(4x+6\)."),
     ("M", 1, r"$$4x+6=(2x+15)+15$$"), ("M", 1, r"$$4x+6=2x+30$$"), ("M", 1, r"$$2x=24$$"),
     ("A", 1, r"$$x=12$$")], "6"),
    check=[age], topics=[("N5", "5.4"), EQ]))

days = solve(lambda d: 40 * d + F(1, 2) * 60 * d + 20 == 370, range(1, 50))
add("challenge", spec("challenge", 4, "5.3", "Hiring a van", "", single(
    r"A company charges \(C\) dollars to hire a van for \(d\) days and drive it \(k\) km, where \(C=40d+0.5k+20\). Ravi hires the van and drives exactly 60 km each day. His bill is $370. For how many days does he hire the van?",
    4, "5.3", num("5", u="days"),
    [r"In \(d\) days he drives \(60d\) km, so \(k=60d\).",
     r"Substitute \(k=60d\) and solve \(40d+30d+20=370\)."],
    [("M", 1, r"$$k=60d$$"), ("M", 1, r"$$370=40d+0.5(60d)+20$$"), ("M", 1, r"$$70d=350$$"),
     ("A", 1, r"$$d=5$$")], "6"),
    check=[days], topics=[("N5", "5.3"), EQ]))

SUM4 = same("8*(n+2)", lambda n: sum(2 * n + j for j in (1, 3, 5, 7)), ("n",))
n_odd = solve(lambda n: 8 * n + 16 == 168, range(0, 100))
add("challenge", spec("challenge", 5, "5.8", "Four consecutive odd numbers", r"For a whole number \(n\), the numbers \(2n+1\), \(2n+3\), \(2n+5\) and \(2n+7\) are four consecutive odd numbers.", [
    part("a", r"Find their sum and write it in fully factorised form.", 2, "5.8", alg("symbolic_equivalence", "8*(n+2)", "8(n+2)", variables=["n"], config={"form": "factorised_completely"}),
         [r"Collect the \(n\) terms and the number terms.",
          r"Take out the highest common factor of \(8n\) and 16."],
         [("M", 1, r"$$8n+16$$"), ("A", 1, r"$$8(n+2)$$")], "2*(4*n+8)"),
    part("b", r"Find the largest whole number that divides the sum of every four consecutive odd numbers.", 1, "5.8", num("8"),
         [r"Look at your factorised form. Is there a factor that is always there?",
          r"Try \(n=0\) and \(n=1\): the sums are 16 and 24."],
         [("B", 1, r"Every sum is \(8(n+2)\), and \(\text{HCF}(16,24)=8\), so the answer is 8.")], "16"),
    part("c", r"The sum of four consecutive odd numbers is 168. Find the largest of the four numbers.", 2, "5.8", num("45"),
         [r"Solve \(8(n+2)=168\).",
          r"The largest number is \(2n+7\)."],
         [("M", 1, r"$$n+2=21\;\Rightarrow\;n=19$$"), ("A", 1, r"$$2(19)+7=45$$")], "21"),
], check=[SUM4, 8, 2 * n_odd + 7], topics=[("N5", "5.8"), EQ]))

# ============================================================ mock-only, batch A
VAL = same("110*x-50", lambda x: 50 * x + 20 * 2 * x + 10 * (2 * x - 5))
coins = solve(lambda x: 110 * x - 50 == 1050)
add("mockA", spec("mock", 4, "5.1", "Coins in a purse", r"A purse holds \(x\) fifty-cent coins. It holds twice as many twenty-cent coins as fifty-cent coins, and 5 fewer ten-cent coins than twenty-cent coins.", [
    part("a", r"Find an expression, in terms of \(x\), for the total value of the coins, in cents. Simplify your answer.", 2, "5.1", expr(VAL, "110x-50", "x"),
         [r"There are \(2x\) twenty-cent coins and \(2x-5\) ten-cent coins.",
          r"Value \(=50x+20(2x)+10(2x-5)\)."],
         [("M", 1, r"$$50x+40x+20x-50$$"), ("A", 1, r"$$110x-50$$")], "110*x-5"),
    part("b", r"The coins are worth $10.50 altogether. Find \(x\).", 2, "5.1", num("10"),
         [r"Change $10.50 into cents first.",
          r"Solve \(110x-50=1050\)."],
         [("M", 1, r"$$110x=1100$$"), ("A", 1, r"$$x=10$$")], "9.5"),
    part("c", r"How many coins are in the purse altogether?", 1, "5.1", num("45"),
         [r"Use \(x=10\) to count each kind of coin.",
          r"\(x+2x+(2x-5)\)."],
         [("B", 1, r"$$10+20+15=45$$")], "50"),
], check=[VAL, coins, 5 * coins - 5], topics=[("N5", "5.1"), EQ]))


def star(a, b):
    return 3 * a - 2 * b


ST = same("7*x-24", lambda x: star(star(x, 4), x))
x_st = solve(lambda x: star(star(x, 4), x) == 11, range(-50, 50))
y_st = F(8, 5)
assert star(y_st, star(y_st, 2)) == 2 * y_st
add("mockA", spec("mock", 4, "5.2", "A new operation", r"For any numbers \(a\) and \(b\), the operation \(\star\) is defined by \(a\star b=3a-2b\). For example, \(5\star 1=15-2=13\).", [
    part("a", r"Find and simplify an expression, in terms of \(x\), for \((x\star 4)\star x\).", 2, "5.2", expr(ST, "7x-24", "x"),
         [r"Work out the bracket first: \(x\star4=3x-8\).",
          r"Then \((3x-8)\star x=3(3x-8)-2x\)."],
         [("M", 1, r"$$(3x-8)\star x=3(3x-8)-2x$$"), ("A", 1, r"$$7x-24$$")], "3*x-8"),
    part("b", r"Find \(x\) if \((x\star 4)\star x=11\).", 1, "5.2", num("5"),
         [r"Use your expression from part (a).",
          r"Solve \(7x-24=11\)."],
         [("B", 1, r"$$7x=35\;\Rightarrow\;x=5$$")], "-13/7"),
    part("c", r"Find the value of \(y\) for which \(y\star(y\star 2)=2y\). Give your answer as a fraction.", 2, "5.2", frac("8/5", r"\frac{8}{5}"),
         [r"\(y\star2=3y-4\), so the left side is \(3y-2(3y-4)\).",
          r"Simplify to \(8-3y\) and solve \(8-3y=2y\)."],
         [("M", 1, r"$$3y-2(3y-4)=8-3y$$"), ("A", 1, r"$$8=5y\;\Rightarrow\;y=\frac{8}{5}$$")], "8"),
], check=[ST, x_st, "8/5"], topics=[("N5", "5.2"), EQ]))

same_t = solve(lambda c: c == F(9, 5) * c + 32, range(-100, 100))
dbl = solve(lambda c: 2 * c == F(9, 5) * c + 32, range(-100, 400))
add("mockA", spec("mock", 4, "5.3", "Celsius and Fahrenheit", r"A temperature of \(C\) degrees Celsius is \(F\) degrees Fahrenheit, where $$F=1.8C+32.$$", [
    part("a", r"At one temperature, the readings in Celsius and in Fahrenheit are the same number. Find this temperature, in degrees Celsius.", 3, "5.3", num("-40", u="°C"),
         [r"Put \(F=C\) in the formula.",
          r"Solve \(C=1.8C+32\). Expect a negative answer."],
         [("M", 1, r"$$C=1.8C+32$$"), ("M", 1, r"$$-0.8C=32$$"), ("A", 1, r"$$C=-40$$")], "40"),
    part("b", r"Find the temperature, in degrees Celsius, at which the Fahrenheit reading is twice the Celsius reading.", 2, "5.3", num("160", u="°C"),
         [r"Put \(F=2C\) in the formula.",
          r"Solve \(2C=1.8C+32\)."],
         [("M", 1, r"$$0.2C=32$$"), ("A", 1, r"$$C=160$$")], "320"),
], check=[same_t, dbl], topics=[("N5", "5.3"), EQ]))

PA = same("10+m/10", lambda m: 10 + F(1, 10) * m, ("m",))
PB = same("25+m/20", lambda m: 30 + F(5, 100) * (m - 100), ("m",))
m_eq = solve(lambda m: 10 + F(1, 10) * m == 30 + F(5, 100) * (m - 100), range(101, 2000))
add("mockA", spec("mock", 4, "5.4", "Two phone plans", r"Plan \(A\) costs $10 a month plus $0.10 for each minute of calls. Plan \(B\) costs $30 a month, which includes the first 100 minutes of calls; each minute after that costs $0.05. In one month, \(m\) minutes of calls are made, where \(m>100\).", [
    part("a", r"Find an expression, in terms of \(m\), for the cost of plan \(A\) in that month, in dollars.", 1, "5.4", expr(PA, "10+0.1m", "m"),
         [r"There is a fixed part and a part for each minute.",
          r"Each minute costs $0.10."],
         [("B", 1, r"$$10+0.1m$$")], "10*m"),
    part("b", r"Find an expression, in terms of \(m\), for the cost of plan \(B\) in that month, in dollars. Simplify your answer.", 2, "5.4", expr(PB, "25+0.05m", "m"),
         [r"Only \(m-100\) minutes are charged.",
          r"Expand \(30+0.05(m-100)\) and collect the number terms."],
         [("M", 1, r"$$30+0.05(m-100)$$"), ("A", 1, r"$$25+0.05m$$")], "30+m/20"),
    part("c", r"For how many minutes of calls do the two plans cost the same?", 3, "5.4", num("300", u="minutes"),
         [r"Set your two expressions equal.",
          r"Solve \(10+0.1m=25+0.05m\)."],
         [("M", 1, r"$$10+0.1m=25+0.05m$$"), ("M", 1, r"$$0.05m=15$$"), ("A", 1, r"$$m=300$$")], "150"),
], check=[PA, PB, m_eq], topics=[("N5", "5.4"), EQ]))

SEATS = same("4*n+2", lambda n: 6 + 4 * (n - 1), ("n",))
rows = solve(lambda r: 50 % r == 0 and r * (4 * (50 // r) + 2) == 250, range(1, 51))
add("mockA", spec("mock", 5, "5.5", "Hexagonal tables", r"Hexagonal tables are pushed together in a straight row. One table seats 6 people, a row of 2 tables seats 10 people and a row of 3 tables seats 14 people.", [
    part("a", r"Find an expression, in terms of \(n\), for the number of people a row of \(n\) tables seats.", 2, "5.5", expr(SEATS, "4n+2", "n"),
         [r"Each extra table adds the same number of seats.",
          r"The number of seats goes up by 4 each time. Compare \(4n\) with 6, 10, 14."],
         [("M", 1, r"The common difference is 4."), ("A", 1, r"$$4n+2$$")], "6*n"),
    part("b", r"A café has 50 tables. They are set out as 10 rows of 5 tables. How many people can be seated?", 2, "5.5", num("220"),
         [r"One row of 5 tables seats \(4(5)+2\) people.",
          r"Multiply by the number of rows."],
         [("M", 1, r"One row seats 22."), ("A", 1, r"$$10\times22=220$$")], "300"),
    part("c", r"The 50 tables are set out instead as \(r\) equal rows. Find an expression, in terms of \(r\), for the number of people that can be seated. Simplify your answer.", 2, "5.5", expr("200+2*r", "200+2r", "r"),
         [r"Each row has \(\frac{50}{r}\) tables.",
          r"Each row seats \(4\times\frac{50}{r}+2\) people; multiply by \(r\)."],
         [("M", 1, r"$$r\left(\frac{200}{r}+2\right)$$"), ("A", 1, r"$$200+2r$$")], "4*r+2"),
    part("d", r"How many tables are in each row if exactly 250 people can be seated?", 2, "5.5", num("2"),
         [r"Solve \(200+2r=250\) to find the number of rows.",
          r"Then share the 50 tables among the rows."],
         [("M", 1, r"$$2r=50\;\Rightarrow\;r=25$$"), ("A", 1, r"$$50\div25=2$$")], "25"),
], check=[SEATS, 10 * (4 * 5 + 2), same("200+2*r", lambda r: r * (4 * F(50, r) + 2), ("r",)), 50 // rows],
    topics=[("N5", "5.5"), EQ]))

x_m = solve(lambda x: (3 * x - 10) + 15 == (3 * x - x) + (x + 20 + x - 15) - 50)
spent = solve(lambda s: (3 * x_m - 10 + 15) - s == 2 * (2 * x_m - s))
BEN = same("2*x+5", lambda x: x + 20 + x - 15)
add("mockA", spec("mock", 5, "5.4", "Passing money around", r"Ali has \(3x\) dollars, Ben has \((x+20)\) dollars and Chen has \((3x-10)\) dollars. First Ali gives one third of his money to Ben. Then Ben gives $15 to Chen.", [
    part("a", r"Find an expression, in terms of \(x\), for the amount Ben has after both gifts, in dollars.", 2, "5.4", expr(BEN, "2x+5", "x"),
         [r"One third of Ali's money is \(x\) dollars.",
          r"Ben has \(x+20+x-15\)."],
         [("M", 1, r"$$(x+20)+x-15$$"), ("A", 1, r"$$2x+5$$")], "2*x+20"),
    part("b", r"After both gifts, Chen has $50 less than Ali and Ben have together. Find \(x\).", 3, "5.4", num("50"),
         [r"After the gifts Ali has \(2x\) and Chen has \(3x+5\).",
          r"Solve \(3x+5=2x+(2x+5)-50\)."],
         [("M", 1, r"Ali: \(2x\); Chen: \(3x-10+15=3x+5\)."), ("M", 1, r"$$3x+5=4x-45$$"),
          ("A", 1, r"$$x=50$$")], "45"),
    part("c", r"Next, Ali and Chen each spend the same amount of money. Chen now has twice as much as Ali. How much did each of them spend, in dollars?", 3, "5.4", num("45", u="$"),
         [r"With \(x=50\), Ali has $100 and Chen has $155 before spending.",
          r"Let each spend \(s\) dollars and solve \(155-s=2(100-s)\)."],
         [("M", 1, r"Ali has $100 and Chen has $155."), ("M", 1, r"$$155-s=200-2s$$"),
          ("A", 1, r"$$s=45$$")], "55"),
], check=[BEN, x_m, spent], topics=[("N5", "5.4"), EQ]))

# Magic square 8 1 6 / 3 5 7 / 4 9 2, written with x = 3.
x_ms = solve(lambda x: (x + 5) + (2 * x - 5) + (3 * x - 3) == (2 * x - 5) + (2 * x - 1) + 3 * x, range(-20, 20))
TOP = same("6*x-3", lambda x: (x + 5) + (2 * x - 5) + (3 * x - 3))
magic = 6 * x_ms - 3
corner = magic - (x_ms + 5) - (2 * x_ms - 1)
add("mockA", spec("mock", 5, "5.6", "An algebraic magic square", [r"In a magic square, every row, every column and both diagonals have the same sum. Some of the entries of a \(3\times3\) magic square are shown below; the three empty squares hold numbers that are not shown.", r"$$\begin{array}{|c|c|c|}\hline x+5 & 2x-5 & 3x-3\\ \hline x & 2x-1 & \phantom{0} \\ \hline \phantom{0} & 3x & \phantom{0} \\ \hline\end{array}$$"], [
    part("a", r"Find an expression, in terms of \(x\), for the sum of the top row. Simplify your answer.", 1, "5.6", expr(TOP, "6x-3", "x"),
         [r"Add the three expressions in the top row.",
          r"Collect the \(x\) terms and the number terms separately."],
         [("B", 1, r"$$(x+5)+(2x-5)+(3x-3)=6x-3$$")], "6*x+13"),
    part("b", r"Use the middle column to find \(x\).", 3, "5.6", num("3"),
         [r"The middle column is \(2x-5\), \(2x-1\), \(3x\). Add them.",
          r"Set the middle column's sum equal to the top row's sum."],
         [("M", 1, r"Middle column: \(7x-6\)."), ("M", 1, r"$$7x-6=6x-3$$"), ("A", 1, r"$$x=3$$")], "-3"),
    part("c", r"Find the number in the bottom right corner.", 2, "5.6", num("2"),
         [r"With \(x=3\), the top left is 8, the centre is 5 and every line adds up to 15.",
          r"Use the diagonal from the top left to the bottom right."],
         [("M", 1, r"Each line adds up to \(6(3)-3=15\)."), ("A", 1, r"$$15-8-5=2$$")], "4"),
    part("d", r"Find the number in the bottom left corner.", 1, "5.6", num("4"),
         [r"Use the left column, or the other diagonal.",
          r"The left column has 8 and 3 in it."],
         [("B", 1, r"$$15-8-3=4$$")], "6"),
], check=[TOP, x_ms, corner, magic - (x_ms + 5) - x_ms], topics=[("N5", "5.6"), EQ]))

NIGHT = same("4+3*d/4", lambda d: F(5, 4) * (F(16, 5) + F(3, 5) * d), ("d",))
d_night = solve(lambda d: F(5, 4) * (F(16, 5) + F(3, 5) * d) == F(16, 5) + F(3, 5) * (d + 5) + F(4, 5), range(1, 200))
add("mockA", spec("mock", 5, "5.3", "Taxi fares by day and night", r"By day, a taxi fare for a trip of \(d\) km is \(F\) dollars, where $$F=3.2+0.6d.$$ At night, every fare is 25% more than the day fare for the same trip.", [
    part("a", r"Find the day fare for a trip of 10 km, in dollars.", 1, "5.3", num("9.2", u="$"),
         [r"Substitute \(d=10\).",
          r"\(3.2+0.6\times10\)."],
         [("B", 1, r"$$3.2+6=9.2$$")], "6.6"),
    part("b", r"Find a formula for the night fare, \(N\) dollars, in terms of \(d\). Simplify your answer.", 2, "5.3", expr(NIGHT, "4+0.75d", "d"),
         [r"25% more means multiplying by 1.25.",
          r"Expand \(1.25(3.2+0.6d)\)."],
         [("M", 1, r"$$N=1.25(3.2+0.6d)$$"), ("A", 1, r"$$N=4+0.75d$$")], "3.2+0.75*d"),
    part("c", r"A night trip of \(d\) km costs $0.80 more than a day trip that is 5 km longer. Find \(d\).", 4, "5.3", num("20", u="km"),
         [r"The day trip of \((d+5)\) km costs \(3.2+0.6(d+5)\) dollars.",
          r"Solve \(4+0.75d=3.2+0.6(d+5)+0.8\)."],
         [("M", 1, r"$$4+0.75d=3.2+0.6(d+5)+0.8$$"), ("M", 1, r"$$4+0.75d=7+0.6d$$"),
          ("M", 1, r"$$0.15d=3$$"), ("A", 1, r"$$d=20$$")], "15"),
], check=[F(16, 5) + 6, NIGHT, d_night], topics=[("N5", "5.3"), ("N3", "3.4"), EQ]))

# ============================================================ mock-only, batch B
STICKS = same("3*n+1", lambda n: 4 + 3 * (n - 1), ("n",))
ali_sq = solve(lambda n: (3 * n + 1) + (3 * (n + 5) + 1) == 119)
add("mockB", spec("mock", 4, "5.5", "Rows of matchstick squares", r"A row of 1 square uses 4 matchsticks, a row of 2 squares uses 7 matchsticks and a row of 3 squares uses 10 matchsticks.", [
    part("a", r"Find an expression, in terms of \(n\), for the number of matchsticks in a row of \(n\) squares.", 2, "5.5", expr(STICKS, "3n+1", "n"),
         [r"Each new square needs the same number of extra matchsticks.",
          r"The common difference is 3. Compare \(3n\) with 4, 7, 10."],
         [("M", 1, r"The common difference is 3."), ("A", 1, r"$$3n+1$$")], "4*n"),
    part("b", r"Ali makes a row of squares. Ben makes a row with 5 more squares than Ali's. Together they use 119 matchsticks. How many squares are in Ali's row?", 3, "5.5", num("17"),
         [r"Ben's row has \(n+5\) squares, so it uses \(3(n+5)+1\) matchsticks.",
          r"Solve \((3n+1)+(3n+16)=119\)."],
         [("M", 1, r"$$(3n+1)+3(n+5)+1=119$$"), ("M", 1, r"$$6n+17=119$$"), ("A", 1, r"$$n=17$$")], "22"),
], check=[STICKS, ali_sq], topics=[("N5", "5.5"), EQ]))

THIRD = same("x+8", lambda x: ((3 * x + 2) + (2 * x - 1) + (x + 5)) - (4 * x - 3) - (x + 1))
x_tri = solve(lambda x: 2 * (6 * x + 6) == 72)
add("mockB", spec("mock", 4, "5.6", "Two triangles with equal perimeters", r"Triangle \(T\) has sides \((3x+2)\) cm, \((2x-1)\) cm and \((x+5)\) cm. Triangle \(U\) has the same perimeter as triangle \(T\). Two of its sides are \((4x-3)\) cm and \((x+1)\) cm.", [
    part("a", r"Find an expression, in terms of \(x\), for the third side of triangle \(U\), in cm. Simplify your answer.", 2, "5.6", expr(THIRD, "x+8", "x"),
         [r"Find the perimeter of \(T\) first.",
          r"Third side \(=(6x+6)-(4x-3)-(x+1)\). Take care with the signs."],
         [("M", 1, r"Perimeter of \(T=6x+6\)."), ("A", 1, r"$$6x+6-4x+3-x-1=x+8$$")], "x+2"),
    part("b", r"The two perimeters add up to 72 cm. Find \(x\).", 2, "5.6", num("5"),
         [r"Each perimeter is \(6x+6\).",
          r"Solve \(2(6x+6)=72\)."],
         [("M", 1, r"$$12x+12=72$$"), ("A", 1, r"$$x=5$$")], "11"),
    part("c", r"Find the length of the longest side of triangle \(U\), in cm.", 1, "5.6", num("17", u="cm"),
         [r"Use \(x=5\) in all three sides of \(U\).",
          r"The sides are \(4x-3\), \(x+1\) and \(x+8\)."],
         [("B", 1, r"The sides are 17, 6 and 13 cm, so the longest is 17 cm.")], "13"),
], check=[THIRD, x_tri, max(4 * x_tri - 3, x_tri + 1, x_tri + 8)], topics=[("N5", "5.6"), EQ]))

K = same("6*x-5", lambda x: 4 * (4 * x + 1) - ((3 * x + 4) + (5 * x - 2) + (2 * x + 7)))
x_k = solve(lambda x: 6 * x - 5 == 25)
add("mockB", spec("mock", 4, "5.7", "A missing number and its mean", r"The mean of the four numbers \(3x+4\), \(5x-2\), \(2x+7\) and \(k\) is \(4x+1\).", [
    part("a", r"Find \(k\) in terms of \(x\). Simplify your answer.", 3, "5.7", expr(K, "6x-5", "x"),
         [r"The four numbers add up to \(4\) times the mean.",
          r"\(k=4(4x+1)-(3x+4)-(5x-2)-(2x+7)\)."],
         [("M", 1, r"Sum \(=4(4x+1)=16x+4\)."), ("M", 1, r"$$k=16x+4-(10x+9)$$"),
          ("A", 1, r"$$k=6x-5$$")], "6*x+13"),
    part("b", r"Given that \(k=25\), find the largest of the other three numbers.", 2, "5.7", num("23"),
         [r"Solve \(6x-5=25\) first.",
          r"Then work out \(3x+4\), \(5x-2\) and \(2x+7\)."],
         [("M", 1, r"$$x=5$$"), ("A", 1, r"The numbers are 19, 23 and 17, so the largest is 23.")], "19"),
], check=[K, max(3 * x_k + 4, 5 * x_k - 2, 2 * x_k + 7)], topics=[("N5", "5.7"), EQ]))

FIVE = same("5*(n+2)", lambda n: sum(n + i for i in range(5)), ("n",))
n5c = solve(lambda n: 5 * n + 10 == 4 * (n + 4) + 9, range(0, 100))
add("mockB", spec("mock", 4, "5.8", "Five consecutive numbers", r"Five consecutive whole numbers start with \(n\).", [
    part("a", r"Find their sum, in terms of \(n\), in fully factorised form.", 2, "5.8", alg("symbolic_equivalence", "5*(n+2)", "5(n+2)", variables=["n"], config={"form": "factorised_completely"}),
         [r"The numbers are \(n,\ n+1,\ n+2,\ n+3,\ n+4\).",
          r"The sum is \(5n+10\). Take out the common factor."],
         [("M", 1, r"$$5n+10$$"), ("A", 1, r"$$5(n+2)$$")], "5*n+2"),
    part("b", r"The sum of the five numbers is 9 more than 4 times the largest of them. Find the largest number.", 3, "5.8", num("19"),
         [r"The largest number is \(n+4\).",
          r"Solve \(5(n+2)=4(n+4)+9\)."],
         [("M", 1, r"$$5n+10=4n+25$$"), ("M", 1, r"$$n=15$$"), ("A", 1, r"$$n+4=19$$")], "15"),
], check=[FIVE, n5c + 4], topics=[("N5", "5.8"), EQ]))

SQ = same("6*x**2", lambda x: (3 * x) ** 2 - 3 * x ** 2)
x_sq = solve(lambda x: 6 * x * x == 96)
add("mockB", spec("mock", 4, "5.2", "Where the power goes", r"Take care with what each power applies to: \(3x^2\) means \(3\times x\times x\), but \((3x)^2\) means \(3x\times3x\).", [
    part("a", r"Simplify \((3x)^2-3x^2\).", 2, "5.2", expr(SQ, "6x^2", "x"),
         [r"\((3x)^2=9x^2\).",
          r"Subtract \(3x^2\) from \(9x^2\)."],
         [("M", 1, r"$$(3x)^2=9x^2$$"), ("A", 1, r"$$9x^2-3x^2=6x^2$$")], "0"),
    part("b", r"Find the positive value of \(x\) for which \((3x)^2-3x^2=96\).", 2, "5.2", num("4"),
         [r"Use part (a): \(6x^2=96\).",
          r"\(x^2=16\)."],
         [("M", 1, r"$$x^2=16$$"), ("A", 1, r"$$x=4$$")], "16"),
    part("c", r"For any \(x\) that is not zero, find the value of \(\frac{(2x)^3}{2x^3}\).", 1, "5.2", num("4"),
         [r"\((2x)^3=8x^3\).",
          r"Divide \(8x^3\) by \(2x^3\)."],
         [("B", 1, r"$$\frac{8x^3}{2x^3}=4$$")], "1"),
], check=[SQ, x_sq, F((2 * 3) ** 3, 2 * 3 ** 3)]))

S_TWO = same("11*(a+b)", lambda a, b: (10 * a + b) + (10 * b + a), ("a", "b"))
digits = [(a, b) for a in range(1, 10) for b in range(0, 10) if (10 * a + b) + (10 * b + a) == 121 and (10 * a + b) - (10 * b + a) == 27]
assert len(digits) == 1
count132 = sum(1 for a in range(1, 10) for b in range(1, 10) if 11 * (a + b) == 132)
add("mockB", spec("mock", 5, "5.8", "A number and its reverse", r"A two-digit number has tens digit \(a\) and units digit \(b\), so its value is \(10a+b\). Reversing the digits gives the number \(10b+a\).", [
    part("a", r"Find, in fully factorised form, the sum of the number and its reverse.", 2, "5.8", alg("symbolic_equivalence", S_TWO, "11(a+b)", variables=["a", "b"], config={"form": "factorised_completely"}),
         [r"Add \(10a+b\) and \(10b+a\).",
          r"\(11a+11b\) has a common factor."],
         [("M", 1, r"$$11a+11b$$"), ("A", 1, r"$$11(a+b)$$")], "10*a+10*b"),
    part("b", r"The sum of a two-digit number and its reverse is 121, and the number is 27 more than its reverse. Find the number.", 4, "5.8", num("74"),
         [r"From part (a), \(a+b=11\). In the same way, the difference \((10a+b)-(10b+a)\) is \(9(a-b)\).",
          r"Solve \(a+b=11\) and \(a-b=3\) together."],
         [("M", 1, r"$$11(a+b)=121\;\Rightarrow\;a+b=11$$"), ("M", 1, r"$$9(a-b)=27\;\Rightarrow\;a-b=3$$"),
          ("M", 1, r"Adding: \(2a=14\), so \(a=7\) and \(b=4\)."), ("A", 1, r"The number is 74.")], "47"),
    part("c", r"How many two-digit numbers with no zero digit have a sum with their reverse equal to 132?", 2, "5.8", num("7"),
         [r"\(11(a+b)=132\) means \(a+b=12\).",
          r"List the digit pairs from \(a=3\) to \(a=9\)."],
         [("M", 1, r"$$a+b=12$$"), ("A", 1, r"39, 48, 57, 66, 75, 84, 93: 7 numbers.")], "6"),
], check=[S_TWO, 10 * digits[0][0] + digits[0][1], count132], topics=[("N5", "5.8"), EQ]))

ROW1 = "(3*n+1)*x"
ROW2 = "(5*n+2)*x"
one_row = solve(lambda n: (3 * n + 1) * 4 == 208)
two_rows = solve(lambda n: (5 * n + 2) * 4 == 208)
add("mockB", spec("mock", 5, "5.4", "Fencing square pens", r"A farmer builds square pens, each of side \(x\) m, from straight pieces of fencing \(x\) m long. Neighbouring pens share a side. A row of 1 pen needs 4 pieces, and a row of 2 pens needs 7 pieces.", [
    part("a", r"Find an expression, in terms of \(n\) and \(x\), for the length of fencing, in m, for one row of \(n\) pens.", 2, "5.4", ex2(ROW1, "(3n+1)x", "n", "x"),
         [r"Each extra pen in the row needs 3 more pieces.",
          r"There are \(3n+1\) pieces, each \(x\) m long."],
         [("M", 1, r"\(3n+1\) pieces."), ("A", 1, r"$$(3n+1)x$$")], "3*n+1"),
    part("b", r"Instead he builds two rows of \(n\) pens, one row right behind the other, so the rows share their long side. Find an expression for the length of fencing, in m.", 2, "5.4", ex2(ROW2, "(5n+2)x", "n", "x"),
         [r"Count the pieces that run along the rows: there are 3 lines of \(n\) pieces.",
          r"Then count the pieces that run across: 2 in each of \(n+1\) lines."],
         [("M", 1, r"\(3n+2(n+1)=5n+2\) pieces."), ("A", 1, r"$$(5n+2)x$$")], "(6*n+2)*x"),
    part("c", r"He has 208 m of fencing and \(x=4\). He uses all of it to build one row of pens. How many pens does he build?", 2, "5.4", num("17"),
         [r"Solve \((3n+1)\times4=208\).",
          r"\(3n+1=52\)."],
         [("M", 1, r"$$3n+1=52$$"), ("A", 1, r"$$n=17$$")], "52"),
    part("d", r"With the same 208 m of fencing and \(x=4\), he uses all of it to build two rows of pens instead. How many more pens does he get than in part (c)?", 2, "5.4", num("3"),
         [r"Solve \((5n+2)\times4=208\) for the number of pens in each row.",
          r"Two rows hold \(2n\) pens. Compare with 17."],
         [("M", 1, r"$$5n+2=52\;\Rightarrow\;n=10$$"), ("A", 1, r"\(2\times10=20\) pens, which is \(20-17=3\) more.")], "7"),
], check=[same(ROW1, lambda n, x: (4 + 3 * (n - 1)) * x, ("n", "x")),
          same(ROW2, lambda n, x: (3 * n + 2 * (n + 1)) * x, ("n", "x")), one_row, 2 * two_rows - one_row],
    topics=[("N5", "5.4"), EQ]))

siti = solve(lambda x: x % 4 == 0 and F(3, 4) * x - 6 == F(1, 2) * x)
LEFT = same("3*x/4-6", lambda x: x - F(1, 4) * x - 6)
give = solve(lambda s: (F(1, 2) * siti + s) == 3 * (10 + F(1, 4) * siti - s), range(0, 100))
add("mockB", spec("mock", 5, "5.1", "Sharing stamps", r"Siti has \(x\) stamps. She gives one quarter of them to Ben, and then she gives 6 stamps to Chen.", [
    part("a", r"Find an expression, in terms of \(x\), for the number of stamps Siti has left.", 2, "5.1", expr(LEFT, r"\frac{3x}{4}-6", "x"),
         [r"After giving a quarter away she has \(\frac{3}{4}\) of her stamps.",
          r"Then subtract 6."],
         [("M", 1, r"$$x-\frac{x}{4}=\frac{3x}{4}$$"), ("A", 1, r"$$\frac{3x}{4}-6$$")], "x/4-6"),
    part("b", r"Siti now has half of the stamps she started with. Find \(x\).", 2, "5.1", num("24"),
         [r"Solve \(\frac{3x}{4}-6=\frac{x}{2}\).",
          r"Multiply both sides by 4 to clear the fractions."],
         [("M", 1, r"$$3x-24=2x$$"), ("A", 1, r"$$x=24$$")], "12"),
    part("c", r"Ben had 10 stamps before Siti's gift. Ben then gives some stamps back to Siti, and now Siti has 3 times as many stamps as Ben. How many stamps does Ben give back?", 3, "5.1", num("9"),
         [r"After part (b), Siti has 12 stamps and Ben has \(10+6=16\).",
          r"Let Ben give back \(s\) stamps and solve \(12+s=3(16-s)\)."],
         [("M", 1, r"Siti has 12 and Ben has 16."), ("M", 1, r"$$12+s=48-3s$$"), ("A", 1, r"$$s=9$$")], "4"),
], check=[LEFT, siti, give], topics=[("N5", "5.1"), ("N7", "7.3")]))
