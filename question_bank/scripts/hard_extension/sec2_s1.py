"""Sec 2 S1 Statistics: hard extension."""
from h import *
from statistics import median, mode

LEVEL, TOPIC = "secondary_2", "s1"
SPECS = []

# ---------------------------------------------------------------- practice (challenge)
rest = 8 * 15 - 6 * 14
SPECS.append(spec("challenge", 4, "1.8", "Removing two numbers", "", single(
    r"The mean of eight numbers is 15. Two of the numbers are removed, and the mean of the remaining six numbers is 14. The two numbers removed differ by 4. Find the larger of the two numbers removed.",
    4, "1.8", num("20"),
    [r"Work with totals: total = mean \(\times\) how many numbers.",
     r"Find the total of the two removed numbers, then split it into two numbers that differ by 4."],
    [("M", 1, r"Total of eight numbers: \(8\times15=120\). Total of six: \(6\times14=84\)."),
     ("M", 1, r"The two removed numbers add up to \(120-84=36\)."),
     ("M", 1, r"If they are \(n\) and \(n+4\), then \(2n+4=36\), so \(n=16\)."),
     ("A", 1, r"The larger number is 20.")], "16"),
    check=[(rest + 4) // 2]))

freqs = [(5, 4), (15, 7), (25, 6), (35, 3)]
gm = F(sum(m * f for m, f in freqs), sum(f for _, f in freqs))
SPECS.append(spec("challenge", 4, "1.10", "Estimating a mean from groups", "", single(
    r"The times, \(t\) minutes, that 20 students took to travel to school are grouped as follows: \(0<t\le10\): 4 students; \(10<t\le20\): 7 students; \(20<t\le30\): 6 students; \(30<t\le40\): 3 students. Estimate the mean time, in minutes.",
    4, "1.10", num("19", u="min"),
    [r"Use the mid-value of each group to stand for every time in that group.",
     r"Multiply each mid-value by its frequency, add, then divide by 20."],
    [("M", 1, r"Mid-values: 5, 15, 25 and 35."),
     ("M", 1, r"$$5(4)+15(7)+25(6)+35(3)=20+105+150+105=380$$"),
     ("M", 1, r"$$\text{mean}\approx\frac{380}{20}$$"),
     ("A", 1, r"$$19$$")], "20"),
    check=[gm]))

data = [32, 35, 38, 40, 41, 41, 46, 49, 53, 54, 57, 60, 65]
rows = {}
for v in data:
    rows.setdefault(v // 10, []).append(v % 10)
SPECS.append(spec("challenge", 5, "1.5", "Reading a stem-and-leaf diagram", r"The stem-and-leaf diagram shows the marks of 13 students in a quiz.", [
    part("a", r"Find the median mark.", 1, "1.8", num("46"),
         [r"With 13 marks in order, the median is the 7th mark.",
          r"Count along the leaves from the smallest."],
         [("B", 1, r"The 7th mark is 46.")], "41"),
    part("b", r"Find the modal mark.", 1, "1.8", num("41"),
         [r"The mode is the mark that occurs most often.",
          r"Look for a repeated leaf in the same row."],
         [("B", 1, r"41 appears twice, more than any other mark.")], "46"),
    part("c", r"Find the mean mark.", 2, "1.8", num("47"),
         [r"Add all 13 marks.",
          r"Divide the total by 13."],
         [("M", 1, r"The 13 marks add up to 611."), ("A", 1, r"$$611\div13=47$$")], "46"),
    part("d", r"Find the range of the marks.", 1, "1.5", num("33"),
         [r"Range is the highest mark minus the lowest mark.",
          r"The lowest is 32."],
         [("B", 1, r"$$65-32=33$$")], "65"),
], check=[median(data), mode(data), F(sum(data), len(data)), max(data) - min(data)],
    diagram=(CHART, "stem_leaf", {
        "rows": [{"stem": s, "leaves": l} for s, l in sorted(rows.items())], "key": "3|2 means 32",
        "title": "Quiz marks"}, "chart")))

xs = 6 * 8 - (3 + 7 + 7 + 10 + 12)
vals = sorted([xs, 3, 7, 7, 10, 12])
y = 7 * 9 - sum(vals)
SPECS.append(spec("challenge", 5, "1.8", "Finding missing values from averages", r"The numbers \(x\), 3, 7, 7, 10 and 12 have a mean of 8.", [
    part("a", r"Find the value of \(x\).", 2, "1.8", num("9"),
         [r"The six numbers add up to \(6\times8\).",
          r"Subtract the five known numbers."],
         [("M", 1, r"$$x+39=48$$"), ("A", 1, r"$$x=9$$")], "48"),
    part("b", r"Find the median of the six numbers.", 1, "1.8", num("8"),
         [r"Put the numbers in order, using your value of \(x\).",
          r"The median of six numbers is halfway between the 3rd and 4th."],
         [("B", 1, r"In order: 3, 7, 7, 9, 10, 12. Median: \(\frac{7+9}{2}=8\).")], "7"),
    part("c", r"A seventh number, \(y\), is added and the mean of the seven numbers becomes 9. Find \(y\).", 2, "1.8", num("15"),
         [r"The seven numbers add up to \(7\times9\).",
          r"Subtract the total of the first six."],
         [("M", 1, r"$$63-48=15$$"), ("A", 1, r"$$y=15$$")], "9"),
], check=[xs, median(vals), y]))

# --------------------------------------------------------------------- mock reserve
x1 = 40 - 6 - 14 - 8
pm = F(1 * 6 + 3 * 14 + 5 * x1 + 7 * 8, 40)
SPECS.append(spec("mock", 4, "1.10", "Masses of parcels", r"The masses, \(m\) kg, of 40 parcels are grouped as follows: \(0<m\le2\): 6 parcels; \(2<m\le4\): 14 parcels; \(4<m\le6\): \(x\) parcels; \(6<m\le8\): 8 parcels.", [
    part("a", r"Find the value of \(x\).", 1, "1.10", num("12"),
         [r"The frequencies add up to 40.",
          r"\(6+14+x+8=40\)."],
         [("B", 1, r"$$x=40-28=12$$")], "14"),
    part("b", r"Estimate the mean mass of a parcel, in kg.", 3, "1.10", num("4.1", u="kg"),
         [r"Use the mid-values 1, 3, 5 and 7.",
          r"Multiply each by its frequency, add, then divide by 40."],
         [("M", 1, r"$$1(6)+3(14)+5(12)+7(8)$$"), ("M", 1, r"$$=6+42+60+56=164$$"), ("A", 1, r"$$164\div40=4.1$$")], "4"),
    part("c", r"The modal class is \(a<m\le b\). Find \(a\).", 1, "1.10", num("2"),
         [r"The modal class has the highest frequency.",
          r"Compare 6, 14, 12 and 8."],
         [("B", 1, r"The modal class is \(2<m\le4\), so \(a=2\).")], "4"),
], check=[x1, pm, 2]))

bins = [(140, 150, 6), (150, 160, 12), (160, 170, 8), (170, 180, 4)]
SPECS.append(spec("mock", 4, "1.5", "Reading a histogram", r"The histogram shows the heights, \(h\) cm, of the students in a class, in the classes \(140\le h<150\), \(150\le h<160\), \(160\le h<170\) and \(170\le h<180\).", [
    part("a", r"How many students are in the class?", 1, "1.5", num("30"),
         [r"Read the frequency of each bar.",
          r"Add them."],
         [("B", 1, r"$$6+12+8+4=30$$")], "26"),
    part("b", r"What percentage of the students are at least 160 cm tall?", 2, "1.5", num("40", u="%"),
         [r"Add the frequencies of the last two bars.",
          r"Compare with the total."],
         [("M", 1, r"At least 160 cm: \(8+4=12\) students."), ("A", 1, r"$$\frac{12}{30}\times100\%=40\%$$")], "12"),
    part("c", r"The median height lies in the class \(c\le h<c+10\). Find \(c\).", 2, "1.8", num("150"),
         [r"With 30 students, the median is halfway between the 15th and 16th heights.",
          r"Add the frequencies from the left until you pass 16."],
         [("M", 1, r"The first class holds the 1st to 6th heights; the second holds the 7th to 18th."), ("A", 1, r"So the median lies in \(150\le h<160\), and \(c=150\).")], "160"),
], check=[30, F(12, 30) * 100, 150],
    diagram=(CHART, "histogram", {
        "title": "Heights of students", "bins": [{"start": a, "end": b, "height": f} for a, b, f in bins],
        "y_max": 14, "tick_step": 2, "y_label": "Frequency", "x_label": "Height (cm)"}, "chart")))

pay = [2000, 2000, 2100, 2200, 2300, 13400]
SPECS.append(spec("mock", 4, "1.9", "Which average is fair?", r"A small company has six workers. Their monthly pay, in dollars, is 2000, 2000, 2100, 2200, 2300 and 13 400 (the owner).", [
    part("a", r"Find the mean monthly pay, in dollars.", 2, "1.8", num("4000"),
         [r"Add all six amounts.",
          r"Divide by 6."],
         [("M", 1, r"$$\frac{24\,000}{6}$$"), ("A", 1, r"$$4000$$")], "2150"),
    part("b", r"Find the median monthly pay, in dollars.", 1, "1.9", num("2150"),
         [r"Order the six amounts.",
          r"The median is halfway between the 3rd and 4th."],
         [("B", 1, r"$$\frac{2100+2200}{2}=2150$$")], "2200"),
    part("c", r"How many of the six workers are paid more than the mean?", 1, "1.9", num("1"),
         [r"Compare each amount with your answer to (a).",
          r"Only very high pay is above the mean here."],
         [("B", 1, r"Only the owner's pay is above the mean, so the mean is not typical of these workers.")], "3"),
    part("d", r"The owner's pay rises by $6000. By how many dollars does the mean rise?", 1, "1.9", num("1000"),
         [r"The total rises by $6000.",
          r"Share the rise among 6 workers."],
         [("B", 1, r"$$6000\div6=1000$$")], "0"),
], check=[F(sum(pay), 6), median(pay), sum(p > F(sum(pay), 6) for p in pay), 1000]))

ta, tb = 20 * 64, 30 * 74
ca = F(ta + 40, 20)
SPECS.append(spec("mock", 5, "1.8", "Combining two classes", r"Class \(A\) has 20 students with a mean test mark of 64. Class \(B\) has 30 students with a mean test mark of 74.", [
    part("a", r"Find the mean mark of all 50 students.", 2, "1.8", num("70"),
         [r"Find each class total first.",
          r"Do not average the two means: the classes are different sizes."],
         [("M", 1, r"Totals: \(20\times64=1280\) and \(30\times74=2220\)."), ("A", 1, r"$$\frac{1280+2220}{50}=70$$")], "69"),
    part("b", r"A mark in class \(A\) was recorded as 46 instead of 86. Find the correct mean mark of class \(A\).", 2, "1.8", num("66"),
         [r"The correct total is 40 marks higher.",
          r"Divide the new total by 20."],
         [("M", 1, r"Correct total: \(1280+40=1320\)."), ("A", 1, r"$$1320\div20=66$$")], "68"),
    part("c", r"Find the correct mean mark of all 50 students.", 1, "1.8", num("70.8"),
         [r"Add 40 to the combined total.",
          r"Divide by 50."],
         [("B", 1, r"$$\frac{3540}{50}=70.8$$")], "71"),
    part("d", r"A new student joins class \(B\). What mark must the new student score for the correct mean of all 51 students to be 71?", 2, "1.8", num("81"),
         [r"The 51 marks must add up to \(51\times71\).",
          r"Subtract the correct total of the 50 students."],
         [("M", 1, r"$$51\times71=3621$$"), ("A", 1, r"$$3621-3540=81$$")], "71"),
], check=[F(ta + tb, 50), ca, F(ta + tb + 40, 50), 51 * 71 - (ta + tb + 40)]))

counts = {0: 2, 1: 4, 2: 5, 3: 4, 4: 3, 5: 2}
books = [k for k, n in counts.items() for _ in range(n)]
extra = [x for x in range(0, 50) if F(sum(books) + 5 * x, 20 + x) == 3][0]
SPECS.append(spec("mock", 5, "1.5", "A dot diagram of books read", r"The dot diagram shows the number of books read in a month by each of 20 students.", [
    part("a", r"Find the mode.", 1, "1.5", num("2"),
         [r"Find the column with the most dots.",
          r"Read its number of books."],
         [("B", 1, r"2 books has the most dots (5).")], "5"),
    part("b", r"Find the median.", 1, "1.8", num("2"),
         [r"With 20 values, the median is halfway between the 10th and 11th.",
          r"Count the dots from the left."],
         [("B", 1, r"The 7th to 11th values are all 2, so the median is 2.")], "2.5"),
    part("c", r"Find the mean.", 2, "1.8", num("2.4"),
         [r"Multiply each number of books by its number of dots, then add.",
          r"Divide by 20."],
         [("M", 1, r"$$0(2)+1(4)+2(5)+3(4)+4(3)+5(2)=48$$"), ("A", 1, r"$$48\div20=2.4$$")], "2.5"),
    part("d", r"Some more students join. Each of them read 5 books, and the mean for everyone becomes 3. How many students join?", 2, "1.8", num("6"),
         [r"Let \(n\) students join. Write the new total and the new number of students.",
          r"Solve \(\frac{48+5n}{20+n}=3\)."],
         [("M", 1, r"$$48+5n=60+3n$$"), ("A", 1, r"$$n=6$$")], "4"),
    part("e", r"Find the median number of books for everyone after they join.", 1, "1.8", num("3"),
         [r"There are now 26 values.",
          r"Find the 13th and 14th values."],
         [("B", 1, r"Values up to 2 books fill the first 11 places; the 12th to 15th are 3. So the median is 3.")], "2"),
], check=[mode(books), median(books), F(sum(books), 20), extra, median(books + [5] * extra)],
    diagram=(CHART, "dot_plot", {"values": [float(v) for v in books]}, "chart")))

y6 = [y for y in range(0, 26) if 8 * 15 + 17 * 45 + (25 - y) * 75 + y * 105 == F(624, 10) * 50][0]
SPECS.append(spec("mock", 5, "1.10", "Working back from an estimated mean", r"The times, \(t\) minutes, that 50 students spent on homework one evening are grouped as follows: \(0<t\le30\): 8 students; \(30<t\le60\): 17 students; \(60<t\le90\): \(x\) students; \(90<t\le120\): \(y\) students. The estimated mean time is 62.4 minutes.", [
    part("a", r"Find the value of \(y\).", 3, "1.10", num("12"),
         [r"First, \(x+y=50-8-17=25\).",
          r"Use the mid-values 15, 45, 75 and 105: \(8(15)+17(45)+75x+105y=50\times62.4\)."],
         [("M", 1, r"$$x+y=25$$"),
          ("M", 1, r"$$120+765+75x+105y=3120,\quad 75x+105y=2235$$"),
          ("A", 1, r"Using \(75x+75y=1875\), subtraction gives \(30y=360\), so \(y=12\).")], "13"),
    part("b", r"Find the value of \(x\).", 1, "1.10", num("13"),
         [r"Use \(x+y=25\).",
          r"Subtract your value of \(y\)."],
         [("B", 1, r"$$x=25-12=13$$")], "12"),
    part("c", r"The modal class is \(p<t\le q\). Find \(q\).", 1, "1.10", num("60"),
         [r"The modal class has the largest frequency.",
          r"Compare 8, 17, 13 and 12."],
         [("B", 1, r"The modal class is \(30<t\le60\), so \(q=60\).")], "90"),
    part("d", r"What percentage of the students spent more than 60 minutes on homework?", 2, "1.10", num("50", u="%"),
         [r"Add the frequencies of the last two classes.",
          r"Compare with 50 students."],
         [("M", 1, r"More than 60 minutes: \(13+12=25\) students."), ("A", 1, r"$$\frac{25}{50}\times100\%=50\%$$")], "24"),
], check=[y6, 25 - y6, 60, F(25, 50) * 100]))
