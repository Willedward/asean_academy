"""Sec 2 S2 Probability of single events: hard extension."""
from h import *

LEVEL, TOPIC = "secondary_2", "s2"
SPECS = []


def is_prime(n):
    return n > 1 and all(n % d for d in range(2, int(n**0.5) + 1))


# ---------------------------------------------------------------- practice (challenge)
k = [k for k in range(1, 100) if F(3 * k + 6, 12 * k + 6) == F(1, 3)][0]
SPECS.append(spec("challenge", 4, "2.2", "Adding red balls", "", single(
    r"A bag holds red, blue and green balls in the ratio \(3:4:5\). After 6 more red balls are put in, the probability of picking a red ball at random is \(\frac{1}{3}\). How many balls were in the bag at first?",
    4, "2.2", num("48"),
    [r"Let the bag hold \(3k\) red, \(4k\) blue and \(5k\) green balls at first.",
     r"After the change, \(\frac{3k+6}{12k+6}=\frac{1}{3}\)."],
    [("M", 1, r"$$\frac{3k+6}{12k+6}=\frac{1}{3}$$"),
     ("M", 1, r"$$9k+18=12k+6$$"),
     ("M", 1, r"$$k=4$$"),
     ("A", 1, r"At first there were \(12\times4=48\) balls.")], "54"),
    check=[12 * k]))

SPECS.append(spec("challenge", 4, "2.1", "The angle of a sector", "", single(
    r"A spinner is divided into red, blue and yellow sectors. The probability of landing on red is \(\frac{2}{5}\) and the probability of landing on blue is \(\frac{1}{4}\). Find the angle of the yellow sector, in degrees.",
    3, "2.1", num("126"),
    [r"The probabilities of all the outcomes add up to 1.",
     r"The yellow sector takes the same fraction of \(360^\circ\) as its probability."],
    [("M", 1, r"$$P(\text{yellow})=1-\frac{2}{5}-\frac{1}{4}=\frac{7}{20}$$"),
     ("M", 1, r"$$\frac{7}{20}\times360^\circ$$"),
     ("A", 1, r"$$126^\circ$$")], "234"),
    check=[(1 - F(2, 5) - F(1, 4)) * 360]))

cards = range(1, 31)
left = [c for c in cards if c % 3]
SPECS.append(spec("challenge", 5, "2.2", "Numbered cards", r"Thirty cards are numbered 1 to 30. One card is chosen at random. Give each answer as a fraction in its simplest form.", [
    part("a", r"Find the probability that the number is a multiple of 4.", 1, "2.2", frac("7/30", r"\frac{7}{30}"),
         [r"List the multiples of 4 up to 30.",
          r"4, 8, 12, and so on."],
         [("B", 1, r"4, 8, 12, 16, 20, 24 and 28: 7 cards, so the probability is \(\frac{7}{30}\).")], "1/4"),
    part("b", r"Find the probability that the number is prime.", 1, "2.2", frac("1/3", r"\frac{1}{3}"),
         [r"List the primes up to 30.",
          r"1 is not prime."],
         [("B", 1, r"2, 3, 5, 7, 11, 13, 17, 19, 23, 29: 10 cards. \(\frac{10}{30}=\frac{1}{3}\).")], "11/30"),
    part("c", r"Find the probability that the number is a perfect square or a multiple of 5, or both.", 2, "2.2", frac("1/3", r"\frac{1}{3}"),
         [r"List both groups of numbers.",
          r"Count 25 only once."],
         [("M", 1, r"Squares: 1, 4, 9, 16, 25. Multiples of 5: 5, 10, 15, 20, 25, 30. Together: 10 different cards."), ("A", 1, r"$$\frac{10}{30}=\frac{1}{3}$$")], "11/30"),
    part("d", r"All the cards that are multiples of 3 are removed. One of the remaining cards is chosen at random. Find the probability that its number is prime.", 2, "2.2", frac("9/20", r"\frac{9}{20}"),
         [r"Count the cards that are left.",
          r"Of the ten primes, only 3 has been removed."],
         [("M", 1, r"\(30-10=20\) cards are left, and 9 of them are prime."), ("A", 1, r"$$\frac{9}{20}$$")], "1/2"),
], check=[F(sum(c % 4 == 0 for c in cards), 30), F(sum(map(is_prime, cards)), 30),
          F(sum(c % 5 == 0 or int(c**0.5) ** 2 == c for c in cards), 30), F(sum(map(is_prime, left)), len(left))]))

x = [x for x in range(0, 100) if F(x, x + 12) == F(2, 5)][0]
n = [n for n in range(0, 100) if F(x + n, x + n + 12) == F(1, 2)][0]
kk = [k for k in range(0, 12) if F(12 - k, x + n + 12 - k) == F(1, 4)][0]
SPECS.append(spec("challenge", 5, "2.2", "Changing the counters in a box", r"A box holds \(x\) white counters and 12 black counters. A counter is picked at random. The probability that it is white is \(\frac{2}{5}\).", [
    part("a", r"Find \(x\).", 2, "2.2", num("8"),
         [r"\(P(\text{white})=\frac{x}{x+12}\).",
          r"Solve \(\frac{x}{x+12}=\frac{2}{5}\)."],
         [("M", 1, r"$$5x=2x+24$$"), ("A", 1, r"$$x=8$$")], "4.8"),
    part("b", r"Some white counters are added so that the probability of picking white becomes \(\frac{1}{2}\). How many are added?", 2, "2.2", num("4"),
         [r"A probability of \(\frac{1}{2}\) means equal numbers of white and black.",
          r"There are 12 black counters."],
         [("M", 1, r"White must become 12."), ("A", 1, r"$$12-8=4$$")], "12"),
    part("c", r"Then some black counters are taken out so that the probability of picking black becomes \(\frac{1}{4}\). How many are taken out?", 2, "2.2", num("8"),
         [r"There are now 12 white counters, which must be \(\frac{3}{4}\) of the box.",
          r"So the box holds 16 counters."],
         [("M", 1, r"The box must hold \(12\div\frac{3}{4}=16\) counters, so 4 black counters stay."), ("A", 1, r"$$12-4=8$$")], "3"),
], check=[x, n, kk]))

# --------------------------------------------------------------------- mock reserve
both = 30 + 25 - (50 - 8)
SPECS.append(spec("mock", 4, "2.2", "Members of a games club", r"A games club has 50 members. 30 play chess, 25 play go and 8 play neither game. One member is chosen at random.", [
    part("a", r"How many members play both games?", 2, "2.2", num("13"),
         [r"\(50-8=42\) members play at least one game.",
          r"Adding 30 and 25 counts the members who play both twice."],
         [("M", 1, r"$$30+25-42$$"), ("A", 1, r"$$13$$")], "5"),
    part("b", r"Find the probability that the member plays chess only. Give it as a fraction.", 2, "2.2", frac("17/50", r"\frac{17}{50}"),
         [r"Chess only means chess but not go.",
          r"Subtract those who play both from those who play chess."],
         [("M", 1, r"Chess only: \(30-13=17\)."), ("A", 1, r"$$\frac{17}{50}$$")], "3/5"),
    part("c", r"Find the probability that the member plays exactly one of the games. Give it as a fraction.", 1, "2.2", frac("29/50", r"\frac{29}{50}"),
         [r"Go only is \(25-13\).",
          r"Add chess only and go only."],
         [("B", 1, r"$$\frac{17+12}{50}=\frac{29}{50}$$")], "21/25"),
], check=[both, F(30 - both, 50), F(30 - both + 25 - both, 50)]))

labels = [1, 2, 2, 3, 3, 3, 5, 8]
SPECS.append(spec("mock", 4, "2.1", "A numbered spinner", r"The fair spinner shown has 8 equal sectors. Give each probability as a fraction in its simplest form.", [
    part("a", r"Find the probability that the spinner lands on 3.", 1, "2.2", frac("3/8", r"\frac{3}{8}"),
         [r"Count the sectors labelled 3.",
          r"There are 8 equally likely sectors."],
         [("B", 1, r"$$\frac{3}{8}$$")], "1/8"),
    part("b", r"Find the probability that it lands on an odd number.", 1, "2.2", frac("5/8", r"\frac{5}{8}"),
         [r"The odd labels are 1, 3 and 5.",
          r"Count every sector with an odd label."],
         [("B", 1, r"1, 3, 3, 3 and 5: \(\frac{5}{8}\).")], "3/8"),
    part("c", r"Find the probability that it lands on a prime number.", 1, "2.2", frac("3/4", r"\frac{3}{4}"),
         [r"The prime labels are 2, 3 and 5.",
          r"1 and 8 are not prime."],
         [("B", 1, r"\(\frac{6}{8}=\frac{3}{4}\).")], "5/8"),
    part("d", r"How many sectors with odd labels must be relabelled 4 so that the probability of an even number becomes \(\frac{1}{2}\)?", 2, "2.1", num("1"),
         [r"A probability of \(\frac{1}{2}\) needs 4 even sectors out of 8.",
          r"Count the even sectors now."],
         [("M", 1, r"The even sectors now are 2, 2 and 8: three of them."), ("A", 1, r"One more is needed, so 1 sector is relabelled.")], "4"),
], check=[F(labels.count(3), 8), F(sum(v % 2 for v in labels), 8), F(sum(map(is_prime, labels)), 8), 4 - sum(v % 2 == 0 for v in labels)],
    diagram=(CHART, "spinner", {"labels": [str(v) for v in labels], "title": "Fair spinner"}, "chart")))

word = "PROBABILITY"
SPECS.append(spec("mock", 4, "2.2", "Letters of a word", r"Each letter of the word PROBABILITY is written on a separate card, giving 11 cards. One card is picked at random. Give each answer as a fraction.", [
    part("a", r"Find the probability that the letter is B.", 1, "2.2", frac("2/11", r"\frac{2}{11}"),
         [r"Count the B cards.",
          r"There are 11 cards."],
         [("B", 1, r"$$\frac{2}{11}$$")], "1/11"),
    part("b", r"Find the probability that the letter appears more than once in the word.", 2, "2.2", frac("4/11", r"\frac{4}{11}"),
         [r"Find which letters are repeated.",
          r"Count every card with one of those letters."],
         [("M", 1, r"B and I each appear twice."), ("A", 1, r"$$\frac{4}{11}$$")], "2/11"),
    part("c", r"Find the probability that the letter is one of the letters of the word BIT.", 2, "2.2", frac("5/11", r"\frac{5}{11}"),
         [r"Count the cards showing B, I or T.",
          r"Two B cards, two I cards and one T card."],
         [("M", 1, r"$$2+2+1=5$$"), ("A", 1, r"$$\frac{5}{11}$$")], "3/11"),
], check=[F(word.count("B"), 11), F(sum(word.count(c) > 1 for c in word), 11), F(sum(c in "BIT" for c in word), 11)]))

nn = [n for n in range(0, 100) if F(2 * n + 1, 3 * n + 5) == F(3, 5)][0]
red, blue = 2 * nn + 1, nn + 4
SPECS.append(spec("mock", 5, "2.2", "Red and blue discs", r"A bag holds \((2n+1)\) red discs and \((n+4)\) blue discs. A disc is taken at random. The probability that it is red is \(\frac{3}{5}\).", [
    part("a", r"Find \(n\).", 3, "2.2", num("10"),
         [r"\(P(\text{red})=\frac{2n+1}{3n+5}\).",
          r"Cross-multiply and solve."],
         [("M", 1, r"$$\frac{2n+1}{3n+5}=\frac{3}{5}$$"), ("M", 1, r"$$10n+5=9n+15$$"), ("A", 1, r"$$n=10$$")], "5"),
    part("b", r"How many discs are in the bag?", 1, "2.2", num("35"),
         [r"Substitute \(n=10\) into \(3n+5\).",
          r"There are 21 red and 14 blue discs."],
         [("B", 1, r"$$3(10)+5=35$$")], "30"),
    part("c", r"5 red discs are taken out. Find the probability that a disc now taken at random is blue. Give it as a fraction in its simplest form.", 2, "2.2", frac("7/15", r"\frac{7}{15}"),
         [r"The bag now has 16 red and 14 blue discs.",
          r"Divide the blue discs by the new total."],
         [("M", 1, r"$$\frac{14}{30}$$"), ("A", 1, r"$$\frac{7}{15}$$")], "2/5"),
    part("d", r"How many blue discs must then be added so that red and blue are equally likely?", 1, "2.2", num("2"),
         [r"Equally likely means the same number of each colour.",
          r"There are 16 red discs."],
         [("B", 1, r"$$16-14=2$$")], "5"),
], check=[nn, red + blue, F(blue, red - 5 + blue), red - 5 - blue]))

two = range(10, 100)
SPECS.append(spec("mock", 5, "2.2", "Two-digit number cards", r"Each whole number from 10 to 99 is written on a card, giving 90 cards. One card is picked at random. Give each answer as a fraction in its simplest form.", [
    part("a", r"Find the probability that its two digits are the same.", 1, "2.2", frac("1/10", r"\frac{1}{10}"),
         [r"List them: 11, 22, and so on.",
          r"There are 90 cards."],
         [("B", 1, r"11, 22, …, 99: 9 cards. \(\frac{9}{90}=\frac{1}{10}\).")], "1/9"),
    part("b", r"Find the probability that its digits add up to 9.", 2, "2.2", frac("1/10", r"\frac{1}{10}"),
         [r"Start with 18, then add 9 each time.",
          r"Remember 90."],
         [("M", 1, r"18, 27, 36, 45, 54, 63, 72, 81 and 90: 9 cards."), ("A", 1, r"$$\frac{9}{90}=\frac{1}{10}$$")], "4/45"),
    part("c", r"Find the probability that the number is divisible by 4.", 2, "2.2", frac("11/45", r"\frac{11}{45}"),
         [r"The multiples of 4 from 12 to 96.",
          r"Count them: \(\frac{96-12}{4}+1\)."],
         [("M", 1, r"From 12 to 96 there are \(22\) multiples of 4."), ("A", 1, r"$$\frac{22}{90}=\frac{11}{45}$$")], "1/4"),
    part("d", r"Find the probability that the number is a perfect square.", 1, "2.2", frac("1/15", r"\frac{1}{15}"),
         [r"List the squares from 16 to 81.",
          r"\(4^2\) up to \(9^2\)."],
         [("B", 1, r"16, 25, 36, 49, 64, 81: 6 cards. \(\frac{6}{90}=\frac{1}{15}\).")], "1/18"),
    part("e", r"Find the probability that the tens digit is greater than the units digit.", 2, "2.2", frac("1/2", r"\frac{1}{2}"),
         [r"For tens digit \(t\), the units digit can be any of \(0,1,\dots,t-1\).",
          r"Add \(1+2+\dots+9\)."],
         [("M", 1, r"$$1+2+3+\dots+9=45$$"), ("A", 1, r"$$\frac{45}{90}=\frac{1}{2}$$")], "4/9"),
], check=[F(sum(v // 10 == v % 10 for v in two), 90), F(sum(v // 10 + v % 10 == 9 for v in two), 90),
          F(sum(v % 4 == 0 for v in two), 90), F(sum(int(v**0.5) ** 2 == v for v in two), 90), F(sum(v // 10 > v % 10 for v in two), 90)]))

s0, l0 = F(1, 4) * 60, F(2, 5) * 60
o0 = 60 - s0 - l0
s1, o1 = s0 - 3, o0 - 5
tot = s1 + l0 + o1
e = [e for e in range(0, 30) if F(l0 - e, tot - e) == F(1, 3)][0]
SPECS.append(spec("mock", 5, "2.1", "A jar of sweets", r"A jar holds 60 sweets, each strawberry, lemon or orange. For a sweet picked at random, the probability of strawberry is 0.25 and the probability of lemon is 0.4.", [
    part("a", r"How many orange sweets are in the jar?", 2, "2.1", num("21"),
         [r"\(P(\text{orange})=1-0.25-0.4\).",
          r"Multiply that probability by 60."],
         [("M", 1, r"$$P(\text{orange})=0.35$$"), ("A", 1, r"$$0.35\times60=21$$")], "35"),
    part("b", r"Ali eats 3 strawberry sweets and 5 orange sweets. Find the probability that a sweet now picked at random is lemon. Give it as a fraction in its simplest form.", 2, "2.2", frac("6/13", r"\frac{6}{13}"),
         [r"There are 24 lemon sweets, and 8 fewer sweets in all.",
          r"\(\frac{24}{52}\)."],
         [("M", 1, r"$$\frac{24}{60-8}=\frac{24}{52}$$"), ("A", 1, r"$$\frac{6}{13}$$")], "2/5"),
    part("c", r"He then eats some lemon sweets, and the probability of picking lemon becomes \(\frac{1}{3}\). How many lemon sweets does he eat?", 2, "2.2", num("10"),
         [r"Let him eat \(e\) lemon sweets. Write \(\frac{24-e}{52-e}=\frac{1}{3}\).",
          r"Cross-multiply and solve."],
         [("M", 1, r"$$72-3e=52-e$$"), ("A", 1, r"$$e=10$$")], "8"),
    part("d", r"Find the probability that a sweet picked at random after (c) is not strawberry. Give it as a fraction in its simplest form.", 1, "2.1", frac("5/7", r"\frac{5}{7}"),
         [r"There are now 42 sweets, 12 of them strawberry.",
          r"\(P(\text{not strawberry})=1-P(\text{strawberry})\)."],
         [("B", 1, r"$$1-\frac{12}{42}=\frac{30}{42}=\frac{5}{7}$$")], "2/7"),
], check=[o0, l0 / tot, e, 1 - s1 / (tot - e)]))
