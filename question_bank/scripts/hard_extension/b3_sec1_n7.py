# ruff: noqa: F405
"""Sec 1 N7 Equations: third hard extension (19 December 2026).

12 difficulty-4 and 8 difficulty-5 questions benchmarked against s2-l4-518. Every question
comes down to a linear equation in one unknown (fractional equations included). Answers are
recomputed below with exact fractions.

    python ext3.py b3_sec1_n7
"""
from h import *  # noqa: F403

LEVEL, TOPIC = "secondary_1", "n7"
SPECS = []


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


def grid(lo, hi, den):
    return [F(k, den) for k in range(lo * den, hi * den + 1)]


# ============================================================ challenge (end of lesson practice)
n1 = solve(lambda n: (50 * (2 * n + 3) + 20 * n) - (50 * n + 20 * (2 * n + 3)) == 360, range(0, 200))
add("challenge", spec("challenge", 4, "7.4", "Swapping the coins", "", single(
    r"A purse holds only 20-cent and 50-cent coins. The number of 20-cent coins is 3 more than twice the number of 50-cent coins. If every 20-cent coin were a 50-cent coin and every 50-cent coin were a 20-cent coin, the purse would hold $3.60 more. Find the total value of the coins in the purse, in dollars.",
    5, "7.4", num("8.70", u="$", accepted=["8.7"]),
    [r"Let there be \(n\) 50-cent coins, so \(2n+3\) 20-cent coins. Work in cents.",
     r"The swapped value minus the real value is 360 cents: \(\big(50(2n+3)+20n\big)-\big(50n+20(2n+3)\big)=360\)."],
    [("M", 1, r"Real value: \(50n+20(2n+3)=90n+60\) cents."), ("M", 1, r"Swapped value: \(50(2n+3)+20n=120n+150\) cents."),
     ("M", 1, r"$$30n+90=360$$"), ("M", 1, r"$$n=9$$"), ("A", 1, r"\(90(9)+60=870\) cents, which is $8.70.")], "11.40"),
    check=[F(90 * n1 + 60, 100)]))

a2 = solve(lambda a: 5 * (a + 6) == 3 * (a + 30), range(0, 100))
m2 = solve(lambda t: 3 * t == 2 * (t + 24), range(0, 200))
add("challenge", spec("challenge", 4, "7.3", "A mother's age", "", single(
    r"Ana's mother is 24 years older than Ana. In 6 years' time, Ana's age will be \(\frac{3}{5}\) of her mother's age. How old will Ana's mother be when Ana's age is \(\frac{2}{3}\) of hers?",
    5, "7.3", num("72", u="years"),
    [r"The age gap is always 24 years. Let Ana be \(a\) now: \(a+6=\frac{3}{5}(a+30)\). (You can check this, but the last step does not need it.)",
     r"At the later time, let Ana be \(t\) years old, so her mother is \(t+24\). Solve \(t=\frac{2}{3}(t+24)\)."],
    [("M", 1, r"The difference in ages never changes: 24 years."), ("M", 1, r"Let Ana be \(t\) at that time: \(t=\frac{2}{3}(t+24)\)."),
     ("M", 1, r"$$3t=2t+48$$"), ("M", 1, r"\(t=48\) (and Ana is \(30\) now, so this is 18 years from now)."), ("A", 1, r"Her mother will be \(48+24=72\).")], "48"),
    check=[m2 + 24]))
assert a2 == 30

p3 = solve(lambda p: 18 * p == 24 * (p - 40) + 120, range(41, 1000))
add("challenge", spec("challenge", 4, "7.4", "Cheaper pens", "", single(
    r"Mei had exactly enough money to buy 18 pens. The price of each pen then fell by 40 cents. With the same money she bought 24 pens and had $1.20 left over. Find the original price of one pen, in cents.",
    4, "7.4", num("140"),
    [r"Let the original price be \(p\) cents. Her money is \(18p\) cents.",
     r"Write her money a second way: 24 pens at \(p-40\) cents, plus 120 cents."],
    [("M", 1, r"$$18p=24(p-40)+120$$"), ("M", 1, r"$$18p=24p-840$$"), ("M", 1, r"$$6p=840$$"), ("A", 1, r"$$p=140$$")], "100"),
    check=[p3]))

x4 = solve(lambda x: F(3, 5) * (F(3, 4) * x + 30) == F(3, 5) * x, range(1, 1000))
add("challenge", spec("challenge", 5, "7.3", "A tank used twice", "", single(
    r"In the morning, \(\frac{1}{4}\) of the water in a tank was used and then 30 litres were added. In the afternoon, \(\frac{2}{5}\) of the water then in the tank was used. The tank was left with \(\frac{3}{5}\) of the amount it held at the start of the morning. How many litres did the tank hold at the start of the morning?",
    5, "7.3", num("120", u="litres"),
    [r"Let the tank start with \(x\) litres. After the morning it holds \(\frac{3}{4}x+30\).",
     r"In the afternoon \(\frac{3}{5}\) of that amount is left, and this equals \(\frac{3}{5}x\). What does that tell you about the amount after the morning?"],
    [("M", 1, r"After the morning: \(\frac{3}{4}x+30\)."), ("M", 1, r"$$\frac{3}{5}\left(\frac{3}{4}x+30\right)=\frac{3}{5}x$$"),
     ("M", 1, r"So the amount after the morning equals the starting amount: \(\frac{3}{4}x+30=x\)."),
     ("M", 1, r"$$\frac{1}{4}x=30$$"), ("A", 1, r"$$x=120$$")], "200"),
    check=[x4]))

# ============================================================ mock-only, batch A
r5 = solve(lambda r: 12 * r + 9 == 14 * r - 3, range(1, 100))
add("mockA", spec("mock", 4, "7.4", "Rows of chairs", r"A teacher arranges the students of a year group on rows of chairs in a hall. When she puts 12 students in each row, 9 students have no seat. When she puts 14 students in each row, every row is used and the last row has 3 empty chairs. (Each row can hold 14 chairs.)", [
    part("a", r"How many rows are there?", 3, "7.4", num("6"),
         [r"Let there be \(r\) rows. Count the students in two ways.",
          r"\(12r+9\) students, and also \(14r-3\) students."],
         [("M", 1, r"$$12r+9=14r-3$$"), ("M", 1, r"$$2r=12$$"), ("A", 1, r"$$r=6$$")], "3"),
    part("b", r"How many students are there?", 2, "7.4", num("81"),
         [r"Use either expression from part (a).",
          r"Check that the other expression gives the same number."],
         [("M", 1, r"$$12(6)+9$$"), ("A", 1, r"\(81\) (and \(14(6)-3=81\) as well).")], "75"),
], check=[r5, 12 * r5 + 9]))

x6 = solve(lambda x: F(3 * x - 1, 4) - F(x + 1, 3) == F(x - 2, 6) + 1, range(-50, 50))
k6 = solve(lambda k: F(2 * x6 + k, 3) == x6 - 1, range(-50, 50))
add("mockA", spec("mock", 4, "7.3", "Two equations with the same solution", "", [
    part("a", r"Solve \(\dfrac{3x-1}{4}-\dfrac{x+1}{3}=\dfrac{x-2}{6}+1\).", 3, "7.3", num("5"),
         [r"Multiply every term by 12, the LCM of 4, 3 and 6.",
          r"\(3(3x-1)-4(x+1)=2(x-2)+12\)."],
         [("M", 1, r"$$3(3x-1)-4(x+1)=2(x-2)+12$$"), ("M", 1, r"$$5x-7=2x+8$$"), ("A", 1, r"$$x=5$$")], "3"),
    part("b", r"The equation \(\dfrac{2x+k}{3}=x-1\) has the same solution as the equation in part (a). Find \(k\).", 2, "7.1", num("2"),
         [r"A solution makes the equation true. Put your answer from part (a) in for \(x\).",
          r"Solve \(\frac{10+k}{3}=4\)."],
         [("M", 1, r"$$\frac{10+k}{3}=4$$"), ("A", 1, r"$$k=2$$")], "-2"),
], check=[x6, k6]))

y7 = solve(lambda y: 10 + y == F(2, 5) * (40 + y), range(0, 100))
z7 = solve(lambda z: 10 - F(1, 4) * z + z == F(2, 5) * 40, grid(0, 40, 4))
add("mockA", spec("mock", 4, "7.4", "Strengthening a fruit drink", r"A jug holds 40 litres of a drink that is 25% fruit juice; the rest is water.", [
    part("a", r"How many litres of pure juice must be added to make the drink 40% juice?", 3, "7.4", num("10", u="litres"),
         [r"The jug holds \(10\) litres of juice now. Add \(y\) litres of juice: there is \(10+y\) litres of juice in \(40+y\) litres.",
          r"Solve \(10+y=\frac{2}{5}(40+y)\)."],
         [("M", 1, r"$$10+y=\frac{2}{5}(40+y)$$"), ("M", 1, r"$$50+5y=80+2y$$"), ("A", 1, r"$$y=10$$")], "6"),
    part("b", r"Instead, some of the drink is poured away and the same amount of pure juice is poured in, keeping 40 litres in the jug. The drink is now 40% juice. How many litres were poured away?", 2, "7.4", num("8", u="litres"),
         [r"Pouring away \(z\) litres of the drink removes \(\frac{1}{4}z\) litres of juice. Then \(z\) litres of juice go in.",
          r"Solve \(10-\frac{1}{4}z+z=16\)."],
         [("M", 1, r"$$10+\frac{3}{4}z=16$$"), ("A", 1, r"$$z=8$$")], "6"),
], check=[y7, z7], topics=[("N7", "7.4"), ("N3", "3.4")]))

d8 = solve(lambda d: F(d, 18) + F(d, 12) == 5, range(1, 200))
add("mockA", spec("mock", 4, "7.3", "There and back by bicycle", r"Siti cycles from her home to a lake at 18 km/h and back along the same road at 12 km/h. The two rides take 5 hours altogether.", [
    part("a", r"How far is the lake from her home?", 3, "7.3", num("36", u="km"),
         [r"Let the distance be \(d\) km. Time is distance divided by speed.",
          r"Solve \(\frac{d}{18}+\frac{d}{12}=5\) by multiplying by 36."],
         [("M", 1, r"$$\frac{d}{18}+\frac{d}{12}=5$$"), ("M", 1, r"$$2d+3d=180$$"), ("A", 1, r"$$d=36$$")], "30"),
    part("b", r"Find her average speed for the whole trip.", 2, "7.3", num("14.4", u="km/h"),
         [r"Average speed is total distance divided by total time; it is not the average of 18 and 12.",
          r"She rides \(2d\) km in 5 hours."],
         [("M", 1, r"Total distance \(72\) km in \(5\) hours."), ("A", 1, r"$$14.4$$")], "15"),
], check=[d8, F(2 * d8, 5)], topics=[("N7", "7.3"), ("N4", "4.3")]))

b9 = solve(lambda b: 3 * b - 24 + F(b + 24, 3) == 2 * (F(2, 3) * (b + 24)), range(1, 200))
k9 = solve(lambda k: 48 + k == 3 * (48 - k), range(0, 49))
add("mockA", spec("mock", 5, "7.4", "Two moves between boxes", r"Box A holds 3 times as many marbles as box B. First, 24 marbles are moved from A to B. Next, \(\frac{1}{3}\) of the marbles then in B are moved to A. Box A now holds twice as many marbles as box B.", [
    part("a", r"How many marbles did box B hold at the start?", 4, "7.4", num("24"),
         [r"Let B start with \(b\). After the first move, A has \(3b-24\) and B has \(b+24\).",
          r"After the second move, B keeps \(\frac{2}{3}(b+24)\) and A gains \(\frac{1}{3}(b+24)\). Set A equal to twice B."],
         [("M", 1, r"After move 1: A \(=3b-24\), B \(=b+24\)."), ("M", 1, r"After move 2: A \(=3b-24+\frac{1}{3}(b+24)\), B \(=\frac{2}{3}(b+24)\)."),
          ("M", 1, r"$$3b-24+\frac{1}{3}(b+24)=\frac{4}{3}(b+24)\;\Rightarrow\;3b-24=b+24$$"), ("A", 1, r"$$b=24$$")], "12"),
    part("b", r"How many marbles were in box A after the first move?", 1, "7.4", num("48"),
         [r"A started with \(3\times24\).",
          r"Subtract the 24 moved."],
         [("B", 1, r"$$72-24=48$$")], "72"),
    part("c", r"Suppose instead that, after the first move, some marbles were moved from B to A so that A held 3 times as many as B. How many marbles were moved?", 2, "7.4", num("24"),
         [r"After the first move, A and B each hold 48. Move \(k\) from B to A.",
          r"Solve \(48+k=3(48-k)\)."],
         [("M", 1, r"$$48+k=144-3k$$"), ("A", 1, r"$$k=24$$")], "12"),
], check=[b9, 3 * b9 - 24, k9]))

x10 = solve(lambda x: F(2, 3) * F(3, 5) * x - 12 == F(1, 4) * x, range(1, 1000))
s10 = x10 + 20
add("mockA", spec("mock", 5, "7.3", "Spending in three steps", r"Ravi spent \(\frac{2}{5}\) of his money on a book. He then spent \(\frac{1}{3}\) of the money he had left on a meal, and then $12 on a cinema ticket. He was left with \(\frac{1}{4}\) of the money he started with.", [
    part("a", r"How much money did Ravi start with?", 4, "7.3", num("80", u="$"),
         [r"Let him start with \(x\) dollars. After the book he has \(\frac{3}{5}x\); after the meal he keeps \(\frac{2}{3}\) of that.",
          r"Solve \(\frac{2}{3}\times\frac{3}{5}x-12=\frac{1}{4}x\)."],
         [("M", 1, r"After the book and meal: \(\frac{2}{3}\times\frac{3}{5}x=\frac{2}{5}x\)."), ("M", 1, r"$$\frac{2}{5}x-12=\frac{1}{4}x$$"),
          ("M", 1, r"$$\frac{3}{20}x=12$$"), ("A", 1, r"$$x=80$$")], "48"),
    part("b", r"How much did the meal cost?", 1, "7.3", num("16", u="$"),
         [r"After the book he had \(\frac{3}{5}\times80\).",
          r"The meal was \(\frac{1}{3}\) of that."],
         [("B", 1, r"\(\frac{1}{3}\times48=16\)")], "32"),
    part("c", r"His sister started with $20 more than Ravi. She spent the same fractions on a book and a meal, and then $12 on a ticket. What fraction of her starting money did she have left? Give your answer in its simplest form.", 2, "7.3", frac("7/25", r"\frac{7}{25}"),
         [r"She starts with $100 and keeps \(\frac{2}{5}\) of it after the book and meal.",
          r"Subtract $12, then compare with $100."],
         [("M", 1, r"\(\frac{2}{5}\times100-12=28\)"), ("A", 1, r"$$\frac{28}{100}=\frac{7}{25}$$")], "1/4"),
], check=[x10, F(1, 3) * F(3, 5) * x10, F(F(2, 5) * s10 - 12, s10)]))

y11 = solve(lambda y: y + (y + 4) + (2 * (y + 3) - 3) == 43, range(0, 50))
e11 = 2 * (y11 + 3) - 3
t11a = solve(lambda t: e11 - t == (y11 - t) + (y11 + 4 - t), range(0, 20))
t11b = solve(lambda t: e11 + t == F(3, 2) * (y11 + 4 + t), range(0, 50))
add("mockA", spec("mock", 5, "7.4", "Three siblings' ages", r"The ages of three siblings add up to 43. The middle child is 4 years older than the youngest. In 3 years' time, the eldest will be twice as old as the youngest will be then.", [
    part("a", r"How old is the youngest now?", 4, "7.4", num("9", u="years"),
         [r"Let the youngest be \(y\). In 3 years the eldest will be \(2(y+3)\), so the eldest is \(2(y+3)-3\) now.",
          r"Add the three ages and set the total to 43."],
         [("M", 1, r"Eldest now: \(2(y+3)-3=2y+3\)."), ("M", 1, r"$$y+(y+4)+(2y+3)=43$$"), ("M", 1, r"$$4y=36$$"), ("A", 1, r"$$y=9$$")], "10"),
    part("b", r"How many years ago was the eldest's age equal to the sum of the other two siblings' ages?", 2, "7.4", num("1", u="years"),
         [r"The ages now are 9, 13 and 21. Go back \(t\) years.",
          r"Solve \(21-t=(9-t)+(13-t)\)."],
         [("M", 1, r"$$21-t=22-2t$$"), ("A", 1, r"$$t=1$$")], "2"),
    part("c", r"In how many years' time will the eldest be \(\frac{3}{2}\) times as old as the middle child?", 2, "7.3", num("3", u="years"),
         [r"In \(t\) years the eldest is \(21+t\) and the middle child is \(13+t\).",
          r"Solve \(2(21+t)=3(13+t)\)."],
         [("M", 1, r"$$42+2t=39+3t$$"), ("A", 1, r"$$t=3$$")], "6"),
], check=[y11, t11a, t11b]))

t12 = solve(lambda t: F(1, 6) + t * (F(1, 6) + F(1, 4)) == 1, grid(0, 20, 12))
b12 = solve(lambda b: F(4, 6) + F(b, 4) == 1, grid(0, 10, 12))
c12 = solve(lambda c: c * (F(1, 6) + F(1, 4) - F(1, 12)) == 1, grid(0, 20, 12))
add("mockA", spec("mock", 5, "7.3", "Filling a tank with two pipes", r"Pipe A alone fills an empty tank in 6 hours. Pipe B alone fills it in 4 hours. So in one hour, A fills \(\frac{1}{6}\) of the tank and B fills \(\frac{1}{4}\) of it.", [
    part("a", r"Starting with an empty tank, pipe A is opened. One hour later pipe B is opened too. How many hours after A was opened is the tank full?", 3, "7.3", num("3", u="hours"),
         [r"After one hour, \(\frac{1}{6}\) of the tank is full. Let both pipes then run for \(t\) hours.",
          r"Solve \(\frac{1}{6}+t\left(\frac{1}{6}+\frac{1}{4}\right)=1\)."],
         [("M", 1, r"$$\frac{1}{6}+\frac{5}{12}t=1$$"), ("M", 1, r"$$\frac{5}{12}t=\frac{5}{6}\;\Rightarrow\;t=2$$"), ("A", 1, r"Total \(1+2=3\) hours.")], "2"),
    part("b", r"Another day, both pipes are opened together on an empty tank. After a while pipe B is turned off, and A carries on alone. The tank is full exactly 4 hours after the start. For how many minutes was pipe B open?", 2, "7.3", num("80", u="minutes"),
         [r"Pipe A runs the whole 4 hours. Let B run for \(b\) hours.",
          r"Solve \(\frac{4}{6}+\frac{b}{4}=1\), then change hours to minutes."],
         [("M", 1, r"$$\frac{b}{4}=\frac{1}{3}\;\Rightarrow\;b=\frac{4}{3}$$"), ("A", 1, r"\(\frac{4}{3}\) hours is 80 minutes.")], "60"),
    part("c", r"A drain empties a full tank in 12 hours. With A, B and the drain all open from the start, how many hours does the empty tank take to fill?", 2, "7.3", num("3", u="hours"),
         [r"In one hour the tank gains \(\frac{1}{6}+\frac{1}{4}-\frac{1}{12}\).",
          r"Simplify that fraction, then solve \(c\times(\text{that fraction})=1\)."],
         [("M", 1, r"$$\frac{2+3-1}{12}=\frac{1}{3}$$"), ("A", 1, r"$$c=3$$")], "2.4"),
], check=[1 + t12, b12 * 60, c12], topics=[("N7", "7.3"), ("N4", "4.1")]))

# ============================================================ mock-only, batch B
w13 = solve(lambda w: (2 * w + 3) - 5 == w + 4, range(1, 100))
add("mockB", spec("mock", 4, "7.4", "Turning a rectangle into a square", r"A rectangle is 3 cm longer than twice its width. If its length is shortened by 5 cm and its width is increased by 4 cm, it becomes a square.", [
    part("a", r"Find the width of the rectangle.", 3, "7.4", num("6", u="cm"),
         [r"Let the width be \(w\) cm, so the length is \(2w+3\) cm.",
          r"The new length and new width are equal: \(2w+3-5=w+4\)."],
         [("M", 1, r"$$2w-2=w+4$$"), ("M", 1, r"Collect the \(w\) terms on one side."), ("A", 1, r"$$w=6$$")], "15"),
    part("b", r"Find the area of the square.", 2, "7.4", num("100", u="cm²"),
         [r"Its side is \(w+4\).",
          r"Square the side."],
         [("M", 1, r"Side \(=10\) cm."), ("A", 1, r"$$10^2=100$$")], "90"),
], check=[w13, (w13 + 4) ** 2]))

x14 = solve(lambda x: F(5 * x - 2, 6) - F(x + 4, 4) == F(x - 1, 3), range(-50, 50))
m14 = solve(lambda m: F(x14 + m, 2) == F(3 * x14 - m, 5), grid(-20, 20, 7))
add("mockB", spec("mock", 4, "7.3", "A shared solution and a fraction", "", [
    part("a", r"Solve \(\dfrac{5x-2}{6}-\dfrac{x+4}{4}=\dfrac{x-1}{3}\).", 3, "7.3", num("4"),
         [r"Multiply every term by 12.",
          r"\(2(5x-2)-3(x+4)=4(x-1)\)."],
         [("M", 1, r"$$2(5x-2)-3(x+4)=4(x-1)$$"), ("M", 1, r"$$7x-16=4x-4$$"), ("A", 1, r"$$x=4$$")], "-4"),
    part("b", r"The equation \(\dfrac{x+m}{2}=\dfrac{3x-m}{5}\) has the same solution as the equation in part (a). Find \(m\). Give your answer as a fraction.", 2, "7.1", frac("4/7", r"\frac{4}{7}"),
         [r"Put the solution from part (a) in for \(x\).",
          r"Solve \(5(4+m)=2(12-m)\)."],
         [("M", 1, r"$$20+5m=24-2m$$"), ("A", 1, r"$$m=\frac{4}{7}$$")], "4/3"),
], check=[x14, m14]))

x15 = solve(lambda x: 9 * F(4, 5) * x - 6 * x == 78, range(1, 500))
p15 = solve(lambda p: F(4, 5) * x15 * p - 6 * x15 == 130, range(1, 100))
add("mockB", spec("mock", 4, "7.4", "Spoiled fruit", r"A stall owner buys some mangoes at $6 per kg. One fifth of them spoil and are thrown away. She sells the rest at $9 per kg and makes a profit of $78.", [
    part("a", r"How many kilograms of mangoes did she buy?", 3, "7.4", num("65", u="kg"),
         [r"Let her buy \(x\) kg. She sells \(\frac{4}{5}x\) kg.",
          r"Profit is takings minus cost: \(9\times\frac{4}{5}x-6x=78\)."],
         [("M", 1, r"$$\frac{36}{5}x-6x=78$$"), ("M", 1, r"$$\frac{6}{5}x=78$$"), ("A", 1, r"$$x=65$$")], "52"),
    part("b", r"At what price per kg would she have to sell the good mangoes to make a profit of $130?", 2, "7.4", num("10", u="$"),
         [r"She has \(52\) kg to sell and her cost is \(6\times65\).",
          r"Solve \(52p-390=130\)."],
         [("M", 1, r"$$52p=520$$"), ("A", 1, r"$$p=10$$")], "12"),
], check=[x15, p15]))

r16 = solve(lambda r: F(r, 12) + F(10 - r, 6) == 1, grid(0, 10, 2))
add("mockB", spec("mock", 4, "7.3", "Running and walking", r"Jun travels 10 km to school. He runs part of the way at 12 km/h and walks the rest at 6 km/h. The whole journey takes 1 hour.", [
    part("a", r"How far does he run?", 3, "7.3", num("8", u="km"),
         [r"Let him run \(r\) km, so he walks \(10-r\) km.",
          r"Solve \(\frac{r}{12}+\frac{10-r}{6}=1\) by multiplying by 12."],
         [("M", 1, r"$$\frac{r}{12}+\frac{10-r}{6}=1$$"), ("M", 1, r"$$r+20-2r=12$$"), ("A", 1, r"$$r=8$$")], "2"),
    part("b", r"For how many minutes does he walk?", 2, "7.3", num("20", u="minutes"),
         [r"He walks \(2\) km at 6 km/h.",
          r"Change the time in hours into minutes."],
         [("M", 1, r"\(\frac{2}{6}=\frac{1}{3}\) hour"), ("A", 1, r"$$20$$")], "40"),
], check=[r16, F(10 - r16, 6) * 60], topics=[("N7", "7.3"), ("N4", "4.3")]))

a17 = solve(lambda a: a - 3 == 0, range(-10, 11))  # (a-3)x = 4 has no solution only when a-3 = 0
x17 = solve(lambda x: 5 * x + 6 == 3 * (x + 2) + 4, range(-20, 21))
a17c = solve(lambda a: a * (-2) + 6 == 3 * (-2 + 2) + 4, range(-10, 11))
add("mockB", spec("mock", 4, "7.1", "An equation with a letter", r"Consider the equation \(ax+6=3(x+2)+4\), where \(a\) is a constant.", [
    part("a", r"Find the value of \(a\) for which the equation has no solution.", 2, "7.1", num("3"),
         [r"Expand and collect: \((a-3)x=4\).",
          r"When is \((a-3)x=4\) impossible for every \(x\)?"],
         [("M", 1, r"$$(a-3)x=4$$"), ("A", 1, r"If \(a=3\) the left side is always \(0\), so there is no solution.")], "0"),
    part("b", r"Solve the equation when \(a=5\).", 1, "7.2", num("2"),
         [r"\((5-3)x=4\).",
          r"Divide by 2."],
         [("B", 1, r"$$x=2$$")], "4"),
    part("c", r"Find the value of \(a\) for which the solution is \(x=-2\).", 2, "7.1", num("1"),
         [r"Substitute \(x=-2\) into \((a-3)x=4\).",
          r"Solve \(-2(a-3)=4\)."],
         [("M", 1, r"$$-2(a-3)=4$$"), ("A", 1, r"$$a=1$$")], "5"),
], check=[a17, x17, a17c]))

u18 = solve(lambda u: 7 * (11 * u + 3) == 4 * (11 * u + 30), range(0, 7))
u18b = solve(lambda u: 11 * u + 30 == 6 * (2 * u + 3) + 11, range(0, 7))
add("mockB", spec("mock", 5, "7.4", "Reversing the digits", r"A two-digit number has a tens digit that is 3 more than its units digit. Let the units digit be \(u\), so the number is \(10(u+3)+u=11u+30\).", [
    part("a", r"When the digits are reversed, the new number is \(\frac{4}{7}\) of the original number. Find the original number.", 4, "7.4", num("63"),
         [r"The reversed number has tens digit \(u\) and units digit \(u+3\), so it is \(11u+3\).",
          r"Solve \(7(11u+3)=4(11u+30)\)."],
         [("M", 1, r"Reversed number: \(10u+(u+3)=11u+3\)."), ("M", 1, r"$$77u+21=44u+120$$"), ("M", 1, r"$$33u=99\;\Rightarrow\;u=3$$"), ("A", 1, r"The number is \(63\).")], "36"),
    part("b", r"A different number of the same kind is 11 more than 6 times the sum of its digits. Find this number.", 2, "7.4", num("41"),
         [r"The sum of the digits is \(u+(u+3)=2u+3\).",
          r"Solve \(11u+30=6(2u+3)+11\)."],
         [("M", 1, r"$$11u+30=12u+29$$"), ("A", 1, r"\(u=1\), so the number is \(41\).")], "52"),
    part("c", r"For every number of this kind, the original number minus the reversed number is always the same. Find this difference.", 1, "7.4", num("27"),
         [r"Subtract \(11u+3\) from \(11u+30\).",
          r"The \(u\) terms cancel."],
         [("B", 1, r"$$(11u+30)-(11u+3)=27$$")], "30"),
], check=[11 * u18 + 30, 11 * u18b + 30, 27]))

p19 = solve(lambda p: F(6, 5) * p - 15 == F(21, 20) * p, range(1, 1000))
q19 = solve(lambda q: F(5, 4) * q * F(4, 5) - 6 == 54, range(1, 1000))
add("mockB", spec("mock", 5, "7.4", "Price changes in two steps", r"A shop changes its prices in two steps.", [
    part("a", r"The price of a lamp was raised by 20%. The new price was then cut by $15. The final price was 5% more than the original price. Find the original price.", 3, "7.4", num("100", u="$"),
         [r"Let the original price be \(p\). After the rise it is \(1.2p\).",
          r"Solve \(1.2p-15=1.05p\)."],
         [("M", 1, r"$$1.2p-15=1.05p$$"), ("M", 1, r"$$0.15p=15$$"), ("A", 1, r"$$p=100$$")], "300"),
    part("b", r"The price of a fan was raised by 25%. The new price was then reduced by 20%, and finally $6 was taken off. The final price was $54. Find the original price.", 2, "7.4", num("60", u="$"),
         [r"A 25% rise multiplies by \(1.25\); a 20% cut multiplies by \(0.8\).",
          r"What is \(1.25\times0.8\)? Then solve for \(q\)."],
         [("M", 1, r"\(1.25\times0.8=1\), so after the two percentage changes the price is back to \(q\)."), ("A", 1, r"$$q-6=54\;\Rightarrow\;q=60$$")], "54"),
    part("c", r"For the lamp in part (a), by how many dollars should the raised price have been cut so that the final price equalled the original price?", 2, "7.4", num("20", u="$"),
         [r"The raised price was \(1.2\times100\).",
          r"Cut it back down to the original price."],
         [("M", 1, r"Raised price \(=120\)."), ("A", 1, r"$$120-100=20$$")], "15"),
], check=[p19, q19, F(6, 5) * p19 - p19], topics=[("N7", "7.4"), ("N3", "3.4")]))

x20 = solve(lambda x: (x - (F(x, 3) + 2)) - ((x - (F(x, 3) + 2)) / 4 + 3) == F(x, 3) + 2 + 2, range(1, 500))
P20 = F(x20, 3) + 2
L20 = x20 - P20
Q20 = L20 / 4 + 3
R20 = L20 - Q20
add("mockB", spec("mock", 5, "7.3", "Sharing a sack of rice", r"A sack of rice is shared by three families. Family P takes \(\frac{1}{3}\) of the rice plus 2 kg. Family Q takes \(\frac{1}{4}\) of what is left plus 3 kg. Family R takes all the rest, which is 2 kg more than family P's share.", [
    part("a", r"How many kilograms of rice were in the sack?", 4, "7.3", num("51", u="kg"),
         [r"Let the sack hold \(x\) kg. P takes \(\frac{x}{3}+2\), leaving \(\frac{2x}{3}-2\).",
          r"Q takes \(\frac{1}{4}\left(\frac{2x}{3}-2\right)+3\). R's share is what is left after Q; set it equal to P's share plus 2."],
         [("M", 1, r"After P: \(\frac{2x}{3}-2\) kg left."), ("M", 1, r"R gets \(\frac{3}{4}\left(\frac{2x}{3}-2\right)-3=\frac{x}{2}-\frac{9}{2}\)."),
          ("M", 1, r"$$\frac{x}{2}-\frac{9}{2}=\frac{x}{3}+4$$"), ("A", 1, r"$$\frac{x}{6}=\frac{17}{2}\;\Rightarrow\;x=51$$")], "48"),
    part("b", r"How many kilograms does family Q take?", 1, "7.3", num("11", u="kg"),
         [r"After P takes 19 kg, 32 kg are left.",
          r"\(\frac{1}{4}\times32+3\)."],
         [("B", 1, r"$$8+3=11$$")], "8"),
    part("c", r"Family R then gives some rice to family Q so that they have equal amounts. How many kilograms does R give?", 2, "7.4", num("5", u="kg"),
         [r"R has \(21\) kg and Q has \(11\) kg.",
          r"Solve \(11+g=21-g\)."],
         [("M", 1, r"$$11+g=21-g$$"), ("A", 1, r"$$g=5$$")], "10"),
], check=[x20, Q20, (R20 - Q20) / 2]))
