"""Sec 2 N2 Map scales and proportion: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_2", "n2"
SPECS = []

# ---------------------------------------------------------------- practice (challenge)
SPECS.append(spec("challenge", 4, "2.4", "The area of a lake", "", single(
    r"A map is drawn to a scale of \(1:25\,000\). A lake has an area of 12 cm² on the map. Find the actual area of the lake, in km².",
    4, "2.4", num("0.75", u="km²"),
    [r"Find what 1 cm on the map stands for, in km.",
     r"1 cm² on the map stands for the square of that length."],
    [("M", 1, r"1 cm stands for \(25\,000\) cm, which is \(0.25\) km."),
     ("M", 1, r"1 cm² stands for \(0.25^2=0.0625\) km²."),
     ("M", 1, r"$$12\times0.0625$$"),
     ("A", 1, r"$$0.75$$")], "3"),
    check=[12 * F(1, 4) ** 2]))

SPECS.append(spec("challenge", 4, "2.5", "More workers join", "", single(
    r"12 workers can build a wall in 15 days. They work for 5 days, and then 4 more workers join them. All the workers work at the same rate. How many days does it take to build the wall altogether?",
    4, "2.5", num("12.5", u="days"),
    [r"Count the work in worker-days. The whole wall is \(12\times15\) worker-days.",
     r"Find the work left after 5 days, then share it among 16 workers."],
    [("M", 1, r"The wall needs \(12\times15=180\) worker-days."),
     ("M", 1, r"After 5 days, \(180-60=120\) worker-days are left."),
     ("M", 1, r"16 workers take \(120\div16=7.5\) more days."),
     ("A", 1, r"$$5+7.5=12.5$$")], "11.25"),
    check=[5 + F(180 - 60, 16)]))

k = F(18, 60**2)
SPECS.append(spec("challenge", 5, "2.5", "Stopping distance", r"The stopping distance, \(d\) m, of a car is directly proportional to the square of its speed, \(v\) km/h. When \(v=60\), \(d=18\).", [
    part("a", r"Find the stopping distance when \(v=80\), in m.", 2, "2.5", num("32", u="m"),
         [r"Write \(d=kv^2\) and find \(k\) from \(v=60\), \(d=18\).",
          r"\(k=\frac{18}{3600}\)."],
         [("M", 1, r"$$k=\frac{18}{60^2}=\frac{1}{200}$$"), ("A", 1, r"$$d=\frac{80^2}{200}=32$$")], "24"),
    part("b", r"Find the speed when the stopping distance is 50 m, in km/h.", 2, "2.5", num("100", u="km/h"),
         [r"Solve \(\frac{v^2}{200}=50\).",
          r"Speed is positive."],
         [("M", 1, r"$$v^2=10\,000$$"), ("A", 1, r"$$v=100$$")], "10000"),
    part("c", r"The speed is increased by 50%. Find the percentage increase in the stopping distance.", 1, "2.5", num("125", u="%"),
         [r"The new speed is \(1.5v\), so the new distance is \(k(1.5v)^2\).",
          r"\(1.5^2=2.25\)."],
         [("B", 1, r"The distance is multiplied by \(1.5^2=2.25\), an increase of 125%.")], "50"),
], check=[k * 80**2, math.isqrt(int(50 / k)), (F(3, 2) ** 2 - 1) * 100]))

SPECS.append(spec("challenge", 5, "2.4", "The same road on two maps", r"Map \(A\) is drawn to a scale of \(1:50\,000\). A straight road is 6 cm long on map \(A\).", [
    part("a", r"Find the actual length of the road, in km.", 1, "2.4", num("3", u="km"),
         [r"1 cm on map \(A\) stands for 50 000 cm.",
          r"100 000 cm is 1 km."],
         [("B", 1, r"\(6\times50\,000=300\,000\) cm, which is 3 km.")], "30"),
    part("b", r"On map \(B\) the same road is 1.5 cm long. The scale of map \(B\) is \(1:n\). Find \(n\).", 2, "2.4", num("200000"),
         [r"1.5 cm on map \(B\) stands for 300 000 cm.",
          r"Find what 1 cm stands for."],
         [("M", 1, r"$$1.5\text{ cm}:300\,000\text{ cm}$$"), ("A", 1, r"$$n=300\,000\div1.5=200\,000$$")], "450000"),
    part("c", r"A park has an actual area of 2 km². Find its area on map \(B\), in cm².", 2, "2.4", num("0.5", u="cm²"),
         [r"On map \(B\), 1 cm stands for 2 km.",
          r"So 1 cm² stands for \(2^2\) km²."],
         [("M", 1, r"1 cm² stands for 4 km²."), ("A", 1, r"$$2\div4=0.5$$")], "1"),
], check=[3, F(300000, F(3, 2)), F(2, 4)]))

# --------------------------------------------------------------------- mock reserve
work = 6 * 10
SPECS.append(spec("mock", 4, "2.5", "Pumps filling a pool", r"The time, \(t\) hours, taken to fill a pool is inversely proportional to the number of pumps, \(n\). Six pumps take 10 hours.", [
    part("a", r"Find the time taken by 4 pumps, in hours.", 2, "2.5", num("15", u="h"),
         [r"Write \(t=\frac{k}{n}\). Then \(k=6\times10\).",
          r"Substitute \(n=4\)."],
         [("M", 1, r"$$k=60,\quad t=\frac{60}{n}$$"), ("A", 1, r"$$t=\frac{60}{4}=15$$")], "6.67"),
    part("b", r"How many pumps are needed to fill the pool in 7.5 hours?", 2, "2.5", num("8"),
         [r"Use \(nt=60\).",
          r"Divide 60 by 7.5."],
         [("M", 1, r"$$n=\frac{60}{7.5}$$"), ("A", 1, r"$$8$$")], "4.5"),
    part("c", r"Five pumps run for 4 hours, then five more pumps are switched on. Find the total time taken to fill the pool, in hours.", 2, "2.5", num("8", u="h"),
         [r"Count the job as 60 pump-hours.",
          r"Find what is left after the first 4 hours, then share it among 10 pumps."],
         [("M", 1, r"After 4 hours, \(60-5\times4=40\) pump-hours are left, which take \(40\div10=4\) hours."), ("A", 1, r"$$4+4=8$$")], "6"),
], check=[F(work, 4), F(work) / F(15, 2), 4 + F(work - 20, 10)]))

SPECS.append(spec("mock", 4, "2.4", "A plot of land on a map", r"A map is drawn to a scale of \(1:20\,000\). A rectangular plot of land measures 3 cm by 2.5 cm on the map.", [
    part("a", r"Find the actual area of the plot, in km².", 2, "2.4", num("0.3", u="km²"),
         [r"1 cm on the map stands for 20 000 cm, which is 0.2 km.",
          r"Change each side into km, then multiply."],
         [("M", 1, r"The plot measures \(0.6\) km by \(0.5\) km."), ("A", 1, r"$$0.6\times0.5=0.3$$")], "7.5"),
    part("b", r"Find the actual perimeter of the plot, in km.", 1, "2.4", num("2.2", u="km"),
         [r"Add the four actual sides.",
          r"Use the sides from (a)."],
         [("B", 1, r"$$2(0.6+0.5)=2.2$$")], "1.1"),
    part("c", r"A field has an actual area of 0.48 km². Find its area on the map, in cm².", 2, "2.4", num("12", u="cm²"),
         [r"1 cm² on the map stands for \(0.2^2\) km².",
          r"Divide 0.48 by that."],
         [("M", 1, r"1 cm² stands for \(0.04\) km²."), ("A", 1, r"$$0.48\div0.04=12$$")], "2.4"),
], check=[F(6, 10) * F(5, 10), 2 * (F(6, 10) + F(5, 10)), F(48, 100) / F(4, 100)]))

kc = F(54, 27)
SPECS.append(spec("mock", 4, "2.5", "Proportional to a cube", r"\(y\) is directly proportional to \(x^3\). When \(x=3\), \(y=54\).", [
    part("a", r"Find \(y\) when \(x=5\).", 2, "2.5", num("250"),
         [r"Write \(y=kx^3\) and find \(k\).",
          r"\(3^3=27\)."],
         [("M", 1, r"$$54=27k,\quad k=2$$"), ("A", 1, r"$$y=2(5)^3=250$$")], "90"),
    part("b", r"Find \(x\) when \(y=16\).", 2, "2.5", num("2"),
         [r"Solve \(2x^3=16\).",
          r"Find the cube root of 8."],
         [("M", 1, r"$$x^3=8$$"), ("A", 1, r"$$x=2$$")], "8"),
    part("c", r"Find \(y\) when \(x=1.5\).", 1, "2.5", num("6.75"),
         [r"Use \(y=2x^3\).",
          r"\(1.5^3=3.375\)."],
         [("B", 1, r"$$y=2(1.5)^3=2\times3.375=6.75$$")], "27"),
], check=[kc * 125, 2, kc * F(3, 2) ** 3]))

ki = 400 * 9
I = lambda d: F(ki, d * d)  # noqa: E731
SPECS.append(spec("mock", 5, "2.5", "Brightness and distance", r"The brightness, \(I\) units, of a lamp seen from a distance of \(d\) m is inversely proportional to \(d^2\). When \(d=3\), \(I=400\).", [
    part("a", r"Find \(I\) when \(d=6\).", 2, "2.5", num("100"),
         [r"Write \(I=\frac{k}{d^2}\) and find \(k\).",
          r"\(k=400\times3^2\)."],
         [("M", 1, r"$$k=3600,\quad I=\frac{3600}{d^2}$$"), ("A", 1, r"$$I=\frac{3600}{36}=100$$")], "200"),
    part("b", r"Find \(d\) when \(I=25\).", 2, "2.5", num("12", u="m"),
         [r"Solve \(\frac{3600}{d^2}=25\).",
          r"Distance is positive."],
         [("M", 1, r"$$d^2=144$$"), ("A", 1, r"$$d=12$$")], "144"),
    part("c", r"Find the percentage decrease in \(I\) when \(d\) increases from 4 to 5.", 2, "2.5", num("36", u="%"),
         [r"Work out \(I\) for both distances.",
          r"Compare the decrease with the first value."],
         [("M", 1, r"\(d=4\): \(I=225\). \(d=5\): \(I=144\)."), ("A", 1, r"$$\frac{81}{225}\times100\%=36\%$$")], "20"),
    part("d", r"At what distance is \(I=1600\), in m?", 1, "2.5", num("1.5", u="m"),
         [r"Solve \(\frac{3600}{d^2}=1600\).",
          r"\(d^2=2.25\)."],
         [("B", 1, r"$$d^2=\frac{3600}{1600}=2.25,\quad d=1.5$$")], "2.25"),
], check=[I(6), 12, (I(4) - I(5)) / I(4) * 100, F(3, 2)]))

SPECS.append(spec("mock", 5, "2.4", "Planning a hike with a map", r"A hiking map is drawn to a scale of \(1:40\,000\). A trail is 18 cm long on the map.", [
    part("a", r"Find the actual length of the trail, in km.", 1, "2.4", num("7.2", u="km"),
         [r"1 cm on the map stands for 40 000 cm, which is 0.4 km.",
          r"Multiply 18 by 0.4."],
         [("B", 1, r"$$18\times0.4=7.2$$")], "72"),
    part("b", r"Wei walks the trail at an average speed of 4.8 km/h. How many minutes does she take?", 2, "2.4", num("90", u="min"),
         [r"Time is distance divided by speed.",
          r"Change hours into minutes."],
         [("M", 1, r"$$7.2\div4.8=1.5\text{ h}$$"), ("A", 1, r"$$1.5\times60=90$$")], "150"),
    part("c", r"A forest has an area of 15 cm² on the map. Find its actual area, in km².", 2, "2.4", num("2.4", u="km²"),
         [r"1 cm² on the map stands for \(0.4^2\) km².",
          r"Multiply by 15."],
         [("M", 1, r"1 cm² stands for \(0.16\) km²."), ("A", 1, r"$$15\times0.16=2.4$$")], "6"),
    part("d", r"The forest is drawn again on a map with scale \(1:10\,000\). Find its area on the new map, in cm².", 2, "2.4", num("240", u="cm²"),
         [r"On the new map, 1 cm stands for 0.1 km.",
          r"So 1 cm² stands for 0.01 km²."],
         [("M", 1, r"1 cm² stands for \(0.1^2=0.01\) km²."), ("A", 1, r"$$2.4\div0.01=240$$")], "60"),
], topics=[("N2", "2.4"), ("N4", "4.3")], check=[F(72, 10), F(72, 48) * 60, 15 * F(16, 100), 15 * F(16, 100) / F(1, 100)]))

rate = F(2400, 8 * 5)
SPECS.append(spec("mock", 5, "2.5", "Machines making bottles", r"8 identical machines make 2400 bottles in 5 hours. All machines work at the same steady rate.", [
    part("a", r"How many bottles does one machine make in one hour?", 1, "2.5", num("60"),
         [r"8 machines working for 5 hours is \(8\times5\) machine-hours.",
          r"Divide 2400 by that."],
         [("B", 1, r"$$2400\div40=60$$")], "300"),
    part("b", r"How many hours do 6 machines take to make 2700 bottles?", 2, "2.5", num("7.5", u="h"),
         [r"6 machines make \(6\times60\) bottles each hour.",
          r"Divide 2700 by that."],
         [("M", 1, r"6 machines make 360 bottles an hour."), ("A", 1, r"$$2700\div360=7.5$$")], "6"),
    part("c", r"How many machines are needed to make 4800 bottles in 4 hours?", 2, "2.5", num("20"),
         [r"Find how many bottles are needed each hour.",
          r"Divide by 60 bottles per machine per hour."],
         [("M", 1, r"\(4800\div4=1200\) bottles are needed each hour."), ("A", 1, r"$$1200\div60=20$$")], "16"),
    part("d", r"For an order of 2400 bottles, the 8 machines work for 2 hours, and then 2 machines break down. How many hours does the whole order take?", 2, "2.5", num("6", u="h"),
         [r"Find the number of bottles made in the first 2 hours.",
          r"The other 6 machines make the rest at 360 bottles an hour."],
         [("M", 1, r"First 2 hours: \(8\times60\times2=960\) bottles. Left: 1440 bottles, taking \(1440\div360=4\) h."), ("A", 1, r"$$2+4=6$$")], "5"),
], check=[rate, 2700 / (6 * rate), 4800 / 4 / rate, 2 + (2400 - 8 * rate * 2) / (6 * rate)]))
