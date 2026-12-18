"""Sec 2 S2 Probability: second hard extension (18 December 2026).

The founder found the S2 hard questions far too easy. This adds 20 difficulty-4 and 15
difficulty-5 questions, benchmarked against s2-l4-518 (set up and solve an equation from a
probability condition). Six end the two lesson practice pools (challenge-b002); 29 are
mock-only (mock-b002 to mock-b004).

    python sec2_s2_b2.py            # plan (first run only), write, pools, packets, verify
    python sec2_s2_b2.py --verify   # verify only
"""
from __future__ import annotations

import itertools
import json
import sys

from h import *  # noqa: F403
from pipeline import (ROOT, SYLLABUS, HOUSE_RULES, bank_root, assign_keys, build_question,
                      finish_manifest, place_challenges, verify, _cells)
from question_bank.authoring import export_reviewer_batch, load_manifest, plan_extension_batch

LEVEL, TOPIC = "secondary_2", "s2"
SPECS = []


def add(batch, s):
    s["batch"] = batch
    SPECS.append(s)


def solve(pred, values=range(0, 1000)):
    def holds(v):
        try:
            return pred(v)
        except ZeroDivisionError:
            return False
    found = [v for v in values if holds(v)]
    assert len(found) == 1, found
    return found[0]


def is_prime(n):
    return n > 1 and all(n % d for d in range(2, int(n**0.5) + 1))


CH = "challenge-b002"
# ============================================================ practice: lesson 1 (2.1)
x = solve(lambda v: F(v, 100) + 2 * F(v, 100) + F(v, 100) + F(6, 100) + F(3, 10) == 1) / F(100)
add(CH, spec("challenge", 4, "2.1", "A spinner with unknown probabilities", r"A spinner can land on A, B, C or D. The probabilities are \(P(A)=x\), \(P(B)=2x\), \(P(C)=x+0.06\) and \(P(D)=0.3\).", [
    part("a", r"Find \(x\).", 2, "2.1", num("0.16"),
         [r"The probabilities of all the outcomes add up to 1.",
          r"Collect the \(x\) terms: \(x+2x+x+0.06+0.3=1\)."],
         [("M", 1, r"$$4x+0.36=1$$"), ("A", 1, r"$$x=0.16$$")], "0.25"),
    part("b", r"The spinner is spun 250 times. Find the expected number of times it lands on C.", 2, "2.1", num("55"),
         [r"Find \(P(C)\) using your value of \(x\).",
          r"Expected number = probability \(\times\) number of spins."],
         [("M", 1, r"$$P(C)=0.16+0.06=0.22$$"), ("A", 1, r"$$0.22\times250=55$$")], "40"),
], check=[x, 250 * (x + F(6, 100))]))

n1 = solve(lambda n: F(18 + n, 40 + n) == F(3, 5))
m1 = solve(lambda m: F(18 + n1 + m, 40 + n1 + m) == F(2, 3))
add(CH, spec("challenge", 4, "2.1", "Free throws", r"Siti has scored 18 of her first 40 free throws in basketball practice.", [
    part("a", r"In her next session she scores every throw she takes. The relative frequency of scoring over all her throws becomes \(\frac{3}{5}\). How many throws did she take in that session?", 3, "2.1", num("15"),
         [r"Let her take \(n\) throws. She has now scored \(18+n\) out of \(40+n\).",
          r"Solve \(\frac{18+n}{40+n}=\frac{3}{5}\)."],
         [("M", 1, r"$$\frac{18+n}{40+n}=\frac{3}{5}$$"), ("M", 1, r"$$90+5n=120+3n$$"), ("A", 1, r"$$n=15$$")], "6"),
    part("b", r"After that, how many more throws, all scored, would raise her relative frequency of scoring to \(\frac{2}{3}\)?", 2, "2.1", num("11"),
         [r"After part (a) she has scored 33 out of 55.",
          r"Solve \(\frac{33+m}{55+m}=\frac{2}{3}\)."],
         [("M", 1, r"$$99+3m=110+2m$$"), ("A", 1, r"$$m=11$$")], "5"),
], check=[n1, m1]))

red = solve(lambda r: r + 2 * r + 2 * r + 60 == 360)
blue, green = 2 * red, 2 * red + 60
yel = solve(lambda y: green - y == red + y)
add(CH, spec("challenge", 5, "2.1", "Red, blue and green sectors", r"A spinner has red, blue and green sectors. The angle of the blue sector is twice the angle of the red sector, and the angle of the green sector is \(60^\circ\) more than the angle of the blue sector.", [
    part("a", r"Find the angle of the red sector, in degrees.", 2, "2.1", num("60"),
         [r"Let the red angle be \(r^\circ\) and write the other two angles in terms of \(r\).",
          r"The three angles add up to \(360^\circ\)."],
         [("M", 1, r"$$r+2r+(2r+60)=360$$"), ("A", 1, r"$$r=60$$")], "72"),
    part("b", r"The spinner is spun 150 times. Find the expected number of times it lands on blue.", 2, "2.1", num("50"),
         [r"Find the angle of the blue sector first.",
          r"\(P(\text{blue})\) is the blue angle divided by \(360^\circ\)."],
         [("M", 1, r"Blue is \(120^\circ\), so \(P(\text{blue})=\frac{120}{360}=\frac{1}{3}\)."), ("A", 1, r"$$\frac{1}{3}\times150=50$$")], "100"),
    part("c", r"Part of the green sector is repainted yellow, so that the probability of green becomes equal to the probability of red plus the probability of yellow. Find the angle of the yellow sector, in degrees.", 2, "2.1", num("60"),
         [r"Green is \(180^\circ\) before the change. Let the yellow angle be \(y^\circ\).",
          r"Green becomes \((180-y)^\circ\). Set it equal to \((60+y)^\circ\)."],
         [("M", 1, r"$$180-y=60+y$$"), ("A", 1, r"$$y=60$$")], "90"),
], check=[red, F(blue, 360) * 150, yel]))

w = solve(lambda w: F(5, 5 + w) == F(40, 200))
k4 = solve(lambda k: F(5 + k, 5 + w + 2 * k) == F(1, 3))
rem = solve(lambda r: w + k4 - r == 5 + k4)
add(CH, spec("challenge", 5, "2.1", "Estimating the white balls", r"A bag holds 5 red balls and some white balls. Ravi takes a ball at random, notes its colour and puts it back. He does this 200 times and gets red 40 times.", [
    part("a", r"Use his results to estimate the number of white balls in the bag.", 2, "2.1", num("20"),
         [r"The relative frequency of red estimates \(P(\text{red})\).",
          r"Let there be \(w\) white balls. Solve \(\frac{5}{5+w}=\frac{40}{200}\)."],
         [("M", 1, r"$$\frac{5}{5+w}=\frac{1}{5}$$"), ("A", 1, r"$$w=20$$")], "15"),
    part("b", r"Using your estimate, Ravi adds the same number of red balls and white balls, so that the probability of taking a red ball becomes \(\frac{1}{3}\). How many balls of each colour does he add?", 2, "2.1", num("10"),
         [r"Let him add \(k\) of each colour, so there are \(5+k\) red out of \(25+2k\).",
          r"Solve \(\frac{5+k}{25+2k}=\frac{1}{3}\)."],
         [("M", 1, r"$$15+3k=25+2k$$"), ("A", 1, r"$$k=10$$")], "5"),
    part("c", r"He then removes some white balls, so that red and white are equally likely. How many white balls does he remove?", 2, "2.1", num("15"),
         [r"After part (b) the bag holds 15 red and 30 white balls.",
          r"Equally likely means the same number of each colour."],
         [("M", 1, r"There are \(5+10=15\) red and \(20+10=30\) white balls."), ("A", 1, r"$$30-15=15$$")], "10"),
], check=[w, k4, rem]))

# ============================================================ practice: lesson 2 (2.2)
k5 = solve(lambda k: F(8, 5 * k + 8) == F(1, 6), range(1, 100))
b5 = solve(lambda b: F(3 * k5 + b, 5 * k5 + 8 + b) == F(3, 5))
add(CH, spec("challenge", 4, "2.2", "Red, blue and green beads", r"A box holds red, blue and green beads. The ratio of red beads to blue beads is \(2:3\), and there are 8 green beads. A bead is taken at random. The probability that it is green is \(\frac{1}{6}\).", [
    part("a", r"How many red beads are in the box?", 3, "2.2", num("16"),
         [r"8 green beads are \(\frac{1}{6}\) of the box, so find the total first.",
          r"The red and blue beads share the rest in the ratio \(2:3\)."],
         [("M", 1, r"The box holds \(8\div\frac{1}{6}=48\) beads."), ("M", 1, r"Red and blue: \(48-8=40\)."), ("A", 1, r"Red: \(\frac{2}{5}\times40=16\).")], "8"),
    part("b", r"Some blue beads are added so that the probability of taking a blue bead becomes \(\frac{3}{5}\). How many blue beads are added?", 2, "2.2", num("12"),
         [r"There are 24 blue beads out of 48. Let \(b\) blue beads be added.",
          r"Solve \(\frac{24+b}{48+b}=\frac{3}{5}\)."],
         [("M", 1, r"$$120+5b=144+3b$$"), ("A", 1, r"$$b=12$$")], "6"),
], check=[2 * k5, b5]))

n6 = solve(lambda n: F(4 * n - 4, n * n) == F(7, 16), range(3, 100))
add(CH, spec("challenge", 5, "2.2", "Cupcakes on the edge", r"Cupcakes are arranged in a square tray of \(n\) rows and \(n\) columns. Every cupcake along the edge of the tray has pink icing, and the rest have white icing. A cupcake is taken at random. The probability that it has pink icing is \(\frac{7}{16}\).", [
    part("a", r"Find \(n\).", 4, "2.2", num("8"),
         [r"Count the edge cupcakes in terms of \(n\). Take care not to count the corners twice.",
          r"There are \(4n-4\) edge cupcakes out of \(n^2\). Form a quadratic equation and factorise it."],
         [("M", 1, r"$$\frac{4n-4}{n^2}=\frac{7}{16}$$"), ("M", 1, r"$$7n^2-64n+64=0$$"),
          ("M", 1, r"$$(7n-8)(n-8)=0$$"), ("A", 1, r"\(n\) is a whole number, so \(n=8\).")], "7"),
    part("b", r"The cupcakes in the next ring inwards are also given pink icing. Find the probability that a cupcake taken at random now has pink icing. Give your answer as a fraction in its simplest form.", 2, "2.2", frac("3/4", r"\frac{3}{4}"),
         [r"Only the middle square of cupcakes stays white.",
          r"The white cupcakes now form a \(4\) by \(4\) square."],
         [("M", 1, r"White: \(4\times4=16\), so pink: \(64-16=48\)."), ("A", 1, r"$$\frac{48}{64}=\frac{3}{4}$$")], "7/16"),
], check=[n6, F(n6 * n6 - (n6 - 4) ** 2, n6 * n6)]))

# ============================================================ mock-only: batch b002
MA = "mock-b002"
k = solve(lambda k: F(5 * k - 4, 8 * k - 4) == F(1, 2), range(1, 100))
wa = solve(lambda m: F(3 * k + m, 8 * k - 4 + m) == F(3, 5))
add(MA, spec("mock", 4, "2.2", "Flower seeds", r"A packet holds sunflower seeds and marigold seeds in the ratio \(5:3\). Mei takes out 4 sunflower seeds. A seed is then picked at random, and the probability that it is a sunflower seed is \(\frac{1}{2}\).", [
    part("a", r"How many seeds were in the packet at first?", 4, "2.2", num("16"),
         [r"Let there be \(5k\) sunflower and \(3k\) marigold seeds at first.",
          r"After Mei takes 4 out, \(\frac{5k-4}{8k-4}=\frac{1}{2}\)."],
         [("M", 1, r"$$\frac{5k-4}{8k-4}=\frac{1}{2}$$"), ("M", 1, r"$$10k-8=8k-4$$"), ("M", 1, r"$$k=2$$"),
          ("A", 1, r"At first there were \(8\times2=16\) seeds.")], "8"),
    part("b", r"Mei then adds some marigold seeds, so that the probability of picking a marigold seed becomes \(\frac{3}{5}\). How many marigold seeds does she add?", 2, "2.2", num("3"),
         [r"The packet now holds 6 sunflower and 6 marigold seeds.",
          r"Let her add \(m\). Solve \(\frac{6+m}{12+m}=\frac{3}{5}\)."],
         [("M", 1, r"$$30+5m=36+3m$$"), ("A", 1, r"$$m=3$$")], "2"),
], check=[8 * k, wa]))

xb = solve(lambda v: 4 * F(v, 100) + F(4, 10) == 1) / F(100)
add(MA, spec("mock", 4, "2.1", "A biased four-sided die", r"A biased four-sided die has faces numbered 1, 2, 3 and 4. When it is rolled, \(P(1)=P(2)=x\), \(P(3)=2x\) and \(P(4)=0.4\).", [
    part("a", r"Find \(x\).", 2, "2.1", num("0.15"),
         [r"The four probabilities add up to 1.",
          r"\(x+x+2x+0.4=1\)."],
         [("M", 1, r"$$4x=0.6$$"), ("A", 1, r"$$x=0.15$$")], "0.2"),
    part("b", r"Find the probability that the die shows an even number.", 1, "2.1", num("0.55"),
         [r"The even faces are 2 and 4.",
          r"Add \(P(2)\) and \(P(4)\)."],
         [("B", 1, r"$$0.15+0.4=0.55$$")], "0.5"),
    part("c", r"The die is rolled 200 times. Find the expected number of times it shows 3.", 2, "2.1", num("60"),
         [r"\(P(3)=2x\).",
          r"Multiply \(P(3)\) by the number of rolls."],
         [("M", 1, r"$$P(3)=0.3$$"), ("A", 1, r"$$0.3\times200=60$$")], "30"),
], check=[xb, xb + F(4, 10), 200 * 2 * xb]))

both = solve(lambda b: 42 - b + F(b, 2) == 40, range(0, 19))
add(MA, spec("mock", 4, "2.2", "Favourite fruits", r"In a group of 40 pupils, 24 like durian and 18 like rambutan. The number of pupils who like neither fruit is half the number who like both fruits.", [
    part("a", r"How many pupils like both fruits?", 3, "2.2", num("4"),
         [r"Let \(x\) pupils like both. Then \(24+18-x\) like at least one fruit.",
          r"Pupils who like at least one fruit plus those who like neither make 40."],
         [("M", 1, r"Neither: \(\frac{x}{2}\). At least one: \(42-x\)."), ("M", 1, r"$$42-x+\frac{x}{2}=40$$"), ("A", 1, r"$$x=4$$")], "2"),
    part("b", r"A pupil is chosen at random. Find the probability that the pupil likes exactly one of the two fruits. Give your answer as a fraction in its simplest form.", 2, "2.2", frac("17/20", r"\frac{17}{20}"),
         [r"Durian only is \(24-4\); rambutan only is \(18-4\).",
          r"Add them and divide by 40."],
         [("M", 1, r"$$20+14=34$$"), ("A", 1, r"$$\frac{34}{40}=\frac{17}{20}$$")], "3/4"),
    part("c", r"Find the probability that the pupil likes rambutan but not durian. Give your answer as a fraction in its simplest form.", 1, "2.2", frac("7/20", r"\frac{7}{20}"),
         [r"Rambutan but not durian is rambutan only.",
          r"\(18-4=14\) pupils."],
         [("B", 1, r"$$\frac{14}{40}=\frac{7}{20}$$")], "9/20"),
], check=[both, F(24 + 18 - 2 * both, 40), F(18 - both, 40)]))

nd = solve(lambda n: F(21 * 100 + 40 * n, 100 * (60 + n)) == F(38, 100))
add(MA, spec("mock", 4, "2.1", "Throwing a drawing pin", r"Two groups throw the same drawing pin and record whether it lands point up. Group A throws it 60 times, and it lands point up 21 times. Group B throws it \(n\) times, and its relative frequency of landing point up is 0.4.", [
    part("a", r"Over both groups together, the relative frequency of landing point up is 0.38. Find \(n\).", 3, "2.1", num("90"),
         [r"Group B gets \(0.4n\) point-up results, so there are \(21+0.4n\) out of \(60+n\) throws.",
          r"Solve \(\frac{21+0.4n}{60+n}=0.38\)."],
         [("M", 1, r"$$21+0.4n=0.38(60+n)$$"), ("M", 1, r"$$0.02n=1.8$$"), ("A", 1, r"$$n=90$$")], "60"),
    part("b", r"How many times did the pin land point up for Group B?", 1, "2.1", num("36"),
         [r"Use \(n\) from part (a).",
          r"Multiply \(n\) by 0.4."],
         [("B", 1, r"$$0.4\times90=36$$")], "24"),
    part("c", r"Using all the results, estimate the number of times the pin would land point up in 500 throws.", 2, "2.1", num("190"),
         [r"The best estimate of the probability uses all 150 throws.",
          r"That relative frequency is 0.38."],
         [("M", 1, r"$$\frac{21+36}{150}=0.38$$"), ("A", 1, r"$$0.38\times500=190$$")], "200"),
], check=[nd, F(4, 10) * nd, F(38, 100) * 500]))

cards = list(range(1, 21))
lost = solve(lambda c: F(sum(v % 2 == 0 for v in cards if v != c), 19) == F(9, 19)
             and F(sum(v % 3 == 0 for v in cards if v != c), 19) == F(5, 19)
             and F(sum(v > 15 for v in cards if v != c), 19) == F(4, 19), cards)
rest = [v for v in cards if v != lost]
add(MA, spec("mock", 4, "2.2", "A lost card", r"Twenty cards are numbered 1 to 20. One card is lost, and a card is then picked at random from the 19 that are left. The probability that it is even is \(\frac{9}{19}\), the probability that it is a multiple of 3 is \(\frac{5}{19}\) and the probability that it is greater than 15 is \(\frac{4}{19}\).", [
    part("a", r"Find the number on the lost card.", 3, "2.2", num("18"),
         [r"Of the 20 cards, 10 are even, 6 are multiples of 3 and 5 are greater than 15.",
          r"Each count has dropped by one, so the lost card is in all three groups."],
         [("M", 1, r"The lost card is even and a multiple of 3, so it is a multiple of 6: 6, 12 or 18."),
          ("M", 1, r"It is also greater than 15."), ("A", 1, r"$$18$$")], "12"),
    part("b", r"Find the probability that the card picked is a prime number. Give your answer as a fraction.", 1, "2.2", frac("8/19", r"\frac{8}{19}"),
         [r"List the primes up to 20.",
          r"The lost card is not prime."],
         [("B", 1, r"2, 3, 5, 7, 11, 13, 17 and 19 are all left: \(\frac{8}{19}\).")], "2/5"),
    part("c", r"Find the probability that the card picked is a multiple of 4. Give your answer as a fraction.", 1, "2.2", frac("5/19", r"\frac{5}{19}"),
         [r"List the multiples of 4 up to 20.",
          r"Check whether the lost card is one of them."],
         [("B", 1, r"4, 8, 12, 16 and 20 are all left: \(\frac{5}{19}\).")], "1/4"),
], check=[lost, F(sum(map(is_prime, rest)), 19), F(sum(v % 4 == 0 for v in rest), 19)]))

xf = solve(lambda v: v + v + 30 + 2 * v + 70 == 360)
angles = [xf, xf + 30, 2 * xf, 70]
add(MA, spec("mock", 4, "2.1", "Four sectors with algebra", r"A spinner has four sectors with angles \(x^\circ\), \((x+30)^\circ\), \(2x^\circ\) and \(70^\circ\).", [
    part("a", r"Find \(x\).", 2, "2.1", num("65"),
         [r"The angles at the centre add up to \(360^\circ\).",
          r"\(x+(x+30)+2x+70=360\)."],
         [("M", 1, r"$$4x+100=360$$"), ("A", 1, r"$$x=65$$")], "58"),
    part("b", r"Find the probability that the spinner lands on a sector whose angle is less than \(90^\circ\). Give your answer as a fraction in its simplest form.", 2, "2.1", frac("3/8", r"\frac{3}{8}"),
         [r"The angles are \(65^\circ\), \(95^\circ\), \(130^\circ\) and \(70^\circ\).",
          r"Add the angles less than \(90^\circ\) and divide by \(360^\circ\)."],
         [("M", 1, r"$$65+70=135$$"), ("A", 1, r"$$\frac{135}{360}=\frac{3}{8}$$")], "1/2"),
    part("c", r"The spinner is spun 72 times. Find the expected number of times it lands on the largest sector.", 1, "2.1", num("26"),
         [r"The largest sector is \(130^\circ\).",
          r"Multiply \(\frac{130}{360}\) by 72."],
         [("B", 1, r"$$\frac{130}{360}\times72=26$$")], "18"),
], check=[xf, F(sum(a for a in angles if a < 90), 360), F(max(angles), 360) * 72]))

ne = solve(lambda n: n * (n - 1) // 2 == 105, range(2, 100))
boys = ne - 6
add(MA, spec("mock", 5, "2.2", "Choosing a pair", r"Two pupils from a class of \(n\) pupils are chosen at random to represent the class. Every pair of pupils is equally likely, and there are 105 possible pairs.", [
    part("a", r"Find \(n\).", 3, "2.2", num("15"),
         [r"Each of the \(n\) pupils can pair with \(n-1\) others, but this counts every pair twice.",
          r"Solve \(\frac{n(n-1)}{2}=105\) by factorising."],
         [("M", 1, r"$$n^2-n-210=0$$"), ("M", 1, r"$$(n-15)(n+14)=0$$"), ("A", 1, r"\(n\) is positive, so \(n=15\).")], "14"),
    part("b", r"The class has 6 girls. How many of the possible pairs are two boys?", 2, "2.2", num("36"),
         [r"There are 9 boys.",
          r"Count the pairs of boys in the same way as in part (a)."],
         [("M", 1, r"$$\frac{9\times8}{2}$$"), ("A", 1, r"$$36$$")], "72"),
    part("c", r"Find the probability that the pair is one boy and one girl. Give your answer as a fraction in its simplest form.", 2, "2.2", frac("18/35", r"\frac{18}{35}"),
         [r"Each of the 9 boys can be paired with each of the 6 girls.",
          r"Divide by the 105 pairs."],
         [("M", 1, r"$$9\times6=54$$"), ("A", 1, r"$$\frac{54}{105}=\frac{18}{35}$$")], "2/5"),
    part("d", r"Find the probability that the pair includes at least one girl. Give your answer as a fraction in its simplest form.", 1, "2.2", frac("23/35", r"\frac{23}{35}"),
         [r"Use the pairs that are two boys.",
          r"\(P(\text{at least one girl})=1-P(\text{two boys})\)."],
         [("B", 1, r"$$1-\frac{36}{105}=\frac{69}{105}=\frac{23}{35}$$")], "12/35"),
], check=[ne, boys * (boys - 1) // 2, F(boys * 6, 105), 1 - F(boys * (boys - 1) // 2, 105)]))


def pairs(n):
    return n * (n - 1) // 2


n2 = solve(lambda n: F(pairs(4), pairs(n)) == F(2, 15), range(4, 100))
add(MA, spec("mock", 5, "2.2", "Two balls taken together", r"A bag holds \(n\) balls: 4 are red and the rest are blue. Two balls are taken out together at random, so every pair of balls is equally likely. The probability that both balls are red is \(\frac{2}{15}\).", [
    part("a", r"Find \(n\).", 4, "2.2", num("10"),
         [r"From \(n\) balls there are \(\frac{n(n-1)}{2}\) pairs. Count the pairs of red balls the same way.",
          r"There are 6 red pairs, so \(\frac{6}{n(n-1)\div2}=\frac{2}{15}\). Form a quadratic and factorise."],
         [("M", 1, r"Red pairs: \(\frac{4\times3}{2}=6\)."), ("M", 1, r"$$\frac{12}{n(n-1)}=\frac{2}{15}\quad\Rightarrow\quad n(n-1)=90$$"),
          ("M", 1, r"$$(n-10)(n+9)=0$$"), ("A", 1, r"$$n=10$$")], "9"),
    part("b", r"Find the probability that both balls are blue. Give your answer as a fraction in its simplest form.", 2, "2.2", frac("1/3", r"\frac{1}{3}"),
         [r"There are 6 blue balls and 45 pairs in all.",
          r"Count the pairs of blue balls."],
         [("M", 1, r"Blue pairs: \(\frac{6\times5}{2}=15\)."), ("A", 1, r"$$\frac{15}{45}=\frac{1}{3}$$")], "9/25"),
    part("c", r"Find the probability that the two balls are different colours. Give your answer as a fraction in its simplest form.", 1, "2.2", frac("8/15", r"\frac{8}{15}"),
         [r"Every pair is two red, two blue or one of each.",
          r"Subtract the answers for two red and two blue from 1."],
         [("B", 1, r"$$1-\frac{6}{45}-\frac{15}{45}=\frac{24}{45}=\frac{8}{15}$$")], "7/15"),
    part("d", r"One more red ball is put into the bag. Find the new probability that two balls taken out together are both red. Give your answer as a fraction in its simplest form.", 2, "2.2", frac("2/11", r"\frac{2}{11}"),
         [r"The bag now holds 11 balls, 5 of them red.",
          r"Count the red pairs and all the pairs again."],
         [("M", 1, r"Red pairs: \(\frac{5\times4}{2}=10\). All pairs: \(\frac{11\times10}{2}=55\)."), ("A", 1, r"$$\frac{10}{55}=\frac{2}{11}$$")], "5/33"),
], check=[n2, F(pairs(n2 - 4), pairs(n2)), 1 - F(pairs(4) + pairs(n2 - 4), pairs(n2)), F(pairs(5), pairs(n2 + 1))]))

k3 = solve(lambda k: 7 * k - 10 == 5 * k + 6, range(1, 100))
r3, y3 = 7 * k3 - 10, 5 * k3 + 6
yr = solve(lambda y: F(r3, r3 + y3 - y) == F(2, 3))
z3 = solve(lambda z: F(r3 + z, r3 + y3 - yr + 2 * z) == F(3, 5))
add(MA, spec("mock", 5, "2.2", "Beads in a jar", r"A jar holds red beads and yellow beads in the ratio \(7:5\). Kim takes out 10 red beads and puts in 6 yellow beads. A bead is then taken at random, and red and yellow are equally likely.", [
    part("a", r"How many beads were in the jar at first?", 3, "2.2", num("96"),
         [r"Let there be \(7k\) red and \(5k\) yellow beads at first.",
          r"Equally likely means the numbers of red and yellow beads are now equal."],
         [("M", 1, r"$$7k-10=5k+6$$"), ("M", 1, r"$$k=8$$"), ("A", 1, r"At first there were \(12\times8=96\) beads.")], "48"),
    part("b", r"Kim then removes some yellow beads, so that the probability of taking a red bead becomes \(\frac{2}{3}\). How many yellow beads does she remove?", 2, "2.2", num("23"),
         [r"After the first change there are 46 red and 46 yellow beads.",
          r"Red must be \(\frac{2}{3}\) of the jar, so yellow is half the number of red."],
         [("M", 1, r"$$\frac{46}{92-y}=\frac{2}{3}$$"), ("A", 1, r"$$y=23$$")], "15"),
    part("c", r"Finally she adds the same number of red beads and yellow beads, so that the probability of taking a red bead becomes \(\frac{3}{5}\). How many beads of each colour does she add?", 3, "2.2", num("23"),
         [r"The jar now holds 46 red and 23 yellow beads. Let her add \(z\) of each.",
          r"Solve \(\frac{46+z}{69+2z}=\frac{3}{5}\)."],
         [("M", 1, r"$$\frac{46+z}{69+2z}=\frac{3}{5}$$"), ("M", 1, r"$$230+5z=207+6z$$"), ("A", 1, r"$$z=23$$")], "10"),
    part("d", r"How many beads are in the jar at the end?", 1, "2.2", num("115"),
         [r"Add \(2z\) beads to the 69 in the jar after part (b).",
          r"Use \(z\) from part (c)."],
         [("B", 1, r"$$69+2\times23=115$$")], "92"),
], check=[12 * k3, yr, z3, r3 + y3 - yr + 2 * z3]))

sw, bd, nei = 30, 24, 15
b4 = sw + bd - (60 - nei)
xs = solve(lambda v: F(sw - b4 + v, 60 + v) == F(1, 2))
add(MA, spec("mock", 5, "2.2", "Swimming and badminton", r"In a group of 60 students, each student swims, plays badminton, does both or does neither. For a student chosen at random, the probability that the student swims is \(\frac{1}{2}\), the probability that the student plays badminton is \(\frac{2}{5}\) and the probability that the student does neither is \(\frac{1}{4}\).", [
    part("a", r"How many students do both activities?", 2, "2.2", num("9"),
         [r"Change each probability into a number of students.",
          r"30 swim, 24 play badminton and 45 do at least one activity."],
         [("M", 1, r"$$30+24-45$$"), ("A", 1, r"$$9$$")], "6"),
    part("b", r"Find the probability that a student chosen at random does exactly one of the two activities. Give your answer as a fraction in its simplest form.", 2, "2.2", frac("3/5", r"\frac{3}{5}"),
         [r"Swim only is \(30-9\) and badminton only is \(24-9\).",
          r"Add them and divide by 60."],
         [("M", 1, r"$$21+15=36$$"), ("A", 1, r"$$\frac{36}{60}=\frac{3}{5}$$")], "9/10"),
    part("c", r"Some new students, who swim but do not play badminton, join the group. Now the probability that a student chosen at random swims but does not play badminton is \(\frac{1}{2}\). How many new students join?", 2, "2.2", num("18"),
         [r"Let \(x\) students join. Swim only becomes \(21+x\) out of \(60+x\).",
          r"Solve \(\frac{21+x}{60+x}=\frac{1}{2}\)."],
         [("M", 1, r"$$42+2x=60+x$$"), ("A", 1, r"$$x=18$$")], "9"),
    part("d", r"Find the probability that a student chosen at random from the larger group does both activities. Give your answer as a fraction in its simplest form.", 1, "2.2", frac("3/26", r"\frac{3}{26}"),
         [r"The number doing both has not changed.",
          r"The group now has \(60+18\) students."],
         [("B", 1, r"$$\frac{9}{78}=\frac{3}{26}$$")], "3/20"),
], check=[b4, F(sw + bd - 2 * b4, 60), xs, F(b4, 60 + xs)]))

# ============================================================ mock-only: batch b003
MB = "mock-b003"
add(MB, spec("mock", 4, "2.2", "Raffle tickets", r"Raffle tickets are numbered 1 to 300. One ticket is drawn at random. Give each answer as a fraction in its simplest form.", [
    part("a", r"Find the probability that the number on the ticket ends in 7.", 1, "2.2", frac("1/10", r"\frac{1}{10}"),
         [r"One number in every ten ends in 7.",
          r"7, 17, 27, … , 297."],
         [("B", 1, r"30 tickets: \(\frac{30}{300}=\frac{1}{10}\).")], "1/30"),
    part("b", r"Find the probability that the number contains the digit 7 at least once.", 3, "2.2", frac("19/100", r"\frac{19}{100}"),
         [r"Count the numbers with 7 as the units digit and those with 7 as the tens digit.",
          r"Numbers such as 77 are in both lists, so count them only once."],
         [("M", 1, r"Units digit 7: 30 numbers. Tens digit 7: 70–79, 170–179 and 270–279, so 30 numbers."),
          ("M", 1, r"77, 177 and 277 are counted twice: \(30+30-3=57\)."), ("A", 1, r"$$\frac{57}{300}=\frac{19}{100}$$")], "1/5"),
    part("c", r"Find the probability that the number is a multiple of 25.", 1, "2.2", frac("1/25", r"\frac{1}{25}"),
         [r"25, 50, 75, … , 300.",
          r"Divide 300 by 25 to count them."],
         [("B", 1, r"12 tickets: \(\frac{12}{300}=\frac{1}{25}\).")], "1/12"),
], check=[F(sum(v % 10 == 7 for v in range(1, 301)), 300), F(sum("7" in str(v) for v in range(1, 301)), 300),
          F(sum(v % 25 == 0 for v in range(1, 301)), 300)]))

dice = list(itertools.product(range(1, 7), repeat=2))
add(MB, spec("mock", 4, "2.2", "The larger number", r"Two fair six-sided dice are rolled. The score is the larger of the two numbers shown. If both dice show the same number, the score is that number. Give each answer as a fraction in its simplest form.", [
    part("a", r"Find the probability that the score is 6.", 2, "2.2", frac("11/36", r"\frac{11}{36}"),
         [r"The score is 6 when at least one die shows 6.",
          r"In a 6 by 6 table of outcomes, count the row and the column for 6, counting (6, 6) only once."],
         [("M", 1, r"$$6+6-1=11$$"), ("A", 1, r"$$\frac{11}{36}$$")], "1/6"),
    part("b", r"Find the probability that the score is 3 or less.", 2, "2.2", frac("1/4", r"\frac{1}{4}"),
         [r"The score is 3 or less when both dice show 3 or less.",
          r"Each die has 3 such numbers."],
         [("M", 1, r"$$3\times3=9$$"), ("A", 1, r"$$\frac{9}{36}=\frac{1}{4}$$")], "1/2"),
    part("c", r"Find the probability that the score is exactly 4.", 2, "2.2", frac("7/36", r"\frac{7}{36}"),
         [r"Score 4 or less: both dice show 4 or less.",
          r"Subtract the outcomes with score 3 or less."],
         [("M", 1, r"$$4\times4-3\times3=7$$"), ("A", 1, r"$$\frac{7}{36}$$")], "1/6"),
], check=[F(sum(max(p) == 6 for p in dice), 36), F(sum(max(p) <= 3 for p in dice), 36), F(sum(max(p) == 4 for p in dice), 36)]))

xk = solve(lambda v: F(12 - v, 30 - 3 * v) == F(1, 2), range(0, 10))
add(MB, spec("mock", 4, "2.2", "Eating sweets", r"A jar holds 30 sweets, each orange or lime. A sweet taken at random is orange with probability \(\frac{2}{5}\).", [
    part("a", r"How many lime sweets are in the jar?", 1, "2.2", num("18"),
         [r"Find the number of orange sweets first.",
          r"\(\frac{2}{5}\times30=12\) are orange."],
         [("B", 1, r"$$30-12=18$$")], "12"),
    part("b", r"Tom eats some orange sweets and twice as many lime sweets. Now a sweet taken at random is equally likely to be orange or lime. How many orange sweets did Tom eat?", 3, "2.2", num("6"),
         [r"Let Tom eat \(x\) orange and \(2x\) lime sweets.",
          r"Equally likely means the numbers left are equal: \(12-x=18-2x\)."],
         [("M", 1, r"Orange left: \(12-x\). Lime left: \(18-2x\)."), ("M", 1, r"$$12-x=18-2x$$"), ("A", 1, r"$$x=6$$")], "3"),
    part("c", r"Tom then puts 4 lime sweets into the jar. Find the probability that a sweet now taken at random is lime. Give your answer as a fraction in its simplest form.", 1, "2.2", frac("5/8", r"\frac{5}{8}"),
         [r"After part (b) there are 6 orange and 6 lime sweets.",
          r"Add 4 to the lime sweets and to the total."],
         [("B", 1, r"$$\frac{10}{16}=\frac{5}{8}$$")], "1/2"),
], check=[18, xk, F(18 - 2 * xk + 4, 30 - 3 * xk + 4)]))

rp = solve(lambda r: 4 + r == 3 + 5 - r, range(0, 6))
add(MB, spec("mock", 4, "2.1", "Repainting a spinner", r"A fair spinner has 12 equal sectors, each coloured red, blue or yellow. The probability of red is \(\frac{1}{3}\) and the probability of blue is \(\frac{1}{4}\).", [
    part("a", r"How many sectors are yellow?", 1, "2.1", num("5"),
         [r"Find the number of red and blue sectors first.",
          r"\(\frac{1}{3}\) of 12 is red and \(\frac{1}{4}\) of 12 is blue."],
         [("B", 1, r"$$12-4-3=5$$")], "7"),
    part("b", r"Some yellow sectors are repainted red, so that the probability of red equals the probability of blue plus the probability of yellow. How many yellow sectors are repainted?", 2, "2.1", num("2"),
         [r"Let \(r\) yellow sectors be repainted. Red becomes \(4+r\) and yellow \(5-r\).",
          r"Solve \(4+r=3+(5-r)\)."],
         [("M", 1, r"$$4+r=8-r$$"), ("A", 1, r"$$r=2$$")], "1"),
    part("c", r"The new spinner is spun 96 times. Find the expected number of times it lands on yellow.", 2, "2.1", num("24"),
         [r"After part (b) there are 3 yellow sectors.",
          r"Multiply \(P(\text{yellow})\) by 96."],
         [("M", 1, r"$$P(\text{yellow})=\frac{3}{12}=\frac{1}{4}$$"), ("A", 1, r"$$\frac{1}{4}\times96=24$$")], "40"),
], check=[5, rp, F(5 - rp, 12) * 96]))

kn = solve(lambda k: F(3 * k - 2, 5 * k + 2) == F(1, 2), range(1, 100))
gn = solve(lambda g: F(3 * kn - 2 + g, 5 * kn + 2 + g) == F(3, 5))
add(MB, spec("mock", 4, "2.2", "Members of a chess club", r"In a chess club, the probability that a member chosen at random is a girl is \(\frac{3}{5}\). Then 4 boys join the club and 2 girls leave it, and the probability that a member chosen at random is a girl becomes \(\frac{1}{2}\).", [
    part("a", r"How many members did the club have at first?", 4, "2.2", num("30"),
         [r"Let there be \(3k\) girls and \(2k\) boys at first.",
          r"After the change there are \(3k-2\) girls out of \(5k+2\) members."],
         [("M", 1, r"$$\frac{3k-2}{5k+2}=\frac{1}{2}$$"), ("M", 1, r"$$6k-4=5k+2$$"), ("M", 1, r"$$k=6$$"),
          ("A", 1, r"At first there were \(5\times6=30\) members.")], "20"),
    part("b", r"How many more girls must then join so that the probability that a member chosen at random is a girl is \(\frac{3}{5}\) again?", 2, "2.2", num("8"),
         [r"After the change there are 16 girls and 16 boys.",
          r"Let \(g\) girls join. Solve \(\frac{16+g}{32+g}=\frac{3}{5}\)."],
         [("M", 1, r"$$80+5g=96+3g$$"), ("A", 1, r"$$g=8$$")], "4"),
], check=[5 * kn, gn]))

hx = solve(lambda h: F(h, 15 + h) == F(1, 4))
hy = solve(lambda y: F(8, 15 + hx + 2 + y) == F(1, 5))
add(MB, spec("mock", 4, "2.2", "Books on a shelf", r"A shelf holds 6 maths books, 9 science books and some history books. A book is taken at random. The probability that it is a history book is \(\frac{1}{4}\).", [
    part("a", r"How many history books are on the shelf?", 2, "2.2", num("5"),
         [r"Let there be \(h\) history books, so there are \(15+h\) books.",
          r"Solve \(\frac{h}{15+h}=\frac{1}{4}\)."],
         [("M", 1, r"$$4h=15+h$$"), ("A", 1, r"$$h=5$$")], "4"),
    part("b", r"2 more maths books and some more history books are put on the shelf. Now the probability of taking a maths book is \(\frac{1}{5}\). How many history books are added?", 2, "2.2", num("18"),
         [r"There are now 8 maths books, which must be \(\frac{1}{5}\) of the shelf.",
          r"So the shelf holds 40 books."],
         [("M", 1, r"$$8\div\frac{1}{5}=40$$"), ("A", 1, r"$$40-22=18$$")], "20"),
    part("c", r"Find the probability that a book taken at random is now a history book. Give your answer as a fraction in its simplest form.", 1, "2.2", frac("23/40", r"\frac{23}{40}"),
         [r"There were 5 history books and 18 more were added.",
          r"Divide by the 40 books."],
         [("B", 1, r"$$\frac{23}{40}$$")], "1/4"),
], check=[hx, hy, F(hx + hy, 40)]))

n5 = solve(lambda n: n >= 6 and F(sum(a + b == 7 for a in range(1, n + 1) for b in range(1, n + 1) if a != b), n * (n - 1)) == F(1, 5), range(2, 60))
op = [(a, b) for a in range(1, n5 + 1) for b in range(1, n5 + 1) if a != b]
add(MB, spec("mock", 5, "2.2", "Two numbered balls in order", r"A bag holds \(n\) balls numbered 1 to \(n\), where \(n\) is at least 6. Two balls are taken out one after the other, without putting the first back, and the two numbers are written down in order. Every ordered pair of different numbers is equally likely. The probability that the two numbers add up to 7 is \(\frac{1}{5}\).", [
    part("a", r"Find \(n\).", 4, "2.2", num("6"),
         [r"The first ball can be any of \(n\) and the second any of the other \(n-1\). List the ordered pairs that add up to 7.",
          r"(1, 6), (2, 5), (3, 4) and their reverses give 6 pairs, so \(\frac{6}{n(n-1)}=\frac{1}{5}\)."],
         [("M", 1, r"There are \(n(n-1)\) ordered pairs, and 6 of them add up to 7."), ("M", 1, r"$$n(n-1)=30$$"),
          ("M", 1, r"$$(n-6)(n+5)=0$$"), ("A", 1, r"$$n=6$$")], "5"),
    part("b", r"Find the probability that the two numbers differ by 1. Give your answer as a fraction in its simplest form.", 2, "2.2", frac("1/3", r"\frac{1}{3}"),
         [r"The pairs are (1, 2), (2, 3), … , (5, 6) and their reverses.",
          r"There are 30 ordered pairs."],
         [("M", 1, r"$$5\times2=10$$"), ("A", 1, r"$$\frac{10}{30}=\frac{1}{3}$$")], "1/6"),
    part("c", r"Find the probability that the product of the two numbers is even. Give your answer as a fraction in its simplest form.", 2, "2.2", frac("4/5", r"\frac{4}{5}"),
         [r"The product is odd only when both numbers are odd.",
          r"There are 3 odd numbers, so count the ordered pairs of two different odd numbers."],
         [("M", 1, r"Both odd: \(3\times2=6\) pairs."), ("A", 1, r"$$1-\frac{6}{30}=\frac{4}{5}$$")], "3/4"),
    part("d", r"Find the probability that the second number is at least 3 more than the first. Give your answer as a fraction in its simplest form.", 1, "2.2", frac("1/5", r"\frac{1}{5}"),
         [r"List the pairs starting with 1, then with 2, then with 3.",
          r"(1, 4), (1, 5), (1, 6), (2, 5), (2, 6), (3, 6)."],
         [("B", 1, r"$$\frac{6}{30}=\frac{1}{5}$$")], "2/5"),
], check=[n5, F(sum(abs(a - b) == 1 for a, b in op), len(op)), F(sum(a * b % 2 == 0 for a, b in op), len(op)),
          F(sum(b - a >= 3 for a, b in op), len(op))]))


def spin_die(xv):
    return [(s, d) for s in (1, 2, 3, xv) for d in range(1, 7)]


x6 = solve(lambda v: F(sum(s + d >= 10 for s, d in spin_die(v)), 24) == F(1, 8), range(4, 10))
sd = spin_die(x6)
add(MB, spec("mock", 5, "2.2", "A spinner and a die", r"A fair spinner has four equal sectors numbered 1, 2, 3 and \(x\), where \(x\) is a whole number greater than 3 and less than 10. The spinner is spun and a fair six-sided die is rolled, and the two numbers are added. The probability that the sum is 10 or more is \(\frac{1}{8}\).", [
    part("a", r"Find \(x\).", 3, "2.2", num("6"),
         [r"There are \(4\times6=24\) equally likely outcomes. With 1, 2 or 3 on the spinner the sum is at most 9.",
          r"So 3 of the 24 outcomes have spinner \(x\) and die at least \(10-x\)."],
         [("M", 1, r"\(\frac{1}{8}\) of 24 is 3 outcomes, all with spinner \(x\)."), ("M", 1, r"The die must show \(10-x\), \(\dots\), 6: that is \(x-3\) numbers, so \(x-3=3\)."),
          ("A", 1, r"$$x=6$$")], "7"),
    part("b", r"Find the probability that the sum is 8. Give your answer as a fraction in its simplest form.", 2, "2.2", frac("1/8", r"\frac{1}{8}"),
         [r"For each number on the spinner, find the number the die must show.",
          r"Spinner 1 would need a 7 on the die, which is impossible."],
         [("M", 1, r"(2, 6), (3, 5) and (6, 2): 3 outcomes."), ("A", 1, r"$$\frac{3}{24}=\frac{1}{8}$$")], "1/6"),
    part("c", r"Find the probability that the sum is a prime number. Give your answer as a fraction in its simplest form.", 3, "2.2", frac("11/24", r"\frac{11}{24}"),
         [r"Go through the spinner numbers 1, 2, 3 and 6 in turn.",
          r"The possible prime sums are 2, 3, 5, 7 and 11."],
         [("M", 1, r"Spinner 1: sums 2, 3, 5, 7 (4). Spinner 2: sums 3, 5, 7 (3)."),
          ("M", 1, r"Spinner 3: sums 5, 7 (2). Spinner 6: sums 7, 11 (2)."), ("A", 1, r"$$\frac{4+3+2+2}{24}=\frac{11}{24}$$")], "5/12"),
    part("d", r"The game is played 96 times. Find the expected number of times the sum is prime.", 1, "2.2", num("44"),
         [r"Use your answer to part (c).",
          r"Multiply it by 96."],
         [("B", 1, r"$$\frac{11}{24}\times96=44$$")], "40"),
], check=[x6, F(sum(s + d == 8 for s, d in sd), 24), F(sum(is_prime(s + d) for s, d in sd), 24),
          F(sum(is_prime(s + d) for s, d in sd), 24) * 96]))

na = solve(lambda n: F(32 * 100 + 50 * n, 100 * (50 + n)) == F(55, 100))
ma = solve(lambda m: F(32 + na // 2 + m, 50 + na + m) == F(58, 100))
add(MB, spec("mock", 5, "2.1", "Tossing a coin", r"Amir, Bala and Chen take turns to toss the same coin, which may be biased. Amir tosses it 50 times and gets 32 heads.", [
    part("a", r"Find the relative frequency of heads in Amir's tosses. Give your answer as a decimal.", 1, "2.1", num("0.64"),
         [r"Relative frequency = number of heads \(\div\) number of tosses.",
          r"Amir has 32 heads out of 50 tosses."],
         [("B", 1, r"$$\frac{32}{50}=0.64$$")], "0.32"),
    part("b", r"Bala tosses the coin \(n\) times, and his relative frequency of heads is 0.5. Over Amir's and Bala's tosses together, the relative frequency of heads is 0.55. Find \(n\).", 3, "2.1", num("90"),
         [r"Bala gets \(0.5n\) heads, so together they have \(32+0.5n\) heads in \(50+n\) tosses.",
          r"Solve \(\frac{32+0.5n}{50+n}=0.55\)."],
         [("M", 1, r"$$32+0.5n=0.55(50+n)$$"), ("M", 1, r"$$0.05n=4.5$$"), ("A", 1, r"$$n=90$$")], "50"),
    part("c", r"Using Amir's and Bala's tosses together, estimate the number of heads in 700 tosses.", 2, "2.1", num("385"),
         [r"Use the combined relative frequency as the estimate of \(P(\text{heads})\).",
          r"Multiply it by 700."],
         [("M", 1, r"$$P(\text{heads})\approx0.55$$"), ("A", 1, r"$$0.55\times700=385$$")], "350"),
    part("d", r"Chen then tosses the coin \(m\) times and gets heads every time. Over all three people's tosses, the relative frequency of heads becomes 0.58. Find \(m\).", 2, "2.1", num("10"),
         [r"Before Chen there were 77 heads in 140 tosses.",
          r"Solve \(\frac{77+m}{140+m}=0.58\)."],
         [("M", 1, r"$$77+m=81.2+0.58m$$"), ("A", 1, r"\(0.42m=4.2\), so \(m=10\).")], "5"),
], check=[F(32, 50), na, F(55, 100) * 700, ma]))

r8 = F(1, 4) * 360
b8 = r8 + 30
y8 = solve(lambda y: r8 + b8 + 2 * y + y == 360)
add(MB, spec("mock", 5, "2.1", "Four coloured sectors", r"A spinner has red, blue, green and yellow sectors. The probability of red is \(\frac{1}{4}\). The angle of the blue sector is \(30^\circ\) more than the angle of the red sector, and the probability of green is twice the probability of yellow.", [
    part("a", r"Find the angle of the blue sector, in degrees.", 1, "2.1", num("120"),
         [r"Red takes \(\frac{1}{4}\) of \(360^\circ\).",
          r"Add \(30^\circ\) to the red angle."],
         [("B", 1, r"Red is \(90^\circ\), so blue is \(90^\circ+30^\circ=120^\circ\).")], "90"),
    part("b", r"Find the angle of the yellow sector, in degrees.", 2, "2.1", num("50"),
         [r"Green and yellow share what is left of \(360^\circ\).",
          r"Green is twice yellow, so the remaining angle is 3 equal parts."],
         [("M", 1, r"$$360-90-120=150$$"), ("A", 1, r"$$150\div3=50$$")], "75"),
    part("c", r"The spinner is spun 144 times. Find the expected number of times it lands on green.", 2, "2.1", num("40"),
         [r"Green is twice yellow.",
          r"Multiply \(\frac{\text{green angle}}{360}\) by 144."],
         [("M", 1, r"Green is \(100^\circ\)."), ("A", 1, r"$$\frac{100}{360}\times144=40$$")], "20"),
    part("d", r"The yellow sector is made larger by taking part of the blue sector, so that the probability of yellow becomes equal to the probability of red. Find the new probability of blue. Give your answer as a fraction in its simplest form.", 2, "2.1", frac("2/9", r"\frac{2}{9}"),
         [r"Yellow must become \(90^\circ\), the same as red.",
          r"The extra angle comes from the blue sector."],
         [("M", 1, r"Blue loses \(90-50=40^\circ\), leaving \(80^\circ\)."), ("A", 1, r"$$\frac{80}{360}=\frac{2}{9}$$")], "1/3"),
], check=[b8, y8, F(2 * y8, 360) * 144, F(b8 - (r8 - y8), 360)]))

# ============================================================ mock-only: batch b004
MC = "mock-b004"
xp = solve(lambda v: F(v * v, 576) == F(1, 4), range(1, 24))
side = solve(lambda s: F(s * s, 576) == F(9, 16), range(1, 24))
add(MC, spec("mock", 4, "2.2", "Shading a square board", r"A square board has sides of 24 cm. A square of side \(x\) cm at the centre of the board is shaded. A dart that hits the board is equally likely to land at any point on it.", [
    part("a", r"The probability that the dart lands in the shaded square is \(\frac{1}{4}\). Find \(x\).", 2, "2.2", num("12", u="cm"),
         [r"The probability is the shaded area divided by the area of the board.",
          r"Solve \(\frac{x^2}{576}=\frac{1}{4}\)."],
         [("M", 1, r"$$x^2=144$$"), ("A", 1, r"$$x=12$$")], "6"),
    part("b", r"A border of width \(w\) cm around the shaded square is also shaded, so that the probability of landing in the shaded part becomes \(\frac{9}{16}\). Find \(w\).", 2, "2.2", num("3", u="cm"),
         [r"Find the side of the new shaded square first.",
          r"Its area is \(\frac{9}{16}\times576\), and its side is \(12+2w\)."],
         [("M", 1, r"Area \(=324\), so the side is 18 cm."), ("A", 1, r"$$12+2w=18,\quad w=3$$")], "6"),
    part("c", r"Find the probability that the dart lands in the border. Give your answer as a fraction in its simplest form.", 1, "2.2", frac("5/16", r"\frac{5}{16}"),
         [r"The border is the new shaded square without the first one.",
          r"Subtract the two probabilities."],
         [("B", 1, r"$$\frac{9}{16}-\frac{1}{4}=\frac{5}{16}$$")], "9/16"),
], check=[xp, F(side - xp, 2), F(side * side - xp * xp, 576)]))


def ab_spin(kv):
    return [(a, b) for a in range(1, 6) for b in [1] * kv + [2] * (4 - kv)]


kq = solve(lambda kv: F(sum((a + b) % 2 == 0 for a, b in ab_spin(kv)), 20) == F(9, 20), range(0, 5))
add(MC, spec("mock", 4, "2.2", "Spinners A and B", r"Spinner A has 5 equal sectors numbered 1, 2, 3, 4 and 5. Spinner B has 4 equal sectors: \(k\) of them show 1 and the rest show 2. Both spinners are spun, and the two numbers are added.", [
    part("a", r"The probability that the sum is even is \(\frac{9}{20}\). Find \(k\).", 3, "2.2", num("1"),
         [r"There are \(5\times4=20\) equally likely outcomes. The sum is even when both numbers are odd or both are even.",
          r"Spinner A has 3 odd and 2 even numbers. Spinner B has \(k\) odd and \(4-k\) even sectors."],
         [("M", 1, r"Even sums: \(3k+2(4-k)=k+8\) outcomes."), ("M", 1, r"$$\frac{k+8}{20}=\frac{9}{20}$$"), ("A", 1, r"$$k=1$$")], "2"),
    part("b", r"Find the probability that the sum is 6. Give your answer as a fraction in its simplest form.", 2, "2.2", frac("1/5", r"\frac{1}{5}"),
         [r"Spinner B shows 1 on one sector and 2 on three sectors.",
          r"A sum of 6 needs 5 with 1, or 4 with 2."],
         [("M", 1, r"5 and 1: 1 outcome. 4 and 2: 3 outcomes."), ("A", 1, r"$$\frac{4}{20}=\frac{1}{5}$$")], "1/20"),
], check=[kq, F(sum(a + b == 6 for a, b in ab_spin(kq)), 20)]))

pw = solve(lambda v: 100 * F(v, 100) + 40 * F(5, 100) == 17, range(0, 101)) / F(100)
pn = solve(lambda v: 100 * F(v, 100) + 2 == 17 - 6, range(0, 101)) / F(100)
add(MC, spec("mock", 4, "2.1", "A late school bus", r"Over 20 weeks, a school bus runs on 100 weekdays and 40 weekend days. On a weekend day, the probability that it is late is 0.05. On a weekday, the probability that it is late is \(p\). The expected number of late days over the 20 weeks is 17.", [
    part("a", r"Find \(p\).", 2, "2.1", num("0.15"),
         [r"Expected late weekdays plus expected late weekend days make 17.",
          r"\(100p+40\times0.05=17\)."],
         [("M", 1, r"$$100p+2=17$$"), ("A", 1, r"$$p=0.15$$")], "0.17"),
    part("b", r"Find the expected number of days on which the bus is not late over the 20 weeks.", 1, "2.1", num("123"),
         [r"The bus runs on 140 days in all.",
          r"Subtract the expected number of late days."],
         [("B", 1, r"$$140-17=123$$")], "83"),
    part("c", r"After a new timetable, the expected number of late days over 20 weeks falls by 6, and the weekend probability does not change. Find the new probability that the bus is late on a weekday.", 2, "2.1", num("0.09"),
         [r"The expected number of late days is now 11.",
          r"Solve \(100q+2=11\)."],
         [("M", 1, r"$$100q+2=11$$"), ("A", 1, r"$$q=0.09$$")], "0.11"),
], check=[pw, 140 - 17, pn]))

nc = solve(lambda n: F(n, n * n) == F(1, 6), range(1, 10))
codes = list(itertools.product(range(1, nc + 1), repeat=2))
add(MC, spec("mock", 4, "2.2", "Two-digit codes", r"A code is made of two digits, each chosen at random from the digits 1 to \(n\). The same digit may be used twice, and every code is equally likely.", [
    part("a", r"The probability that the two digits are the same is \(\frac{1}{6}\). Find \(n\).", 2, "2.2", num("6"),
         [r"There are \(n\times n\) possible codes. Count the codes with two equal digits.",
          r"There are \(n\) such codes, so \(\frac{n}{n^2}=\frac{1}{6}\)."],
         [("M", 1, r"$$\frac{n}{n^2}=\frac{1}{n}=\frac{1}{6}$$"), ("A", 1, r"$$n=6$$")], "5"),
    part("b", r"Find the probability that the digits add up to 7. Give your answer as a fraction in its simplest form.", 2, "2.2", frac("1/6", r"\frac{1}{6}"),
         [r"List the codes: 16, 25, and so on.",
          r"There are 36 codes."],
         [("M", 1, r"16, 25, 34, 43, 52, 61: 6 codes."), ("A", 1, r"$$\frac{6}{36}=\frac{1}{6}$$")], "1/7"),
    part("c", r"Find the probability that the first digit is greater than the second. Give your answer as a fraction in its simplest form.", 2, "2.2", frac("5/12", r"\frac{5}{12}"),
         [r"Leave out the 6 codes with equal digits.",
          r"Of the other codes, half have the first digit greater."],
         [("M", 1, r"$$\frac{36-6}{2}=15$$"), ("A", 1, r"$$\frac{15}{36}=\frac{5}{12}$$")], "1/2"),
], check=[nc, F(sum(a + b == 7 for a, b in codes), len(codes)), F(sum(a > b for a, b in codes), len(codes))]))

cubes = list(itertools.product(range(3), repeat=3))
painted = [sum(c in (0, 2) for c in cube) for cube in cubes]
add(MC, spec("mock", 4, "2.2", "A painted cube", r"A solid wooden cube is painted on all six faces and then cut into 27 identical small cubes. One small cube is picked at random. Give each answer as a fraction in its simplest form.", [
    part("a", r"Find the probability that the small cube has exactly two painted faces.", 2, "2.2", frac("4/9", r"\frac{4}{9}"),
         [r"Small cubes with two painted faces lie along an edge of the big cube, but not at a corner.",
          r"A cube has 12 edges."],
         [("M", 1, r"One such cube on each of the 12 edges: 12 cubes."), ("A", 1, r"$$\frac{12}{27}=\frac{4}{9}$$")], "8/27"),
    part("b", r"Find the probability that the small cube has exactly one painted face.", 2, "2.2", frac("2/9", r"\frac{2}{9}"),
         [r"These cubes are at the centre of a face of the big cube.",
          r"A cube has 6 faces."],
         [("M", 1, r"One on each of the 6 faces: 6 cubes."), ("A", 1, r"$$\frac{6}{27}=\frac{2}{9}$$")], "1/27"),
    part("c", r"Find the probability that the small cube has at least two painted faces.", 1, "2.2", frac("20/27", r"\frac{20}{27}"),
         [r"The 8 corner cubes have three painted faces.",
          r"Add the corner cubes to the cubes from part (a)."],
         [("B", 1, r"$$\frac{12+8}{27}=\frac{20}{27}$$")], "4/9"),
], check=[F(painted.count(2), 27), F(painted.count(1), 27), F(sum(p >= 2 for p in painted), 27)]))

g9 = 45 - F(4, 9) * 45
b9 = 45 - g9
cyc = F(3, 4) * b9 + F(3, 5) * g9
gj = solve(lambda g: F(cyc + g, 45 + g) == F(3, 4))
add(MC, spec("mock", 5, "2.2", "Cycling to school", r"A class has 45 pupils. The probability that a pupil chosen at random is a boy is \(\frac{4}{9}\). Three quarters of the boys and three fifths of the girls cycle to school.", [
    part("a", r"How many pupils in the class cycle to school?", 2, "2.2", num("30"),
         [r"Find the numbers of boys and girls first.",
          r"There are 20 boys and 25 girls."],
         [("M", 1, r"Boys: \(\frac{3}{4}\times20=15\). Girls: \(\frac{3}{5}\times25=15\)."), ("A", 1, r"$$15+15=30$$")], "27"),
    part("b", r"Find the probability that a pupil chosen at random is a girl who does not cycle to school. Give your answer as a fraction in its simplest form.", 1, "2.2", frac("2/9", r"\frac{2}{9}"),
         [r"\(25-15\) girls do not cycle.",
          r"Divide by the 45 pupils."],
         [("B", 1, r"$$\frac{10}{45}=\frac{2}{9}$$")], "2/5"),
    part("c", r"Some girls who cycle to school join the class. Now the probability that a pupil chosen at random cycles to school is \(\frac{3}{4}\). How many girls join?", 2, "2.2", num("15"),
         [r"Let \(g\) girls join. Then \(30+g\) of the \(45+g\) pupils cycle.",
          r"Solve \(\frac{30+g}{45+g}=\frac{3}{4}\)."],
         [("M", 1, r"$$120+4g=135+3g$$"), ("A", 1, r"$$g=15$$")], "10"),
    part("d", r"Find the probability that a pupil chosen at random from the larger class is a girl. Give your answer as a fraction in its simplest form.", 1, "2.2", frac("2/3", r"\frac{2}{3}"),
         [r"There are now \(25+15\) girls.",
          r"The class now has 60 pupils."],
         [("B", 1, r"$$\frac{40}{60}=\frac{2}{3}$$")], "5/9"),
    part("e", r"How many boys who do not cycle must then join so that a pupil chosen at random is equally likely to be a boy or a girl?", 1, "2.2", num("20"),
         [r"Equally likely means the same number of boys and girls.",
          r"There are 20 boys and 40 girls."],
         [("B", 1, r"$$40-20=20$$")], "15"),
], check=[cyc, F(g9 - F(3, 5) * g9, 45), gj, F(g9 + gj, 45 + gj), g9 + gj - b9]))

x10 = solve(lambda v: F(1 + v, 10 + v) == F(9 - v, 15 - v), range(0, 9))
pa = F(1 + x10, 10 + x10)
mv = solve(lambda m: F(1 + x10, 10 + x10 - m) == F(1, 2), range(0, 10))
add(MC, spec("mock", 5, "2.2", "Moving balls between bags", r"Bag A holds 1 red ball and 9 blue balls. Bag B holds 9 red balls and 6 blue balls.", [
    part("a", r"Find the probability of taking a red ball from bag B. Give your answer as a fraction in its simplest form.", 1, "2.2", frac("3/5", r"\frac{3}{5}"),
         [r"Bag B holds 15 balls.",
          r"9 of them are red."],
         [("B", 1, r"$$\frac{9}{15}=\frac{3}{5}$$")], "9/10"),
    part("b", r"\(x\) red balls are moved from bag B to bag A. Then the probability of taking a red ball is the same for both bags. Find \(x\).", 4, "2.2", num("5"),
         [r"Bag A then holds \(1+x\) red balls out of \(10+x\); bag B holds \(9-x\) out of \(15-x\).",
          r"Set the two probabilities equal and cross-multiply. The \(x^2\) terms cancel."],
         [("M", 1, r"$$\frac{1+x}{10+x}=\frac{9-x}{15-x}$$"), ("M", 1, r"$$15+14x-x^2=90-x-x^2$$"),
          ("M", 1, r"$$15x=75$$"), ("A", 1, r"$$x=5$$")], "4"),
    part("c", r"Find this probability. Give your answer as a fraction in its simplest form.", 1, "2.2", frac("2/5", r"\frac{2}{5}"),
         [r"Bag A now holds 6 red and 9 blue balls.",
          r"Divide the red balls by the total."],
         [("B", 1, r"$$\frac{6}{15}=\frac{2}{5}$$")], "1/2"),
    part("d", r"Next, some blue balls are moved from bag A to bag B, so that the probability of taking a red ball from bag A becomes \(\frac{1}{2}\). Find the probability of taking a red ball from bag B now. Give your answer as a fraction in its simplest form.", 3, "2.2", frac("4/13", r"\frac{4}{13}"),
         [r"Bag A needs as many blue balls as red balls.",
          r"Bag B held 4 red and 6 blue balls before these blue balls arrived."],
         [("M", 1, r"Bag A has 6 red balls, so 3 of its 9 blue balls move."), ("M", 1, r"Bag B now holds 4 red and 9 blue balls."),
          ("A", 1, r"$$\frac{4}{13}$$")], "2/5"),
], check=[F(9, 15), x10, pa, F(9 - x10, 15 - x10 + mv)]))

coins = list(itertools.product((0, 1), repeat=3))
hs = [(sum(c), s) for c in coins for s in range(4)]
add(MC, spec("mock", 5, "2.2", "Coins and a spinner", r"Three fair coins are tossed, and a fair spinner with four equal sectors numbered 0, 1, 2 and 3 is spun. \(H\) is the number of coins showing heads and \(S\) is the number on the spinner. Give each answer as a fraction in its simplest form.", [
    part("a", r"Find the probability that exactly two coins show heads.", 1, "2.2", frac("3/8", r"\frac{3}{8}"),
         [r"List the 8 equally likely results for the three coins.",
          r"HHT, HTH and THH."],
         [("B", 1, r"$$\frac{3}{8}$$")], "1/2"),
    part("b", r"Find the probability that \(H=S\).", 2, "2.2", frac("1/4", r"\frac{1}{4}"),
         [r"There are \(8\times4=32\) equally likely outcomes.",
          r"For each value of \(S\), count the coin results with that many heads: 1, 3, 3 and 1."],
         [("M", 1, r"$$1+3+3+1=8$$"), ("A", 1, r"$$\frac{8}{32}=\frac{1}{4}$$")], "1/16"),
    part("c", r"Find the probability that \(H>S\).", 3, "2.2", frac("3/8", r"\frac{3}{8}"),
         [r"Take each value of \(S\) in turn and count the coin results with more heads.",
          r"\(S=0\) needs at least one head; \(S=3\) is never beaten."],
         [("M", 1, r"\(S=0\): 7 results. \(S=1\): 4 results."), ("M", 1, r"\(S=2\): 1 result. \(S=3\): none."),
          ("A", 1, r"$$\frac{7+4+1}{32}=\frac{3}{8}$$")], "1/2"),
    part("d", r"Find the probability that \(H<S\).", 1, "2.2", frac("3/8", r"\frac{3}{8}"),
         [r"Exactly one of \(H=S\), \(H>S\) and \(H<S\) happens.",
          r"Use your answers to parts (b) and (c)."],
         [("B", 1, r"$$1-\frac{1}{4}-\frac{3}{8}=\frac{3}{8}$$")], "5/8"),
], check=[F(sum(sum(c) == 2 for c in coins), 8), F(sum(h == s for h, s in hs), 32), F(sum(h > s for h, s in hs), 32),
          F(sum(h < s for h, s in hs), 32)]))

orders = list(itertools.permutations("ABCD"))


def nxt(o, a, b):
    return abs(o.index(a) - o.index(b)) == 1


add(MC, spec("mock", 5, "2.2", "Four friends in a row", r"Ali, Ben, Chen and Devi sit in a row of four seats in a random order, and every order is equally likely. Give each probability as a fraction in its simplest form.", [
    part("a", r"How many different orders are possible?", 1, "2.2", num("24"),
         [r"Any of the 4 friends can take the first seat, then any of the other 3 the second seat, and so on.",
          r"Multiply the numbers of choices for each seat."],
         [("B", 1, r"$$4\times3\times2\times1=24$$")], "16"),
    part("b", r"Find the probability that Ali sits in one of the two end seats.", 1, "2.2", frac("1/2", r"\frac{1}{2}"),
         [r"Ali is equally likely to sit in any of the 4 seats.",
          r"2 of the 4 seats are end seats."],
         [("B", 1, r"$$\frac{2}{4}=\frac{1}{2}$$")], "1/4"),
    part("c", r"Find the probability that Ali and Ben sit next to each other.", 2, "2.2", frac("1/2", r"\frac{1}{2}"),
         [r"There are 3 pairs of neighbouring seats, and Ali and Ben can sit in a pair in 2 ways.",
          r"Chen and Devi then fill the other two seats in 2 ways."],
         [("M", 1, r"$$3\times2\times2=12$$"), ("A", 1, r"$$\frac{12}{24}=\frac{1}{2}$$")], "1/3"),
    part("d", r"Find the probability that Ali and Ben sit in the two end seats.", 2, "2.2", frac("1/6", r"\frac{1}{6}"),
         [r"Ali and Ben can take the two end seats in 2 ways.",
          r"Chen and Devi fill the middle two seats in 2 ways."],
         [("M", 1, r"$$2\times2=4$$"), ("A", 1, r"$$\frac{4}{24}=\frac{1}{6}$$")], "1/12"),
    part("e", r"Find the probability that Chen sits in the left-end seat and Ali and Ben are not next to each other.", 2, "2.2", frac("1/12", r"\frac{1}{12}"),
         [r"With Chen in the left-end seat, the others fill seats 2, 3 and 4.",
          r"Ali and Ben are not neighbours only if they take seats 2 and 4."],
         [("M", 1, r"Ali and Ben in seats 2 and 4 (2 ways), with Devi in seat 3: 2 orders."), ("A", 1, r"$$\frac{2}{24}=\frac{1}{12}$$")], "1/6"),
], check=[len(orders), F(sum(o.index("A") in (0, 3) for o in orders), 24), F(sum(nxt(o, "A", "B") for o in orders), 24),
          F(sum({o.index("A"), o.index("B")} == {0, 3} for o in orders), 24),
          F(sum(o[0] == "C" and not nxt(o, "A", "B") for o in orders), 24)]))


# ------------------------------------------------------------------------------ build
BATCHES = [CH, MA, MB, MC]


def plan_batch(kind_batch, group):
    kind, number = kind_batch.split("-")
    root = bank_root(LEVEL, TOPIC)
    path = root / "batches" / f"g3-sec2-{TOPIC}-{kind_batch}.json"
    if path.exists():
        manifest = load_manifest(path)
        planned = {(a.outcome_code, a.difficulty): a.count for a in manifest.allocation}
        assert planned == _cells(group), (path.name, planned, _cells(group))
        return path
    made = plan_extension_batch(root / "blueprint.json", ROOT, SYLLABUS, HOUSE_RULES,
                                _cells(group), kind=kind)
    assert made.name == path.name, (made, path)
    return made


def main(verify_only=False):
    assert len(SPECS) == 35
    assert sum(s["difficulty"] == 4 for s in SPECS) == 20
    assert sum(s["difficulty"] == 5 for s in SPECS) == 15
    manifests = {}
    for b in BATCHES:
        group = [s for s in SPECS if s["batch"] == b]
        if verify_only:
            continue
        manifests[b] = plan_batch(b, group)
        assign_keys(manifests[b], group)
    if verify_only:
        # Give provisional keys so the questions validate.
        counters = {4: 900, 5: 900}
        for s in SPECS:
            counters[s["difficulty"]] += 1
            s["key"] = f"s2-l{s['difficulty']}-{counters[s['difficulty']]}"
    records, questions = {}, []
    for s in SPECS:
        q, record = build_question(LEVEL, TOPIC, s)
        questions.append(q)
        records[s["key"]] = record
    blueprint = json.loads((bank_root(LEVEL, TOPIC) / "blueprint.json").read_text())
    bad = verify(questions, SPECS, [row["code"] for row in blueprint["outcome_distribution"]])
    print(f"{len(questions)} questions, {bad} problems")
    if verify_only or bad:
        return bad
    for q in questions:
        path = bank_root(LEVEL, TOPIC) / "questions" / f"{q['stable_key']}.json"
        path.write_text(json.dumps(q, indent=2, ensure_ascii=False) + "\n")
    for path in manifests.values():
        finish_manifest(path, records)
    challenge = [s for s in SPECS if s["kind"] == "challenge"]
    moved = place_challenges(LEVEL, TOPIC, challenge, {s["key"] for s in challenge})
    for pool, out, new in moved:
        print(f"MOVED {out} from {pool} to the adaptive reserve (replaced by {new})")
    for path in manifests.values():
        manifest = load_manifest(path)
        output = bank_root(LEVEL, TOPIC) / "review_packets" / manifest.batch_id
        export_reviewer_batch(path, output, repository_root=ROOT, syllabus_path=SYLLABUS)
    for s, q in zip(SPECS, questions, strict=True):
        print(s["batch"], q["stable_key"], q["difficulty"], q["primary_outcome"], q["total_marks"], len(q["parts"]), q["title"])
    return 0


if __name__ == "__main__":
    sys.exit(main("--verify" in sys.argv))
