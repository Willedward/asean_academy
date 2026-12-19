# ruff: noqa: F405
"""Sec 1 S1 Data handling: third hard extension (19 December 2026).

12 difficulty-4 and 8 difficulty-5 questions benchmarked against s2-l4-518. Data is given in
the text or in small tables, so no chart diagrams are needed. Answers are recomputed below.

    python ext3.py b3_sec1_s1
"""
from h import *  # noqa: F403

LEVEL, TOPIC = "secondary_1", "s1"
SPECS = []
EQ = ("N7", "7.4")


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


def solve(pred, values):
    found = [v for v in values if pred(v)]
    assert len(found) == 1, found
    return found[0]


def table(header, *rows):
    cols = "|c" * len(header) + "|"
    body = r"\\ \hline ".join(" & ".join(str(c) for c in row) for row in (header, *rows))
    return rf"$$\begin{{array}}{{{cols}}}\hline {body}\\ \hline\end{{array}}$$"


# ============================================================ challenge (end of lesson practice)
x1 = solve(lambda x: 6 + x + (2 * x - 1) + (x + 3) + 4 == 40, range(0, 40))
add("challenge", spec("challenge", 4, "1.1", "Counting brothers and sisters", "", single(
    r"40 students were asked how many brothers and sisters they have. The frequencies for 0, 1, 2, 3 and 4 brothers and sisters were 6, \(x\), \(2x-1\), \(x+3\) and 4. How many students have exactly 2 brothers and sisters?",
    4, "1.1", num("13"),
    [r"The frequencies add up to the number of students.",
     r"Solve \(6+x+(2x-1)+(x+3)+4=40\), then work out \(2x-1\)."],
    [("M", 1, r"$$6+x+2x-1+x+3+4=40$$"), ("M", 1, r"$$4x+12=40$$"), ("M", 1, r"$$x=7$$"),
     ("A", 1, r"$$2(7)-1=13$$")], "7"),
    check=[2 * x1 - 1], topics=[("S1", "1.1"), EQ]))

car = solve(lambda c: c + 2 * c + (c + 30) + 54 + 96 == 360, range(0, 360))
add("challenge", spec("challenge", 4, "1.2", "How students travel", "", single(
    r"A pie chart shows how 480 students travel to school. The angle for bus is twice the angle for car, and the angle for walking is \(30^\circ\) more than the angle for car. The angle for cycling is \(54^\circ\) and the angle for MRT is \(96^\circ\). How many students walk to school?",
    5, "1.2", num("100"),
    [r"Let the car angle be \(c^\circ\). The five angles add up to \(360^\circ\).",
     r"Find the walking angle, then the fraction of 480 it stands for."],
    [("M", 1, r"$$c+2c+(c+30)+54+96=360$$"), ("M", 1, r"$$4c+180=360\;\Rightarrow\;c=45$$"),
     ("M", 1, r"Walking angle \(=75^\circ\)."), ("M", 1, r"$$\frac{75}{360}\times480$$"), ("A", 1, r"$$100$$")], "75"),
    check=[F(car + 30, 360) * 480], topics=[("S1", "1.2"), EQ]))

xc = solve(lambda x: F(x, 72 + x) * 360 == 120, range(0, 500))
add("challenge", spec("challenge", 4, "1.3", "From a bar chart to a pie chart", "", single(
    r"A bar chart shows the numbers of four kinds of plant sold: 18 of kind \(A\), 24 of kind \(B\), \(x\) of kind \(C\) and 30 of kind \(D\). The same data is then shown in a pie chart, where kind \(C\) has an angle of \(120^\circ\). Find \(x\).",
    4, "1.3", num("36"),
    [r"\(120^\circ\) is \(\frac{1}{3}\) of the pie chart, so kind \(C\) is \(\frac{1}{3}\) of all the plants.",
     r"Solve \(x=\frac{1}{3}(72+x)\)."],
    [("M", 1, r"The other kinds total \(18+24+30=72\)."), ("M", 1, r"$$\frac{x}{72+x}=\frac{120}{360}=\frac{1}{3}$$"),
     ("M", 1, r"$$3x=72+x$$"), ("A", 1, r"$$x=36$$")], "40"),
    check=[xc], topics=[("S1", "1.3"), EQ]))

k_axis = solve(lambda k: 150 - k == 3 * (110 - k), range(0, 110))
add("challenge", spec("challenge", 5, "1.4", "A bar chart that does not start at zero", "", single(
    r"On a bar chart, the vertical axis starts at \(k\) instead of 0. The bar for shop \(A\) shows a value of 150 and the bar for shop \(B\) shows a value of 110. On the chart, bar \(A\) looks exactly 3 times as tall as bar \(B\). Find \(k\).",
    4, "1.4", num("90"),
    [r"Each bar's drawn height stands for its value minus \(k\).",
     r"Solve \(150-k=3(110-k)\)."],
    [("M", 1, r"Drawn heights: \(150-k\) and \(110-k\)."), ("M", 1, r"$$150-k=3(110-k)$$"),
     ("M", 1, r"$$2k=180$$"), ("A", 1, r"$$k=90$$")], "40"),
    check=[k_axis], topics=[("S1", "1.4"), EQ]))

# ============================================================ mock-only, batch A
ga = solve(lambda a: a + 2 * a + 14 == 120 - 70, range(0, 50))
add("mockA", spec("mock", 4, "1.1", "Clubs chosen by boys and girls", r"120 students, 70 of them boys, each choose one club: art, music or drama. Among the girls, twice as many choose music as choose art, and 14 choose drama. 6 more boys than girls choose art, and 30 boys choose music.", [
    part("a", r"How many girls choose music?", 3, "1.1", num("24"),
         [r"There are \(120-70=50\) girls. Let \(a\) girls choose art.",
          r"Solve \(a+2a+14=50\)."],
         [("M", 1, r"$$a+2a+14=50$$"), ("M", 1, r"$$a=12$$"), ("A", 1, r"Music: \(2\times12=24\).")], "12"),
    part("b", r"How many boys choose drama?", 2, "1.1", num("22"),
         [r"Boys choosing art: \(12+6\).",
          r"The boys add up to 70."],
         [("M", 1, r"Boys: art 18, music 30."), ("A", 1, r"$$70-18-30=22$$")], "34"),
], check=[2 * ga, 70 - (ga + 6) - 30], topics=[("S1", "1.1"), EQ]))

xs = solve(lambda x: 40 + x + 55 + (x + 10) + 65 == 260, range(0, 200))
sales = [40, xs, 55, xs + 10, 65]
add("mockA", spec("mock", 4, "1.2", "Monthly sales on a line graph", r"A line graph shows a shop's sales of bicycles from January to May. The sales were 40, \(x\), 55, \(x+10\) and 65 bicycles. The total for the five months was 260 bicycles.", [
    part("a", r"Find \(x\).", 3, "1.2", num("45"),
         [r"Add the five months and set the total equal to 260.",
          r"\(2x+170=260\)."],
         [("M", 1, r"$$40+x+55+x+10+65=260$$"), ("M", 1, r"$$2x=90$$"), ("A", 1, r"$$x=45$$")], "90"),
    part("b", r"Find the largest increase in sales from one month to the next.", 2, "1.2", num("10"),
         [r"The sales were 40, 45, 55, 55 and 65.",
          r"Work out each month-to-month change."],
         [("M", 1, r"Changes: \(+5,\;+10,\;0,\;+10\)."), ("A", 1, r"The largest increase is 10 bicycles.")], "25"),
], check=[xs, max(b - a for a, b in zip(sales, sales[1:], strict=False))], topics=[("S1", "1.2"), EQ]))

k_pic = solve(lambda k: 6 * k - F(13, 4) * k == 33, range(1, 100))
add("mockA", spec("mock", 4, "1.2", "A pictogram of cars", r"In a pictogram, each full symbol stands for \(k\) cars. Monday shows \(4\frac{1}{2}\) symbols, Tuesday shows 6 symbols and Wednesday shows \(3\frac{1}{4}\) symbols. 33 more cars passed on Tuesday than on Wednesday.", [
    part("a", r"Find \(k\).", 3, "1.2", num("12"),
         [r"Tuesday has \(6-3\frac{1}{4}\) more symbols than Wednesday.",
          r"\(2\frac{3}{4}\) symbols stand for 33 cars."],
         [("M", 1, r"$$6-3.25=2.75$$"), ("M", 1, r"$$2.75k=33$$"), ("A", 1, r"$$k=12$$")], "11"),
    part("b", r"How many cars passed on Monday?", 1, "1.2", num("54"),
         [r"Monday shows \(4\frac{1}{2}\) symbols.",
          r"\(4.5\times12\)."],
         [("B", 1, r"$$4.5\times12=54$$")], "48"),
    part("c", r"On Thursday, 66 cars passed. How many symbols should be drawn for Thursday?", 1, "1.2", num("5.5"),
         [r"Each symbol stands for 12 cars.",
          r"How many lots of 12 make 66? Half a symbol stands for 6 cars."],
         [("B", 1, r"\(66\div12=5.5\) symbols.")], "6"),
], check=[k_pic, F(9, 2) * k_pic, F(66, k_pic)], topics=[("S1", "1.2"), EQ]))

mango = F(60, 360) * 240
orange = mango + 30
ab = 240 - mango - orange
add("mockA", spec("mock", 4, "1.2", "Favourite fruit", r"240 people chose their favourite fruit from apple, banana, mango and orange. On a pie chart of the results, the angle for mango is \(60^\circ\). 30 more people chose orange than mango, and the numbers choosing apple and banana are in the ratio \(3:2\).", [
    part("a", r"Find the angle for orange.", 2, "1.2", num("105", u="°"),
         [r"Mango: \(\frac{60}{360}\times240=40\) people, so orange has 70.",
          r"Each person is \(360\div240=1.5^\circ\)."],
         [("M", 1, r"Orange: \(40+30=70\) people."), ("A", 1, r"$$70\times1.5=105$$")], "90"),
    part("b", r"Find the angle for apple.", 3, "1.2", num("117", u="°"),
         [r"Apple and banana together have \(240-40-70\) people.",
          r"Share them in the ratio \(3:2\)."],
         [("M", 1, r"Apple and banana: 130 people."), ("M", 1, r"Apple: \(\frac{3}{5}\times130=78\)."),
          ("A", 1, r"$$78\times1.5=117$$")], "78"),
], check=[orange * F(3, 2), ab * F(3, 5) * F(3, 2)], topics=[("S1", "1.2"), ("N2", "2.3")]))

per_student = 10
xa = solve(lambda x: x + (x + 20) + 2 * x + 60 == 360, range(0, 360))
counts = [xa // 10, (xa + 20) // 10, 2 * xa // 10, 6]
add("mockA", spec("mock", 5, "1.2", "A pie chart that changes", r"A pie chart shows the favourite subjects of the 36 students in a class. The angles are Maths \(x^\circ\), Science \((x+20)^\circ\), English \(2x^\circ\) and Art \(60^\circ\).", [
    part("a", r"How many students chose English?", 3, "1.2", num("14"),
         [r"The angles add up to \(360^\circ\), and each student is \(360\div36=10^\circ\).",
          r"Solve \(4x+80=360\)."],
         [("M", 1, r"$$4x+80=360\;\Rightarrow\;x=70$$"), ("M", 1, r"English: \(140^\circ\)."), ("A", 1, r"$$140\div10=14$$")], "7"),
    part("b", r"4 new students join the class, and all of them choose Art. The pie chart is redrawn for the 40 students. Find the new angle for Art.", 3, "1.2", num("90", u="°"),
         [r"Art had 6 students and now has 10.",
          r"Each student is now \(360\div40=9^\circ\)."],
         [("M", 1, r"Art: \(6+4=10\) students."), ("M", 1, r"Each student is \(9^\circ\)."), ("A", 1, r"$$10\times9=90$$")], "100"),
    part("c", r"Find the new angle for Maths.", 2, "1.2", num("63", u="°"),
         [r"Maths still has 7 students.",
          r"Use \(9^\circ\) per student."],
         [("M", 1, r"Maths: \(70\div10=7\) students."), ("A", 1, r"$$7\times9=63$$")], "70"),
], check=[counts[2], (counts[3] + 4) * 9, counts[0] * 9], topics=[("S1", "1.2"), EQ]))

n_club = solve(lambda n: F(60, 100) * n * F(1, 4) + F(40, 100) * n * F(2, 5) == 62, range(1, 1000))
girls_nc = n_club * F(40, 100) * F(3, 5)
b_join = solve(lambda b: n_club * F(3, 5) + b == F(2, 3) * (n_club + b), range(0, 500))
add("mockA", spec("mock", 5, "1.1", "Chess players in a club", r"In a club, 60% of the members are boys and the rest are girls. 25% of the boys and 40% of the girls play chess. 62 members play chess.", [
    part("a", r"How many members are in the club?", 4, "1.1", num("200"),
         [r"Let there be \(n\) members. Boys who play chess: \(0.25\times0.6n\). Girls who play chess: \(0.4\times0.4n\).",
          r"Solve \(0.15n+0.16n=62\)."],
         [("M", 1, r"Boys who play: \(0.15n\)."), ("M", 1, r"Girls who play: \(0.16n\)."),
          ("M", 1, r"$$0.31n=62$$"), ("A", 1, r"$$n=200$$")], "100"),
    part("b", r"How many girls do not play chess?", 2, "1.1", num("48"),
         [r"There are 80 girls.",
          r"60% of the girls do not play chess."],
         [("M", 1, r"Girls: \(0.4\times200=80\)."), ("A", 1, r"$$0.6\times80=48$$")], "32"),
    part("c", r"Some boys then join the club, so that boys make up \(\frac{2}{3}\) of the members. How many boys join?", 3, "1.1", num("40"),
         [r"There are 120 boys. Let \(b\) boys join.",
          r"Solve \(120+b=\frac{2}{3}(200+b)\)."],
         [("M", 1, r"$$120+b=\frac{2}{3}(200+b)$$"), ("M", 1, r"$$360+3b=400+2b$$"), ("A", 1, r"$$b=40$$")], "20"),
], check=[n_club, girls_nc, b_join], topics=[("S1", "1.1"), ("N3", "3.1"), EQ]))

a_g = solve(lambda a: 1 * 8 + 2 * (a + 3) + 3 * 4 + 4 * 2 == 50, range(0, 50))
freq = {0: a_g, 1: 8, 2: a_g + 3, 3: 4, 4: 2}
matches = sum(freq.values())
add("mockA", spec("mock", 5, "1.2", "Goals in a season", [r"A bar chart shows the number of goals a team scored in each match of a season.", table(
    [r"\text{Goals}", 0, 1, 2, 3, 4], [r"\text{Matches}", "a", 8, "a+3", 4, 2]),
    r"The team scored 50 goals altogether."], [
    part("a", r"Find \(a\).", 3, "1.2", num("8"),
         [r"Total goals = sum of (goals \(\times\) number of matches). The matches with 0 goals add nothing.",
          r"Solve \(8+2(a+3)+12+8=50\)."],
         [("M", 1, r"$$1(8)+2(a+3)+3(4)+4(2)=50$$"), ("M", 1, r"$$2a+34=50$$"), ("A", 1, r"$$a=8$$")], "4"),
    part("b", r"How many matches did the team play?", 1, "1.2", num("33"),
         [r"Add the numbers of matches.",
          r"\(8+8+11+4+2\)."],
         [("B", 1, r"$$8+8+11+4+2=33$$")], "50"),
    part("c", r"The data is shown in a pie chart. Find the angle for matches with 2 goals.", 2, "1.2", num("120", u="°"),
         [r"11 of the 33 matches had 2 goals.",
          r"\(\frac{11}{33}\times360\)."],
         [("M", 1, r"$$\frac{11}{33}=\frac{1}{3}$$"), ("A", 1, r"$$\frac{1}{3}\times360=120$$")], "80"),
    part("d", r"What fraction of the matches had at least 3 goals? Give your answer in its simplest form.", 1, "1.2", frac("2/11", r"\frac{2}{11}"),
         [r"Add the matches with 3 and with 4 goals.",
          r"Divide by 33."],
         [("B", 1, r"$$\frac{6}{33}=\frac{2}{11}$$")], "4/33"),
], check=[a_g, matches, F(freq[2], matches) * 360, F(freq[3] + freq[4], matches)], topics=[("S1", "1.2"), EQ]))

k_d4 = solve(lambda k: 90 - k == 4 * (60 - k), range(0, 60))
a_d4 = 2 * (60 - k_d4) + k_d4
add("mockA", spec("mock", 5, "1.4", "Reading a cut-off axis", r"On a bar chart, the vertical axis starts at \(k\) instead of 0. Bar \(B\) shows a value of 60, and bar \(C\) shows a value of 90. On the chart, bar \(C\) looks 4 times as tall as bar \(B\).", [
    part("a", r"Find \(k\).", 3, "1.4", num("50"),
         [r"Each drawn height stands for the value minus \(k\).",
          r"Solve \(90-k=4(60-k)\)."],
         [("M", 1, r"$$90-k=4(60-k)$$"), ("M", 1, r"$$3k=150$$"), ("A", 1, r"$$k=50$$")], "30"),
    part("b", r"Bar \(A\) looks twice as tall as bar \(B\). Find the value that bar \(A\) shows.", 2, "1.4", num("70"),
         [r"Bar \(B\)'s drawn height stands for \(60-50=10\).",
          r"Bar \(A\)'s drawn height stands for 20, measured from \(k\)."],
         [("M", 1, r"Drawn height of \(A\) stands for \(2\times10=20\)."), ("A", 1, r"$$50+20=70$$")], "120"),
    part("c", r"If the axis started at 0, how many times as tall as bar \(B\) would bar \(C\) look?", 2, "1.4", num("1.5"),
         [r"With the axis from 0, heights are proportional to the values.",
          r"Compare 90 with 60."],
         [("M", 1, r"$$\frac{90}{60}$$"), ("A", 1, r"$$1.5$$")], "4"),
], check=[k_d4, a_d4, F(90, 60)], topics=[("S1", "1.4"), EQ]))

# ============================================================ mock-only, batch B
add("mockB", spec("mock", 4, "1.3", "The same data in two charts", r"A bar chart and a pie chart show the same data about how students spend their free time. In the bar chart, the bar for sport is 18 mm tall and the bar for reading is 12 mm tall. In the pie chart, the angle for sport is \(135^\circ\).", [
    part("a", r"Find the angle for reading in the pie chart.", 2, "1.3", num("90", u="°"),
         [r"Angles in the pie chart are proportional to the bar heights.",
          r"Reading is \(\frac{12}{18}\) of sport."],
         [("M", 1, r"$$\frac{12}{18}\times135$$"), ("A", 1, r"$$90$$")], "120"),
    part("b", r"The bar chart shows every activity. Find the total height of all its bars, in mm.", 3, "1.3", num("48", u="mm"),
         [r"The whole pie chart, \(360^\circ\), stands for all the bars together.",
          r"Each \(135^\circ\) stands for 18 mm."],
         [("M", 1, r"\(1^\circ\) stands for \(\frac{18}{135}\) mm."), ("M", 1, r"$$360\times\frac{18}{135}$$"), ("A", 1, r"$$48$$")], "30"),
], check=[F(12, 18) * 135, 360 * F(18, 135)], topics=[("S1", "1.3"), ("N2", "2.3")]))

add("mockB", spec("mock", 4, "1.4", "Pictures that grow too fast", r"A poster uses square pictures to show a company's sales. Year 1 sales are 400 units. For year 2, the designer draws a square whose sides are 3 times as long, to show that sales tripled.", [
    part("a", r"How many times as large is the area of the year 2 square as the year 1 square?", 1, "1.4", num("9"),
         [r"Area depends on side length times side length.",
          r"\(3\times3\)."],
         [("B", 1, r"$$3^2=9$$")], "3"),
    part("b", r"A reader judges the sales by the area of the squares. By how many units would this reader overestimate the year 2 sales?", 2, "1.4", num("2400"),
         [r"The reader thinks year 2 is \(9\times400\).",
          r"Actual year 2 sales are \(3\times400\)."],
         [("M", 1, r"Reader: 3600; actual: 1200."), ("A", 1, r"$$3600-1200=2400$$")], "800"),
    part("c", r"In year 3, sales are 4 times the year 1 sales. To show this correctly by area, how many times as long as the year 1 side should the year 3 side be?", 2, "1.4", num("2"),
         [r"The area must be 4 times as large.",
          r"Which number squared gives 4?"],
         [("M", 1, r"Area factor 4 = (length factor)\(^2\)."), ("A", 1, r"Length factor \(=2\).")], "4"),
], check=[9, 9 * 400 - 3 * 400, 2]))

xp = solve(lambda x: 3 * x + 14 + (2 * x + 1) + (x + 5) == 50, range(0, 50))
add("mockB", spec("mock", 4, "1.1", "Masses of parcels", [r"The masses of 50 parcels are grouped in a frequency table.", table(
    [r"\text{Mass }(m\text{ kg})", r"0\le m<2", r"2\le m<4", r"4\le m<6", r"6\le m<8"],
    [r"\text{Frequency}", "3x", 14, "2x+1", "x+5"])], [
    part("a", r"Find \(x\).", 2, "1.1", num("5"),
         [r"The frequencies add up to 50.",
          r"\(6x+20=50\)."],
         [("M", 1, r"$$3x+14+2x+1+x+5=50$$"), ("A", 1, r"$$6x=30\;\Rightarrow\;x=5$$")], "6"),
    part("b", r"What percentage of the parcels have a mass of at least 4 kg?", 2, "1.1", num("42", u="%"),
         [r"Add the frequencies of the last two groups.",
          r"\(11+10\) out of 50."],
         [("M", 1, r"\(2(5)+1+5+5=21\) parcels."), ("A", 1, r"$$\frac{21}{50}\times100\%=42\%$$")], "20"),
    part("c", r"Which group has the most parcels? Give the number of parcels in it.", 1, "1.1", num("15"),
         [r"Work out each frequency with \(x=5\).",
          r"Substitute into \(3x\), \(2x+1\) and \(x+5\), and compare with 14."],
         [("B", 1, r"The group \(0\le m<2\), with 15 parcels.")], "14"),
], check=[xp, F(2 * xp + 1 + xp + 5, 50) * 100, max(3 * xp, 14, 2 * xp + 1, xp + 5)], topics=[("S1", "1.1"), EQ]))

sa, sb = F(72, 360) * 600, F(60, 360) * 900
add("mockB", spec("mock", 4, "1.2", "Sport at two schools", r"Pie charts of the same size show the favourite activities at two schools. School \(A\) has 600 students, and its angle for sport is \(72^\circ\). School \(B\) has 900 students, and its angle for sport is \(60^\circ\).", [
    part("a", r"How many more students choose sport at school \(B\) than at school \(A\)?", 3, "1.2", num("30"),
         [r"A smaller angle does not mean fewer students: the totals are different.",
          r"Sport at \(A\): \(\frac{72}{360}\times600\); at \(B\): \(\frac{60}{360}\times900\)."],
         [("M", 1, r"School \(A\): 120 students."), ("M", 1, r"School \(B\): 150 students."), ("A", 1, r"$$150-120=30$$")], "-30"),
    part("b", r"How many more students at school \(B\) would need to choose sport for its sport angle to be \(72^\circ\)?", 2, "1.2", num("30"),
         [r"Find \(\frac{72}{360}\) of 900.",
          r"Compare with 150."],
         [("M", 1, r"$$\frac{72}{360}\times900=180$$"), ("A", 1, r"$$180-150=30$$")], "12"),
], check=[sb - sa, F(72, 360) * 900 - sb]))

add("mockB", spec("mock", 4, "1.4", "A steep-looking line graph", r"A line graph's vertical axis starts at 300, and each 1 cm stands for 25 units. The point for January is 4 cm above the bottom of the axis, and the point for June is 8 cm above it.", [
    part("a", r"Find the value shown for June.", 2, "1.4", num("500"),
         [r"The bottom of the axis is 300, not 0.",
          r"\(300+8\times25\)."],
         [("M", 1, r"$$8\times25=200$$"), ("A", 1, r"$$300+200=500$$")], "200"),
    part("b", r"The June point is twice as high as the January point. Find the actual percentage increase from January to June.", 2, "1.4", num("25", u="%"),
         [r"January's value is \(300+4\times25=400\).",
          r"Increase as a percentage of 400."],
         [("M", 1, r"January: 400; increase \(=100\)."), ("A", 1, r"$$\frac{100}{400}\times100\%=25\%$$")], "100"),
    part("c", r"How high above the bottom of the axis, in cm, would a point have to be to show double the January value?", 1, "1.4", num("20", u="cm"),
         [r"Double January is 800.",
          r"\((800-300)\div25\)."],
         [("B", 1, r"$$(800-300)\div25=20$$")], "16"),
], check=[300 + 8 * 25, F(100, 400) * 100, F(800 - 300, 25)]))

n_book = solve(lambda n: F(11, 2) * n - F(15, 4) * n == 21, range(1, 100))
A_books, B_books = F(11, 2) * n_book, F(15, 4) * n_book
m_key = max(m for m in range(1, 100) if A_books % m == 0 and B_books % m == 0)
add("mockB", spec("mock", 5, "1.2", "Changing the key of a pictogram", r"In a pictogram, each full symbol stands for \(n\) books. Class \(A\) shows \(5\frac{1}{2}\) symbols and class \(B\) shows \(3\frac{3}{4}\) symbols. Class \(A\) read 21 more books than class \(B\).", [
    part("a", r"Find \(n\).", 3, "1.2", num("12"),
         [r"Class \(A\) has \(5\frac{1}{2}-3\frac{3}{4}\) more symbols.",
          r"\(1\frac{3}{4}\) symbols stand for 21 books."],
         [("M", 1, r"$$5.5-3.75=1.75$$"), ("M", 1, r"$$1.75n=21$$"), ("A", 1, r"$$n=12$$")], "21"),
    part("b", r"The pictogram is redrawn with a new key of \(m\) books per symbol, so that both classes are shown by whole numbers of symbols. Find the largest possible whole number \(m\).", 3, "1.2", num("3"),
         [r"Class \(A\) read 66 books and class \(B\) read 45.",
          r"\(m\) must divide both 66 and 45. Find their HCF."],
         [("M", 1, r"Class \(A\): 66; class \(B\): 45."), ("M", 1, r"\(66=2\times3\times11\), \(45=3^2\times5\)."),
          ("A", 1, r"HCF \(=3\), so \(m=3\).")], "1"),
    part("c", r"With this new key, how many symbols are drawn altogether for the two classes?", 2, "1.2", num("37"),
         [r"Divide each total by 3.",
          r"\(66\div3\) and \(45\div3\)."],
         [("M", 1, r"Class \(A\): 22; class \(B\): 15."), ("A", 1, r"$$22+15=37$$")], "111"),
], check=[n_book, m_key, (A_books + B_books) / m_key], topics=[("S1", "1.2"), ("N1", "1.2")]))

food25, food26 = F(120, 360) * 2400, F(108, 360) * 3000
rent26 = F(144, 360) * 3000
rent_angle25 = rent26 / F(120, 100) / 2400 * 360
add("mockB", spec("mock", 5, "1.3", "Spending shown in two pie charts", r"A family's spending is shown in one pie chart for 2025 and one for 2026. They spent $2400 in 2025 and $3000 in 2026. The angle for food is \(120^\circ\) in 2025 and \(108^\circ\) in 2026.", [
    part("a", r"How much did the family spend on food in 2026, in dollars?", 2, "1.3", num("900", u="$"),
         [r"\(108^\circ\) is \(\frac{108}{360}\) of the 2026 total.",
          r"\(\frac{108}{360}\times3000\)."],
         [("M", 1, r"$$\frac{108}{360}=0.3$$"), ("A", 1, r"$$0.3\times3000=900$$")], "800"),
    part("b", r"The food angle fell, but did food spending fall? Find the percentage change in food spending from 2025 to 2026 (use a negative number for a fall).", 2, "1.3", num("12.5", u="%"),
         [r"2025 food: \(\frac{120}{360}\times2400\).",
          r"Compare 900 with 800."],
         [("M", 1, r"2025 food \(=800\)."), ("A", 1, r"$$\frac{100}{800}\times100\%=12.5\%$$")], "-10"),
    part("c", r"In 2026 the angle for rent is \(144^\circ\). Rent was 20% higher in 2026 than in 2025. Find the angle for rent in the 2025 pie chart.", 3, "1.3", num("150", u="°"),
         [r"2026 rent \(=\frac{144}{360}\times3000=1200\). Undo the 20% increase.",
          r"2025 rent is \(1200\div1.2\); find its angle out of $2400."],
         [("M", 1, r"2026 rent \(=1200\)."), ("M", 1, r"2025 rent \(=1200\div1.2=1000\)."),
          ("A", 1, r"$$\frac{1000}{2400}\times360=150$$")], "144"),
], check=[food26, (food26 - food25) / food25 * 100, rent_angle25], topics=[("S1", "1.3"), ("N3", "3.5")]))

fam = [(a, b) for a in range(0, 31) for b in range(0, 31) if a + b + 6 + 2 == 30 and a + 2 * b + 18 + 8 == 60]
assert len(fam) == 1
fa, fb = fam[0]
add("mockB", spec("mock", 5, "1.1", "Children in 30 families", [r"30 families were asked how many children they have. Every family has at least 1 child.", table(
    [r"\text{Children}", 1, 2, 3, 4], [r"\text{Families}", "a", "b", 6, 2]),
    r"The 30 families have 60 children altogether."], [
    part("a", r"Find \(b\).", 4, "1.1", num("12"),
         [r"Use two facts: the families add up to 30, and the children add up to 60.",
          r"\(a+b=22\) and \(a+2b+18+8=60\). Subtract the first from the second."],
         [("M", 1, r"$$a+b+8=30\;\Rightarrow\;a+b=22$$"), ("M", 1, r"$$a+2b+26=60\;\Rightarrow\;a+2b=34$$"),
          ("M", 1, r"Subtracting: \(b=34-22\)."), ("A", 1, r"$$b=12$$")], "10"),
    part("b", r"What fraction of the families have at least 3 children? Give your answer in its simplest form.", 1, "1.1", frac("4/15", r"\frac{4}{15}"),
         [r"\(6+2\) families out of 30.",
          r"Simplify \(\frac{8}{30}\)."],
         [("B", 1, r"$$\frac{8}{30}=\frac{4}{15}$$")], "8/30"),
    part("c", r"A year later, 5 of the families with 1 child each have a second child. How many families now have exactly 2 children?", 2, "1.1", num("17"),
         [r"Those 5 families move from the '1 child' group to the '2 children' group.",
          r"Use \(b=12\)."],
         [("M", 1, r"They join the 12 families with 2 children."), ("A", 1, r"$$12+5=17$$")], "7"),
], check=[fb, F(8, 30), fb + 5], topics=[("S1", "1.1"), ("N7", "7.2")]))
