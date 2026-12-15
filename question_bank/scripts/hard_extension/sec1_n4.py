"""Sec 1 N4 Rate and speed: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_1", "n4"
SPECS = []

# ---------------------------------------------------------------- practice (challenge)
SPECS.append(spec("challenge", 4, "4.1", "There and back at different speeds", "", single(
    r"A car travels 150 km from town \(P\) to town \(Q\) at an average speed of 60 km/h. It returns along the same road at an average speed of 100 km/h. Find the average speed for the whole journey, in km/h.",
    4, "4.1", num("75", u="km/h"),
    [r"Average speed is total distance divided by total time. It is not the mean of the two speeds.",
     r"Find the time taken for each half of the journey."],
    [("M", 1, r"Going: \(150\div60=2.5\) h. Returning: \(150\div100=1.5\) h."),
     ("M", 1, r"Total distance: 300 km. Total time: 4 h."),
     ("M", 1, r"$$\text{average speed}=\frac{300}{4}$$"),
     ("A", 1, r"$$75$$")], "80"),
    check=[F(300, F(150, 60) + F(150, 100))]))

SPECS.append(spec("challenge", 4, "4.2", "A train through a tunnel", "", single(
    r"A train 240 m long travels at a steady 72 km/h. It passes completely through a tunnel 960 m long, from the moment its front enters the tunnel to the moment its back leaves. How many seconds does this take?",
    4, "4.2", num("60", u="s"),
    [r"Change 72 km/h into metres per second.",
     r"The front of the train must travel the length of the tunnel plus the length of the train."],
    [("M", 1, r"$$72\text{ km/h}=\frac{72\,000}{3600}\text{ m/s}=20\text{ m/s}$$"),
     ("M", 1, r"Distance travelled: \(960+240=1200\) m."),
     ("M", 1, r"$$\text{time}=1200\div20$$"),
     ("A", 1, r"$$60$$")], "48"),
    check=[F(1200, F(72000, 3600))]))

t = F(64 - 16 * F(1, 2), 16 + 12)
SPECS.append(spec("challenge", 5, "4.3", "Cycling towards each other", r"Towns \(P\) and \(Q\) are 64 km apart. Ali leaves \(P\) at 9:00 a.m. and cycles towards \(Q\) at 16 km/h. Bala leaves \(Q\) at 9:30 a.m. and cycles towards \(P\) along the same road at 12 km/h.", [
    part("a", r"How far has Ali cycled by 9:30 a.m., in km?", 1, "4.3", num("8", u="km"),
         [r"Ali has cycled for half an hour.",
          r"Distance is speed times time."],
         [("B", 1, r"$$16\times0.5=8$$")], "16"),
    part("b", r"How many minutes after 9:00 a.m. do they meet?", 2, "4.3", num("150", u="min"),
         [r"After 9:30 a.m. the gap between them closes at \(16+12\) km/h.",
          r"Find how long the remaining gap takes to close, then add the first half hour."],
         [("M", 1, r"Gap at 9:30 a.m.: \(64-8=56\) km. Time to close it: \(56\div28=2\) h."), ("A", 1, r"They meet \(2.5\) h, which is 150 minutes, after 9:00 a.m.")], "120"),
    part("c", r"How far from \(P\) do they meet, in km?", 2, "4.3", num("40", u="km"),
         [r"Ali cycles for the whole time from 9:00 a.m.",
          r"Use your answer to (b) in hours."],
         [("M", 1, r"Ali cycles for 2.5 h at 16 km/h."), ("A", 1, r"$$16\times2.5=40$$")], "24"),
], check=[8, (F(1, 2) + t) * 60, 16 * (F(1, 2) + t)]))

rate = F(1, 6) + F(1, 4)
SPECS.append(spec("challenge", 5, "4.3", "Two pumps emptying a tank", r"Pump \(A\) on its own empties a full tank in 6 hours. Pump \(B\) on its own empties it in 4 hours.", [
    part("a", r"What fraction of the tank do the two pumps empty together in one hour?", 1, "4.1", frac("5/12", r"\frac{5}{12}"),
         [r"In one hour pump \(A\) empties \(\frac{1}{6}\) of the tank.",
          r"Add the fraction for pump \(B\)."],
         [("B", 1, r"$$\frac{1}{6}+\frac{1}{4}=\frac{2}{12}+\frac{3}{12}=\frac{5}{12}$$")], "1/10"),
    part("b", r"How many minutes do the two pumps take to empty the full tank together?", 2, "4.3", num("144", u="min"),
         [r"The time is the whole tank divided by the fraction emptied each hour.",
          r"\(1\div\frac{5}{12}=\frac{12}{5}\) hours."],
         [("M", 1, r"$$1\div\frac{5}{12}=2.4\text{ h}$$"), ("A", 1, r"$$2.4\times60=144$$")], "300"),
    part("c", r"Pump \(A\) works alone for 1 hour, then pump \(B\) is switched on too. How many hours does it take altogether to empty the full tank?", 2, "4.3", num("3", u="h"),
         [r"After 1 hour, \(\frac{5}{6}\) of the tank is left.",
          r"Divide what is left by the joint rate from (a), then add the first hour."],
         [("M", 1, r"$$\frac{5}{6}\div\frac{5}{12}=2\text{ h}$$"), ("A", 1, r"$$1+2=3$$")], "2"),
], check=[rate, 60 / rate, 1 + (1 - F(1, 6)) / rate]))

# --------------------------------------------------------------------- mock reserve
SPECS.append(spec("mock", 4, "4.1", "A drive with a rest", r"Mr Lim drives 90 km in 1 hour 30 minutes. He rests for 30 minutes, then drives another 120 km at an average speed of 80 km/h.", [
    part("a", r"Find his average speed for the first 90 km, in km/h.", 1, "4.1", num("60", u="km/h"),
         [r"Write 1 hour 30 minutes as 1.5 hours.",
          r"Divide distance by time."],
         [("B", 1, r"$$90\div1.5=60$$")], "90"),
    part("b", r"How many minutes does the last 120 km take?", 2, "4.1", num("90", u="min"),
         [r"Time is distance divided by speed.",
          r"Change your answer from hours into minutes."],
         [("M", 1, r"$$120\div80=1.5\text{ h}$$"), ("A", 1, r"$$1.5\times60=90$$")], "150"),
    part("c", r"Find his average speed for the whole trip, including the rest, in km/h.", 2, "4.1", num("60", u="km/h"),
         [r"The rest counts in the total time.",
          r"Total distance is \(90+120\) km."],
         [("M", 1, r"Total time: \(1.5+0.5+1.5=3.5\) h."), ("A", 1, r"$$\frac{210}{3.5}=60$$")], "70"),
], check=[60, F(120, 80) * 60, F(210, F(7, 2))]))

SPECS.append(spec("mock", 4, "4.2", "Changing units of rate", r"Answer each part without a calculator.", [
    part("a", r"A cheetah runs at 30 m/s. Write this speed in km/h.", 1, "4.2", num("108", u="km/h"),
         [r"In one hour there are 3600 seconds.",
          r"Multiply by 3600 to get metres per hour, then divide by 1000."],
         [("B", 1, r"$$30\times3600\div1000=108$$")], "8.33"),
    part("b", r"A car travels at 90 km/h. Write this speed in m/s.", 1, "4.2", num("25", u="m/s"),
         [r"90 km is 90 000 m.",
          r"Divide by 3600 seconds."],
         [("B", 1, r"$$90\,000\div3600=25$$")], "324"),
    part("c", r"Water flows from a tap at 18 litres per minute. Write this rate in cm³ per second. (1 litre is 1000 cm³.)", 1, "4.2", num("300", u="cm³/s"),
         [r"18 litres is 18 000 cm³.",
          r"Divide by 60 seconds."],
         [("B", 1, r"$$18\,000\div60=300$$")], "1080"),
    part("d", r"How many hours does this tap take to fill a tank of 2.7 m³? (1 m³ is 1000 litres.)", 2, "4.3", num("2.5", u="h"),
         [r"Change 2.7 m³ into litres.",
          r"Divide by 18 litres per minute, then change minutes into hours."],
         [("M", 1, r"\(2.7\) m³ is 2700 litres, which takes \(2700\div18=150\) minutes."), ("A", 1, r"$$150\div60=2.5$$")], "150"),
], check=[F(30 * 3600, 1000), F(90000, 3600), F(18000, 60), F(2700, 18) / 60]))

h = F(60, 80 - 60)
SPECS.append(spec("mock", 4, "4.3", "A car catches a van", r"A van leaves a depot at 8:00 a.m. and travels along a highway at a steady 60 km/h. A car leaves the same depot at 9:00 a.m. and follows the same route at a steady 80 km/h.", [
    part("a", r"How far ahead of the car is the van at 9:00 a.m., in km?", 1, "4.3", num("60", u="km"),
         [r"The van has travelled for one hour.",
          r"Distance is speed times time."],
         [("B", 1, r"$$60\times1=60$$")], "80"),
    part("b", r"How many hours after 9:00 a.m. does the car catch up with the van?", 2, "4.3", num("3", u="h"),
         [r"The car gains on the van at \(80-60\) km/h.",
          r"Divide the gap by this rate."],
         [("M", 1, r"The car gains 20 km every hour."), ("A", 1, r"$$60\div20=3$$")], "4"),
    part("c", r"How far from the depot does the car catch up, in km?", 1, "4.3", num("240", u="km"),
         [r"The car has driven for the time found in (b).",
          r"Multiply by the car's speed."],
         [("B", 1, r"$$80\times3=240$$")], "180"),
    part("d", r"At what steady speed, in km/h, would the car have to travel to catch the van at 11:00 a.m.?", 1, "4.3", num("90", u="km/h"),
         [r"By 11:00 a.m. the van has travelled for 3 hours.",
          r"The car must cover that distance in 2 hours."],
         [("B", 1, r"The van is \(180\) km away at 11:00 a.m., so the car needs \(180\div2=90\) km/h.")], "80"),
], check=[60, h, 80 * h, F(180, 2)]))

SPECS.append(spec("mock", 5, "4.3", "A train timetable", r"A train travels 180 km from city \(A\) to city \(B\) at an average speed of 72 km/h.", [
    part("a", r"How many minutes does the journey take?", 1, "4.1", num("150", u="min"),
         [r"Time is distance divided by speed.",
          r"Change hours into minutes."],
         [("B", 1, r"\(180\div72=2.5\) h, which is 150 minutes.")], "250"),
    part("b", r"The train returns from \(B\) to \(A\) at an average speed of 90 km/h. How many minutes does the return journey take?", 1, "4.1", num("120", u="min"),
         [r"Use the same distance, 180 km.",
          r"Divide by 90 km/h."],
         [("B", 1, r"\(180\div90=2\) h, which is 120 minutes.")], "150"),
    part("c", r"Find the average speed for the round trip, in km/h.", 2, "4.1", num("80", u="km/h"),
         [r"Use total distance and total time.",
          r"The total time is the sum of your answers to (a) and (b)."],
         [("M", 1, r"Total distance 360 km, total time 4.5 h."), ("A", 1, r"$$360\div4.5=80$$")], "81"),
    part("d", r"One day, track work limits the train to 60 km/h for the first 60 km from \(A\). At what average speed must it cover the rest of the way to \(B\) so that the journey still takes the time in (a), in km/h?", 2, "4.3", num("80", u="km/h"),
         [r"Find how long the first 60 km takes.",
          r"The rest of the distance must be covered in the time left."],
         [("M", 1, r"The first 60 km takes 1 h, leaving 1.5 h for the other 120 km."), ("A", 1, r"$$120\div1.5=80$$")], "72"),
    part("e", r"At its usual average speed, how many metres does the train travel in 45 seconds?", 1, "4.2", num("900", u="m"),
         [r"Change 72 km/h into metres per second first.",
          r"72 km is 72 000 m and one hour is 3600 s."],
         [("B", 1, r"\(72\,000\div3600=20\) m/s, so in 45 s it travels \(20\times45=900\) m.")], "3240"),
], check=[F(180, 72) * 60, F(180, 90) * 60, F(360, F(9, 2)), F(120, F(3, 2)), F(72000, 3600) * 45]))

SPECS.append(spec("mock", 5, "4.1", "Two runners on a track", r"Amy and Bea run round a 400 m track at steady speeds. Amy runs at 5 m/s and Bea runs at 3 m/s. They start together from the same point.", [
    part("a", r"How many seconds does Amy take to run one lap?", 1, "4.1", num("80", u="s"),
         [r"Time is distance divided by speed.",
          r"One lap is 400 m."],
         [("B", 1, r"$$400\div5=80$$")], "2000"),
    part("b", r"They run in the same direction. After how many seconds does Amy first overtake Bea?", 2, "4.3", num("200", u="s"),
         [r"Amy must gain a whole lap of 400 m on Bea.",
          r"Amy gains \(5-3\) m every second."],
         [("M", 1, r"Amy gains 2 m every second."), ("A", 1, r"$$400\div2=200$$")], "50"),
    part("c", r"How many metres has Bea run at that moment?", 1, "4.1", num("600", u="m"),
         [r"Use your answer to (b).",
          r"Multiply Bea's speed by the time."],
         [("B", 1, r"$$3\times200=600$$")], "1000"),
    part("d", r"Instead, they run in opposite directions from the same start. After how many seconds do they first meet?", 2, "4.3", num("50", u="s"),
         [r"Together they cover the 400 m between them.",
          r"They close the gap at \(5+3\) m every second."],
         [("M", 1, r"Together they cover 8 m every second."), ("A", 1, r"$$400\div8=50$$")], "200"),
    part("e", r"Write Amy's speed in km/h.", 1, "4.2", num("18", u="km/h"),
         [r"Multiply metres per second by 3600 to get metres per hour.",
          r"Then divide by 1000."],
         [("B", 1, r"$$5\times3600\div1000=18$$")], "1.39"),
], check=[80, F(400, 2), 600, F(400, 8), 18]))

SPECS.append(spec("mock", 5, "4.2", "Petrol for a drive", r"A car uses 8 litres of petrol for every 100 km it travels. Petrol costs $2.50 per litre.", [
    part("a", r"How many litres of petrol does the car use to travel 350 km?", 1, "4.3", num("28", u="litres"),
         [r"350 km is 3.5 lots of 100 km.",
          r"Multiply 8 litres by 3.5."],
         [("B", 1, r"$$8\times3.5=28$$")], "43.75"),
    part("b", r"Find the cost of this petrol, in dollars.", 1, "4.3", num("70"),
         [r"Multiply the number of litres by the price per litre.",
          r"Use your answer to (a)."],
         [("B", 1, r"$$28\times2.50=70$$")], "87.50"),
    part("c", r"The car travels at a steady 90 km/h. How many litres of petrol does it use in one hour?", 2, "4.3", num("7.2", u="litres"),
         [r"In one hour the car travels 90 km.",
          r"Petrol used per km is \(8\div100\) litres."],
         [("M", 1, r"$$90\times\frac{8}{100}$$"), ("A", 1, r"$$7.2$$")], "11.25"),
    part("d", r"Write this rate of using petrol in millilitres per second.", 2, "4.2", num("2", u="ml/s"),
         [r"7.2 litres is 7200 ml.",
          r"One hour is 3600 seconds."],
         [("M", 1, r"$$7200\text{ ml}\div3600\text{ s}$$"), ("A", 1, r"$$2$$")], "120"),
    part("e", r"The car's tank holds 48 litres. How far can it travel on a full tank, in km?", 1, "4.3", num("600", u="km"),
         [r"Each litre takes the car \(100\div8\) km.",
          r"Multiply by 48."],
         [("B", 1, r"$$48\times12.5=600$$")], "384"),
], check=[28, 70, F(90 * 8, 100), F(7200, 3600), 48 * F(100, 8)]))
