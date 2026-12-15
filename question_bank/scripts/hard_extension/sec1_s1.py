"""Sec 1 S1 Data handling and analysis: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_1", "s1"
SPECS = []

# ---------------------------------------------------------------- practice (challenge)
x = F(360 - 150 - 96, 3)
SPECS.append(spec("challenge", 4, "1.2", "Sectors of a pie chart", "", single(
    r"A pie chart shows how 360 students travel to school. The sector angles are \(150^\circ\) for bus, \(96^\circ\) for MRT, \(x^\circ\) for walking and \(2x^\circ\) for car. How many students travel by car?",
    4, "1.2", num("76"),
    [r"The sector angles of a pie chart add up to \(360^\circ\).",
     r"Find \(x\) first. With 360 students, each degree stands for one student."],
    [("M", 1, r"$$150+96+x+2x=360$$"),
     ("M", 1, r"$$3x=114,\quad x=38$$"),
     ("M", 1, r"The car sector is \(2\times38=76^\circ\), and \(1^\circ\) stands for \(360\div360=1\) student."),
     ("A", 1, r"$$76$$")], "38"),
    check=[2 * x * F(360, 360)]))

SPECS.append(spec("challenge", 4, "1.4", "A bar chart that does not start at zero", "", single(
    r"A bar chart shows that shop \(A\) sold 100 phones and shop \(B\) sold 90 phones. The vertical axis starts at 80 instead of 0. Looking only at the drawn heights of the bars, how many times as tall as bar \(B\) does bar \(A\) appear?",
    3, "1.4", num("2"),
    [r"The drawn part of each bar starts at 80, not at 0.",
     r"Find the drawn height of each bar, then divide."],
    [("M", 1, r"Drawn heights: \(100-80=20\) and \(90-80=10\)."),
     ("M", 1, r"$$\frac{20}{10}$$"),
     ("A", 1, r"Bar \(A\) appears 2 times as tall, although shop \(A\) sold only \(\frac{10}{9}\) times as many phones.")], "1.11"),
    check=[F(100 - 80, 90 - 80)]))

books = [24, 36, 30, 18, 42]
SPECS.append(spec("challenge", 5, "1.2", "Books borrowed in a week", r"The bar chart shows the number of library books borrowed on each school day of one week.", [
    part("a", r"Find the total number of books borrowed in the week.", 1, "1.2", num("150"),
         [r"Read the height of each bar.",
          r"Add the five numbers."],
         [("B", 1, r"$$24+36+30+18+42=150$$")], "120"),
    part("b", r"What percentage of the week's books were borrowed on Friday?", 2, "1.2", num("28", u="%"),
         [r"Read Friday's bar.",
          r"Divide by the total from (a) and multiply by 100%."],
         [("M", 1, r"$$\frac{42}{150}\times100\%$$"), ("A", 1, r"$$28\%$$")], "42"),
    part("c", r"The same data are shown in a pie chart. Find the angle of the sector for Wednesday, in degrees.", 2, "1.2", num("72"),
         [r"The whole week is \(360^\circ\).",
          r"Wednesday's share is its number of books divided by the total."],
         [("M", 1, r"$$\frac{30}{150}\times360^\circ$$"), ("A", 1, r"$$72^\circ$$")], "30"),
], check=[sum(books), F(42, sum(books)) * 100, F(30, sum(books)) * 360],
    diagram=(CHART, "bar_chart", {
        "categories": ["Mon", "Tue", "Wed", "Thu", "Fri"], "values": books,
        "y_max": 45, "tick_step": 5, "y_label": "Books", "title": "Books borrowed",
        "alt_text": "Bar chart of books borrowed: Monday 24, Tuesday 36, Wednesday 30, Thursday 18, Friday 42. The vertical axis runs from 0 to 45 in steps of 5."}, "chart")))

freq = {0: 3, 1: 6, 3: 4, 4: 2}
xg = 20 - sum(freq.values())
freq[2] = xg
SPECS.append(spec("challenge", 5, "1.1", "Goals in a season", r"A team played 20 matches. The table shows how many matches it scored each number of goals in: 0 goals in 3 matches, 1 goal in 6 matches, 2 goals in \(x\) matches, 3 goals in 4 matches and 4 goals in 2 matches.", [
    part("a", r"Find the value of \(x\).", 1, "1.1", num("5"),
         [r"The frequencies add up to the number of matches.",
          r"\(3+6+x+4+2=20\)."],
         [("B", 1, r"$$x=20-15=5$$")], "15"),
    part("b", r"Find the total number of goals the team scored.", 2, "1.1", num("36"),
         [r"Multiply each number of goals by its frequency.",
          r"Add the products."],
         [("M", 1, r"$$0(3)+1(6)+2(5)+3(4)+4(2)$$"), ("A", 1, r"$$0+6+10+12+8=36$$")], "20"),
    part("c", r"In what percentage of the matches did the team score at least 2 goals?", 2, "1.2", num("55", u="%"),
         [r"At least 2 goals means 2, 3 or 4 goals.",
          r"Add those frequencies and compare with 20 matches."],
         [("M", 1, r"Matches with at least 2 goals: \(5+4+2=11\)."), ("A", 1, r"$$\frac{11}{20}\times100\%=55\%$$")], "45"),
], check=[xg, sum(g * f for g, f in freq.items()), F(sum(f for g, f in freq.items() if g >= 2), 20) * 100]))

# --------------------------------------------------------------------- mock reserve
sav = 360 - 120 - 90 - 45 - 60
SPECS.append(spec("mock", 4, "1.2", "A family budget", r"The pie chart shows how a family spends its monthly income of $3600. The sector angles are \(120^\circ\) for food, \(90^\circ\) for rent, \(45^\circ\) for transport and \(60^\circ\) for others. The rest is saved.", [
    part("a", r"Find the angle of the sector for savings, in degrees.", 1, "1.2", num("45"),
         [r"The angles of a pie chart add up to \(360^\circ\).",
          r"Subtract the four given angles from \(360^\circ\)."],
         [("B", 1, r"$$360-120-90-45-60=45$$")], "60"),
    part("b", r"How much does the family spend on food each month, in dollars?", 2, "1.2", num("1200"),
         [r"Food is \(\frac{120}{360}\) of the income.",
          r"Multiply that fraction by $3600."],
         [("M", 1, r"$$\frac{120}{360}\times3600$$"), ("A", 1, r"$$1200$$")], "120"),
    part("c", r"The next month the income is the same, but transport costs $150 more and savings are $150 less. Find the new angle of the sector for transport, in degrees.", 2, "1.2", num("60"),
         [r"Find the transport cost first: \(\frac{45}{360}\times3600\).",
          r"Add $150 and change the new amount back into an angle."],
         [("M", 1, r"Transport was $450 and becomes $600."), ("A", 1, r"$$\frac{600}{3600}\times360^\circ=60^\circ$$")], "195"),
], check=[sav, F(120, 360) * 3600, F(F(45, 360) * 3600 + 150, 3600) * 360],
    diagram=(CHART, "pie_chart", {
        "labels": ["Food", "Rent", "Transport", "Others", "Savings"], "values": [120, 90, 45, 60, sav],
        "title": "Monthly spending",
        "alt_text": "Pie chart of monthly spending with sectors for food, rent, transport, others and savings."}, "chart")))

SPECS.append(spec("mock", 4, "1.4", "A line graph that exaggerates", r"A company's line graph shows its yearly sales rising from 1050 units to 1155 units. The vertical axis starts at 1000 units instead of 0.", [
    part("a", r"Looking only at the heights drawn above the axis, how many times as high does the second point appear as the first?", 2, "1.4", num("3.1"),
         [r"The heights are drawn from 1000, not from 0.",
          r"Find each drawn height, then divide."],
         [("M", 1, r"Drawn heights: \(1050-1000=50\) and \(1155-1000=155\)."), ("A", 1, r"$$155\div50=3.1$$")], "1.1"),
    part("b", r"Find the actual percentage increase in sales.", 2, "1.4", num("10", u="%"),
         [r"Compare the increase with the first year's sales.",
          r"The increase is \(1155-1050\)."],
         [("M", 1, r"$$\frac{105}{1050}\times100\%$$"), ("A", 1, r"$$10\%$$")], "210"),
    part("c", r"If the axis started at 0, how many times as high would the second point be drawn as the first?", 1, "1.4", num("1.1"),
         [r"Now the drawn heights are the actual sales.",
          r"Divide 1155 by 1050."],
         [("B", 1, r"$$1155\div1050=1.1$$")], "3.1"),
], check=[F(155, 50), F(105, 1050) * 100, F(1155, 1050)]))

xh = [x for x in range(0, 40) if 4 + x + 2 * x + 6 == 40][0]
SPECS.append(spec("mock", 4, "1.1", "Grouping heights", r"The heights of 40 students are grouped in a frequency table: 140 to 149 cm: 4 students; 150 to 159 cm: \(x\) students; 160 to 169 cm: \(2x\) students; 170 to 179 cm: 6 students.", [
    part("a", r"Find the value of \(x\).", 2, "1.1", num("10"),
         [r"The frequencies add up to 40.",
          r"Solve \(4+x+2x+6=40\)."],
         [("M", 1, r"$$3x+10=40$$"), ("A", 1, r"$$x=10$$")], "12"),
    part("b", r"How many students are at least 160 cm tall?", 1, "1.1", num("26"),
         [r"Add the frequencies of the last two groups.",
          r"The 160 to 169 cm group has \(2x\) students."],
         [("B", 1, r"$$20+6=26$$")], "6"),
    part("c", r"What percentage of the students are shorter than 160 cm?", 2, "1.2", num("35", u="%"),
         [r"Add the first two frequencies.",
          r"Compare with 40 students."],
         [("M", 1, r"Shorter than 160 cm: \(4+10=14\) students."), ("A", 1, r"$$\frac{14}{40}\times100\%=35\%$$")], "65"),
], check=[xh, 2 * xh + 6, F(4 + xh, 40) * 100]))

weeks = [120, 150, None, 90]
w3 = 500 - 120 - 150 - 90
SPECS.append(spec("mock", 5, "1.2", "Drinks sold over four weeks", r"The bar chart shows the number of drinks a stall sold in each of four weeks. The bar for week 3 is missing. The stall sold 500 drinks in the four weeks altogether.", [
    part("a", r"How many drinks were sold in week 3?", 1, "1.2", num("140"),
         [r"Read the three bars that are shown.",
          r"Subtract their total from 500."],
         [("B", 1, r"$$500-120-150-90=140$$")], "130"),
    part("b", r"Find the percentage increase in sales from week 1 to week 2.", 2, "1.2", num("25", u="%"),
         [r"Find the increase first.",
          r"Compare it with week 1's sales."],
         [("M", 1, r"$$\frac{150-120}{120}\times100\%$$"), ("A", 1, r"$$25\%$$")], "20"),
    part("c", r"The four weeks are shown in a pie chart. Find the angle of the sector for week 4, in degrees.", 2, "1.2", num("64.8"),
         [r"Week 4's share is \(\frac{90}{500}\) of the total.",
          r"Multiply by \(360^\circ\)."],
         [("M", 1, r"$$\frac{90}{500}\times360^\circ$$"), ("A", 1, r"$$64.8^\circ$$")], "90"),
    part("d", r"In week 5, sales fell by 20% from week 4. How many drinks were sold in week 5?", 1, "1.2", num("72"),
         [r"80% of week 4's sales are left.",
          r"Multiply 90 by 0.8."],
         [("B", 1, r"$$90\times0.8=72$$")], "70"),
    part("e", r"Find the ratio of week 2's sales to week 4's sales, in its simplest form.", 1, "1.2", ratio("5:3"),
         [r"Read both bars.",
          r"Divide both numbers by their highest common factor."],
         [("B", 1, r"$$150:90=5:3$$")], "3:5"),
], check=[w3, F(30, 120) * 100, F(90, 500) * 360, F(90 * 8, 10), "5:3"],
    diagram=(CHART, "bar_chart", {
        "categories": ["Week 1", "Week 2", "Week 3", "Week 4"], "values": weeks,
        "y_max": 180, "tick_step": 30, "y_label": "Drinks", "title": "Drinks sold",
        "alt_text": "Bar chart of drinks sold: week 1 120, week 2 150, week 3 not shown, week 4 90. The vertical axis runs from 0 to 180 in steps of 30."}, "chart")))

girls_like = F(3, 5) * 50
SPECS.append(spec("mock", 5, "1.1", "A two-way table", r"A survey asks 120 students, 70 boys and 50 girls, whether they like football. 45 of the boys like football, and \(\frac{3}{5}\) of the girls like football. The results are put in a two-way table.", [
    part("a", r"How many girls like football?", 1, "1.1", num("30"),
         [r"Find \(\frac{3}{5}\) of 50.",
          r"Divide 50 by 5, then multiply by 3."],
         [("B", 1, r"$$\frac{3}{5}\times50=30$$")], "20"),
    part("b", r"How many students do not like football?", 2, "1.1", num("45"),
         [r"Find the boys and the girls who do not like football.",
          r"Add the two numbers."],
         [("M", 1, r"Boys: \(70-45=25\). Girls: \(50-30=20\)."), ("A", 1, r"$$25+20=45$$")], "75"),
    part("c", r"What percentage of the students who like football are girls?", 2, "1.2", num("40", u="%"),
         [r"Find the total number who like football.",
          r"Divide the number of girls who like football by that total."],
         [("M", 1, r"Students who like football: \(45+30=75\)."), ("A", 1, r"$$\frac{30}{75}\times100\%=40\%$$")], "60"),
    part("d", r"The 120 students are shown in a pie chart with four sectors: boys who like football, boys who do not, girls who like football and girls who do not. Find the angle of the sector for girls who do not like football, in degrees.", 2, "1.2", num("60"),
         [r"Each student is \(360^\circ\div120\) of the pie chart.",
          r"Use your answer for the girls who do not like football from (b)."],
         [("M", 1, r"Each student is \(3^\circ\)."), ("A", 1, r"$$20\times3^\circ=60^\circ$$")], "20"),
], check=[girls_like, 120 - 45 - girls_like, girls_like / (45 + girls_like) * 100, (50 - girls_like) * 3]))

SPECS.append(spec("mock", 5, "1.4", "Comparing profits fairly", r"Company \(A\)'s profit rose from $2.0 million to $2.4 million. Company \(B\)'s profit rose from $0.5 million to $0.8 million.", [
    part("a", r"Find the percentage increase in company \(A\)'s profit.", 2, "1.4", num("20", u="%"),
         [r"Find the increase in millions of dollars.",
          r"Compare it with the starting profit."],
         [("M", 1, r"$$\frac{0.4}{2.0}\times100\%$$"), ("A", 1, r"$$20\%$$")], "0.4"),
    part("b", r"Find the percentage increase in company \(B\)'s profit.", 2, "1.4", num("60", u="%"),
         [r"Use the same method as in (a).",
          r"The increase is \(0.8-0.5\) million."],
         [("M", 1, r"$$\frac{0.3}{0.5}\times100\%$$"), ("A", 1, r"$$60\%$$")], "37.5"),
    part("c", r"Company \(A\) draws its two profits as bars on an axis that starts at $1.8 million. Looking only at the drawn heights, how many times as tall does the second bar appear as the first?", 2, "1.4", num("3"),
         [r"Each drawn height is measured from 1.8 million.",
          r"Divide the two drawn heights."],
         [("M", 1, r"Drawn heights: \(2.0-1.8=0.2\) and \(2.4-1.8=0.6\)."), ("A", 1, r"$$0.6\div0.2=3$$")], "1.2"),
    part("d", r"How many times as large as the first profit is the second profit really?", 1, "1.4", num("1.2"),
         [r"Use the actual profits, not the drawn heights.",
          r"Divide the second profit by the first."],
         [("B", 1, r"$$2.4\div2.0=1.2$$")], "3"),
], check=[20, 60, F(6, 10) / F(2, 10), F(24, 20)]))
