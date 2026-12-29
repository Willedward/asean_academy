# ruff: noqa: F405
"""Sec 1 N3 Percentage: third hard extension (18 December 2026).

12 difficulty-4 and 8 difficulty-5 questions benchmarked against s2-l4-518 (set up and solve
an equation from the conditions). Answers are recomputed below with exact fractions.

    python ext3.py b3_sec1_n3
"""
from h import *  # noqa: F403

LEVEL, TOPIC = "secondary_1", "n3"
SPECS = []
EQ = ("N7", "7.4")


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


def solve(pred, values=range(1, 100000)):
    found = [v for v in values if pred(v)]
    assert len(found) == 1, found
    return found[0]


def pc(n):
    return F(n, 100)


# ============================================================ challenge (end of lesson practice)
cost = solve(lambda c: c * pc(140) * pc(85) == 238)
add("challenge", spec("challenge", 4, "3.5", "Mark-up, then a discount", "", single(
    r"A shop sets its price for a jacket 40% above the cost price. In a sale it gives 15% off this price, and the jacket sells for $238. Find the profit as a percentage of the cost price.",
    4, "3.5", num("19", u="%"),
    [r"Work backwards: $238 is 85% of the marked price, and the marked price is 140% of the cost price.",
     r"Find the cost price, then the profit \(238-\text{cost}\) as a percentage of the cost."],
    [("M", 1, r"Marked price \(=238\div0.85=280\)."), ("M", 1, r"Cost price \(=280\div1.4=200\)."),
     ("M", 1, r"Profit \(=238-200=38\)."), ("A", 1, r"$$\frac{38}{200}\times100\%=19\%$$")], "25"),
    check=[(238 - cost) / cost * 100]))

cyc25 = 1200 * pc(40)
cyc26 = 1200 * pc(110) * pc(45)
add("challenge", spec("challenge", 4, "3.4", "Cycling to school", "", single(
    r"In 2025, 1200 students attended a school and 40% of them cycled to school. In 2026, the number of students rose by 10%, and the percentage who cycled rose by 5 percentage points. Find the percentage increase in the number of students who cycled.",
    4, "3.4", num("23.75", u="%"),
    [r"In 2026 there were 110% of 1200 students, and \(40+5=45\%\) of them cycled.",
     r"Compare the number of cyclists in 2026 with the 480 cyclists in 2025."],
    [("M", 1, r"2025: \(0.4\times1200=480\) cyclists."), ("M", 1, r"2026: \(0.45\times1320=594\) cyclists."),
     ("M", 1, r"$$\frac{594-480}{480}\times100\%$$"), ("A", 1, r"$$23.75\%$$")], "5"),
    check=[(cyc26 - cyc25) / cyc25 * 100]))

c_cmp = solve(lambda c: c * pc(80) * pc(125) + c * pc(80) + c == 280)
add("challenge", spec("challenge", 4, "3.2", "Three linked amounts", "", single(
    r"\(A\) is 25% more than \(B\), and \(B\) is 20% less than \(C\). Given that \(A+B+C=280\), find \(B\).",
    4, "3.2", num("80"),
    [r"Write everything in terms of \(C\): \(B=0.8C\) and \(A=1.25B\).",
     r"\(A=1.25\times0.8C=C\), so solve \(C+0.8C+C=280\)."],
    [("M", 1, r"$$A=1.25\times0.8C=C$$"), ("M", 1, r"$$2.8C=280$$"), ("M", 1, r"$$C=100$$"),
     ("A", 1, r"$$B=0.8\times100=80$$")], "100"),
    check=[c_cmp * pc(80)], topics=[("N3", "3.2"), EQ]))

sugar = 400 * pc(15)
evap = 400 - sugar / pc(20)
added = solve(lambda s: (sugar + s) / (400 - evap + s) == pc(25), range(0, 500))
add("challenge", spec("challenge", 5, "3.6", "Sugar syrup", r"Mei has 400 g of a sugar solution that is 15% sugar by mass.", [
    part("a", r"She heats it so that some water evaporates, and the solution becomes 20% sugar. How much water evaporates, in g?", 2, "3.6", num("100", u="g"),
         [r"The mass of sugar stays at 15% of 400 g.",
          r"After heating, that sugar is 20% of the new mass."],
         [("M", 1, r"Sugar \(=60\) g; new mass \(=60\div0.2=300\) g."), ("A", 1, r"$$400-300=100$$")], "20"),
    part("b", r"She then adds sugar to the 300 g of solution until it is 25% sugar. How much sugar does she add, in g?", 3, "3.6", num("20", u="g"),
         [r"Adding \(s\) g of sugar adds \(s\) g to the sugar and to the total mass.",
          r"Solve \(\frac{60+s}{300+s}=\frac{1}{4}\)."],
         [("M", 1, r"$$\frac{60+s}{300+s}=\frac{1}{4}$$"), ("M", 1, r"$$240+4s=300+s$$"), ("A", 1, r"$$s=20$$")], "15"),
], check=[evap, added], topics=[("N3", "3.6"), ("N7", "7.3")]))

# ============================================================ mock-only, batch A
p2 = solve(lambda x: 50 * pc(60) + 75 * pc(x) == 125 * pc(72), range(0, 101))
add("mockA", spec("mock", 4, "3.1", "Two exam papers", r"Ali's exam has two papers. Paper 1 is marked out of 50 and Paper 2 out of 75. Ali scores 60% on Paper 1, and 72% on the exam overall.", [
    part("a", r"Find his percentage score on Paper 2.", 4, "3.1", num("80", u="%"),
         [r"Work in marks: the whole exam is out of 125.",
          r"Find his total marks and his Paper 1 marks; the rest came from Paper 2."],
         [("M", 1, r"Total: \(0.72\times125=90\) marks."), ("M", 1, r"Paper 1: \(0.6\times50=30\) marks."),
          ("M", 1, r"Paper 2: \(90-30=60\) marks."), ("A", 1, r"$$\frac{60}{75}\times100\%=80\%$$")], "84"),
    part("b", r"Mei also scored 60% on Paper 1. How many marks did she need on Paper 2 to score 80% overall?", 2, "3.1", num("70"),
         [r"80% of 125 is the total she needed.",
          r"Subtract her 30 marks from Paper 1."],
         [("M", 1, r"$$0.8\times125=100$$"), ("A", 1, r"$$100-30=70$$")], "60"),
], check=[p2, 125 * pc(80) - 30]))

town_a = solve(lambda a: a * pc(160) - 2000 == pc(120) * (a + 2000), range(100, 100000, 100))
add("mockA", spec("mock", 4, "3.3", "People moving between towns", r"The population of town \(B\) is 160% of the population of town \(A\). Then 2000 people move from town \(B\) to town \(A\), and the population of town \(B\) becomes 120% of the population of town \(A\).", [
    part("a", r"Find the population of town \(A\) before the move.", 4, "3.3", num("11000"),
         [r"Let town \(A\) have \(a\) people, so town \(B\) has \(1.6a\).",
          r"After the move: \(1.6a-2000=1.2(a+2000)\)."],
         [("M", 1, r"$$1.6a-2000=1.2(a+2000)$$"), ("M", 1, r"$$1.6a-2000=1.2a+2400$$"),
          ("M", 1, r"$$0.4a=4400$$"), ("A", 1, r"$$a=11\,000$$")], "10000"),
    part("b", r"Find the population of town \(B\) after the move.", 1, "3.3", num("15600"),
         [r"Town \(B\) had 160% of 11 000 people.",
          r"Subtract the 2000 who moved."],
         [("B", 1, r"$$17\,600-2000=15\,600$$")], "17600"),
], check=[town_a, town_a * pc(160) - 2000], topics=[("N3", "3.3"), EQ]))

orig = solve(lambda p: p * pc(110) * pc(109) == F(2398, 10))
add("mockA", spec("mock", 4, "3.5", "Service charge and GST", r"A restaurant adds a 10% service charge to the price of a meal. Then 9% GST is added to the total. A family's final bill is $239.80.", [
    part("a", r"Find the price of the meal before the service charge and GST, in dollars.", 3, "3.5", num("200", u="$"),
         [r"The final bill is 109% of 110% of the price.",
          r"Divide 239.80 by 1.09 and then by 1.1."],
         [("M", 1, r"Before GST: \(239.80\div1.09=220\)."), ("M", 1, r"$$220\div1.1$$"), ("A", 1, r"$$200$$")], "199.83"),
    part("b", r"Find the amount of GST paid, in dollars.", 2, "3.5", num("19.8", u="$"),
         [r"GST is charged on the price after the service charge.",
          r"Find 9% of $220."],
         [("M", 1, r"$$0.09\times220$$"), ("A", 1, r"$$19.80$$")], "18"),
], check=[orig, orig * pc(110) * pc(9)]))

sales = solve(lambda s: 1000 + pc(4) * (s - 10000) == 1800, range(10000, 100000, 100))
add("mockA", spec("mock", 4, "3.6", "Salary and commission", r"A salesman is paid $1000 a month, plus 4% commission on the value of his sales above $10 000 in that month.", [
    part("a", r"In March he earns $1800 altogether. Find the value of his sales in March, in dollars.", 3, "3.6", num("30000", u="$"),
         [r"His commission in March was \(1800-1000\) dollars.",
          r"That is 4% of the sales above $10 000."],
         [("M", 1, r"Commission \(=800\), so the sales above $10 000 were \(800\div0.04=20\,000\)."),
          ("M", 1, r"$$10\,000+20\,000$$"), ("A", 1, r"$$30\,000$$")], "20000"),
    part("b", r"In April his sales are 25% higher than in March. Find his total pay in April, in dollars.", 2, "3.6", num("2100", u="$"),
         [r"April sales \(=1.25\times30\,000\).",
          r"Commission is paid only on the part above $10 000."],
         [("M", 1, r"Sales \(=37\,500\); commission \(=0.04\times27\,500=1100\)."), ("A", 1, r"$$1000+1100=2100$$")], "2250"),
], check=[sales, 1000 + pc(4) * (sales * pc(125) - 10000)], topics=[("N3", "3.6"), EQ]))

x_ud = solve(lambda x: pc(100 + x) * pc(100 - x) == pc(96), range(1, 100))
add("mockA", spec("mock", 5, "3.4", "Up and down by the same percentage", r"The price of an item is increased by \(x\)%. The new price is then decreased by \(x\)%. The final price is 4% lower than the original price.", [
    part("a", r"Find \(x\).", 4, "3.4", num("20"),
         [r"Start with a price of $100. After both changes it is \(100\times\frac{100+x}{100}\times\frac{100-x}{100}\), which must be 96.",
          r"Try \(x=10\): \(1.1\times0.9=0.99\), a 1% fall. The fall is \(\left(\frac{x}{100}\right)^2\) as a fraction of the price."],
         [("M", 1, r"The overall multiplier is \(\frac{(100+x)(100-x)}{10\,000}=0.96\)."),
          ("M", 1, r"Testing \(x=10\) gives 0.99, a fall of \(0.01=\left(\frac{10}{100}\right)^2\)."),
          ("M", 1, r"So \(\left(\frac{x}{100}\right)^2=0.04\), and \(\frac{x}{100}=0.2\)."),
          ("A", 1, r"$$x=20$$")], "2"),
    part("b", r"Another item costs $350. Its price is first decreased by \(x\)% and then increased by \(x\)%, using your value of \(x\). Find its final price, in dollars.", 2, "3.4", num("336", u="$"),
         [r"Multiply by 0.8 and then by 1.2.",
          r"The order of the two changes does not matter."],
         [("M", 1, r"$$350\times0.8\times1.2$$"), ("A", 1, r"$$336$$")], "350"),
    part("c", r"A third price is increased by \(2x\)% and then decreased by \(x\)%. Find the overall percentage increase.", 2, "3.4", num("12", u="%"),
         [r"With \(x=20\), multiply by 1.4 and then by 0.8.",
          r"\(1.4\times0.8=1.12\)."],
         [("M", 1, r"$$1.4\times0.8=1.12$$"), ("A", 1, r"An increase of 12%.")], "20"),
], check=[x_ud, 350 * pc(100 - x_ud) * pc(100 + x_ud), (pc(100 + 2 * x_ud) * pc(100 - x_ud) - 1) * 100],
    topics=[("N3", "3.4"), ("N1", "1.2")]))

n_cls = solve(lambda n: pc(40) * n + 6 == pc(50) * (n + 6))
girls = pc(40) * n_cls + 6
boys = n_cls + 6 - girls
left_b = solve(lambda b: girls / (girls + boys - b) == pc(60), range(0, 30))
add("mockA", spec("mock", 5, "3.1", "Girls in a class", r"In a class, 40% of the students are girls. Then 6 more girls join the class, and now 50% of the students are girls.", [
    part("a", r"How many students were in the class at first?", 3, "3.1", num("30"),
         [r"Let there be \(n\) students at first, so \(0.4n\) girls.",
          r"Solve \(0.4n+6=0.5(n+6)\)."],
         [("M", 1, r"$$0.4n+6=0.5(n+6)$$"), ("M", 1, r"$$0.1n=3$$"), ("A", 1, r"$$n=30$$")], "60"),
    part("b", r"After the 6 girls join, some boys leave the class, and now 60% of the students are girls. How many boys leave?", 3, "3.1", num("6"),
         [r"After part (a) there are 18 girls and 18 boys.",
          r"Let \(b\) boys leave and solve \(\frac{18}{36-b}=0.6\)."],
         [("M", 1, r"There are 18 girls and 18 boys."), ("M", 1, r"$$36-b=18\div0.6=30$$"), ("A", 1, r"$$b=6$$")], "3"),
    part("c", r"By what percentage did the number of girls increase from the start?", 1, "3.1", num("50", u="%"),
         [r"There were 12 girls at first and 18 at the end.",
          r"Find the increase as a percentage of 12."],
         [("B", 1, r"$$\frac{6}{12}\times100\%=50\%$$")], "6"),
], check=[n_cls, left_b, (girls - pc(40) * n_cls) / (pc(40) * n_cls) * 100], topics=[("N3", "3.1"), EQ]))

money = solve(lambda m: m * pc(70) * pc(75) == 210)
shoes = money * pc(70) * pc(25)
add("mockA", spec("mock", 5, "3.5", "Spending in stages", r"Siti spends 30% of her money on a bag. She then spends 25% of the money she has left on shoes. She now has $210.", [
    part("a", r"How much money did Siti have at first, in dollars?", 3, "3.5", num("400", u="$"),
         [r"$210 is 75% of the money left after buying the bag.",
          r"Work backwards: \(210\div0.75\div0.7\)."],
         [("M", 1, r"After the bag: \(210\div0.75=280\)."), ("M", 1, r"$$280\div0.7$$"), ("A", 1, r"$$400$$")], "420"),
    part("b", r"Find the price of the shoes, in dollars.", 2, "3.5", num("70", u="$"),
         [r"The shoes cost 25% of the money left after the bag.",
          r"Find 25% of $280."],
         [("M", 1, r"$$0.25\times280$$"), ("A", 1, r"$$70$$")], "100"),
    part("c", r"She returns the shoes and is refunded 90% of their price. What percentage of her original money does she now have?", 2, "3.5", num("68.25", u="%"),
         [r"She gets back 90% of $70.",
          r"Add this to $210 and write the total as a percentage of $400."],
         [("M", 1, r"$$210+63=273$$"), ("A", 1, r"$$\frac{273}{400}\times100\%=68.25\%$$")], "52.5"),
], check=[money, shoes, (210 + shoes * pc(90)) / money * 100]))

sal = solve(lambda s: s * pc(110) + 330 == s * F(1155, 1000), range(100, 100000, 10))
add("mockA", spec("mock", 5, "3.6", "A salary over three years", r"Ben's monthly salary went up by 10% from 2024 to 2025. From 2025 to 2026 it went up by a further $330. His 2026 salary is 15.5% more than his 2024 salary.", [
    part("a", r"Find Ben's monthly salary in 2024, in dollars.", 4, "3.6", num("6000", u="$"),
         [r"Let the 2024 salary be \(s\). The 2025 salary is \(1.1s\).",
          r"Solve \(1.1s+330=1.155s\)."],
         [("M", 1, r"2026 salary \(=1.1s+330\)."), ("M", 1, r"$$1.1s+330=1.155s$$"),
          ("M", 1, r"$$0.055s=330$$"), ("A", 1, r"$$s=6000$$")], "3000"),
    part("b", r"Find his monthly salary in 2026, in dollars.", 1, "3.6", num("6930", u="$"),
         [r"Use \(1.155s\) or \(1.1s+330\).",
          r"\(1.1\times6000=6600\)."],
         [("B", 1, r"$$6600+330=6930$$")], "6600"),
    part("c", r"In 2027 his monthly salary is $7260. Find the percentage increase from 2024 to 2027.", 2, "3.6", num("21", u="%"),
         [r"Compare 2027 with 2024, not with 2026.",
          r"The increase is \(7260-6000\)."],
         [("M", 1, r"$$\frac{1260}{6000}\times100\%$$"), ("A", 1, r"$$21\%$$")], "4.76"),
], check=[sal, sal * F(1155, 1000), F(7260 - sal, sal) * 100], topics=[("N3", "3.6"), EQ]))

# ============================================================ mock-only, batch B
price = solve(lambda p: 8 * p * pc(80) - 6 * p == 12)
add("mockB", spec("mock", 4, "3.2", "Two shirt offers", r"Two shops sell the same shirt at the same usual price. Shop \(A\) gives 20% off every shirt. Shop \(B\) gives one shirt free for every 3 bought, so 4 shirts cost the price of 3. Ali buys 8 shirts. Shop \(A\) would charge him $12 more than shop \(B\).", [
    part("a", r"Find the usual price of one shirt, in dollars.", 3, "3.2", num("30", u="$"),
         [r"Let the usual price be \(p\). At shop \(A\), 8 shirts cost \(0.8\times8p\); at shop \(B\) they cost \(6p\).",
          r"Solve \(6.4p-6p=12\)."],
         [("M", 1, r"Shop \(A\): \(6.4p\). Shop \(B\): \(6p\)."), ("M", 1, r"$$0.4p=12$$"), ("A", 1, r"$$p=30$$")], "12"),
    part("b", r"Find shop \(B\)'s saving on 8 shirts as a percentage of their usual total price.", 2, "3.2", num("25", u="%"),
         [r"He pays for 6 of the 8 shirts.",
          r"The saving is the price of 2 shirts out of 8."],
         [("M", 1, r"$$\frac{2}{8}\times100\%$$"), ("A", 1, r"$$25\%$$")], "33.3"),
], check=[price, F(2, 8) * 100], topics=[("N3", "3.2"), EQ]))

savings = solve(lambda s: s * pc(3) - s * F(25, 1000) == 36, range(100, 100000, 100))
add("mockB", spec("mock", 4, "3.4", "A rise in the interest rate", r"A bank raises its yearly interest rate on savings from 2.5% to 3%.", [
    part("a", r"Find the percentage increase in the interest rate.", 2, "3.4", num("20", u="%"),
         [r"The rate rises by 0.5 percentage points.",
          r"Write 0.5 as a percentage of 2.5."],
         [("M", 1, r"$$\frac{0.5}{2.5}\times100\%$$"), ("A", 1, r"$$20\%$$")], "0.5"),
    part("b", r"Because of the rise, the interest on Mei's savings for one year goes up by $36. How much has she saved, in dollars?", 3, "3.4", num("7200", u="$"),
         [r"The extra interest is 0.5% of her savings.",
          r"Solve \(0.005S=36\)."],
         [("M", 1, r"$$0.03S-0.025S=36$$"), ("M", 1, r"$$0.005S=36$$"), ("A", 1, r"$$S=7200$$")], "1200"),
], check=[F(5, 10) / F(25, 10) * 100, savings], topics=[("N3", "3.4"), EQ]))

c1 = solve(lambda c: c * pc(120) == 480)
c2 = solve(lambda c: c * pc(80) == 480)
add("mockB", spec("mock", 4, "3.6", "Two phones at the same price", r"A trader sells two phones for $480 each. On the first phone he makes a profit of 20% of its cost price. On the second phone he makes a loss of 20% of its cost price.", [
    part("a", r"Find the total cost price of the two phones, in dollars.", 3, "3.6", num("1000", u="$"),
         [r"$480 is 120% of the first cost price and 80% of the second.",
          r"Find each cost price, then add."],
         [("M", 1, r"First: \(480\div1.2=400\)."), ("M", 1, r"Second: \(480\div0.8=600\)."), ("A", 1, r"$$400+600=1000$$")], "960"),
    part("b", r"Find his overall percentage loss.", 2, "3.6", num("4", u="%"),
         [r"He receives $960 in total.",
          r"Loss as a percentage of the total cost price."],
         [("M", 1, r"Loss \(=1000-960=40\)."), ("A", 1, r"$$\frac{40}{1000}\times100\%=4\%$$")], "0"),
], check=[c1 + c2, F(c1 + c2 - 960, c1 + c2) * 100]))

tiles = solve(lambda n: pc(35) * n - 26 == pc(22) * n)
add("mockB", spec("mock", 4, "3.1", "Replacing blue tiles", r"On a floor, 35% of the tiles are blue. Then 26 blue tiles are replaced by white tiles, and now 22% of the tiles are blue.", [
    part("a", r"How many tiles are on the floor?", 3, "3.1", num("200"),
         [r"The number of tiles does not change, only their colours.",
          r"26 tiles are \(35\%-22\%=13\%\) of the floor."],
         [("M", 1, r"$$0.35N-26=0.22N$$"), ("M", 1, r"$$0.13N=26$$"), ("A", 1, r"$$N=200$$")], "74"),
    part("b", r"How many white tiles must now be replaced by blue tiles so that exactly half of the tiles are blue?", 2, "3.1", num("56"),
         [r"There are 44 blue tiles now.",
          r"Half of 200 is 100."],
         [("M", 1, r"Blue now: \(0.22\times200=44\)."), ("A", 1, r"$$100-44=56$$")], "50"),
], check=[tiles, tiles // 2 - pc(22) * tiles], topics=[("N3", "3.1"), EQ]))

rev = 40000 * pc(125) * pc(88)
att = solve(lambda a: pc(125) * pc(88) * pc(a) == pc(132), range(1, 300))
add("mockB", spec("mock", 4, "3.3", "Ticket prices and attendance", r"This year a theatre's ticket price is 125% of last year's price, but the number of tickets sold is 12% lower. Last year, ticket sales brought in $40 000.", [
    part("a", r"Find this year's ticket sales, in dollars.", 2, "3.3", num("44000", u="$"),
         [r"Sales = price \(\times\) number of tickets.",
          r"Multiply 40 000 by 1.25 and by 0.88."],
         [("M", 1, r"$$40\,000\times1.25\times0.88$$"), ("A", 1, r"$$44\,000$$")], "45200"),
    part("b", r"Next year the price stays the same as this year. By what percentage must the number of tickets sold rise, compared with this year, for sales to be 132% of last year's?", 4, "3.3", num("20", u="%"),
         [r"Next year's sales must be \(1.32\times40\,000=52\,800\).",
          r"Compare 52 800 with this year's $44 000: the price is the same, so the number of tickets must grow in the same ratio."],
         [("M", 1, r"Target sales \(=52\,800\)."), ("M", 1, r"$$\frac{52\,800}{44\,000}=1.2$$"),
          ("M", 1, r"The number of tickets must be multiplied by 1.2."), ("A", 1, r"A rise of 20%.")], "32"),
], check=[rev, att - 100]))

h0 = solve(lambda h: h * pc(250) * pc(140) == 70)
h3 = h0 * pc(525)
add("mockB", spec("mock", 5, "3.3", "A fast-growing plant", r"In its first month, a plant's height increases by 150%. In its second month, its height increases by 40%. It is then 70 cm tall.", [
    part("a", r"Find the plant's height at the start, in cm.", 3, "3.3", num("20", u="cm"),
         [r"An increase of 150% means the height becomes 250% of what it was.",
          r"Work backwards: \(70\div1.4\div2.5\)."],
         [("M", 1, r"After month 1: \(70\div1.4=50\) cm."), ("M", 1, r"$$50\div2.5$$"), ("A", 1, r"$$20$$")], "35"),
    part("b", r"Find the percentage increase in height over the two months.", 2, "3.3", num("250", u="%"),
         [r"Compare 70 cm with the height at the start.",
          r"The increase is 50 cm."],
         [("M", 1, r"$$\frac{70-20}{20}\times100\%$$"), ("A", 1, r"$$250\%$$")], "190"),
    part("c", r"At the end of the third month, the plant's height is 525% of its height at the start. Find the percentage increase in height during the third month.", 3, "3.3", num("50", u="%"),
         [r"525% of 20 cm is the height after three months.",
          r"Compare it with the 70 cm at the end of month 2."],
         [("M", 1, r"Height \(=5.25\times20=105\) cm."), ("M", 1, r"$$\frac{105-70}{70}\times100\%$$"), ("A", 1, r"$$50\%$$")], "75"),
], check=[h0, (70 - h0) / h0 * 100, (h3 - 70) / 70 * 100]))

B0 = solve(lambda b: b + 30 == pc(120) * (pc(120) * b - 30))
A0 = B0 * pc(120)
more = solve(lambda m: B0 + 30 + m == pc(150) * (A0 - 30 - m), range(0, 200))
add("mockB", spec("mock", 5, "3.2", "Water in two tanks", r"Tank \(A\) holds 20% more water than tank \(B\). After 30 litres are poured from tank \(A\) into tank \(B\), tank \(B\) holds 20% more water than tank \(A\).", [
    part("a", r"How much water did tank \(B\) hold at first, in litres?", 4, "3.2", num("150", u="litres"),
         [r"Let \(B\) hold \(b\) litres, so \(A\) holds \(1.2b\). After pouring, \(A\) has \(1.2b-30\) and \(B\) has \(b+30\).",
          r"Solve \(b+30=1.2(1.2b-30)\)."],
         [("M", 1, r"$$b+30=1.2(1.2b-30)$$"), ("M", 1, r"$$b+30=1.44b-36$$"),
          ("M", 1, r"$$0.44b=66$$"), ("A", 1, r"$$b=150$$")], "180"),
    part("b", r"How much water did tank \(A\) hold at first, in litres?", 1, "3.2", num("180", u="litres"),
         [r"Tank \(A\) held 20% more than tank \(B\).",
          r"\(1.2\times150\)."],
         [("B", 1, r"$$1.2\times150=180$$")], "150"),
    part("c", r"How many more litres must then be poured from tank \(A\) into tank \(B\) so that tank \(B\) holds 50% more water than tank \(A\)?", 3, "3.2", num("18", u="litres"),
         [r"After the first pouring, \(A\) has 150 litres and \(B\) has 180 litres, 330 litres in total.",
          r"If \(B\) is 150% of \(A\), then \(A\) holds \(\frac{2}{5}\) of the total."],
         [("M", 1, r"Total \(=330\) litres, which stays the same."), ("M", 1, r"\(A\) must hold \(\frac{2}{5}\times330=132\) litres."),
          ("A", 1, r"$$150-132=18$$")], "15"),
], check=[B0, A0, more], topics=[("N3", "3.2"), EQ]))

boys_s = solve(lambda b: pc(60) * b + pc(30) * (200 - b) == pc(45) * 200, range(0, 201))
girls_f = pc(30) * (200 - boys_s)
x_join = solve(lambda x: 90 + pc(x) * 40 == F(240, 2), range(0, 101))
add("mockB", spec("mock", 5, "3.1", "A football survey", r"In a survey of 200 students, 45% like football. 60% of the boys and 30% of the girls like football.", [
    part("a", r"How many boys took part in the survey?", 4, "3.1", num("100"),
         [r"Let there be \(b\) boys and \(200-b\) girls. 45% of 200 is 90 students.",
          r"Solve \(0.6b+0.3(200-b)=90\)."],
         [("M", 1, r"$$0.6b+0.3(200-b)=90$$"), ("M", 1, r"$$0.3b+60=90$$"), ("M", 1, r"$$0.3b=30$$"),
          ("A", 1, r"$$b=100$$")], "150"),
    part("b", r"What fraction of the students who like football are girls? Give your answer in its simplest form.", 2, "3.1", frac("1/3", r"\frac{1}{3}"),
         [r"There are 100 girls and 30% of them like football.",
          r"Compare with the 90 students who like football."],
         [("M", 1, r"30 girls like football."), ("A", 1, r"$$\frac{30}{90}=\frac{1}{3}$$")], "3/10"),
    part("c", r"40 more girls then join the survey, and exactly half of all the students now like football. What percentage of the new girls like football?", 3, "3.1", num("75", u="%"),
         [r"There are now 240 students, so 120 must like football.",
          r"The new girls must add \(120-90=30\) football fans out of 40."],
         [("M", 1, r"Half of 240 is 120."), ("M", 1, r"30 of the 40 new girls like football."),
          ("A", 1, r"$$\frac{30}{40}\times100\%=75\%$$")], "50"),
], check=[boys_s, girls_f / 90, x_join], topics=[("N3", "3.1"), EQ]))
