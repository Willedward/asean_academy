# ruff: noqa: F405
"""Sec 1 N2 Ratio and proportion: third hard extension (19 December 2026).

12 difficulty-4 and 8 difficulty-5 questions benchmarked against s2-l4-518. Each question
turns ratio conditions into an equation in one unknown. Answers are recomputed below with
exact fractions.

    python ext3.py b3_sec1_n2
"""
from h import *  # noqa: F403

LEVEL, TOPIC = "secondary_1", "n2"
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


def simplest(a, b):
    a, b = F(a), F(b)
    r = a / b
    return f"{r.numerator}:{r.denominator}"


def grid(lo, hi, den):
    return [F(k, den) for k in range(lo * den, hi * den + 1)]


# ============================================================ challenge (end of lesson practice)
k1 = solve(lambda k: 5 * (5 * k - 6) == 7 * (3 * k + 6), range(1, 200))
add("challenge", spec("challenge", 4, "2.3", "A changing audience", "", single(
    r"In a hall, the ratio of boys to girls is \(5:3\). Then 6 boys leave and 6 girls arrive, and the ratio of boys to girls becomes \(7:5\). How many children are in the hall?",
    4, "2.3", num("144"),
    [r"Let there be \(5k\) boys and \(3k\) girls. The total does not change, since 6 leave and 6 arrive.",
     r"Solve \(\frac{5k-6}{3k+6}=\frac{7}{5}\)."],
    [("M", 1, r"$$5(5k-6)=7(3k+6)$$"), ("M", 1, r"$$25k-30=21k+42$$"), ("M", 1, r"$$k=18$$"), ("A", 1, r"$$8\times18=144$$")], "72"),
    check=[8 * k1]))

# x:y = 2/3 : 3/4 = 8:9 and y:z = 1.5:2 = 9:12
assert simplest(F(2, 3), F(3, 4)) == "8:9" and simplest(F(3, 2), 2) == "3:4"
k2 = solve(lambda k: 29 * k == 116, range(1, 50))
add("challenge", spec("challenge", 4, "2.1", "Linking two ratios with fractions", "", single(
    r"Three numbers \(x\), \(y\) and \(z\) satisfy \(x:y=\frac{2}{3}:\frac{3}{4}\) and \(y:z=1.5:2\). Their sum is 116. Find \(z\).",
    5, "2.1", num("48"),
    [r"Write each ratio with whole numbers: \(x:y=8:9\) and \(y:z=3:4\).",
     r"Make the \(y\) terms match: \(y:z=9:12\), so \(x:y:z=8:9:12\)."],
    [("M", 1, r"\(x:y=8:9\) (multiply by 12)."), ("M", 1, r"\(y:z=3:4=9:12\)."), ("M", 1, r"\(x:y:z=8:9:12\), 29 parts in all."),
     ("M", 1, r"One part is \(116\div29=4\)."), ("A", 1, r"$$z=12\times4=48$$")], "64"),
    check=[12 * k2]))

k3 = solve(lambda k: 7 * (7 * k - 18) == 5 * (5 * k + 18), range(1, 200))
add("challenge", spec("challenge", 4, "2.3", "Swapping a ratio round", "", single(
    r"Amir and Bala share some money in the ratio \(7:5\). Amir then gives Bala $18, and the ratio of Amir's money to Bala's becomes \(5:7\). How much money did Amir have at first?",
    4, "2.3", num("63", u="$"),
    [r"Let Amir have \(7k\) and Bala \(5k\).",
     r"Solve \(7(7k-18)=5(5k+18)\)."],
    [("M", 1, r"$$\frac{7k-18}{5k+18}=\frac{5}{7}$$"), ("M", 1, r"$$49k-126=25k+90$$"), ("M", 1, r"$$k=9$$"), ("A", 1, r"$$7\times9=63$$")], "36"),
    check=[7 * k3]))

k4 = solve(lambda k: 2 * 3 * k == 5 * k + 10, range(1, 200))
x4 = solve(lambda x: 3 * (3 * k4 + x) == 2 * (5 * k4 + 10), range(0, 200))
add("challenge", spec("challenge", 5, "2.3", "Red and blue counters", "", single(
    r"A bag holds red and blue counters in the ratio \(4:5\). One quarter of the red counters are taken out and 10 blue counters are put in. The ratio of red to blue counters is now \(1:2\). How many red counters must now be put in to make the ratio of red to blue \(2:3\)?",
    4, "2.3", num("10"),
    [r"Let there be \(4k\) red and \(5k\) blue at first. After the changes there are \(3k\) red and \(5k+10\) blue.",
     r"Solve \(2(3k)=5k+10\), then work out how many red counters are needed for \(2:3\)."],
    [("M", 1, r"$$2\times3k=5k+10\;\Rightarrow\;k=10$$"), ("M", 1, r"Now there are 30 red and 60 blue."),
     ("M", 1, r"$$\frac{30+x}{60}=\frac{2}{3}$$"), ("A", 1, r"$$x=10$$")], "20"),
    check=[x4]))

# ============================================================ mock-only, batch A
kA1 = min(F(30, 1), F(50, 2), F(120, 4))
add("mockA", spec("mock", 4, "2.3", "Mixing concrete", r"Concrete is made from cement, sand and gravel in the ratio \(1:2:4\) by mass. A builder has 30 kg of cement, 50 kg of sand and 120 kg of gravel.", [
    part("a", r"What is the greatest mass of concrete she can make?", 3, "2.3", num("175", u="kg"),
         [r"One part of the ratio can be at most 30 kg (cement), \(50\div2\) kg (sand) or \(120\div4\) kg (gravel).",
          r"The smallest of these limits the mix. There are 7 parts in all."],
         [("M", 1, r"Limits per part: 30, 25 and 30 kg."), ("M", 1, r"Sand limits the mix: 1 part \(=25\) kg."), ("A", 1, r"$$7\times25=175$$")], "200"),
    part("b", r"How many more kilograms of sand would she need to use all of her cement?", 2, "2.3", num("10", u="kg"),
         [r"Using 30 kg of cement means 1 part is 30 kg.",
          r"Compare the sand needed with the 50 kg she has."],
         [("M", 1, r"Sand needed: \(2\times30=60\) kg."), ("A", 1, r"$$60-50=10$$")], "5"),
], check=[7 * kA1, 2 * 30 - 50]))

kA2 = solve(lambda k: 3 * (5 * k + 6) == 4 * (3 * k + 6), range(1, 100))
add("mockA", spec("mock", 4, "2.2", "Enlarging a rectangle", r"The length and width of a rectangle are in the ratio \(5:3\). When both the length and the width are increased by 6 cm, the ratio becomes \(4:3\).", [
    part("a", r"Find the original length.", 3, "2.3", num("10", u="cm"),
         [r"Let the length be \(5k\) and the width \(3k\).",
          r"Solve \(3(5k+6)=4(3k+6)\)."],
         [("M", 1, r"$$15k+18=12k+24$$"), ("M", 1, r"$$k=2$$"), ("A", 1, r"$$5\times2=10$$")], "16"),
    part("b", r"Find the ratio of the original area to the new area, in its simplest form.", 2, "2.2", ratio("5:16"),
         [r"The original rectangle is 10 cm by 6 cm; the new one is 16 cm by 12 cm.",
          r"Simplify \(60:192\)."],
         [("M", 1, r"Areas: \(60\) and \(192\)."), ("A", 1, r"$$60:192=5:16$$")], "5:8"),
], check=[5 * kA2, simplest(5 * kA2 * 3 * kA2, (5 * kA2 + 6) * (3 * kA2 + 6))], topics=[("N2", "2.2"), ("G5", "5.1")]))

kA3 = solve(lambda k: 6 * k - 3 * k == 45, range(1, 100))
add("mockA", spec("mock", 4, "2.1", "Shares in a fraction ratio", r"Three friends share some money in the ratio \(\frac{1}{2}:\frac{1}{3}:\frac{1}{4}\). The largest share is $45 more than the smallest share.", [
    part("a", r"How much money is shared altogether?", 4, "2.1", num("195", u="$"),
         [r"Multiply each term by 12 to get a whole-number ratio.",
          r"The ratio is \(6:4:3\). The difference between the largest and smallest is 3 parts."],
         [("M", 1, r"$$\frac{1}{2}:\frac{1}{3}:\frac{1}{4}=6:4:3$$"), ("M", 1, r"\(3\) parts \(=45\)."), ("M", 1, r"1 part \(=15\)."), ("A", 1, r"$$13\times15=195$$")], "135"),
    part("b", r"Find the middle share.", 1, "2.1", num("60", u="$"),
         [r"The middle share is 4 parts.",
          r"\(4\times15\)."],
         [("B", 1, r"$$60$$")], "65"),
], check=[13 * kA3, 4 * kA3]))

kA4 = solve(lambda k: 5 * (k + 10) == 2 * (4 * k + 10), range(1, 100))
tA4 = solve(lambda t: 4 * kA4 - t == 7 * (kA4 - t), range(0, 10))
add("mockA", spec("mock", 4, "2.3", "A father and son", r"The ratio of a boy's age to his father's age is \(1:4\). In 10 years' time the ratio will be \(2:5\).", [
    part("a", r"How old is the boy now?", 3, "2.3", num("10", u="years"),
         [r"Let the boy be \(k\) and his father \(4k\).",
          r"Solve \(5(k+10)=2(4k+10)\)."],
         [("M", 1, r"$$5k+50=8k+20$$"), ("M", 1, r"$$3k=30$$"), ("A", 1, r"$$k=10$$")], "20"),
    part("b", r"How many years ago was the father 7 times as old as the boy?", 2, "2.3", num("5", u="years"),
         [r"The boy is 10 and his father is 40. Go back \(t\) years.",
          r"Solve \(40-t=7(10-t)\)."],
         [("M", 1, r"$$40-t=70-7t$$"), ("A", 1, r"$$t=5$$")], "6"),
], check=[kA4, tA4], topics=[("N2", "2.3"), ("N7", "7.4")]))

xA5 = solve(lambda x: F(7, 8) * x + F(1, 4) * (20 - x) == 10, grid(0, 20, 8))
wA5 = solve(lambda w: 3 * 10 == 2 * (10 + w), range(0, 50))
add("mockA", spec("mock", 5, "2.3", "Blending two drinks", r"Jug P holds a drink with milk and water in the ratio \(7:1\). Jug Q holds a drink with milk and water in the ratio \(1:3\). Some of each are poured into a bowl to make 20 litres of drink with equal amounts of milk and water.", [
    part("a", r"How many litres come from jug P?", 4, "2.3", num("8", u="litres"),
         [r"Let \(x\) litres come from P, so \(20-x\) come from Q. A litre from P is \(\frac{7}{8}\) milk; a litre from Q is \(\frac{1}{4}\) milk.",
          r"The bowl must hold 10 litres of milk: \(\frac{7}{8}x+\frac{1}{4}(20-x)=10\)."],
         [("M", 1, r"Milk from P: \(\frac{7}{8}x\); milk from Q: \(\frac{1}{4}(20-x)\)."), ("M", 1, r"$$\frac{7}{8}x+\frac{1}{4}(20-x)=10$$"),
          ("M", 1, r"$$7x+40-2x=80$$"), ("A", 1, r"$$x=8$$")], "12"),
    part("b", r"Find the ratio of the milk that came from P to the milk that came from Q, in its simplest form.", 2, "2.2", ratio("7:3"),
         [r"From P: \(\frac{7}{8}\times8\) litres. From Q: \(\frac{1}{4}\times12\) litres.",
          r"Write the two amounts as a ratio."],
         [("M", 1, r"Milk from P: 7 L; from Q: 3 L."), ("A", 1, r"$$7:3$$")], "2:3"),
    part("c", r"How many litres of water must be added to the bowl to make the ratio of milk to water \(2:3\)?", 2, "2.3", num("5", u="litres"),
         [r"The bowl has 10 L of milk and 10 L of water. Add \(w\) litres of water.",
          r"Solve \(3\times10=2(10+w)\)."],
         [("M", 1, r"$$30=20+2w$$"), ("A", 1, r"$$w=5$$")], "15"),
], check=[xA5, simplest(F(7, 8) * xA5, F(1, 4) * (20 - xA5)), wA5]))

kA6 = solve(lambda k: 2 * (3 * k + 6) == 3 * (3 * k - 6), range(1, 100))
add("mockA", spec("mock", 5, "2.3", "Passing on stickers", r"Ann, Ben and Cai share some stickers in the ratio \(2:3:5\). Cai then gives \(\frac{1}{5}\) of her stickers to Ann. After that, Ben gives 6 stickers to Ann. The ratio of Ann's stickers to Ben's stickers is now \(3:2\).", [
    part("a", r"How many stickers are there altogether?", 4, "2.3", num("100"),
         [r"Let them start with \(2k\), \(3k\) and \(5k\). Cai gives away \(\frac{1}{5}\times5k=k\).",
          r"At the end Ann has \(3k+6\) and Ben has \(3k-6\). Use the ratio \(3:2\)."],
         [("M", 1, r"After Cai: Ann \(3k\), Ben \(3k\), Cai \(4k\)."), ("M", 1, r"After Ben: Ann \(3k+6\), Ben \(3k-6\)."),
          ("M", 1, r"$$2(3k+6)=3(3k-6)\;\Rightarrow\;k=10$$"), ("A", 1, r"$$10k=100$$")], "50"),
    part("b", r"Find the final ratio of Ann's stickers to Cai's stickers, in its simplest form.", 2, "2.2", ratio("9:10"),
         [r"At the end Ann has \(3k+6\) and Cai has \(4k\), with \(k=10\).",
          r"Simplify \(36:40\)."],
         [("M", 1, r"Ann 36, Cai 40."), ("A", 1, r"$$36:40=9:10$$")], "3:4"),
    part("c", r"How many stickers must Cai now give to Ben so that they have the same number?", 1, "2.3", num("8"),
         [r"Ben has 24 and Cai has 40.",
          r"Half the difference moves."],
         [("B", 1, r"$$(40-24)\div2=8$$")], "16"),
], check=[10 * kA6, simplest(3 * kA6 + 6, 4 * kA6), (4 * kA6 - (3 * kA6 - 6)) / 2]))

kA7 = solve(lambda k: (4 * 3 * k + 3 * 5 * k) - (7 * 3 * k + 5 * k) == 40, range(1, 200))
apple, pear = 3 * kA7, 5 * kA7
xA7 = solve(lambda x: 11 * (apple + x) == 9 * (pear - x), range(0, 200))
nA7 = solve(lambda n: n * (pear - xA7) == 11 * (apple + xA7), range(1, 50))
add("mockA", spec("mock", 5, "2.3", "Apples and pears", r"At a market the prices of an apple and a pear are in the ratio \(3:5\). Ali buys 4 apples and 3 pears. Ben buys 7 apples and 1 pear. Ali pays 40 cents more than Ben.", [
    part("a", r"Find the price of a pear, in cents.", 3, "2.3", num("200"),
         [r"Let an apple cost \(3k\) cents and a pear \(5k\) cents.",
          r"Ali pays \(27k\) and Ben pays \(26k\)."],
         [("M", 1, r"Ali: \(12k+15k=27k\). Ben: \(21k+5k=26k\)."), ("M", 1, r"$$27k-26k=40\;\Rightarrow\;k=40$$"), ("A", 1, r"$$5\times40=200$$")], "120"),
    part("b", r"Later the price of an apple rises by \(x\) cents and the price of a pear falls by \(x\) cents. The ratio of the prices becomes \(9:11\). Find \(x\).", 3, "2.3", num("24"),
         [r"An apple was 120 cents and a pear 200 cents.",
          r"Solve \(11(120+x)=9(200-x)\)."],
         [("M", 1, r"$$11(120+x)=9(200-x)$$"), ("M", 1, r"$$1320+11x=1800-9x$$"), ("A", 1, r"$$20x=480\;\Rightarrow\;x=24$$")], "40"),
    part("c", r"At the new prices, how many pears cost the same as 11 apples?", 1, "2.3", num("9"),
         [r"The new prices are in the ratio \(9:11\).",
          r"11 apples cost \(11\times9\) parts."],
         [("B", 1, r"\(11\times144=1584=9\times176\), so 9 pears.")], "11"),
], check=[pear, xA7, nA7], topics=[("N2", "2.3"), ("N7", "7.4")]))

TA8 = solve(lambda t: F(4, 9) * t - F(5, 12) * t == 12, range(1, 2000))
add("mockA", spec("mock", 5, "2.3", "Two ways to share", r"A sum of money is to be shared by Dina, Eli and Fay. If it is shared in the ratio \(2:3:4\), Fay gets $12 more than if it is shared in the ratio \(3:4:5\).", [
    part("a", r"Find the sum of money.", 4, "2.3", num("432", u="$"),
         [r"Let the sum be \(T\). Fay gets \(\frac{4}{9}T\) one way and \(\frac{5}{12}T\) the other way.",
          r"Solve \(\frac{4}{9}T-\frac{5}{12}T=12\)."],
         [("M", 1, r"Fay's shares: \(\frac{4}{9}T\) and \(\frac{5}{12}T\)."), ("M", 1, r"$$\frac{16T-15T}{36}=12$$"),
          ("M", 1, r"$$\frac{T}{36}=12$$"), ("A", 1, r"$$T=432$$")], "144"),
    part("b", r"How much more does Dina get when the money is shared in the ratio \(3:4:5\) than in the ratio \(2:3:4\)?", 2, "2.3", num("12", u="$"),
         [r"Dina gets \(\frac{2}{9}\times432\) one way and \(\frac{3}{12}\times432\) the other way.",
          r"Subtract."],
         [("M", 1, r"\(96\) and \(108\)."), ("A", 1, r"$$108-96=12$$")], "24"),
    part("c", r"Eli's share is the same both ways. Find Eli's share.", 1, "2.3", num("144", u="$"),
         [r"\(\frac{3}{9}=\frac{4}{12}=\frac{1}{3}\).",
          r"Take a third of the sum."],
         [("B", 1, r"$$\frac{1}{3}\times432=144$$")], "96"),
], check=[TA8, F(3, 12) * TA8 - F(2, 9) * TA8, F(1, 3) * TA8], topics=[("N2", "2.3"), ("N7", "7.3")]))

# ============================================================ mock-only, batch B
tB1 = solve(lambda t: F(6, 5) * t - t == 12, range(1, 200))
add("mockB", spec("mock", 4, "2.3", "Two cyclists on one route", r"Wei and Yan cycle the same route. Their speeds are in the ratio \(5:6\), and Wei takes 12 minutes longer than Yan.", [
    part("a", r"How many minutes does Wei take?", 3, "2.3", num("72", u="minutes"),
         [r"For the same distance, time is inversely related to speed: the times are in the ratio \(6:5\).",
          r"Let Yan take \(t\) minutes, so Wei takes \(\frac{6}{5}t\). Solve \(\frac{6}{5}t-t=12\)."],
         [("M", 1, r"Times in the ratio \(6:5\)."), ("M", 1, r"$$\frac{1}{5}t=12\;\Rightarrow\;t=60$$"), ("A", 1, r"$$\frac{6}{5}\times60=72$$")], "60"),
    part("b", r"The route is 30 km long. Find Yan's speed.", 2, "2.3", num("30", u="km/h"),
         [r"Yan takes 60 minutes.",
          r"Speed is distance divided by time in hours."],
         [("M", 1, r"Yan takes 1 hour."), ("A", 1, r"$$30\div1=30$$")], "25"),
], check=[F(6, 5) * tB1, F(30) / (tB1 / 60)], topics=[("N2", "2.3"), ("N4", "4.3")]))

kB2 = solve(lambda k: 12 * k - 10 * k == 60, range(1, 200))
add("mockB", spec("mock", 4, "2.3", "Sharing a prize three ways", r"A prize is shared by Gita, Hana and Ira. The ratio of Gita's share to Hana's is \(3:4\), and the ratio of Hana's share to Ira's is \(6:5\). Ira gets $60 less than Hana.", [
    part("a", r"Find the total prize.", 3, "2.3", num("930", u="$"),
         [r"Make Hana's terms match: \(3:4=9:12\) and \(6:5=12:10\).",
          r"So the shares are \(9:12:10\). Hana and Ira differ by 2 parts."],
         [("M", 1, r"$$G:H:I=9:12:10$$"), ("M", 1, r"2 parts \(=60\), so 1 part \(=30\)."), ("A", 1, r"$$31\times30=930$$")], "310"),
    part("b", r"Find the ratio of Gita's share to Ira's share, in its simplest form.", 2, "2.2", ratio("9:10"),
         [r"Use the combined ratio \(9:12:10\).",
          r"Pick out the first and last terms."],
         [("M", 1, r"Gita 270, Ira 300."), ("A", 1, r"$$9:10$$")], "3:5"),
], check=[31 * kB2, simplest(9, 10)]))

gB3 = solve(lambda g: (30 + g) == 9 * 10, range(0, 200))
xB3 = solve(lambda x: F(3, 4) * x + 40 == 4 * F(1, 4) * x, range(1, 500))
add("mockB", spec("mock", 4, "2.3", "Making a richer alloy", r"A 40 g bar is made of gold and copper in the ratio \(3:1\) by mass.", [
    part("a", r"How many grams of gold must be melted into the bar to make the ratio of gold to copper \(9:1\)?", 3, "2.3", num("60", u="g"),
         [r"The bar has 30 g of gold and 10 g of copper. Only the gold changes.",
          r"For \(9:1\) with 10 g of copper, how much gold is needed?"],
         [("M", 1, r"Gold 30 g, copper 10 g."), ("M", 1, r"Gold needed: \(9\times10=90\) g."), ("A", 1, r"$$90-30=60$$")], "90"),
    part("b", r"Instead, some of the \(3:1\) alloy is melted together with 40 g of pure gold to make an alloy with gold and copper in the ratio \(4:1\). How many grams of the \(3:1\) alloy are used?", 2, "2.3", num("160", u="g"),
         [r"Let \(x\) g of alloy be used: it has \(\frac{3}{4}x\) g of gold and \(\frac{1}{4}x\) g of copper.",
          r"Solve \(\frac{3}{4}x+40=4\times\frac{1}{4}x\)."],
         [("M", 1, r"$$\frac{3}{4}x+40=x$$"), ("A", 1, r"$$x=160$$")], "120"),
], check=[gB3, xB3], topics=[("N2", "2.3"), ("N7", "7.3")]))

# (2x+3y):(4x-y) = 9:4  =>  28x = 21y  =>  x:y = 3:4
xB4, yB4 = 3, 4
assert 4 * (2 * xB4 + 3 * yB4) == 9 * (4 * xB4 - yB4)
add("mockB", spec("mock", 4, "2.1", "A ratio hidden in another ratio", r"The numbers \(x\) and \(y\) are positive, and \((2x+3y):(4x-y)=9:4\).", [
    part("a", r"Find \(x:y\) in its simplest form.", 3, "2.1", ratio("3:4"),
         [r"Cross-multiply: \(4(2x+3y)=9(4x-y)\).",
          r"Collect the \(x\) terms on one side and the \(y\) terms on the other."],
         [("M", 1, r"$$8x+12y=36x-9y$$"), ("M", 1, r"$$21y=28x$$"), ("A", 1, r"$$x:y=21:28=3:4$$")], "4:3"),
    part("b", r"Find \((5x-y):(x+3y)\) in its simplest form.", 2, "2.2", ratio("11:15"),
         [r"Put \(x=3\) and \(y=4\) (any numbers in the ratio \(3:4\) will do).",
          r"Simplify \((15-4):(3+12)\)."],
         [("M", 1, r"$$(15-4):(3+12)=11:15$$"), ("A", 1, r"$$11:15$$")], "15:11"),
], check=["3:4", simplest(5 * xB4 - yB4, xB4 + 3 * yB4)]))

kB5 = solve(lambda k: k + 3 * k == 32, range(1, 100))
add("mockB", spec("mock", 4, "2.3", "Passing a test", r"In a class the ratio of boys to girls is \(4:5\). Three quarters of the boys and two fifths of the girls passed a test. Altogether 32 students failed.", [
    part("a", r"How many students are in the class?", 3, "2.3", num("72"),
         [r"Let there be \(4k\) boys and \(5k\) girls. \(\frac{1}{4}\) of the boys and \(\frac{3}{5}\) of the girls failed.",
          r"Failures: \(k+3k=32\)."],
         [("M", 1, r"Boys failed: \(k\); girls failed: \(3k\)."), ("M", 1, r"$$4k=32\;\Rightarrow\;k=8$$"), ("A", 1, r"$$9\times8=72$$")], "64"),
    part("b", r"Find the ratio of students who passed to students who failed, in its simplest form.", 2, "2.2", ratio("5:4"),
         [r"\(72-32\) students passed.",
          r"Simplify \(40:32\)."],
         [("M", 1, r"40 passed."), ("A", 1, r"$$40:32=5:4$$")], "4:5"),
], check=[9 * kB5, simplest(9 * kB5 - 32, 32)]))

kB6 = solve(lambda k: 2 * (5 * k + 20) == 3 * (3 * k + 20), range(1, 200))
aB6 = F(3, 4) * (5 * kB6 + 20)
yB6 = solve(lambda y: 2 * aB6 == 5 * (3 * kB6 + 20 - y), range(0, 200))
add("mockB", spec("mock", 5, "2.3", "Saving and spending", r"The savings of Jia and Kai are in the ratio \(5:3\). Each of them then saves another $20, and the ratio of their savings becomes \(3:2\).", [
    part("a", r"How much did Jia have at first?", 3, "2.3", num("100", u="$"),
         [r"Let them have \(5k\) and \(3k\) at first.",
          r"Solve \(2(5k+20)=3(3k+20)\)."],
         [("M", 1, r"$$10k+40=9k+60$$"), ("M", 1, r"$$k=20$$"), ("A", 1, r"$$5\times20=100$$")], "60"),
    part("b", r"Jia then spends \(\frac{1}{4}\) of her savings, and Kai spends \(y\) dollars. The ratio of Jia's savings to Kai's becomes \(5:2\). Find \(y\).", 3, "2.3", num("44"),
         [r"Before spending, Jia has 120 and Kai has 80. Jia keeps \(\frac{3}{4}\times120\).",
          r"Solve \(2\times90=5(80-y)\)."],
         [("M", 1, r"Jia keeps 90."), ("M", 1, r"$$180=400-5y$$"), ("A", 1, r"$$y=44$$")], "8"),
    part("c", r"How much do they have left altogether?", 1, "2.3", num("126", u="$"),
         [r"Kai has \(80-44\).",
          r"Add Jia's 90."],
         [("B", 1, r"$$90+36=126$$")], "130"),
], check=[5 * kB6, yB6, aB6 + 3 * kB6 + 20 - yB6], topics=[("N2", "2.3"), ("N7", "7.4")]))

kB7 = solve(lambda k: 9 * (5 * k - 15) == 7 * (3 * k + 15), range(1, 200))
pB7 = solve(lambda p: 5 * (5 * kB7 - p) == 3 * (3 * kB7 + p), range(0, 200))
add("mockB", spec("mock", 5, "2.3", "Pouring between tanks", r"Tanks A and B hold water in the ratio \(5:3\). After 15 litres are poured from A into B, the ratio becomes \(7:9\).", [
    part("a", r"How many litres were in tank A at first?", 4, "2.3", num("50", u="litres"),
         [r"Let A hold \(5k\) and B hold \(3k\). After pouring: \(5k-15\) and \(3k+15\).",
          r"Solve \(9(5k-15)=7(3k+15)\)."],
         [("M", 1, r"$$9(5k-15)=7(3k+15)$$"), ("M", 1, r"$$45k-135=21k+105$$"), ("M", 1, r"$$24k=240\;\Rightarrow\;k=10$$"), ("A", 1, r"$$5\times10=50$$")], "35"),
    part("b", r"How many litres must now be poured from B back into A so that the tanks hold equal amounts?", 1, "2.3", num("5", u="litres"),
         [r"After the first pour, A holds 35 L and B holds 45 L.",
          r"Half the difference moves."],
         [("B", 1, r"$$(45-35)\div2=5$$")], "10"),
    part("c", r"Starting again from the original amounts, how many litres should be poured from A into B to make the ratio \(3:5\)?", 2, "2.3", num("20", u="litres"),
         [r"A holds 50 L and B holds 30 L. Pour \(p\) litres.",
          r"Solve \(5(50-p)=3(30+p)\)."],
         [("M", 1, r"$$250-5p=90+3p$$"), ("A", 1, r"$$p=20$$")], "15"),
], check=[5 * kB7, ((3 * kB7 + 15) - (5 * kB7 - 15)) / 2, pB7]))

kB8 = solve(lambda k: 10 * 5 * k + 20 * 4 * k + 50 * 2 * k == 1150, range(1, 100))
eB8 = solve(lambda e: 4 * kB8 + F(50, 20) * e == F(7, 5) * 5 * kB8, range(0, 2 * kB8 + 1))
add("mockB", spec("mock", 5, "2.3", "A jar of coins", r"A jar holds 10-cent, 20-cent and 50-cent coins. The numbers of these coins are in the ratio \(5:4:2\). The coins are worth $11.50 altogether.", [
    part("a", r"How many coins are in the jar?", 4, "2.3", num("55"),
         [r"Let there be \(5k\), \(4k\) and \(2k\) coins. Work in cents.",
          r"Solve \(10(5k)+20(4k)+50(2k)=1150\)."],
         [("M", 1, r"$$50k+80k+100k=1150$$"), ("M", 1, r"$$230k=1150$$"), ("M", 1, r"$$k=5$$"), ("A", 1, r"$$11\times5=55$$")], "11"),
    part("b", r"Some of the 50-cent coins are swapped for 20-cent coins of the same total value. The ratio of the number of 10-cent coins to 20-cent coins is now \(5:7\). How many 50-cent coins were swapped?", 2, "2.3", num("6"),
         [r"There are 25 ten-cent coins, so there must now be 35 twenty-cent coins.",
          r"Each 50-cent coin swaps for \(2.5\) twenty-cent coins, so look at the value of the extra 20-cent coins."],
         [("M", 1, r"Extra 20-cent coins: \(35-20=15\), worth 300 cents."), ("A", 1, r"$$300\div50=6$$")], "15"),
    part("c", r"Find the new ratio of the number of 20-cent coins to 50-cent coins, in its simplest form.", 2, "2.2", ratio("35:4"),
         [r"There are now 35 twenty-cent coins.",
          r"There were 10 fifty-cent coins before the swap."],
         [("M", 1, r"Fifty-cent coins left: \(10-6=4\)."), ("A", 1, r"$$35:4$$")], "7:2"),
], check=[11 * kB8, eB8, simplest(4 * kB8 + F(50, 20) * eB8, 2 * kB8 - eB8)]))
