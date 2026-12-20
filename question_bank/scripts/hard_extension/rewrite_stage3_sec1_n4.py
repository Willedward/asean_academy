"""Stage 3 round 2: rewrite overrated Sec 1 N4 (rate and speed) hard questions (20 December 2026).

Each question keeps its stable key, topic, part outcomes, number of parts and total marks.
Every answer is recomputed below by brute force, simulation or exact arithmetic,
independently of the written solutions. The write, metadata, packet and repin steps are
shared with rewrite_stage3_sec1_n1.py.

    python rewrite_stage3_sec1_n4.py            # write, update metadata, packets, verify
    python rewrite_stage3_sec1_n4.py --verify   # verify only
"""
from __future__ import annotations

import sys
from decimal import Decimal
from fractions import Fraction as F

import rewrite_stage3_sec1_n1 as base
from lib import num, part
from rewrite_stage3_sec1_n1 import run, solve


def fstr(x):
    """Exact decimal string of a Fraction with a terminating decimal."""
    x = F(x)
    d = Decimal(x.numerator) / Decimal(x.denominator)
    assert F(str(d)) == x, x
    return format(d.normalize(), "f")

base.NOTE = ("Rewritten on 20 Dec 2026 (stage 3, round 2) to be a genuine hard question; "
             "needs re-approval before publishing.")

REWRITES = {}
DIFFICULTY = {}
DIFFICULTY["n4-l5-708"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["n4-l5-720"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["n4-l5-722"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["n4-l5-008"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["n4-l5-713"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["n4-l5-714"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["n4-l5-717"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["n4-l5-718"] = 4  # independent audit, 20 Dec 2026
DIFFICULTY["n4-l4-707"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["n4-l4-710"] = 3  # independent audit, 20 Dec 2026
DIFFICULTY["n4-l4-719"] = 3  # independent audit, 20 Dec 2026
GRID = [F(k, 4) for k in range(1, 801)]  # 0.25 to 200 in steps of 0.25


def bounce(s, d):
    """Distance from the start after travelling s along a road of length d, turning at each end."""
    s = s % (2 * d)
    return s if s <= d else 2 * d - s


def meetings(d, va, vb, count, with_times=False):
    """Positions (from A) of the first ``count`` meetings of walkers from A and B who turn at the ends."""
    events = sorted({k * d / va for k in range(1, 4 * count + 2)} | {k * d / vb for k in range(1, 4 * count + 2)})
    out, t0 = [], F(0)
    for t1 in events:
        mid = (t0 + t1) / 2
        def gap(t):
            return bounce(va * t, d) - (d - bounce(vb * t, d))
        g0, g1, gm = gap(t0), gap(t1), gap(mid)
        slope = (g1 - g0) / (t1 - t0)
        assert gm == g0 + slope * (mid - t0)  # linear on this piece
        if slope != 0:
            t = t0 - g0 / slope
            if t0 < t <= t1 and (not out or out[-1][0] != t):
                out.append((t, bounce(va * t, d)))
        t0 = t1
        if len(out) >= count:
            break
    return out[:count] if with_times else [p for _, p in out[:count]]


# ------------------------------------------------- 4.3, d5: two meetings on a there-and-back road
def after_turns(d, va, vb):
    """Second meeting, provided both have reached the far town and turned back before it."""
    t, p = meetings(d, va, vb, 2, with_times=True)[1]
    return p if t > max(d / va, d / vb) else None


d008 = solve(lambda d: after_turns(F(d), F(30), F(d - 30)) == d - 20, range(31, 400))
ben008 = F(15) * (d008 - 30) / 30
REWRITES["n4-l4-008"] = (
    "Meeting twice on the road",
    r"Ali and Ben set off at the same time, Ali from town \(A\) towards town \(B\) and Ben from \(B\) towards \(A\), on the same road. Each travels at his own constant speed. They first pass each other 30 km from \(A\). Each carries on to the far town, turns round at once and heads back. Both of them reach the far town before they meet again, and they pass each other for the second time 20 km from \(B\).",
    [part("a", r"Find the distance from \(A\) to \(B\), in km.", 4, "4.3", num(str(d008), u="km"),
          [r"Up to the first meeting, how far have Ali and Ben travelled together? And up to the second meeting?",
           r"Up to the second meeting they have travelled three times as far together as up to the first, so each has travelled three times as far."],
          [("M", 1, r"Up to the first meeting they have travelled one length of the road together, and Ali has travelled 30 km."),
           ("M", 1, r"Up to the second meeting they have travelled three lengths together, so Ali has travelled \(3\times30=90\) km."),
           ("M", 1, r"Ali has then gone the whole road and come back 20 km, so \(AB+20=90\)."),
           ("A", 1, r"\(AB=70\) km")], "50"),
     part("b", r"Ali cycles at 15 km/h. Find Ben's speed, in km/h.", 2, "4.3", num(fstr(ben008), u="km/h"),
          [r"At the first meeting they have been travelling for the same time.",
           r"Compare the distances they have each covered by then."],
          [("M", 1, r"By the first meeting Ali has covered 30 km and Ben \(70-30=40\) km in the same time."),
           ("A", 1, r"Ben's speed \(=15\times\frac{40}{30}=20\) km/h")], "10")],
    [d008, fstr(ben008)])
assert (d008, ben008) == (70, 20)


# ------------------------------------------------- 4.3, d5: buses overtaking a cyclist
def bus_case(c):
    b = F(1)  # bus speed (any unit); buses are 12b apart
    return 12 * b / (b - c), 12 * b / (b + c)


c021 = solve(lambda c: bus_case(c)[0] == 18, [F(k, 60) for k in range(1, 60)])
meet021 = bus_case(c021)[1]
REWRITES["n4-l4-021"] = (
    "Buses and a cyclist",
    "",
    [part(None, r"Buses travel both ways along a long straight road. In each direction they all move at the same constant speed and leave the depots 12 minutes apart, so they are evenly spaced. Siti cycles along the road at a constant speed. A bus travelling in her direction overtakes her every 18 minutes. How often, in minutes, does she meet a bus coming towards her?", 4, "4.3", num(fstr(meet021), u="minutes"),
          [r"The gap between two buses going the same way is the distance a bus travels in 12 minutes.",
           r"An overtaking bus closes that gap at (bus speed \(-\) Siti's speed). Use this to compare the two speeds."],
          [("M", 1, r"Let the bus speed be \(b\) and Siti's \(c\). The gap between buses is \(12b\)."),
           ("M", 1, r"Overtaking: \(12b=18(b-c)\), so \(18c=6b\) and \(b=3c\)."),
           ("M", 1, r"Oncoming buses close the gap \(12b=36c\) at \(b+c=4c\)."),
           ("A", 1, r"She meets one every \(36c\div4c=9\) minutes.")], "6")],
    [fstr(meet021)])
assert (c021, meet021) == (F(1, 3), 9)

# ------------------------------------------------- 4.1, d4: overlapping averages
sols707 = [(a, b, c) for a in range(0, 200) for b in range(0, 200) for c in [192 - a - b]
           if c >= 0 and a + b == 120 and b + c == 140]
assert len(sols707) == 1
d1, d2, d3 = sols707[0]
REWRITES["n4-l4-707"] = (
    "The middle hour",
    r"A car travels for exactly 3 hours. Its average speed over the first 2 hours is 60 km/h. Its average speed over the last 2 hours is 70 km/h. Its average speed over the whole 3 hours is 64 km/h.",
    [part("a", r"Find its average speed during the middle hour, in km/h.", 3, "4.1", num(str(d2), u="km/h"),
          [r"Turn each average speed into a distance.",
           r"The first 2 hours and the last 2 hours together cover the whole journey, but one hour is counted twice."],
          [("M", 1, r"First 2 hours: 120 km. Last 2 hours: 140 km. Whole 3 hours: 192 km."),
           ("M", 1, r"\(120+140=260\) km counts the middle hour twice, so the middle hour covers \(260-192=68\) km."),
           ("A", 1, r"Average speed in the middle hour \(=68\) km/h")], "65"),
     part("b", r"Find its average speed during the first hour, in km/h.", 2, "4.1", num(str(d1), u="km/h"),
          [r"Use the first 2 hours.",
           r"Take away the middle hour's distance."],
          [("M", 1, r"First hour \(=120-68=52\) km."),
           ("A", 1, r"52 km/h")], "60")],
    [d2, d1])
assert (d1, d2, d3) == (52, 68, 72)

# ------------------------------------------------- 4.2 / 4.3, d5: the dog in the tunnel
dog = F(18 * 1000, 3600)
L709 = 160
pairs709 = [(v, s) for v in GRID for s in range(0, 1000)
            if F(s) / v == F(3, 8) * L709 / dog and F(s + L709) / v == F(5, 8) * L709 / dog]
assert len(pairs709) == 1
car709, gap709 = pairs709[0]
REWRITES["n4-l4-709"] = (
    "A dog in a tunnel",
    r"A dog is three-eighths of the way through a straight road tunnel when it hears a car coming towards the entrance behind it. If the dog runs back at 18 km/h, it reaches the entrance at the same moment as the car. If instead it runs forward at 18 km/h, the car reaches it exactly at the far end of the tunnel. The car travels at a constant speed.",
    [part("a", r"Change 18 km/h to m/s.", 1, "4.2", num(fstr(dog), u="m/s"),
          [r"1 km = 1000 m and 1 hour = 3600 seconds.",
           r"Divide by 3.6."],
          [("A", 1, r"\(18\times1000\div3600=5\) m/s")], "0.5"),
     part("b", r"Find the speed of the car, in m/s.", 3, "4.3", num(fstr(car709), u="m/s"),
          [r"In the time the dog takes to run back three-eighths of the tunnel, the car reaches the entrance. Where would the dog be at that moment if it had run forward instead?",
           r"Running forward, the dog would then be three-quarters of the way through, with the car at the entrance. Compare what each still has to cover."],
          [("M", 1, r"In the time the car takes to reach the entrance, the dog can run \(\frac{3}{8}\) of the tunnel. Running forward, it would then be \(\frac{3}{8}+\frac{3}{8}=\frac{3}{4}\) of the way through."),
           ("M", 1, r"From then on, the dog runs the last \(\frac{1}{4}\) of the tunnel while the car runs the whole tunnel, so the car is 4 times as fast."),
           ("A", 1, r"Car speed \(=4\times5=20\) m/s")], "8"),
     part("c", r"The tunnel is 160 m long. How far was the car from the entrance when the dog heard it, in m?", 1, "4.3", num(str(gap709), u="m"),
          [r"How long does the dog take to run back to the entrance?",
           r"The car covers its distance in the same time."],
          [("A", 1, r"The dog runs back \(\frac{3}{8}\times160=60\) m in 12 s; in 12 s the car covers \(20\times12=240\) m.")], "60")],
    [fstr(dog), fstr(car709), gap709])
assert (dog, car709, gap709) == (5, 20, 240)

# ------------------------------------------------- 4.2, d4: traffic flow = speed / spacing
speed1 = F(90 * 1000, 60)  # metres per minute
flow1 = speed1 / 50
flow2 = F(36 * 1000, 60) / 25
queue710 = (flow1 - flow2) * 10
REWRITES["n4-l4-710"] = (
    "Traffic through roadworks",
    r"On a long straight road, cars travel one behind another at a steady 90 km/h, with the fronts of neighbouring cars 50 m apart.",
    [part("a", r"How many cars pass a bridge over the road each minute?", 2, "4.2", num(fstr(flow1)),
          [r"Change the speed into metres per minute.",
           r"In one minute, the cars that pass the bridge fill the stretch of road that moves past it."],
          [("M", 1, r"\(90\) km/h \(=90\,000\div60=1500\) m per minute."),
           ("A", 1, r"One car per 50 m: \(1500\div50=30\) cars each minute.")], "18"),
     part("b", r"Further on, at some roadworks, every car must slow to 36 km/h, and the fronts of neighbouring cars must then be at least 25 m apart. Cars keep arriving as in part (a). By how many cars does the queue before the roadworks grow in 10 minutes?", 3, "4.2", num(fstr(queue710)),
          [r"Find the greatest number of cars that can get through the roadworks each minute.",
           r"Compare it with the number arriving each minute."],
          [("M", 1, r"36 km/h \(=600\) m per minute."),
           ("M", 1, r"At most \(600\div25=24\) cars get through each minute, but 30 arrive: the queue grows by 6 cars a minute."),
           ("A", 1, r"In 10 minutes, the queue grows by 60 cars.")], "30")],
    [fstr(flow1), fstr(queue710)])
assert (flow1, flow2, queue710) == (30, 24, 60)


# ------------------------------------------------- 4.3, d4: different meeting points on a circular track
def meet_points(rel_speed, ali_speed, n=200):
    t = F(400) / rel_speed
    return t, {(ali_speed * t * k) % 400 for k in range(1, n)}


t711, opp = meet_points(8, 5)
_, same = meet_points(2, 5)
REWRITES["n4-l4-711"] = (
    "Meeting points on a track",
    r"Ali and Ben run round a 400 m circular track at constant speeds, Ali at 5 m/s and Ben at 3 m/s. They start together from the same point and keep running for a long time.",
    [part("a", r"They run in opposite directions. After how many seconds do they first meet?", 2, "4.3", num(fstr(t711), u="s"),
          [r"Running towards each other, how fast does the distance between them close?",
           r"Together they must cover one full lap."],
          [("M", 1, r"Together they cover \(5+3=8\) m each second."),
           ("A", 1, r"One lap: \(400\div8=50\) s")], "200"),
     part("b", r"Still running in opposite directions, at how many different points of the track do they meet?", 2, "4.3", num(str(len(opp))),
          [r"They meet every 50 s. How far round the track has Ali gone at each meeting?",
           r"Ali moves 250 m on from one meeting point to the next. When does he first get back to the starting point at a meeting?"],
          [("M", 1, r"Ali runs 250 m between meetings, so the meeting points are \(250, 500, 750,\ldots\) m from the start, measured round the track."),
           ("A", 1, r"They repeat once the distance is a multiple of 400: the first common multiple of 250 and 400 is 2000 \(=8\times250\). 8 points.")], "4"),
     part("c", r"If instead they run in the same direction, at how many different points does Ali draw level with Ben?", 1, "4.3", num(str(len(same))),
          [r"Ali gains a full lap every \(400\div2\) seconds.",
           r"How far does Ali run in that time?"],
          [("A", 1, r"Every 200 s Ali runs 1000 m, which is 2.5 laps, so the points are halfway round and the start: 2 points.")], "1")],
    [fstr(t711), len(opp), len(same)])
assert (t711, len(opp), len(same)) == (50, 8, 2)

# ------------------------------------------------- 4.2, d4: an echo from a moving car
car719 = F(72 * 1000, 3600)
moved719 = car719 * 4
d719 = solve(lambda d: d + (d - moved719) == 340 * 4, range(1, 5000))
REWRITES["n4-l4-719"] = (
    "An echo from a cliff",
    r"A car drives straight towards a tall cliff at a constant 72 km/h. The driver sounds the horn once and hears its echo from the cliff exactly 4 seconds later. Sound travels at 340 m/s.",
    [part("a", r"How many metres does the car travel in the 4 seconds?", 2, "4.2", num(fstr(moved719), u="m"),
          [r"Change 72 km/h into m/s.",
           r"Divide by 3.6."],
          [("M", 1, r"\(72\) km/h \(=72\,000\div3600=20\) m/s"),
           ("A", 1, r"\(20\times4=80\) m")], "288"),
     part("b", r"How far from the cliff was the car when the horn was sounded, in m?", 2, "4.2", num(str(d719), u="m"),
          [r"The sound travels to the cliff and back, but the car does not stay still.",
           r"The sound goes to the cliff, then back to where the car is 4 seconds later."],
          [("M", 1, r"In 4 s the sound travels \(340\times4=1360\) m: out \(d\) m and back \((d-80)\) m."),
           ("A", 1, r"\(2d-80=1360\), so \(d=720\) m")], "680"),
     part("c", r"How far from the cliff is the car when the driver hears the echo, in m?", 1, "4.2", num(str(d719 - moved719), u="m"),
          [r"Use your answers to (a) and (b).",
           r"The car has moved closer."],
          [("A", 1, r"\(720-80=640\) m")], "720")],
    [fstr(moved719), d719, fstr(d719 - moved719)])
assert (moved719, d719) == (80, 720)


# ------------------------------------------------- 4.3, d5: the hat in the river
def hat(b, c):
    """Rower speed b in still water, current c (km/h). Returns (minutes back, km from bridge)."""
    t1 = F(1, 3)
    gap = (b - c) * t1 + c * t1  # rower upstream of bridge plus hat downstream
    t2 = gap / ((b + c) - c)
    return t2 * 60, c * (t1 + t2)


back721 = {hat(b, F(3))[0] for b in range(5, 30)}
assert len(back721) == 1
back721 = back721.pop()
cur721 = {solve(lambda c: hat(F(b), c)[1] == 2, GRID) for b in range(10, 30)}
assert len(cur721) == 1
cur721 = cur721.pop()
REWRITES["n4-l4-721"] = (
    "A hat in the river",
    r"A rower is rowing upstream on a river that flows at a constant speed. As he passes under a bridge, his hat falls into the water and floats away with the current. 20 minutes later he notices, turns round at once and rows downstream, keeping his speed relative to the water the same as before. He catches up with the hat 2 km downstream of the bridge.",
    [part("a", r"How many minutes after turning round does he reach the hat?", 2, "4.3", num(fstr(back721), u="minutes"),
          [r"Imagine watching from a raft floating with the water. How do the hat and the rower move, seen from the raft?",
           r"Relative to the water, the hat stays still and the rower moves away from it and back at the same speed."],
          [("M", 1, r"Relative to the water the hat does not move, and the rower moves at the same speed away from it and back towards it."),
           ("A", 1, r"So coming back takes as long as going away: 20 minutes.")], "10"),
     part("b", r"Find the speed of the current, in km/h.", 3, "4.3", num(fstr(cur721), u="km/h"),
          [r"How long has the hat been floating when he picks it up?",
           r"The hat moves only with the current."],
          [("M", 1, r"The hat floats from the moment it falls until he reaches it: \(20+20=40\) minutes."),
           ("M", 1, r"In that time it drifts 2 km with the current."),
           ("A", 1, r"Current \(=2\div\frac{40}{60}=3\) km/h")], "6")],
    [fstr(back721), fstr(cur721)])
assert (back721, cur721) == (20, 3)

# ------------------------------------------------- 4.1, d4: level, uphill and downhill
totals = {x + y for x in range(0, 30) for y in range(1, 30)
          if F(2 * x, 4) + F(y, 3) + F(y, 6) == 6}
assert len(totals) == 1
far008 = totals.pop()
REWRITES["n4-l5-008"] = (
    "To the hilltop and back",
    "",
    [part(None, r"Mei walks from her home to a hilltop and straight back along the same path. The path is level at first and then goes uphill all the way to the top. She walks at 4 km/h on level ground, 3 km/h uphill and 6 km/h downhill. She walks for 6 hours altogether. How far is it from her home to the hilltop, in km?", 5, "4.1", num(str(far008), u="km"),
          [r"You do not know how long the level part is. Call the level part \(x\) km and the hill part \(y\) km, and write the total time.",
           r"Look at 1 km of hill, walked up and then down. How long does it take, and how long would 2 km of level ground take?"],
          [("M", 1, r"Level part \(x\) km, hill part \(y\) km. Time on the level: \(\frac{2x}{4}\) hours."),
           ("M", 1, r"Time on the hill: \(\frac{y}{3}+\frac{y}{6}=\frac{y}{2}\) hours, the same as walking \(2y\) km at 4 km/h."),
           ("M", 1, r"So the whole walk takes as long as \(2(x+y)\) km at 4 km/h: \(\frac{2(x+y)}{4}=6\)."),
           ("M", 1, r"\(x+y=12\); the split between level and hill does not matter."),
           ("A", 1, r"12 km")], "13.5")],
    [far008])
assert far008 == 12

# ------------------------------------------------- 4.1, d4: a stop made up by going faster
T708 = solve(lambda t: F(t, 3) + F(2 * t, 3) / F(5, 4) + 10 == t, range(1, 600))
dist708 = F(72) * T708 / 60
half = dist708 / 2
speed708 = half / ((F(T708, 2) - F(25, 2)) / 60)
REWRITES["n4-l5-708"] = (
    "Making up for a stop",
    r"A train normally travels from \(P\) to \(Q\) at a constant 72 km/h. One day, after covering one third of the distance, it is stopped for 10 minutes. It then travels the rest of the way at a constant speed 25% higher than normal, and arrives at \(Q\) on time.",
    [part("a", r"How many minutes does the journey normally take?", 4, "4.1", num(str(T708), u="minutes"),
          [r"If the speed is 25% higher, what fraction of the usual time does the same distance take?",
           r"The time saved on the last two thirds of the journey must be 10 minutes."],
          [("M", 1, r"Speed \(\times\frac{5}{4}\) means time \(\times\frac{4}{5}\): the last part takes 20% less time than usual."),
           ("M", 1, r"The last two thirds normally take \(\frac{2}{3}T\) minutes, so the time saved is \(\frac{1}{5}\times\frac{2}{3}T=\frac{2}{15}T\)."),
           ("M", 1, r"\(\frac{2}{15}T=10\)"),
           ("A", 1, r"\(T=75\) minutes")], "50"),
     part("b", r"Find the distance from \(P\) to \(Q\), in km.", 2, "4.1", num(fstr(dist708), u="km"),
          [r"Change 75 minutes into hours.",
           r"Distance \(=\) speed \(\times\) time."],
          [("M", 1, r"75 minutes \(=1.25\) hours."),
           ("A", 1, r"\(72\times1.25=90\) km")], "60"),
     part("c", r"On another day the train is stopped for 12 minutes 30 seconds at the halfway point. At what constant speed must it travel the second half, in km/h, to arrive on time?", 2, "4.1", num(fstr(speed708), u="km/h"),
          [r"How long does the second half normally take?",
           r"Take off the time lost at the stop."],
          [("M", 1, r"The second half (45 km) normally takes 37.5 minutes; it now has \(37.5-12.5=25\) minutes."),
           ("A", 1, r"\(45\div\frac{25}{60}=108\) km/h")], "90")],
    [T708, fstr(dist708), fstr(speed708)])
assert (T708, dist708, speed708) == (75, 90, 108)


# ------------------------------------------------- 4.3, d5: counting the trains you pass
def passed(departures):
    count, times = 0, []
    for s in departures:
        t = (F(17) + s) / 2  # P-train at (t-12)/5, Q-train at 1-(t-s)/5
        if 12 < t < 17 and s < t < s + 5:
            count += 1
            times.append(t)
    return count, sorted(times)


n713, times713 = passed([F(h) for h in range(-24, 48)])
gap713 = (times713[1] - times713[0]) * 60
n40, _ = passed([12 + F(2 * k, 3) for k in range(-60, 60)])
REWRITES["n4-l5-713"] = (
    "How many trains go by",
    r"Trains run both ways on a line between \(P\) and \(Q\). A train leaves \(P\) for \(Q\) every hour, on the hour, and a train leaves \(Q\) for \(P\) every hour, on the hour. Every journey takes exactly 5 hours at a constant speed.",
    [part("a", r"A train leaves \(P\) at 12 noon. How many trains travelling from \(Q\) does it pass on the way, not counting any it sees at the stations?", 3, "4.3", num(str(n713)),
          [r"Which trains from \(Q\) are on the line at some time between 12 noon and 5 pm?",
           r"A train from \(Q\) that left at 7 am arrives at \(P\) just as the noon train leaves. Which departure times from \(Q\) give a meeting strictly between the stations?"],
          [("M", 1, r"A train from \(Q\) is on the line for the 5 hours after it leaves. It meets the noon train on the way if it leaves after 7 am and before 5 pm."),
           ("M", 1, r"The 7 am train arrives at \(P\) as the noon train leaves, and the 5 pm train leaves \(Q\) as it arrives: both are at stations."),
           ("A", 1, r"Departures 8 am to 4 pm: 9 trains.")], "5"),
     part("b", r"How many minutes are there between one of these passings and the next?", 2, "4.3", num(fstr(gap713), u="minutes"),
          [r"The noon train passes 9 trains during its 5-hour journey. Are the passings evenly spaced?",
           r"Two trains from \(Q\) are an hour apart, and the gap between them is closed at twice the speed of one train."],
          [("M", 1, r"Trains from \(Q\) are one hour of travel apart, and the gap closes at twice one train's speed."),
           ("A", 1, r"So the passings are \(60\div2=30\) minutes apart.")], "60"),
     part("c", r"Suppose instead that trains leave \(Q\) every 40 minutes, all day (at 12:00, 12:40, 1:20 pm and so on), still taking 5 hours. How many trains from \(Q\) does the noon train from \(P\) pass on the way, not counting at stations?", 3, "4.3", num(str(n40)),
          [r"The same rule applies: count the trains leaving \(Q\) after 7 am and before 5 pm.",
           r"List the departure times in that window, going back from noon and forward from noon in steps of 40 minutes."],
          [("M", 1, r"It passes the trains leaving \(Q\) strictly between 7 am and 5 pm."),
           ("M", 1, r"Going back from noon: 11:20, 10:40, 10:00, 9:20, 8:40, 8:00, 7:20 (7 trains); 6:40 is too early."),
           ("A", 1, r"Noon itself, then 12:40 to 4:40 pm: \(1+7\) more. Total \(7+1+7=15\) trains.")], "12")],
    [n713, fstr(gap713), n40])
assert (n713, gap713, n40) == (9, 30, 15)

# ------------------------------------------------- 4.3 / 4.2, d5: counting steps on an escalator
esc = [(n, e) for n in range(1, 300) for e in [F(k, 4) for k in range(0, 41)]
       if n == 30 + 30 * e and n == 40 + 20 * e]
assert len(esc) == 1
n714, e714 = esc[0]  # e714 stairs move per Ali-step; Ali steps once a second
down714 = F(n714) / (3 - e714) * 3
speed714 = e714 * F(40, 100) * F(3600, 1000)
REWRITES["n4-l5-714"] = (
    "Counting steps on an escalator",
    r"An escalator moves upwards at a constant speed. Ali walks up it while it is moving, one stair per step, and takes 30 steps to get from the bottom to the top. Ben also walks up it one stair per step, but steps twice as fast as Ali, and takes 40 steps.",
    [part("a", r"How many stairs can be seen on the escalator from the bottom to the top?", 3, "4.3", num(str(n714)),
          [r"While Ali takes his 30 steps, the escalator also carries him up some stairs. Measure time in Ali-steps.",
           r"Ben's 40 steps take the time of only 20 of Ali's steps. Write the number of stairs in two ways."],
          [("M", 1, r"Let the escalator move \(e\) stairs in the time Ali takes one step. Ali: stairs \(=30+30e\)."),
           ("M", 1, r"Ben's 40 steps take the time of 20 Ali-steps: stairs \(=40+20e\)."),
           ("A", 1, r"\(30+30e=40+20e\) gives \(e=1\): 60 stairs.")], "70"),
     part("b", r"Ali takes one step each second. He now walks down this upward-moving escalator, taking 3 steps each second. How many steps does he take to get from the top to the bottom?", 3, "4.3", num(fstr(down714)),
          [r"From part (a), how many stairs does the escalator move each second?",
           r"Walking down, how many stairs nearer the bottom does Ali get each second?"],
          [("M", 1, r"The escalator moves 1 stair per Ali-step, which is 1 stair each second."),
           ("M", 1, r"Walking down at 3 stairs a second, he gets \(3-1=2\) stairs nearer the bottom each second, so he takes \(60\div2=30\) s."),
           ("A", 1, r"\(3\times30=90\) steps")], "60"),
     part("c", r"Each stair is 40 cm long, measured along the escalator. Find the speed of the escalator, in km/h.", 1, "4.2", num(fstr(speed714), u="km/h"),
          [r"The escalator moves one stair, 0.4 m, each second.",
           r"Multiply metres per second by 3.6."],
          [("A", 1, r"\(0.4\) m/s \(=0.4\times3.6=1.44\) km/h")], "0.4")],
    [n714, fstr(down714), fstr(speed714)])
assert (n714, e714, down714, speed714) == (60, 1, 90, F(144, 100))


# ------------------------------------------------- 4.1, d4: two people, one bicycle
def bike(x, walk=6, ride=18, d=24):
    ali = F(x, ride) + F(d - x, walk)
    ben = F(x, walk) + F(d - x, ride)
    return ali, ben


x_eq = solve(lambda x: bike(x)[0] == bike(x)[1], [F(k, 4) for k in range(0, 97)])
avg717 = 24 / bike(x_eq)[0]
x_late = solve(lambda x: bike(x)[1] - bike(x)[0] == F(2, 3), [F(k, 4) for k in range(0, 97)])
REWRITES["n4-l5-717"] = (
    "Two friends, one bicycle",
    r"Ali and Ben must travel 24 km and have one bicycle between them. They set off together: Ali cycles and Ben walks. At some point Ali leaves the bicycle by the road and walks on. Ben picks it up when he reaches it and cycles the rest of the way. Both of them walk at 6 km/h and cycle at 18 km/h, and nobody waits.",
    [part("a", r"They arrive at the same moment. Find the average speed of each of them for the whole journey, in km/h.", 3, "4.1", num(fstr(avg717), u="km/h"),
          [r"If they arrive together, how must the distance Ali cycles compare with the distance Ben cycles?",
           r"Each must cycle the same distance as the other. Which point of the road is that?"],
          [("M", 1, r"They walk and cycle at the same speeds and take the same time, so each cycles the same distance: 12 km each."),
           ("M", 1, r"Time \(=\frac{12}{18}+\frac{12}{6}=\frac{2}{3}+2=\frac{8}{3}\) hours."),
           ("A", 1, r"Average speed \(=24\div\frac{8}{3}=9\) km/h")], "12"),
     part("b", r"On another day, Ali cycles \(x\) km before leaving the bicycle, and Ben arrives 40 minutes after Ali. Find \(x\).", 4, "4.1", num(fstr(x_late), u="km"),
          [r"Every kilometre that Ali cycles, Ben has to walk. How much more time does a kilometre take on foot than by bicycle?",
           r"Compare with the equal-arrival case: moving the drop-off point 1 km further on gains Ali time and costs Ben time."],
          [("M", 1, r"Ali's time: \(\frac{x}{18}+\frac{24-x}{6}\). Ben's time: \(\frac{x}{6}+\frac{24-x}{18}\)."),
           ("M", 1, r"Ben's time \(-\) Ali's time \(=\frac{2x}{9}-\frac{8}{3}\) hours."),
           ("M", 1, r"\(\frac{2x}{9}-\frac{8}{3}=\frac{2}{3}\), so \(\frac{2x}{9}=\frac{10}{3}\)."),
           ("A", 1, r"\(x=15\)")], "16")],
    [fstr(avg717), fstr(x_late)])
assert (x_eq, avg717, x_late) == (12, 9, 15)


# ------------------------------------------------- 4.1, d4: a pump that rests, the last cycle matters
def fill_time(on, off, up=5, down=2, depth=100, step=F(1, 10)):
    t, level = F(0), F(0)
    cycle = on + off
    while level < depth:
        phase = t % cycle
        level += (up if phase < on else -down) * step
        t += step
    return t


rate718 = F(5 * 3 - 2 * 1, 4)
time718 = fill_time(3, 1)
time718c = fill_time(2, 2)
REWRITES["n4-l5-718"] = (
    "A pump that rests",
    r"An empty tank is 1 m deep. A pump runs for 3 minutes, then rests for 1 minute, then runs for 3 minutes, rests for 1 minute, and so on. While the pump runs, the water level rises at 5 cm per minute. While it rests, a leak makes the level fall at 2 cm per minute.",
    [part("a", r"Find the average rate at which the water level rises over one 4-minute cycle, in cm per minute.", 2, "4.1", num(fstr(rate718), u="cm per minute"),
          [r"Find the change in level over one whole cycle.",
           r"Divide by the length of the cycle."],
          [("M", 1, r"One cycle: \(+15-2=13\) cm."),
           ("A", 1, r"\(13\div4=3.25\) cm per minute")], "3"),
     part("b", r"How many minutes after the start is the tank first full?", 3, "4.1", num(fstr(time718), u="minutes"),
          [r"\(100\div3.25\) is not the answer. Where in a cycle is the level highest?",
           r"The tank fills during a running spell. Find the last complete cycle before the level can reach 100 cm."],
          [("M", 1, r"After \(k\) complete cycles the level is \(13k\) cm, and the next running spell lifts it to at most \(13k+15\) cm."),
           ("M", 1, r"\(13k+15\ge100\) first when \(k=7\): after 28 minutes the level is 91 cm (after 6 cycles it is 78 cm and only reaches 93 cm)."),
           ("A", 1, r"9 cm more takes \(9\div5=1.8\) minutes: full after 29.8 minutes.")], "30.8"),
     part("c", r"Suppose instead that the pump runs for 2 minutes and rests for 2 minutes in each cycle, with the same rates. How many minutes after the start is the tank first full?", 2, "4.1", num(fstr(time718c), u="minutes"),
          [r"Find the change in level over one 4-minute cycle, and the highest level reached during a cycle.",
           r"Use the same method as in part (b)."],
          [("M", 1, r"Each cycle gains \(10-4=6\) cm, and a running spell adds up to 10 cm: \(6k+10\ge100\) first when \(k=15\), after 60 minutes, at 90 cm."),
           ("A", 1, r"10 cm more takes 2 minutes: full after 62 minutes.")], "66")],
    [fstr(rate718), fstr(time718), fstr(time718c)])
assert (rate718, time718, time718c) == (F(13, 4), F(298, 10), 62)

# ------------------------------------------------- 4.2, d4: two trains passing both ways
trains = [(u, v) for u in GRID for v in GRID if u > v and (u + v) * 9 == 270 and (u - v) * 45 == 270]
assert len(trains) == 1
fast, slow = trains[0]
kmh = F(36, 10)
REWRITES["n4-l5-720"] = (
    "Two trains passing",
    r"Two trains run on parallel tracks at constant speeds. Train \(P\) is 150 m long and train \(Q\) is 120 m long. When they travel in opposite directions, they take 9 seconds to pass each other completely, from the moment their fronts meet until their rears separate. When they travel in the same direction, the faster train takes 45 seconds to overtake the slower one completely, from the moment its front reaches the slower train's rear until its rear passes the slower train's front.",
    [part("a", r"Find the speed of the faster train, in km/h.", 4, "4.2", num(fstr(fast * kmh), u="km/h"),
          [r"In each case, how far does one train move relative to the other?",
           r"Relative to each other the trains move \(150+120\) m in both cases. This gives the sum and the difference of the speeds."],
          [("M", 1, r"In both cases the trains move \(150+120=270\) m relative to each other."),
           ("M", 1, r"Opposite directions: sum of speeds \(=270\div9=30\) m/s. Same direction: difference \(=270\div45=6\) m/s."),
           ("M", 1, r"Faster train \(=(30+6)\div2=18\) m/s."),
           ("A", 1, r"\(18\times3.6=64.8\) km/h")], "18"),
     part("b", r"Find the speed of the slower train, in km/h.", 2, "4.2", num(fstr(slow * kmh), u="km/h"),
          [r"Use the sum or the difference of the speeds.",
           r"Change m/s to km/h by multiplying by 3.6."],
          [("M", 1, r"Slower train \(=30-18=12\) m/s"),
           ("A", 1, r"\(12\times3.6=43.2\) km/h")], "12"),
     part("c", r"How far does the faster train travel while it overtakes the slower one, in km?", 1, "4.2", num(fstr(fast * 45 / 1000), u="km"),
          [r"The overtaking takes 45 seconds.",
           r"Change metres to kilometres."],
          [("A", 1, r"\(18\times45=810\) m \(=0.81\) km")], "0.27")],
    [fstr(fast * kmh), fstr(slow * kmh), fstr(fast * 45 / 1000)])
assert (fast, slow) == (18, 12)

# ------------------------------------------------- 4.3, d4: race margins multiply, they do not add
def margin(r, length):
    return length - r * length


rB = F(80, 100)          # B's speed as a fraction of A's
rC = rB * F(75, 100)     # C's speed as a fraction of A's
beat_c = margin(rC, 100)
beat_b200 = margin(rB, 200)
c_time = F(100) / (rC * F(100, 15))
REWRITES["n4-l5-722"] = (
    "Winning margins",
    r"In a 100 m race, \(A\) beats \(B\) by 20 m: when \(A\) finishes, \(B\) has run 80 m. In another 100 m race, \(B\) beats \(C\) by 25 m. Each runner always runs at his own constant speed.",
    [part("a", r"In a 100 m race between \(A\) and \(C\), by how many metres does \(A\) beat \(C\)?", 3, "4.3", num(fstr(beat_c), u="m"),
          [r"The margins do not simply add. Compare speeds instead.",
           r"While \(A\) runs 100 m, \(B\) runs 80 m. While \(B\) runs 80 m, how far does \(C\) run?"],
          [("M", 1, r"\(B\) runs \(\frac{80}{100}\) as far as \(A\), and \(C\) runs \(\frac{75}{100}\) as far as \(B\), in the same time."),
           ("M", 1, r"While \(A\) runs 100 m, \(C\) runs \(100\times0.8\times0.75=60\) m."),
           ("A", 1, r"\(A\) wins by 40 m.")], "45"),
     part("b", r"In a 200 m race between \(A\) and \(B\), by how many metres does \(A\) win?", 2, "4.3", num(fstr(beat_b200), u="m"),
          [r"The ratio of their speeds stays the same.",
           r"While \(A\) runs 200 m, how far does \(B\) run?"],
          [("M", 1, r"While \(A\) runs 200 m, \(B\) runs \(0.8\times200=160\) m."),
           ("A", 1, r"\(A\) wins by 40 m.")], "20"),
     part("c", r"\(A\) runs 100 m in 15 seconds. In a 100 m race between \(A\) and \(C\), how many seconds after \(A\) does \(C\) finish?", 3, "4.3", num(fstr(c_time - 15), u="s"),
          [r"Use part (a) to find \(C\)'s speed.",
           r"\(C\) runs 60 m in 15 seconds."],
          [("M", 1, r"\(C\) runs 60 m in 15 s, so \(C\)'s speed is 4 m/s."),
           ("M", 1, r"\(C\) takes \(100\div4=25\) s for 100 m."),
           ("A", 1, r"\(25-15=10\) s after \(A\)")], "6")],
    [fstr(beat_c), fstr(beat_b200), fstr(c_time - 15)])
assert (beat_c, beat_b200, c_time) == (40, 40, 25)


if __name__ == "__main__":
    sys.exit(run(REWRITES, DIFFICULTY, verify_only="--verify" in sys.argv))
