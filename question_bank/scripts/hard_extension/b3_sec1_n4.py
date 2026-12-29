# ruff: noqa: F405
"""Sec 1 N4 Rate and speed: third hard extension (19 December 2026).

12 difficulty-4 and 8 difficulty-5 questions benchmarked against s2-l4-518. The challenge
questions go to lessons 1 and 3 only: lesson 2's pool is full and holds a single d3 question,
which must stay. Answers are recomputed below with exact fractions.

    python ext3.py b3_sec1_n4
"""
from h import *  # noqa: F403

LEVEL, TOPIC = "secondary_1", "n4"
SPECS = []
EQ = ("N7", "7.4")
FR = ("N7", "7.3")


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


def halves(lo, hi):
    return [F(k, 4) for k in range(4 * lo, 4 * hi + 1)]


# ============================================================ challenge (end of lesson practice)
d = 120
avg = F(2 * d, F(d, 60) + F(d, 40))
add("challenge", spec("challenge", 4, "4.1", "There and back at different speeds", "", single(
    r"A car travels from town \(P\) to town \(Q\) at an average speed of 60 km/h, and returns from \(Q\) to \(P\) along the same road at an average speed of 40 km/h. Find the average speed for the whole journey, in km/h.",
    4, "4.1", num("48", u="km/h"),
    [r"The answer is not the mean of 60 and 40: the car spends longer at the slower speed. Choose a distance, such as 120 km, for \(PQ\).",
     r"Average speed = total distance \(\div\) total time."],
    [("M", 1, r"Let \(PQ=120\) km. Times: \(120\div60=2\) h and \(120\div40=3\) h."),
     ("M", 1, r"Total distance \(=240\) km; total time \(=5\) h."), ("M", 1, r"$$240\div5$$"), ("A", 1, r"$$48$$")], "50"),
    check=[avg]))

v2 = solve(lambda v: F(1, 2) / 12 + F(1, 2) / v == F(1, 16), range(1, 200))
add("challenge", spec("challenge", 5, "4.1", "Making up for a slow start", "", single(
    r"Ali cycles the first half of the distance of a journey at 12 km/h. At what speed must he cycle the second half, in km/h, so that his average speed for the whole journey is 16 km/h?",
    5, "4.1", num("24", u="km/h"),
    [r"Let the whole journey be \(2d\) km. Write the time for each half and the total time allowed.",
     r"Solve \(\frac{d}{12}+\frac{d}{v}=\frac{2d}{16}\); the \(d\) cancels."],
    [("M", 1, r"$$\frac{d}{12}+\frac{d}{v}=\frac{2d}{16}$$"), ("M", 1, r"$$\frac{1}{12}+\frac{1}{v}=\frac{1}{8}$$"),
     ("M", 1, r"$$\frac{1}{v}=\frac{3-2}{24}=\frac{1}{24}$$"), ("M", 1, r"Check: a 48 km journey takes \(2+1=3\) h, and \(48\div3=16\)."),
     ("A", 1, r"$$v=24$$")], "20"),
    check=[v2], topics=[("N4", "4.1"), FR]))

t3 = solve(lambda t: 70 * t + 80 * (t - F(1, 2)) == 335, halves(0, 10))
add("challenge", spec("challenge", 4, "4.3", "Two trains on one line", "", single(
    r"Two towns are 335 km apart. A train leaves the first town at 9:00 am and travels towards the second at 70 km/h. A second train leaves the second town at 9:30 am and travels towards the first at 80 km/h. How far from the first town do the trains meet, in km?",
    5, "4.3", num("175", u="km"),
    [r"By 9:30 am the first train has gone 35 km, so the gap is 300 km.",
     r"After 9:30 they close the gap at \(70+80\) km/h."],
    [("M", 1, r"By 9:30: \(70\times0.5=35\) km; gap \(=300\) km."), ("M", 1, r"$$300\div150=2\text{ h}$$"),
     ("M", 1, r"The first train travels for 2.5 h altogether."), ("M", 1, r"$$70\times2.5$$"), ("A", 1, r"$$175$$")], "140"),
    check=[70 * t3], topics=[("N4", "4.3"), EQ]))

t4 = solve(lambda t: 50 * t == 75 * (t - F(1, 2)), halves(0, 10))
add("challenge", spec("challenge", 4, "4.3", "A car catches a bus", "", single(
    r"A bus leaves a depot at 8:00 am and travels at 50 km/h. A car leaves the same depot at 8:30 am and follows the same road at 75 km/h. How far from the depot does the car catch up with the bus, in km?",
    4, "4.3", num("75", u="km"),
    [r"Let the bus travel for \(t\) hours. The car travels for \((t-0.5)\) hours.",
     r"They have gone the same distance: \(50t=75(t-0.5)\)."],
    [("M", 1, r"$$50t=75(t-0.5)$$"), ("M", 1, r"$$25t=37.5$$"), ("M", 1, r"$$t=1.5$$"), ("A", 1, r"$$50\times1.5=75$$")], "37.5"),
    check=[50 * t4], topics=[("N4", "4.3"), EQ]))

# ============================================================ mock-only, batch A
ms = F(72 * 1000, 3600)
add("mockA", spec("mock", 4, "4.2", "A train in a tunnel", r"A train 180 m long travels at a constant 72 km/h.", [
    part("a", r"Change 72 km/h to m/s.", 1, "4.2", num("20", u="m/s"),
         [r"1 km \(=1000\) m and 1 h \(=3600\) s.",
          r"\(72\times1000\div3600\)."],
         [("B", 1, r"$$\frac{72\,000}{3600}=20$$")], "72"),
    part("b", r"The train passes through a tunnel 420 m long. How many seconds pass from the moment the front enters the tunnel until the rear leaves it?", 3, "4.3", num("30", u="s"),
         [r"The front must travel the length of the tunnel plus the length of the train.",
          r"\((420+180)\div20\)."],
         [("M", 1, r"Distance \(=420+180=600\) m."), ("M", 1, r"$$600\div20$$"), ("A", 1, r"$$30$$")], "21"),
    part("c", r"How many seconds does the train take to pass a signal post?", 1, "4.3", num("9", u="s"),
         [r"The train must move its own length.",
          r"\(180\div20\)."],
         [("B", 1, r"$$180\div20=9$$")], "30"),
], check=[ms, F(600) / ms, F(180) / ms]))

dist2 = 2 * 54 + 30
add("mockA", spec("mock", 4, "4.1", "A journey with a rest", r"A driver travels for 2 hours at 54 km/h, then drives a further 30 km at 45 km/h, and then rests for 20 minutes at the end of the journey.", [
    part("a", r"Find the average speed for the whole journey, including the rest, in km/h.", 3, "4.1", num("46", u="km/h"),
         [r"Find the total distance and the total time, including the 20-minute rest.",
          r"30 km at 45 km/h takes \(\frac{2}{3}\) h; the rest is \(\frac{1}{3}\) h."],
         [("M", 1, r"Distance \(=108+30=138\) km."), ("M", 1, r"Time \(=2+\frac{2}{3}+\frac{1}{3}=3\) h."), ("A", 1, r"$$138\div3=46$$")], "49.5"),
    part("b", r"Find the average speed while the car was moving, in km/h.", 2, "4.1", num("51.75", u="km/h"),
         [r"Leave out the rest: the driving time is \(2\frac{2}{3}\) h.",
          r"\(138\div\frac{8}{3}\)."],
         [("M", 1, r"$$138\times\frac{3}{8}$$"), ("A", 1, r"$$51.75$$")], "46"),
], check=[F(dist2, 3), dist2 / F(8, 3)]))

add("mockA", spec("mock", 4, "4.3", "Runners on a circular track", r"Ali and Ben run around a 400 m circular track. Ali runs at 6 m/s and Ben runs at 4 m/s. They start together from the same point.", [
    part("a", r"They run in the same direction. After how many seconds does Ali first draw level with Ben again?", 2, "4.3", num("200", u="s"),
         [r"Ali gains \(6-4=2\) m every second.",
          r"He must gain a whole lap, 400 m."],
         [("M", 1, r"Gain per second: 2 m."), ("A", 1, r"$$400\div2=200$$")], "40"),
    part("b", r"Instead, they run in opposite directions. After how many seconds do they first meet?", 2, "4.3", num("40", u="s"),
         [r"Together they cover \(6+4=10\) m every second.",
          r"They meet when they have covered 400 m between them."],
         [("M", 1, r"Together: 10 m/s."), ("A", 1, r"$$400\div10=40$$")], "200"),
    part("c", r"Running in opposite directions, how many times do they meet in the first 10 minutes, not counting the start?", 1, "4.3", num("15"),
         [r"They meet every 40 s.",
          r"10 minutes \(=600\) s."],
         [("B", 1, r"$$600\div40=15$$")], "3"),
], check=[F(400, 2), F(400, 10), 600 // 40]))

rate = F(18 * 1000, 60)
add("mockA", spec("mock", 4, "4.2", "Filling a tank with a tap", r"A tap delivers water at 18 litres per minute.", [
    part("a", r"Find the rate in cm³ per second.", 2, "4.2", num("300", u="cm³/s"),
         [r"1 litre \(=1000\) cm³.",
          r"\(18\,000\) cm³ per 60 seconds."],
         [("M", 1, r"18 litres \(=18\,000\) cm³."), ("A", 1, r"$$18\,000\div60=300$$")], "1080"),
    part("b", r"The tap fills an empty cuboid tank 1.2 m long, 50 cm wide and 60 cm deep. How many minutes does it take?", 3, "4.2", num("20", u="minutes"),
         [r"Find the volume in cm³: \(120\times50\times60\).",
          r"Divide by 300 to get seconds, then change to minutes."],
         [("M", 1, r"Volume \(=360\,000\) cm³."), ("M", 1, r"$$360\,000\div300=1200\text{ s}$$"), ("A", 1, r"$$1200\div60=20$$")], "1200"),
], check=[rate, F(120 * 50 * 60) / rate / 60], topics=[("N4", "4.2"), ("G5", "5.4")]))

d5 = solve(lambda d: F(d, 5) - F(d, 6) == F(10, 60), range(1, 100))
add("mockA", spec("mock", 4, "4.3", "Late or early for school", r"If Mei walks to school at 5 km/h she arrives 6 minutes late. If she walks at 6 km/h she arrives 4 minutes early.", [
    part("a", r"How far is it to school, in km?", 4, "4.3", num("5", u="km"),
         [r"The two walking times differ by \(6+4=10\) minutes, which is \(\frac{1}{6}\) h.",
          r"Solve \(\frac{d}{5}-\frac{d}{6}=\frac{1}{6}\)."],
         [("M", 1, r"Difference in time \(=10\) min \(=\frac{1}{6}\) h."), ("M", 1, r"$$\frac{d}{5}-\frac{d}{6}=\frac{1}{6}$$"),
          ("M", 1, r"$$\frac{d}{30}=\frac{1}{6}$$"), ("A", 1, r"$$d=5$$")], "10"),
    part("b", r"How many minutes does she have to get to school on time?", 2, "4.3", num("54", u="minutes"),
         [r"At 5 km/h the walk takes 1 hour.",
          r"That is 6 minutes too long."],
         [("M", 1, r"At 5 km/h: 60 minutes."), ("A", 1, r"$$60-6=54$$")], "60"),
], check=[d5, F(d5, 5) * 60 - 6], topics=[("N4", "4.3"), FR]))

ali_meet = solve(lambda t: 60 * t == 400 - 40 * t, range(0, 20))
fast_after = F(400 - 60 * ali_meet, 60) * 60
slow_after = F(400 - 40 * ali_meet, 40) * 60
add("mockA", spec("mock", 5, "4.3", "Two cars cross", r"Towns \(A\) and \(B\) are 400 km apart. Two cars start at the same time, one from each town, and drive towards each other. They meet after 4 hours. The car from \(A\) is 20 km/h faster than the car from \(B\).", [
    part("a", r"Find the speed of the car from \(A\), in km/h.", 3, "4.3", num("60", u="km/h"),
         [r"In 4 hours they cover 400 km together, so their speeds add up to 100 km/h.",
          r"Let the slower speed be \(v\): \(v+(v+20)=100\)."],
         [("M", 1, r"Sum of speeds \(=400\div4=100\)."), ("M", 1, r"$$2v+20=100\;\Rightarrow\;v=40$$"), ("A", 1, r"$$v+20=60$$")], "50"),
    part("b", r"After they meet, how many minutes does the car from \(A\) take to reach \(B\)?", 2, "4.3", num("160", u="minutes"),
         [r"The car from \(A\) still has to cover the distance the other car has already driven.",
          r"Find how far the car from \(B\) drove in 4 hours at 40 km/h."],
         [("M", 1, r"Remaining: 160 km at 60 km/h \(=\frac{8}{3}\) h."), ("A", 1, r"$$\frac{8}{3}\times60=160$$")], "240"),
    part("c", r"How many minutes after the car from \(A\) reaches \(B\) does the car from \(B\) reach \(A\)?", 3, "4.3", num("200", u="minutes"),
         [r"After meeting, the car from \(B\) has 240 km left at 40 km/h.",
          r"Compare its remaining time with 160 minutes."],
         [("M", 1, r"Remaining: 240 km at 40 km/h \(=6\) h \(=360\) min."), ("M", 1, r"$$360-160$$"), ("A", 1, r"$$200$$")], "120"),
], check=[60, fast_after, slow_after - fast_after], topics=[("N4", "4.3"), EQ]))

v_dn = solve(lambda v: 2 / (F(1, 30) + F(1, v)) == 40, range(1, 300))
v_45 = solve(lambda v: 2 / (F(1, 30) + F(1, v)) == 45, range(1, 300))
add("mockA", spec("mock", 5, "4.1", "Uphill and downhill", r"A cyclist rides up a hill road at 30 km/h and comes back down the same road at \(v\) km/h. Her average speed for the round trip is 40 km/h.", [
    part("a", r"Find \(v\).", 4, "4.1", num("60", u="km/h"),
         [r"Let the road be \(d\) km. Total time \(=\frac{d}{30}+\frac{d}{v}\), and this equals \(\frac{2d}{40}\).",
          r"Divide by \(d\): \(\frac{1}{30}+\frac{1}{v}=\frac{1}{20}\)."],
         [("M", 1, r"$$\frac{d}{30}+\frac{d}{v}=\frac{2d}{40}$$"), ("M", 1, r"$$\frac{1}{v}=\frac{1}{20}-\frac{1}{30}$$"),
          ("M", 1, r"$$\frac{1}{v}=\frac{1}{60}$$"), ("A", 1, r"$$v=60$$")], "50"),
    part("b", r"The road is 15 km long. Find the time for the round trip, in minutes.", 2, "4.1", num("45", u="minutes"),
         [r"Up: \(15\div30\) h; down: \(15\div60\) h.",
          r"Or use 30 km at an average of 40 km/h."],
         [("M", 1, r"Up: 30 min; down: 15 min."), ("A", 1, r"$$30+15=45$$")], "40"),
    part("c", r"At what downhill speed would her average speed for the round trip be 45 km/h?", 2, "4.1", num("90", u="km/h"),
         [r"Solve \(\frac{1}{30}+\frac{1}{w}=\frac{2}{45}\).",
          r"\(\frac{2}{45}-\frac{1}{30}=\frac{4-3}{90}\)."],
         [("M", 1, r"$$\frac{1}{w}=\frac{1}{90}$$"), ("A", 1, r"$$w=90$$")], "60"),
], check=[v_dn, 15 * F(1, 30) * 60 + 15 * F(1, v_dn) * 60, v_45], topics=[("N4", "4.1"), FR]))

both = 1 / (F(1, 60) + F(1, 90))
against = 1 / (F(3, 90) - F(1, 60))
add("mockA", spec("mock", 5, "4.3", "On the escalator", r"Standing still on a moving escalator, Ali goes from the bottom to the top in 60 seconds. Walking up the escalator when it is switched off, he takes 90 seconds.", [
    part("a", r"How many seconds does he take if he walks up the escalator while it is moving?", 3, "4.3", num("36", u="s"),
         [r"Each second the escalator covers \(\frac{1}{60}\) of the length and Ali covers \(\frac{1}{90}\).",
          r"Add the two fractions and find how many seconds the whole length takes."],
         [("M", 1, r"$$\frac{1}{60}+\frac{1}{90}=\frac{3+2}{180}$$"), ("M", 1, r"$$=\frac{1}{36}$$"), ("A", 1, r"36 seconds.")], "75"),
    part("b", r"Later he runs down the moving up-escalator, at 3 times his walking speed. How many seconds does he take to reach the bottom?", 3, "4.3", num("60", u="s"),
         [r"Running, he covers \(\frac{3}{90}\) of the length each second, but the escalator carries him back \(\frac{1}{60}\).",
          r"\(\frac{3}{90}-\frac{1}{60}=\frac{2-1}{60}\)."],
         [("M", 1, r"$$\frac{3}{90}-\frac{1}{60}$$"), ("M", 1, r"$$=\frac{1}{60}$$"), ("A", 1, r"60 seconds.")], "30"),
    part("c", r"The escalator is 30 m long. Find its speed in m/s.", 1, "4.2", num("0.5", u="m/s"),
         [r"Standing still, Ali is carried the full 30 m in 60 s.",
          r"Speed = distance \(\div\) time."],
         [("B", 1, r"$$30\div60=0.5$$")], "2"),
], check=[both, against, F(30, 60)], topics=[("N4", "4.3"), ("N1", "1.3")]))

# ============================================================ mock-only, batch B
add("mockB", spec("mock", 4, "4.1", "The speed on the last leg", r"A 120 km journey has three parts. The first 40 km take place at 80 km/h and the next 50 km at 100 km/h. The average speed for the whole journey is 90 km/h.", [
    part("a", r"Find the speed for the last 30 km, in km/h.", 4, "4.1", num("90", u="km/h"),
         [r"The whole journey takes \(120\div90\) hours.",
          r"Subtract the times for the first two parts: \(\frac{1}{2}\) h each."],
         [("M", 1, r"Total time \(=\frac{4}{3}\) h."), ("M", 1, r"First two parts: \(0.5+0.5=1\) h."),
          ("M", 1, r"Last part: \(\frac{1}{3}\) h for 30 km."), ("A", 1, r"$$30\div\frac{1}{3}=90$$")], "100"),
    part("b", r"How long does the whole journey take, in minutes?", 1, "4.1", num("80", u="minutes"),
         [r"\(\frac{4}{3}\) h in minutes.",
          r"\(\frac{4}{3}\times60\)."],
         [("B", 1, r"$$80$$")], "90"),
], check=[F(30) / (F(120, 90) - F(40, 80) - F(50, 100)), F(120, 90) * 60]))

add("mockB", spec("mock", 4, "4.2", "A sprinter and a cheetah", r"A sprinter runs 100 m in 10 seconds. A cheetah runs at 108 km/h.", [
    part("a", r"Find the sprinter's average speed in km/h.", 2, "4.2", num("36", u="km/h"),
         [r"The sprinter's speed is 10 m/s.",
          r"Multiply m/s by 3.6 to get km/h."],
         [("M", 1, r"$$10\text{ m/s}=10\times3600\div1000$$"), ("A", 1, r"$$36$$")], "10"),
    part("b", r"In 10 seconds, how many metres further than the sprinter does the cheetah run?", 2, "4.2", num("200", u="m"),
         [r"Change 108 km/h to m/s.",
          r"\(108\div3.6=30\) m/s."],
         [("M", 1, r"Cheetah: 30 m/s, so 300 m in 10 s."), ("A", 1, r"$$300-100=200$$")], "98"),
    part("c", r"How many seconds does the cheetah take to run 100 m? Give your answer as a fraction.", 1, "4.2", frac("10/3", r"\frac{10}{3}"),
         [r"Time = distance \(\div\) speed.",
          r"\(100\div30\)."],
         [("B", 1, r"$$\frac{100}{30}=\frac{10}{3}$$")], "3"),
], check=[36, 30 * 10 - 100, F(100, 30)]))

b_boat = 30 // 2 - 3
add("mockB", spec("mock", 4, "4.3", "A boat on a river", r"A river flows at 3 km/h. A boat that moves at \(b\) km/h in still water travels 30 km downstream in 2 hours.", [
    part("a", r"Find \(b\).", 2, "4.3", num("12", u="km/h"),
         [r"Downstream, the current adds to the boat's speed.",
          r"\(b+3=30\div2\)."],
         [("M", 1, r"$$b+3=15$$"), ("A", 1, r"$$b=12$$")], "15"),
    part("b", r"How many minutes does the boat take to travel the 30 km back upstream?", 3, "4.3", num("200", u="minutes"),
         [r"Upstream, the current slows the boat: \(12-3=9\) km/h.",
          r"\(30\div9\) hours, then change to minutes."],
         [("M", 1, r"Upstream speed \(=9\) km/h."), ("M", 1, r"$$30\div9=\frac{10}{3}\text{ h}$$"), ("A", 1, r"$$\frac{10}{3}\times60=200$$")], "120"),
], check=[b_boat, F(30, b_boat - 3) * 60], topics=[("N4", "4.3"), EQ]))

T9 = solve(lambda T: 15 + 24 * (T - 1) == 18 * T, halves(1, 10))
add("mockB", spec("mock", 4, "4.1", "A ride in three stages", r"A cyclist rides 15 km in 45 minutes, rests for 15 minutes, and then rides on at 24 km/h. Her average speed for the whole trip, including the rest, is 18 km/h.", [
    part("a", r"How long does the whole trip take, in hours?", 4, "4.1", num("1.5", u="hours"),
         [r"The first two stages take 1 hour. Let the whole trip take \(T\) hours, so the last stage takes \((T-1)\) hours.",
          r"Total distance two ways: \(15+24(T-1)=18T\)."],
         [("M", 1, r"Last stage: \(24(T-1)\) km."), ("M", 1, r"$$15+24(T-1)=18T$$"), ("M", 1, r"$$6T=9$$"), ("A", 1, r"$$T=1.5$$")], "2"),
    part("b", r"Find the total distance, in km.", 1, "4.1", num("27", u="km"),
         [r"Use the average speed and the total time.",
          r"\(18\times1.5\)."],
         [("B", 1, r"$$18\times1.5=27$$")], "39"),
], check=[T9, 18 * T9], topics=[("N4", "4.1"), EQ]))

tc = solve(lambda t: 4 * t == 12 * (t - F(1, 2)), halves(0, 5))
home = tc + (tc - F(1, 2))
ride_end = tc + F(5 - 4 * tc, 12)
walk_end = tc + F(5 - 4 * tc, 4)
add("mockB", spec("mock", 5, "4.3", "A forgotten book", r"Siti leaves home at 7:00 am and walks to school at 4 km/h. Her brother leaves home at 7:30 am on his bicycle at 12 km/h to bring her a book she forgot. When he reaches her, he gives her the book and at once cycles home at the same speed.", [
    part("a", r"How far from home does he catch up with Siti, in km?", 3, "4.3", num("3", u="km"),
         [r"Let Siti walk for \(t\) hours. Her brother cycles for \((t-0.5)\) hours.",
          r"Solve \(4t=12(t-0.5)\)."],
         [("M", 1, r"$$4t=12t-6$$"), ("M", 1, r"$$t=0.75$$"), ("A", 1, r"$$4\times0.75=3$$")], "6"),
    part("b", r"How many minutes after 7:00 am does her brother get back home?", 2, "4.3", num("60", u="minutes"),
         [r"He catches her at 7:45 am. The ride back is the same as the ride out.",
          r"He rode out for 15 minutes."],
         [("M", 1, r"Out: 7:30 to 7:45; back: another 15 minutes."), ("A", 1, r"He is home at 8:00 am, 60 minutes after 7:00.")], "45"),
    part("c", r"School is 5 km from home. Suppose instead that he had given Siti a ride to school from the meeting point, at 12 km/h. How many minutes earlier would she reach school than if she walked all the way?", 3, "4.3", num("20", u="minutes"),
         [r"From the meeting point, 2 km are left.",
          r"Compare 2 km at 4 km/h with 2 km at 12 km/h."],
         [("M", 1, r"Walking: \(2\div4=0.5\) h \(=30\) min."), ("M", 1, r"Riding: \(2\div12=\frac{1}{6}\) h \(=10\) min."),
          ("A", 1, r"$$30-10=20$$")], "10"),
], check=[4 * tc, home * 60, (walk_end - ride_end) * 60], topics=[("N4", "4.3"), EQ]))

v6 = solve(lambda v: F(2 * v + 3 * (v + 15), 5) == 69, range(1, 200))
avg6 = 2 / (F(1, 60) + F(1, 90))
add("mockB", spec("mock", 5, "4.1", "Two ways to mix speeds", r"On Monday a car drives for 2 hours at \(v\) km/h and then for 3 hours at \((v+15)\) km/h. Its average speed for the 5 hours is 69 km/h.", [
    part("a", r"Find \(v\).", 3, "4.1", num("60", u="km/h"),
         [r"Total distance \(=2v+3(v+15)\), and it also equals \(69\times5\).",
          r"Solve \(5v+45=345\)."],
         [("M", 1, r"$$2v+3(v+15)=345$$"), ("M", 1, r"$$5v=300$$"), ("A", 1, r"$$v=60$$")], "54"),
    part("b", r"On Tuesday the car drives the first half of the distance at 60 km/h and the second half at 90 km/h. Find its average speed for Tuesday's journey, in km/h.", 4, "4.1", num("72", u="km/h"),
         [r"Equal distances, not equal times: the car spends longer at 60 km/h, so the average is less than 75.",
          r"For each \(d\) km half: total time \(=\frac{d}{60}+\frac{d}{90}\), total distance \(=2d\)."],
         [("M", 1, r"$$\frac{d}{60}+\frac{d}{90}=\frac{3d+2d}{180}=\frac{d}{36}$$"), ("M", 1, r"Average \(=2d\div\frac{d}{36}\)."),
          ("M", 1, r"$$=72$$"), ("A", 1, r"72 km/h.")], "75"),
], check=[v6, avg6], topics=[("N4", "4.1"), EQ]))

v_tr = solve(lambda v: v - 2 == F(240, 12) and v + 2 == F(240, 10), range(1, 100))
w_tr = F(240, 10) - v_tr
add("mockB", spec("mock", 5, "4.2", "A train and two walkers", r"A train 240 m long travels along a straight track at a constant speed. Two people walk beside the track at the same speed, one in the same direction as the train and one towards it. The train takes 12 seconds to pass the first walker and 10 seconds to pass the second.", [
    part("a", r"Find the speed of the train, in m/s.", 4, "4.2", num("22", u="m/s"),
         [r"Passing a walker, the train must gain 240 m on them. Against the first walker it gains \((v-w)\) m/s; against the second it gains \((v+w)\) m/s.",
          r"So \(v-w=240\div12\) and \(v+w=240\div10\). Add the two equations."],
         [("M", 1, r"$$v-w=20$$"), ("M", 1, r"$$v+w=24$$"), ("M", 1, r"Adding: \(2v=44\)."), ("A", 1, r"$$v=22$$")], "20"),
    part("b", r"Change the train's speed to km/h.", 2, "4.2", num("79.2", u="km/h"),
         [r"Multiply m/s by 3.6.",
          r"\(22\times3.6\)."],
         [("M", 1, r"$$22\times3.6$$"), ("A", 1, r"$$79.2$$")], "22"),
    part("c", r"Find the walkers' speed, in km/h.", 1, "4.2", num("7.2", u="km/h"),
         [r"The walkers move at \(24-22=2\) m/s.",
          r"Multiply by 3.6."],
         [("B", 1, r"$$2\times3.6=7.2$$")], "2"),
], check=[v_tr, v_tr * F(36, 10), w_tr * F(36, 10)], topics=[("N4", "4.2"), EQ]))

per_km90 = F(8, 100)
per_km120 = per_km90 * F(125, 100)
add("mockB", spec("mock", 5, "4.1", "Fuel at two speeds", r"At 90 km/h, a car uses 8 litres of fuel for every 100 km.", [
    part("a", r"How many litres of fuel does it use per hour at 90 km/h?", 2, "4.1", num("7.2", u="litres"),
         [r"In one hour it travels 90 km.",
          r"Fuel for 90 km \(=\frac{90}{100}\times8\)."],
         [("M", 1, r"$$0.9\times8$$"), ("A", 1, r"$$7.2$$")], "8"),
    part("b", r"At 120 km/h it uses 25% more fuel for each km than at 90 km/h. How many litres does it use per hour at 120 km/h?", 3, "4.1", num("12", u="litres"),
         [r"First find the fuel per 100 km at 120 km/h: 25% more than 8 litres.",
          r"Then find the fuel for the 120 km it covers in one hour."],
         [("M", 1, r"Per 100 km: \(8\times1.25=10\) litres."), ("M", 1, r"In one hour: 120 km."),
          ("A", 1, r"$$1.2\times10=12$$")], "9"),
    part("c", r"For a 450 km trip, how many more litres of fuel are used at 120 km/h than at 90 km/h?", 2, "4.1", num("9", u="litres"),
         [r"Fuel depends on the distance and the rate per km, not on the time.",
          r"Compare 10 and 8 litres per 100 km over 450 km."],
         [("M", 1, r"At 120: 45 litres; at 90: 36 litres."), ("A", 1, r"$$45-36=9$$")], "7.2"),
], check=[90 * per_km90, 120 * per_km120, 450 * (per_km120 - per_km90)], topics=[("N4", "4.1"), ("N3", "3.4")]))
