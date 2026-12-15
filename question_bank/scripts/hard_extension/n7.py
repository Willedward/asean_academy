from lib import *

Q = []
# ----------------------------------------------------------------- practice (challenge batch)
Q.append(question("n7-l4-017", "7.2", "A line through two points", r"A straight line passes through the points \(A(2,\ 3)\) and \(B(k,\ 11)\). Its gradient is \(\frac{4}{3}\).", [
    part("a", r"Find the value of \(k\).", 2, "7.2", num("8"),
         [r"The gradient is the vertical change divided by the horizontal change from \(A\) to \(B\).",
          r"Write \(\frac{11-3}{k-2}=\frac{4}{3}\) and solve for \(k\)."],
         [("M", 1, [r"$$\frac{11-3}{k-2}=\frac{4}{3}$$", r"so \(4(k-2)=24\)."]), ("A", 1, r"$$k=8$$")], "6"),
    part("b", r"The line crosses the \(y\)-axis at \(C\). Find the \(y\)-coordinate of \(C\).", 2, "7.2", num("1/3", r"\frac{1}{3}"),
         [r"Moving from \(A\) to the \(y\)-axis, the \(x\)-coordinate decreases by 2.",
          r"The change in \(y\) is the gradient multiplied by \(-2\). Add it to the \(y\)-coordinate of \(A\)."],
         [("M", 1, r"From \(A\) to the \(y\)-axis, \(y\) changes by \(\frac{4}{3}\times(-2)=-\frac{8}{3}\)."), ("A", 1, r"$$y=3-\frac{8}{3}=\frac{1}{3}$$")], "17/3"),
    part("c", r"The point \(D(t,\ t)\) also lies on the line. Find the value of \(t\).", 2, "7.3", num("-1"),
         [r"The gradient from \(A\) to \(D\) must also be \(\frac{4}{3}\).",
          r"Solve \(\frac{t-3}{t-2}=\frac{4}{3}\) by cross-multiplying."],
         [("M", 1, r"$$\frac{t-3}{t-2}=\frac{4}{3}\ \Rightarrow\ 3t-9=4t-8$$"), ("A", 1, r"$$t=-1$$")], "1"),
], topics=[("N7", "7.2"), ("N6", "6.5")]))

Q.append(question("n7-l5-006", "7.3", "Two taps and a drain", r"Tap \(A\) alone fills an empty tank in 6 hours. Taps \(A\) and \(B\) together fill it in 4 hours. A drain \(C\), when open, lets water out at a steady rate.", [
    part("a", r"How many hours does tap \(B\) alone take to fill the empty tank?", 2, "7.3", num("12", u="h"),
         [r"Work with the fraction of the tank each tap fills in one hour.",
          r"Let tap \(B\) take \(b\) hours, so \(\frac{1}{6}+\frac{1}{b}=\frac{1}{4}\)."],
         [("M", 1, r"$$\frac{1}{b}=\frac{1}{4}-\frac{1}{6}=\frac{1}{12}$$"), ("A", 1, r"$$b=12$$")], "2"),
    part("b", r"With \(A\), \(B\) and \(C\) all open, the empty tank fills in 10 hours. How long would drain \(C\) alone take to empty a full tank? Give your answer in minutes.", 2, "7.3", num("400", u="min"),
         [r"If the drain empties a full tank in \(t\) hours, it removes \(\frac{1}{t}\) of the tank each hour.",
          r"Solve \(\frac{1}{4}-\frac{1}{t}=\frac{1}{10}\), then change \(t\) hours to minutes."],
         [("M", 1, [r"$$\frac{1}{t}=\frac{1}{4}-\frac{1}{10}=\frac{3}{20}$$", r"so \(t=\frac{20}{3}\) hours."]), ("A", 1, r"$$\frac{20}{3}\times60=400$$")], "240"),
    part("c", r"The tank holds 900 litres. It starts empty, and taps \(A\) and \(B\) are opened together. After 2 hours, drain \(C\) is also opened and left open. How many hours after the taps were opened is the tank full?", 2, "7.3", num("7", u="h"),
         [r"Find how much water is in the tank after the first 2 hours.",
          r"With all three open, the tank gains \(\frac{1}{10}\) of 900 litres each hour. Find the time to fill the rest."],
         [("M", 1, r"After 2 hours the tank holds \(\frac{2}{4}\times900=450\) litres. With all three open it gains \(\frac{900}{10}=90\) litres per hour, so the other 450 litres take \(\frac{450}{90}=5\) hours."),
          ("A", 1, r"$$2+5=7$$")], "5"),
], topics=[("N7", "7.3"), ("N4", "4.3")]))

Q.append(question("n7-l4-018", "7.4", "Sharing money in a changing ratio", r"The ratio of the amount of money Ann has to the amount Ben has is 5 : 3. After Ann gives Ben S$24, the ratio becomes 7 : 9.", [
    part("a", r"How much money did Ann have at first? Give your answer in dollars.", 3, "7.4", num("80"),
         [r"Let Ann have \(5k\) dollars and Ben \(3k\) dollars at first.",
          r"Form the equation \(\frac{5k-24}{3k+24}=\frac{7}{9}\) and solve for \(k\)."],
         [("M", 1, r"$$\frac{5k-24}{3k+24}=\frac{7}{9}$$"),
          ("M", 1, [r"$$9(5k-24)=7(3k+24)\ \Rightarrow\ 24k=384$$", r"so \(k=16\) and Ann had \(5\times16\) dollars."]),
          ("A", 1, r"$$80$$")], "48"),
    part("b", r"Ben then gives some money back to Ann so that they have equal amounts. How much does Ben give back? Give your answer in dollars.", 2, "7.4", num("8"),
         [r"The total amount of money never changes.",
          r"Find half of the total, and compare it with what Ann has after giving away S$24."],
         [("M", 1, r"The total is \(8\times16=128\) dollars, so each should have 64 dollars. Ann has \(80-24=56\) dollars."),
          ("A", 1, r"$$64-56=8$$")], "16"),
], topics=[("N7", "7.4"), ("N2", "2.3")]))

Q.append(question("n7-l5-007", "7.4", "A growing pattern of sticks", r"Figures are made from sticks. Figure 1 uses 8 sticks, Figure 2 uses 13 sticks and Figure 3 uses 18 sticks. The pattern continues in the same way.", [
    part("a", r"Write an expression, in terms of \(n\), for the number of sticks in Figure \(n\).", 1, "7.4", expr("5*n+3", "5n+3", "n"),
         [r"How many sticks are added from one figure to the next?",
          r"The number goes up by 5 each time. Compare Figure 1 with \(5\times1\)."],
         [("B", 1, [r"Each figure uses 5 more sticks than the one before, and Figure 1 uses \(5\times1+3\) sticks.", r"$$5n+3$$"])], "5n+8"),
    part("b", r"Which figure uses 128 sticks?", 2, "7.4", num("25"),
         [r"Set your expression from (a) equal to 128.",
          r"Solve the equation for \(n\)."],
         [("M", 1, r"$$5n+3=128\ \Rightarrow\ 5n=125$$"), ("A", 1, r"$$n=25$$")], "24"),
    part("c", r"Bala uses exactly 293 sticks to make 11 figures. Each of his figures is either a Figure 4 or a Figure 6. How many copies of Figure 6 does he make?", 3, "7.4", num("4"),
         [r"Find the number of sticks in Figure 4 and in Figure 6.",
          r"Let \(y\) be the number of copies of Figure 6, so there are \(11-y\) copies of Figure 4. Form an equation for the total number of sticks."],
         [("M", 1, r"Figure 4 uses \(5\times4+3=23\) sticks and Figure 6 uses \(5\times6+3=33\) sticks."),
          ("M", 1, r"$$23(11-y)+33y=293\ \Rightarrow\ 253+10y=293$$"),
          ("A", 1, r"$$y=4$$")], "7"),
], topics=[("N7", "7.4"), ("N5", "5.5")]))

# --------------------------------------------------------------------- mock reserve
Q.append(question("n7-l4-701", "7.3", "Solving one equation to solve another", "", [
    part("a", r"Solve \(\frac{3x+1}{4}-\frac{x-2}{3}=\frac{x+5}{6}\).", 3, "7.3", num("-1/3", r"-\frac{1}{3}"),
         [r"Multiply every term by the lowest common multiple of 4, 3 and 6.",
          r"Multiplying by 12 gives \(3(3x+1)-4(x-2)=2(x+5)\). Expand and collect the \(x\) terms."],
         [("M", 1, r"$$3(3x+1)-4(x-2)=2(x+5)$$"),
          ("M", 1, r"$$9x+3-4x+8=2x+10\ \Rightarrow\ 3x=-1$$"),
          ("A", 1, r"$$x=-\frac{1}{3}$$")], "1/3"),
    part("b", r"Using your answer to (a), solve \(\frac{6y+1}{4}-\frac{2y-2}{3}=\frac{2y+5}{6}\).", 2, "7.3", num("-1/6", r"-\frac{1}{6}"),
         [r"Compare this equation with the one in (a). What has taken the place of \(x\)?",
          r"Each \(x\) in (a) has become \(2y\), so \(2y\) equals your answer to (a)."],
         [("M", 1, r"This is the equation in (a) with \(x=2y\), so \(2y=-\frac{1}{3}\)."), ("A", 1, r"$$y=-\frac{1}{6}$$")], "-1/3"),
]))

Q.append(question("n7-l4-702", "7.3", "Same time, faster speed", r"A cyclist rides 36 km at a steady speed of \(v\) km/h. If she rode 3 km/h faster, she would cover 45 km in the same time.", [
    part("a", r"Find \(v\).", 3, "7.3", num("12", u="km/h"),
         [r"Write each time as distance divided by speed. The two times are equal.",
          r"Solve \(\frac{36}{v}=\frac{45}{v+3}\) by cross-multiplying."],
         [("M", 1, r"$$\frac{36}{v}=\frac{45}{v+3}$$"), ("M", 1, r"$$36(v+3)=45v\ \Rightarrow\ 9v=108$$"), ("A", 1, r"$$v=12$$")], "15"),
    part("b", r"She returns along the same 36 km at 18 km/h. Find her average speed for the whole round trip, in km/h.", 3, "7.4", num("14.4", u="km/h", accepted=["72/5"]),
         [r"Average speed is total distance divided by total time, not the mean of the two speeds.",
          r"Find the time for each 36 km in hours, then divide the total distance by the total time."],
         [("M", 1, r"Time out \(=\frac{36}{12}=3\) h and time back \(=\frac{36}{18}=2\) h."),
          ("M", 1, r"$$\text{average speed}=\frac{72}{3+2}$$"), ("A", 1, r"$$14.4$$")], "15"),
], topics=[("N7", "7.3"), ("N4", "4.1")]))

Q.append(question("n7-l4-703", "7.4", "Concert takings", r"At a concert, adult tickets cost S$20 and child tickets cost S$8. There were 50 more child tickets sold than adult tickets, and the total takings were S$2500.", [
    part("a", r"How many adult tickets were sold?", 3, "7.4", num("75"),
         [r"Let \(a\) be the number of adult tickets, and write the number of child tickets in terms of \(a\).",
          r"Form \(20a+8(a+50)=2500\) and solve."],
         [("M", 1, r"$$20a+8(a+50)=2500$$"), ("M", 1, r"$$28a+400=2500\ \Rightarrow\ 28a=2100$$"), ("A", 1, r"$$a=75$$")], "105"),
    part("b", r"At the next concert the adult price was reduced by 15%, and 20% more adult tickets were sold than at the first concert. Child ticket sales and prices did not change. Find the percentage increase in the total takings.", 3, "7.4", num("1.2", u="%"),
         [r"Work out the new adult price and the new number of adult tickets.",
          r"Find the new total takings and compare the increase with S$2500."],
         [("M", 1, r"New adult price \(=0.85\times20=17\) dollars; new number of adult tickets \(=1.2\times75=90\)."),
          ("M", 1, r"New total \(=17\times90+8\times125=1530+1000=2530\) dollars, an increase of 30 dollars."),
          ("A", 1, r"$$\frac{30}{2500}\times100=1.2$$")], "30"),
], topics=[("N7", "7.4"), ("N3", "3.4")]))

Q.append(question("n7-l5-704", "7.4", "A slower journey home", r"A car travels from town \(P\) to town \(Q\) at an average speed of 60 km/h. It returns along the same road at an average speed of 40 km/h. The return journey takes 50 minutes longer than the outward journey.", [
    part("a", r"Find the distance from \(P\) to \(Q\), in km.", 3, "7.4", num("100", u="km"),
         [r"Let the distance be \(d\) km. Write each journey time in hours, and change 50 minutes to hours.",
          r"Solve \(\frac{d}{40}-\frac{d}{60}=\frac{5}{6}\)."],
         [("M", 1, r"$$\frac{d}{40}-\frac{d}{60}=\frac{50}{60}$$"), ("M", 1, r"Multiply by 120: \(3d-2d=100\)."), ("A", 1, r"$$d=100$$")], "120"),
    part("b", r"Find the average speed for the whole round trip, in km/h.", 3, "7.4", num("48", u="km/h"),
         [r"Use total distance divided by total time.",
          r"Use your distance from (a) to find the time for each journey in hours."],
         [("M", 1, r"Time out \(=\frac{100}{60}=\frac{5}{3}\) h and time back \(=\frac{100}{40}=\frac{5}{2}\) h, so the total time is \(\frac{25}{6}\) h."),
          ("M", 1, r"$$\text{average speed}=200\div\frac{25}{6}$$"), ("A", 1, r"$$48$$")], "50"),
    part("c", r"On another day the car again makes the outward journey at 60 km/h. Find the average speed it needs on the return journey for the whole round trip to have an average speed of 45 km/h.", 4, "7.4", num("36", u="km/h"),
         [r"Find the total time the round trip may take at 45 km/h, then subtract the outward time.",
          r"Divide the distance from (a) by the time left for the return journey."],
         [("M", 1, r"Total time allowed \(=\frac{200}{45}=\frac{40}{9}\) h."),
          ("M", 1, r"Outward time \(=\frac{5}{3}=\frac{15}{9}\) h."),
          ("M", 1, r"Return time \(=\frac{40}{9}-\frac{15}{9}=\frac{25}{9}\) h."),
          ("A", 1, r"$$100\div\frac{25}{9}=36$$")], "30"),
], topics=[("N7", "7.4"), ("N4", "4.1")]))

Q.append(question("n7-l5-705", "7.4", "Changing the beads in a jar", r"A jar contains only red beads and blue beads, in the ratio 3 : 5. Then 24 red beads are added and 10% of the blue beads are removed. The ratio of red beads to blue beads becomes 5 : 6.", [
    part("a", r"How many blue beads were in the jar at first?", 3, "7.4", num("160"),
         [r"Let there be \(3k\) red and \(5k\) blue beads at first. 90% of the blue beads remain.",
          r"Solve \(\frac{3k+24}{0.9\times5k}=\frac{5}{6}\)."],
         [("M", 1, r"$$\frac{3k+24}{4.5k}=\frac{5}{6}$$"),
          ("M", 1, [r"$$18k+144=22.5k\ \Rightarrow\ 4.5k=144$$", r"so \(k=32\) and there were \(5\times32\) blue beads."]),
          ("A", 1, r"$$160$$")], "96"),
    part("b", r"Next, \(n\) red beads are taken out so that red beads make up 40% of the beads in the jar. Find \(n\).", 3, "7.4", num("24"),
         [r"Find how many red and blue beads are in the jar before any red beads are taken out.",
          r"Only red beads are removed, so the blue beads become 60% of the new total."],
         [("M", 1, r"Before: red \(=96+24=120\) and blue \(=0.9\times160=144\)."),
          ("M", 1, r"Blue beads are 60% of the new total, so the new total is \(144\div0.6=240\) and there are 96 red beads."),
          ("A", 1, r"$$n=120-96=24$$")], "48"),
    part("c", r"Go back to the jar just after the 24 red beads were added and 10% of the blue beads were removed. Instead of taking out red beads, Mei adds some blue beads. How many blue beads must she add so that red beads make up 40% of the beads?", 2, "7.4", num("36"),
         [r"The number of red beads stays the same this time.",
          r"Find the total for which the red beads are 40%, then subtract the beads already in the jar."],
         [("M", 1, r"Red beads stay at 120, so the total must be \(120\div0.4=300\). The jar holds \(120+144=264\) beads."),
          ("A", 1, r"$$300-264=36$$")], "24"),
], topics=[("N7", "7.4"), ("N2", "2.3"), ("N3", "3.6")]))

Q.append(question("n7-l5-706", "7.4", "Two lines and a horizontal cut", r"The line \(L_1\) has equation \(y=2x+1\) and the line \(L_2\) has equation \(y=10-x\). The lines meet at \(P\). \(L_1\) crosses the \(y\)-axis at \(A\) and \(L_2\) crosses the \(y\)-axis at \(B\).", [
    part("a", r"Find the \(x\)-coordinate of \(P\).", 2, "7.2", num("3"),
         [r"At \(P\) both equations give the same value of \(y\).",
          r"Solve \(2x+1=10-x\)."],
         [("M", 1, r"$$2x+1=10-x\ \Rightarrow\ 3x=9$$"), ("A", 1, r"$$x=3$$")], "9"),
    part("b", r"Find the area of triangle \(ABP\), in square units.", 2, "7.4", num("27/2", r"\frac{27}{2}", accepted=["13.5"]),
         [r"Take \(AB\), which lies on the \(y\)-axis, as the base of the triangle.",
          r"The height is the horizontal distance from \(P\) to the \(y\)-axis."],
         [("M", 1, r"\(A\) is \((0,\ 1)\) and \(B\) is \((0,\ 10)\), so \(AB=9\). The height is the \(x\)-coordinate of \(P\)."),
          ("A", 1, r"$$\frac{1}{2}\times9\times3=\frac{27}{2}$$")], "27"),
    part("c", r"A horizontal line \(y=k\), where \(k<7\), meets \(L_1\) at \(Q\) and \(L_2\) at \(R\). Given that \(QR=6\) units, find \(k\).", 3, "7.4", num("3"),
         [r"Write the \(x\)-coordinates of \(Q\) and \(R\) in terms of \(k\).",
          r"Below \(P\), the point \(R\) is to the right of \(Q\), so \(QR\) is the \(x\)-coordinate of \(R\) minus that of \(Q\)."],
         [("M", 1, r"At \(Q\), \(k=2x+1\) gives \(x=\frac{k-1}{2}\). At \(R\), \(x=10-k\)."),
          ("M", 1, r"$$(10-k)-\frac{k-1}{2}=6\ \Rightarrow\ 20-2k-k+1=12$$"),
          ("A", 1, r"$$k=3$$")], "5"),
], topics=[("N7", "7.4"), ("N6", "6.4")]))

if __name__ == "__main__":
    for q in Q:
        print(write(q).name, q["total_marks"])
