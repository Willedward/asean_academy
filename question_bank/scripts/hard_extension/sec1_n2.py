"""Sec 1 N2 Ratio and proportion: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_1", "n2"
SPECS = []


def simp(a, b):
    a, b = F(a), F(b)
    m = math.lcm(a.denominator, b.denominator)
    a, b = int(a * m), int(b * m)
    g = math.gcd(a, b)
    return f"{a // g}:{b // g}"


# ---------------------------------------------------------------- practice (challenge)
r = F(5, 2) / (F(5, 2) + F(4, 3))
SPECS.append(spec("challenge", 4, "2.1", "A ratio of mixed numbers", "", single(
    r"The ratio \(a:b=2\tfrac{1}{2}:1\tfrac{1}{3}\) and \(a+b=115\). Find the value of \(a\).",
    4, "2.1", num("75"),
    [r"Write both mixed numbers as improper fractions, then multiply both terms by the same number to clear the fractions.",
     r"\(\frac{5}{2}:\frac{4}{3}\) becomes a ratio of whole numbers when you multiply both terms by 6."],
    [("M", 1, r"$$\tfrac{5}{2}:\tfrac{4}{3}=15:8$$"),
     ("M", 1, r"There are \(15+8=23\) parts in total."),
     ("M", 1, r"One part is \(115\div23=5\)."),
     ("A", 1, r"$$a=15\times5=75$$")], "40"),
    check=[115 * r]))

k = [k for k in range(1, 100) if 5 * k - 12 == 3 * k + 4][0]
SPECS.append(spec("challenge", 4, "2.3", "Members of a club", "", single(
    r"The ratio of boys to girls in a club is \(5:3\). After 12 boys leave and 4 girls join, there are equal numbers of boys and girls. How many members did the club have at first?",
    4, "2.3", num("64"),
    [r"Let there be \(5k\) boys and \(3k\) girls at first.",
     r"After the changes, \(5k-12=3k+4\)."],
    [("M", 1, r"$$5k-12=3k+4$$"),
     ("M", 1, r"$$2k=16,\quad k=8$$"),
     ("M", 1, r"At first there were \(40\) boys and \(24\) girls."),
     ("A", 1, r"$$40+24=64$$")], "56"),
    check=[8 * k]))

x, y, z = 9, 12, 10
SPECS.append(spec("challenge", 5, "2.2", "Linking two ratios", r"\(x:y=3:4\) and \(y:z=6:5\).", [
    part("a", r"Find \(x:z\) in its simplest form.", 2, "2.2", ratio("9:10"),
         [r"Make the \(y\) terms of the two ratios equal.",
          r"The lowest common multiple of 4 and 6 is 12."],
         [("M", 1, r"\(x:y=9:12\) and \(y:z=12:10\), so \(x:y:z=9:12:10\)."), ("A", 1, r"$$x:z=9:10$$")], "1:2"),
    part("b", r"Find \((2x+y):(y+z)\) in its simplest form.", 2, "2.2", ratio("15:11"),
         [r"Use \(x=9k\), \(y=12k\) and \(z=10k\).",
          r"Simplify the two expressions, then cancel \(k\) and any common factor."],
         [("M", 1, r"$$(18k+12k):(12k+10k)=30k:22k$$"), ("A", 1, r"$$15:11$$")], "30:22"),
    part("c", r"Given that \(x+y+z=155\), find the value of \(y\).", 1, "2.3", num("60"),
         [r"\(x:y:z=9:12:10\) has 31 parts.",
          r"Find one part, then multiply by 12."],
         [("B", 1, r"One part is \(155\div31=5\), so \(y=12\times5=60\).")], "48"),
], check=[simp(x, z), simp(2 * x + y, y + z), 155 * F(y, x + y + z)]))

syrup = F(1, 5) * 300 + F(2, 5) * 200
s = [s for s in range(0, 500) if F(syrup + s, 500 - syrup) == F(1, 2)][0]
SPECS.append(spec("challenge", 5, "2.3", "Mixing two drinks", r"In jug \(A\) the ratio of syrup to water is \(1:4\). In jug \(B\) it is \(2:3\). 300 ml from jug \(A\) is mixed with 200 ml from jug \(B\).", [
    part("a", r"Find the volume of syrup in the mixture, in ml.", 2, "2.3", num("140", u="ml"),
         [r"From jug \(A\), \(\frac{1}{5}\) of the liquid is syrup.",
          r"From jug \(B\), \(\frac{2}{5}\) of the liquid is syrup."],
         [("M", 1, r"$$\tfrac{1}{5}\times300+\tfrac{2}{5}\times200=60+80$$"), ("A", 1, r"$$140$$")], "100"),
    part("b", r"Find the ratio of syrup to water in the mixture, in its simplest form.", 1, "2.2", ratio("7:18"),
         [r"The mixture has 500 ml altogether.",
          r"Subtract the syrup to get the water."],
         [("B", 1, r"Water: \(500-140=360\) ml, so the ratio is \(140:360=7:18\).")], "7:25"),
    part("c", r"How many ml of syrup must be added to the mixture to make the ratio of syrup to water \(1:2\)?", 2, "2.3", num("40", u="ml"),
         [r"Adding syrup does not change the amount of water.",
          r"With 360 ml of water, a ratio of \(1:2\) needs half as much syrup."],
         [("M", 1, r"Syrup needed: \(360\div2=180\) ml."), ("A", 1, r"$$180-140=40$$")], "110"),
], check=[syrup, simp(syrup, 500 - syrup), s]))

# --------------------------------------------------------------------- mock reserve
ann, ben, cai = (720 * F(p, 12) for p in (4, 5, 3))
SPECS.append(spec("mock", 4, "2.3", "Sharing and passing on money", r"Ann, Ben and Cai share $720 in the ratio \(4:5:3\).", [
    part("a", r"Find Ben's share, in dollars.", 1, "2.3", num("300"),
         [r"The ratio has \(4+5+3\) parts.",
          r"Find the value of one part first."],
         [("B", 1, r"One part is \(720\div12=60\), so Ben gets \(5\times60=300\).")], "240"),
    part("b", r"Ann then gives some money to Cai so that they have the same amount. How much does Ann give Cai, in dollars?", 2, "2.3", num("30"),
         [r"Find Ann's and Cai's shares.",
          r"After the gift they each have half of their combined total."],
         [("M", 1, r"Ann has \(240\) and Cai has \(180\). Together they have \(420\), so each ends with \(210\)."), ("A", 1, r"$$240-210=30$$")], "60"),
    part("c", r"Find the new ratio of Ben's money to Ann's money, in its simplest form.", 2, "2.2", ratio("10:7"),
         [r"Ben still has his share from (a).",
          r"Ann now has the amount you found in (b)."],
         [("M", 1, r"$$300:210$$"), ("A", 1, r"$$10:7$$")], "5:4"),
], check=[ben, ann - (ann + cai) / 2, simp(ben, (ann + cai) / 2)]))

flour, sugar, butter = F(5, 2) * 120, 120, F(5, 4) * 120
scale = min(F(500) / flour, F(220) / butter)
SPECS.append(spec("mock", 4, "2.1", "Scaling a recipe", r"In a cake recipe, the masses of flour, sugar and butter are in the ratio \(2\tfrac{1}{2}:1:1\tfrac{1}{4}\). The recipe uses 120 g of sugar.", [
    part("a", r"Find the ratio of flour to butter in its simplest form.", 1, "2.1", ratio("2:1"),
         [r"Use \(2\tfrac{1}{2}=\frac{5}{2}\) and \(1\tfrac{1}{4}=\frac{5}{4}\).",
          r"Multiply both terms by 4, then simplify."],
         [("B", 1, r"$$\tfrac{5}{2}:\tfrac{5}{4}=10:5=2:1$$")], "5:4"),
    part("b", r"Find the total mass of the three ingredients in the recipe, in g.", 2, "2.1", num("570", u="g"),
         [r"One part of the ratio is the mass of sugar.",
          r"Flour is \(2\tfrac{1}{2}\) parts and butter is \(1\tfrac{1}{4}\) parts."],
         [("M", 1, r"Flour: \(2.5\times120=300\) g. Butter: \(1.25\times120=150\) g."), ("A", 1, r"$$300+120+150=570$$")], "480"),
    part("c", r"Mei has 500 g of flour, 220 g of butter and plenty of sugar. She makes as large a mixture as she can in the same ratio. Find its total mass, in g.", 2, "2.3", num("836", u="g"),
         [r"Work out how many times the recipe each ingredient allows.",
          r"The ingredient that allows the smaller number of recipes limits the mixture."],
         [("M", 1, r"Flour allows \(\frac{500}{300}=\frac{5}{3}\) recipes. Butter allows \(\frac{220}{150}=\frac{22}{15}\) recipes, which is fewer."),
          ("A", 1, r"$$570\times\frac{22}{15}=836$$")], "950"),
], check=[simp(flour, butter), flour + sugar + butter, (flour + sugar + butter) * scale]))

kk = F(132, 2 * 11)
xx = [x for x in range(0, 100) if F(42 + x, 24 + x) == F(5, 3)][0]
SPECS.append(spec("mock", 4, "2.2", "Changing a rectangle", r"The ratio of the length to the width of a rectangle is \(7:4\), and its perimeter is 132 cm.", [
    part("a", r"Find the length of the rectangle, in cm.", 2, "2.3", num("42", u="cm"),
         [r"Let the length be \(7k\) cm and the width \(4k\) cm.",
          r"The perimeter is \(2(7k+4k)\)."],
         [("M", 1, r"$$22k=132,\quad k=6$$"), ("A", 1, r"$$7\times6=42$$")], "84"),
    part("b", r"Find the area of the rectangle, in cm².", 1, "2.3", num("1008", u="cm²"),
         [r"The width is \(4k\) cm.",
          r"Multiply the length by the width."],
         [("B", 1, r"$$42\times24=1008$$")], "924"),
    part("c", r"The length and the width are each increased by \(x\) cm. The ratio of length to width becomes \(5:3\). Find \(x\).", 2, "2.2", num("3"),
         [r"Write \(\frac{42+x}{24+x}=\frac{5}{3}\).",
          r"Cross-multiply and solve the linear equation."],
         [("M", 1, r"$$3(42+x)=5(24+x)$$"), ("A", 1, r"$$126+3x=120+5x,\quad x=3$$")], "6"),
], topics=[("N2", "2.2"), ("N7", "7.3")], check=[7 * kk, 7 * kk * 4 * kk, xx]))

k = [k for k in range(1, 100) if F(7 * k - 24, 3 * k + 24) == F(3, 2)][0]
A1, B1 = 7 * k - 24, 3 * k + 24
add = F(5, 4) * A1 - B1
SPECS.append(spec("mock", 5, "2.3", "Moving marbles between boxes", r"The ratio of the number of marbles in box \(A\) to the number in box \(B\) is \(7:3\). When 24 marbles are moved from box \(A\) to box \(B\), the ratio becomes \(3:2\).", [
    part("a", r"Find the total number of marbles.", 3, "2.3", num("240"),
         [r"Let the boxes hold \(7k\) and \(3k\) marbles at first.",
          r"Write \(\frac{7k-24}{3k+24}=\frac{3}{2}\) and solve for \(k\)."],
         [("M", 1, r"$$2(7k-24)=3(3k+24)$$"), ("M", 1, r"$$14k-48=9k+72,\quad k=24$$"), ("A", 1, r"$$10k=240$$")], "24"),
    part("b", r"How many marbles are in box \(A\) after the move?", 1, "2.3", num("144"),
         [r"Box \(A\) had \(7k\) marbles at first.",
          r"Subtract the 24 that were moved."],
         [("B", 1, r"$$168-24=144$$")], "168"),
    part("c", r"More marbles are then put into box \(B\) only, until the ratio of box \(A\) to box \(B\) is \(4:5\). How many marbles are put in?", 2, "2.3", num("84"),
         [r"Box \(A\) does not change, so 4 parts are 144 marbles.",
          r"Find 5 parts, then subtract what box \(B\) already holds."],
         [("M", 1, r"One part is \(144\div4=36\), so box \(B\) must hold \(5\times36=180\)."), ("A", 1, r"Box \(B\) held \(96\), so \(180-96=84\) are put in.")], "36"),
    part("d", r"What fraction of all the marbles are now in box \(B\)? Give your answer in its simplest form.", 2, "2.2", frac("5/9", r"\frac{5}{9}"),
         [r"Box \(A\) and box \(B\) are in the ratio \(4:5\).",
          r"So box \(B\) holds 5 of the 9 parts."],
         [("M", 1, r"$$\frac{180}{144+180}=\frac{180}{324}$$"), ("A", 1, r"$$\frac{5}{9}$$")], "5/4"),
], check=[10 * k, A1, add, F(B1 + add, A1 + B1 + add)]))

k = [k for k in range(1, 30) if F(5 * k + 8, 3 * k + 8) == F(7, 5)][0]
ali, ben = 5 * k, 3 * k
t1 = [t for t in range(0, ben) if ali - t == 3 * (ben - t)][0]
t2 = [t for t in range(0, 100) if F(ali + t, ben + t) == F(4, 3)][0]
SPECS.append(spec("mock", 5, "2.3", "Ages in a ratio", r"The ratio of Ali's age to Ben's age now is \(5:3\). In 8 years' time the ratio will be \(7:5\).", [
    part("a", r"Find Ali's age now.", 3, "2.3", num("20"),
         [r"Let their ages now be \(5k\) and \(3k\) years. Both add 8 years.",
          r"Write \(\frac{5k+8}{3k+8}=\frac{7}{5}\) and solve."],
         [("M", 1, r"$$5(5k+8)=7(3k+8)$$"), ("M", 1, r"$$25k+40=21k+56,\quad k=4$$"), ("A", 1, r"$$5\times4=20$$")], "4"),
    part("b", r"How many years ago was Ali three times as old as Ben?", 2, "2.3", num("8"),
         [r"Ben is 12 now. Let the answer be \(t\) years ago.",
          r"Solve \(20-t=3(12-t)\)."],
         [("M", 1, r"$$20-t=36-3t$$"), ("A", 1, r"$$2t=16,\quad t=8$$")], "4"),
    part("c", r"In how many years' time will the ratio of their ages be \(4:3\)?", 2, "2.3", num("12"),
         [r"Let the answer be \(n\) years from now.",
          r"Solve \(\frac{20+n}{12+n}=\frac{4}{3}\)."],
         [("M", 1, r"$$3(20+n)=4(12+n)$$"), ("A", 1, r"$$60+3n=48+4n,\quad n=12$$")], "8"),
], topics=[("N2", "2.3"), ("N7", "7.3")], check=[ali, t1, t2]))

o, m, sd = F(6, 10), F(3, 4), F(12, 10)
tot = o + m + sd
mango = F(1700) * m / tot
o_ml, others = F(1700) * o / tot, F(1700) * (o + m) / tot
soda_ml = F(1700) * sd / tot
SPECS.append(spec("mock", 5, "2.1", "Mixing a fruit punch", r"A fruit punch is made from orange juice, mango juice and soda in the ratio \(0.6:\tfrac{3}{4}:1.2\).", [
    part("a", r"Find the ratio of orange juice to mango juice in its simplest form.", 1, "2.1", ratio("4:5"),
         [r"Write both terms as decimals or both as fractions.",
          r"\(0.6:0.75\) can be multiplied by 100, then simplified."],
         [("B", 1, r"$$0.6:0.75=60:75=4:5$$")], "3:4"),
    part("b", r"Write the whole ratio of orange juice to mango juice to soda as whole numbers in simplest form, and find how many parts the punch has.", 2, "2.1", num("17"),
         [r"Multiply all three terms by 20.",
          r"Then divide by any common factor and add the terms."],
         [("M", 1, r"$$0.6:0.75:1.2=12:15:24=4:5:8$$"), ("A", 1, r"$$4+5+8=17$$")], "51"),
    part("c", r"Find the volume of mango juice in 1.7 litres of punch, in ml.", 2, "2.3", num("500", u="ml"),
         [r"1.7 litres is 1700 ml, which is 17 parts.",
          r"Mango juice is 5 parts."],
         [("M", 1, r"One part is \(1700\div17=100\) ml."), ("A", 1, r"$$5\times100=500$$")], "425"),
    part("d", r"More soda is added to the 1.7 litres until soda makes up half of the punch. How much soda is added, in ml?", 2, "2.3", num("100", u="ml"),
         [r"Orange juice and mango juice do not change: they make up 9 parts.",
          r"Soda must then equal the orange and mango juice together."],
         [("M", 1, r"Orange and mango: \(900\) ml, so soda must be \(900\) ml."), ("A", 1, r"It was \(800\) ml, so \(100\) ml is added.")], "50"),
], check=[simp(o, m), 17, mango, others - soda_ml]))
