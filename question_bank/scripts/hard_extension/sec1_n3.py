"""Sec 1 N3 Percentage: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_1", "n3"
SPECS = []

# ---------------------------------------------------------------- practice (challenge)
SPECS.append(spec("challenge", 4, "3.5", "Discount, then GST", "", single(
    r"A television is sold at a 15% discount. 8% GST is then added to the discounted price, and the customer pays $918. Find the original price of the television, in dollars.",
    4, "3.5", num("1000"),
    [r"Work backwards: write the amount paid as a percentage of the discounted price, and the discounted price as a percentage of the original price.",
     r"The amount paid is \(108\%\) of \(85\%\) of the original price."],
    [("M", 1, r"Discounted price: \(918\div1.08=850\) dollars."),
     ("M", 1, r"The discounted price is \(85\%\) of the original price."),
     ("M", 1, r"$$\text{original price}=850\div0.85$$"),
     ("A", 1, r"$$1000$$")], "850"),
    check=[F(918) / F(108, 100) / F(85, 100)]))

c24, c25 = F(40, 100) * 600, F(45, 100) * 640
SPECS.append(spec("challenge", 4, "3.4", "Percentage points of cyclists", "", single(
    r"In 2024, 40% of the 600 students in a school cycled to school. In 2025 the school had 640 students, and the percentage who cycled had risen by 5 percentage points. Find the percentage increase in the number of students who cycled.",
    4, "3.4", num("20", u="%"),
    [r"A rise of 5 percentage points takes 40% to 45%. It is not a 5% increase.",
     r"Find the number of cyclists in each year, then compare the increase with the 2024 number."],
    [("M", 1, r"2024: \(40\%\times600=240\) cyclists."),
     ("M", 1, r"2025: \(45\%\times640=288\) cyclists."),
     ("M", 1, r"$$\frac{288-240}{240}\times100\%$$"),
     ("A", 1, r"$$20\%$$")], "5"),
    check=[(c25 - c24) / c24 * 100]))

earn = 1800 + F(4, 100) * (25000 - 10000)
sales2 = 10000 + (2280 - 1800) / F(4, 100)
SPECS.append(spec("challenge", 5, "3.6", "Pay with commission", r"Ravi earns a basic pay of $1800 a month, plus a commission of 4% on the value of his sales above $10 000 in that month.", [
    part("a", r"In March his sales are $25 000. Find his total pay for March, in dollars.", 2, "3.6", num("2400"),
         [r"Commission is paid only on the sales above $10 000.",
          r"Find 4% of that amount and add the basic pay."],
         [("M", 1, r"Commission: \(4\%\times(25\,000-10\,000)=600\) dollars."), ("A", 1, r"$$1800+600=2400$$")], "2800"),
    part("b", r"In April his total pay is $2280. Find the value of his sales in April, in dollars.", 2, "3.6", num("22000"),
         [r"Subtract the basic pay to find the commission.",
          r"The commission is 4% of the sales above $10 000."],
         [("M", 1, r"Commission: \(2280-1800=480\), so sales above $10 000 were \(480\div0.04=12\,000\)."), ("A", 1, r"$$10\,000+12\,000=22\,000$$")], "12000"),
    part("c", r"Find the percentage decrease in his total pay from March to April.", 1, "3.2", num("5", u="%"),
         [r"Compare the decrease with the March pay.",
          r"Use your answers to (a) and the April pay."],
         [("B", 1, r"$$\frac{2400-2280}{2400}\times100\%=5\%$$")], "5.26"),
], check=[earn, sales2, (earn - 2280) / earn * 100]))

B = 5000 / F(25, 100)
SPECS.append(spec("challenge", 5, "3.3", "Two growing towns", r"The population of town \(A\) is 125% of the population of town \(B\).", [
    part("a", r"Express the population of town \(B\) as a percentage of the population of town \(A\).", 1, "3.1", num("80", u="%"),
         [r"Let town \(B\) have 100 people for every 125 in town \(A\).",
          r"Find \(\frac{100}{125}\) as a percentage."],
         [("B", 1, r"$$\frac{100}{125}\times100\%=80\%$$")], "75"),
    part("b", r"Over ten years, the population of town \(A\) grows by 8% and the population of town \(B\) grows by 20%. Express the new population of town \(A\) as a percentage of the new population of town \(B\).", 2, "3.3", num("112.5", u="%"),
         [r"Start with 125 people in \(A\) for every 100 people in \(B\).",
          r"Increase each by its own percentage, then compare."],
         [("M", 1, r"\(A\): \(125\times1.08=135\). \(B\): \(100\times1.2=120\)."), ("A", 1, r"$$\frac{135}{120}\times100\%=112.5\%$$")], "113"),
    part("c", r"At the start, town \(A\) had 5000 more people than town \(B\). Find the new population of town \(B\).", 2, "3.4", num("24000"),
         [r"The difference of 5000 people is 25% of town \(B\)'s population.",
          r"Find town \(B\)'s population at the start, then increase it by 20%."],
         [("M", 1, r"\(25\%\) of \(B\) is 5000, so \(B\) had \(20\,000\) people."), ("A", 1, r"$$20\,000\times1.2=24\,000$$")], "20000"),
], check=[F(100, 125) * 100, F(125) * F(108, 100) / (F(100) * F(120, 100)) * 100, B * F(12, 10)]))

# --------------------------------------------------------------------- mock reserve
need = F(70, 100) * 150 - 54
SPECS.append(spec("mock", 4, "3.1", "Marks on two papers", r"Ann scored 42 out of 60 on Paper 1 and 54 out of 90 on Paper 2.", [
    part("a", r"Express her Paper 1 mark as a percentage.", 1, "3.1", num("70", u="%"),
         [r"Divide her mark by the total mark.",
          r"Multiply by 100%."],
         [("B", 1, r"$$\frac{42}{60}\times100\%=70\%$$")], "42"),
    part("b", r"Express her total mark for the two papers as a percentage of the total possible mark.", 2, "3.1", num("64", u="%"),
         [r"Add the marks and add the totals. Do not average the two percentages.",
          r"Her total is \(42+54\) out of \(60+90\)."],
         [("M", 1, r"$$\frac{96}{150}\times100\%$$"), ("A", 1, r"$$64\%$$")], "65"),
    part("c", r"How many marks out of 60 would she have needed on Paper 1 for her total to be 70% of the total possible mark?", 2, "3.6", num("51"),
         [r"Find 70% of 150 marks.",
          r"Subtract her Paper 2 mark."],
         [("M", 1, r"\(70\%\times150=105\) marks are needed in total."), ("A", 1, r"$$105-54=51$$")], "42"),
], check=[70, F(96, 150) * 100, need]))

cost = F(138) / F(115, 100)
sale = F(138) * F(80, 100)
SPECS.append(spec("mock", 4, "3.5", "Profit, then a sale", r"A shop sells a bag for $138, making a profit of 15% on the cost price.", [
    part("a", r"Find the cost price of the bag, in dollars.", 2, "3.5", num("120"),
         [r"The selling price is 115% of the cost price.",
          r"Divide $138 by 1.15."],
         [("M", 1, r"$$115\%\text{ of cost}=138$$"), ("A", 1, r"$$\text{cost}=138\div1.15=120$$")], "117.30"),
    part("b", r"In a sale, the selling price is reduced by 20%. Find the sale price, in dollars.", 1, "3.4", num("110.4", accepted=["110.40"]),
         [r"The sale price is 80% of $138.",
          r"Multiply 138 by 0.8."],
         [("B", 1, r"$$0.8\times138=110.40$$")], "27.60"),
    part("c", r"Find the percentage loss when the bag is sold at the sale price.", 2, "3.2", num("8", u="%"),
         [r"Compare the sale price with the cost price from (a).",
          r"The loss as a percentage is the loss divided by the cost price."],
         [("M", 1, r"Loss: \(120-110.40=9.60\) dollars."), ("A", 1, r"$$\frac{9.60}{120}\times100\%=8\%$$")], "5"),
], check=[cost, sale, (cost - sale) / cost * 100]))

s1 = F(4000) * F(125, 100) * F(75, 100)
SPECS.append(spec("mock", 4, "3.4", "Up 25%, then down 25%", r"Mei's monthly salary was $4000. It was increased by 25%. Later, the new salary was decreased by 25%.", [
    part("a", r"Find her final salary, in dollars.", 2, "3.4", num("3750"),
         [r"The second change is 25% of the increased salary, not of $4000.",
          r"Multiply by 1.25, then by 0.75."],
         [("M", 1, r"After the increase: \(4000\times1.25=5000\)."), ("A", 1, r"After the decrease: \(5000\times0.75=3750\).")], "4000"),
    part("b", r"Find the overall percentage decrease from $4000.", 1, "3.4", num("6.25", u="%"),
         [r"Find the overall decrease in dollars.",
          r"Compare it with $4000."],
         [("B", 1, r"$$\frac{250}{4000}\times100\%=6.25\%$$")], "0"),
    part("c", r"By what percentage must her final salary be increased to reach $4500?", 2, "3.4", num("20", u="%"),
         [r"Find the increase needed in dollars.",
          r"Compare it with the final salary from (a)."],
         [("M", 1, r"Increase needed: \(4500-3750=750\) dollars."), ("A", 1, r"$$\frac{750}{3750}\times100\%=20\%$$")], "12.5"),
], check=[s1, (4000 - s1) / 4000 * 100, (4500 - s1) / s1 * 100]))

mult = F(110, 100) * F(109, 100)
SPECS.append(spec("mock", 5, "3.6", "A restaurant bill", r"A restaurant adds a 10% service charge to the price of the food. It then adds 9% GST to that total.", [
    part("a", r"The food for one table costs $80. Find the amount the table pays, in dollars.", 2, "3.6", num("95.92"),
         [r"Increase $80 by 10%, then increase the result by 9%.",
          r"\(80\times1.1=88\)."],
         [("M", 1, r"$$80\times1.1\times1.09=88\times1.09$$"), ("A", 1, r"$$95.92$$")], "95.2"),
    part("b", r"Another table pays $239.80. Find the price of its food, in dollars.", 2, "3.5", num("200"),
         [r"The amount paid is \(1.1\times1.09\) times the price of the food.",
          r"\(1.1\times1.09=1.199\)."],
         [("M", 1, r"$$\text{food}=239.80\div1.199$$"), ("A", 1, r"$$200$$")], "201.51"),
    part("c", r"On a promotion day, the price of the food is first reduced by 25%, and the charges are then added as usual. A table's food is priced at $200. Find the amount it pays, in dollars.", 1, "3.6", num("179.85"),
         [r"Reduce $200 by 25% first.",
          r"Then multiply by 1.199."],
         [("B", 1, r"$$150\times1.199=179.85$$")], "189.85"),
    part("d", r"Express the saving in (c), compared with paying the usual bill of $239.80, as a percentage of $239.80.", 2, "3.2", num("25", u="%"),
         [r"Find the saving in dollars.",
          r"Every amount in the bill is multiplied by the same 0.75."],
         [("M", 1, r"Saving: \(239.80-179.85=59.95\) dollars."), ("A", 1, r"$$\frac{59.95}{239.80}\times100\%=25\%$$")], "33.3"),
], check=[80 * mult, F(23980, 100) / mult, 150 * mult, (F(23980, 100) - 150 * mult) / F(23980, 100) * 100]))

v1 = F(80000) * F(80, 100)
v2 = v1 * F(85, 100)
v3 = v2 * F(85, 100)
SPECS.append(spec("mock", 5, "3.4", "A car losing value", r"A car is bought for $80 000. Its value falls by 20% in the first year. In each later year, its value falls by 15% of its value at the start of that year.", [
    part("a", r"Find its value after 1 year, in dollars.", 1, "3.4", num("64000"),
         [r"After a fall of 20%, 80% of the value is left.",
          r"Multiply 80 000 by 0.8."],
         [("B", 1, r"$$80\,000\times0.8=64\,000$$")], "16000"),
    part("b", r"Find its value after 2 years, in dollars.", 2, "3.4", num("54400"),
         [r"In the second year, 85% of the value at the start of the year is left.",
          r"Use your answer to (a)."],
         [("M", 1, r"$$64\,000\times0.85$$"), ("A", 1, r"$$54\,400$$")], "52000"),
    part("c", r"Express its value after 2 years as a percentage of the price paid.", 1, "3.1", num("68", u="%"),
         [r"Divide your answer to (b) by 80 000.",
          r"Or multiply \(0.8\times0.85\)."],
         [("B", 1, r"$$0.8\times0.85=0.68=68\%$$")], "65"),
    part("d", r"Find its value after 3 years, in dollars.", 1, "3.4", num("46240"),
         [r"The third year is like the second: 85% is left.",
          r"Multiply your answer to (b) by 0.85."],
         [("B", 1, r"$$54\,400\times0.85=46\,240$$")], "46400"),
    part("e", r"Find the total loss in value over the 3 years as a percentage of the price paid.", 2, "3.2", num("42.2", u="%"),
         [r"Find the loss in dollars first.",
          r"Compare it with $80 000."],
         [("M", 1, r"Loss: \(80\,000-46\,240=33\,760\) dollars."), ("A", 1, r"$$\frac{33\,760}{80\,000}\times100\%=42.2\%$$")], "50"),
], check=[v1, v2, v2 / 80000 * 100, v3, (80000 - v3) / 80000 * 100]))

SPECS.append(spec("mock", 5, "3.2", "Comparing egg prices", r"Shop \(A\) sells eggs in trays of 12 for $4.20. Shop \(B\) sells eggs in trays of 30 for $8.40.", [
    part("a", r"Find the price of one egg at shop \(A\), in cents.", 1, "3.6", num("35"),
         [r"$4.20 is 420 cents.",
          r"Divide by 12."],
         [("B", 1, r"$$420\div12=35$$")], "28"),
    part("b", r"By what percentage is the price of one egg at shop \(A\) more than at shop \(B\)?", 2, "3.2", num("25", u="%"),
         [r"Find the price of one egg at shop \(B\).",
          r"Compare the difference with the price at shop \(B\)."],
         [("M", 1, r"Shop \(B\): \(840\div30=28\) cents. Difference: 7 cents."), ("A", 1, r"$$\frac{7}{28}\times100\%=25\%$$")], "20"),
    part("c", r"By what percentage is the price of one egg at shop \(B\) less than at shop \(A\)?", 1, "3.2", num("20", u="%"),
         [r"This time compare the difference with the price at shop \(A\).",
          r"The difference is still 7 cents."],
         [("B", 1, r"$$\frac{7}{35}\times100\%=20\%$$")], "25"),
    part("d", r"Shop \(A\) now gives 3 free eggs with every tray of 12. Find the percentage decrease in the price of one egg at shop \(A\).", 2, "3.4", num("20", u="%"),
         [r"A tray now gives 15 eggs for $4.20.",
          r"Find the new price of one egg and compare the decrease with 35 cents."],
         [("M", 1, r"New price: \(420\div15=28\) cents, a decrease of 7 cents."), ("A", 1, r"$$\frac{7}{35}\times100\%=20\%$$")], "25"),
    part("e", r"Before the offer, how many dollars would Mrs Tan save by buying 60 eggs at shop \(B\) instead of shop \(A\)?", 1, "3.6", num("4.2", accepted=["4.20"]),
         [r"60 eggs is 5 trays at shop \(A\) and 2 trays at shop \(B\).",
          r"Find each cost and subtract."],
         [("B", 1, r"$$5\times4.20-2\times8.40=21.00-16.80=4.20$$")], "7"),
], check=[35, F(35 - 28, 28) * 100, F(7, 35) * 100, (35 - F(420, 15)) / 35 * 100, F(21) - F(168, 10)]))
