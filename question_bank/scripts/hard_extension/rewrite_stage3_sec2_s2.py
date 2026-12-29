"""Round 5 • Secondary 2 probability. Count equally likely outcomes directly."""

from fractions import Fraction as F
from itertools import combinations, permutations, product

from stage3_round5 import Round, unique

bank = Round(2, "s2")
add = bank.add
R = range(1, 201)


def chance(space, event):
    return F(sum(event(*pair) for pair in space), len(space))


n = unique(n for n in R if n % 5 == 0 and (n * 2 // 5 + 4) * 2 == n + 4)
add(
    "4-761",
    3,
    "Raffle colours",
    "Two fifths of a tray of tickets are yellow and twice as many are blue as white. These are the only three colours. Adding four yellow tickets makes yellow exactly as likely as all other colours combined on a random draw.",
    [n, n // 5, F(2 * n // 5, n + 4)],
    "How many tickets were there at first?|20|24|The non-yellow count is unchanged.|Its share falls from three fifths to one half.|3n/5 = (n + 4)/2.|This gives n = 20.",
    "How many tickets are white?|4|6|Use the initial total.|Split the remaining tickets in a two-to-one ratio.|The 12 non-yellow tickets make three equal shares.|That leaves 4 white.",
    "What is the probability of blue after the addition?|1/3|2/5|Check the new denominator.|Blue tickets are unchanged.|There are 8 blue out of 24.|This gives 1/3.",
)

missing = unique(i for i in range(1, 13) if sum(v for v in range(1, 13) if v != i) == 70)
add(
    "4-762",
    3,
    "The absent tile",
    "Twelve tiles numbered 1 to 12 are shuffled. One is lost. The sum of the remaining labels is 70. A tile is drawn uniformly from those left.",
    [
        missing,
        F(sum(v % missing == 0 or missing % v == 0 for v in range(1, 13) if v != missing), 11),
        F(1, 11),
    ],
    "Which number was lost?|8|7|Compare the two sums.|Pair the first number with the last.|Six pairs of 13 total 78.|The lost tile is 78 − 70 = 8.",
    "What is the probability that the drawn number divides the lost number or is a multiple of it?|3/11|4/11|List the possible labels.|Remove the absent label.|Only 1, 2 and 4 qualify.|The chance is 3/11.",
    "What is the probability that the drawn number is exactly half the missing number?|1/11|1/12|How many tiles remain?|Only one has the required value.|The required tile is 4.|One out of eleven gives 1/11.",
)

nums = range(1, 61)
a = {i for i in nums if i % 4 == 0}
b = {i for i in nums if i % 6 == 0}
add(
    "4-770",
    3,
    "Two prize stamps",
    "Tickets 1 to 60 each have an equal chance of being drawn. Multiples of 4 carry a star, multiples of 6 a moon. Tickets with both stamps win a bonus instead of an ordinary prize.",
    [len(a & b), F(len(a ^ b), 60), F(len(a & b), len(a | b))],
    "How many bonus tickets are there?|5|10|Find the repeat interval.|It is the least common multiple.|Multiples of 12 have both stamps.|There are 5.",
    "Find the probability of exactly one stamp.|1/4|1/3|A bonus ticket occurs in both lists.|Exclude it from each list.|There are 15 − 5 star-only and 10 − 5 moon-only tickets.|15/60 = 1/4.",
    "If only stamped tickets enter a new uniform draw, what is the chance of a bonus?|1/4|1/12|Change the sample space.|Include bonus tickets once.|Five of the 20 stamped tickets have both.|The probability is 1/4.",
)

n = unique(n for n in R if n % 7 == 0 and (3 * n // 7 - 3) * 3 == n - 3)
add(
    "4-772",
    3,
    "Two ways to change a bag",
    "The chance of drawing a mint at random from a bag of sweets is 3/7. Removing three mints reduces that chance to 1/3.",
    [F(4, 7), n, 3 * (3 * n // 7) - n],
    "What was the initial chance of a non-mint?|4/7|1/3|The two events cover the bag.|Subtract from one.|1 − 3/7 = 4/7.|The probability is 4/7.",
    "How many sweets were in the original bag?|21|18|Track non-mints.|Their number does not change.|4n/7 = 2(n − 3)/3 gives 12n = 14n − 42.|There were 21.",
    "Starting again with the original bag, how many non-mints must be added instead to give a mint chance of 1/3?|6|3|Keep all nine mints.|Triple the mint count.|The total must be 27.|Add 6.",
)

pairs = list(product(range(1, 5), range(1, 7)))
add(
    "4-779",
    3,
    "A divisibility game",
    "Two independent fair spinners are numbered 1 to 4 and 1 to 6 respectively. You win when the larger result is an exact multiple of the smaller, with ties excluded.",
    [
        chance(pairs, lambda i, j: i != j and (i % j == 0 or j % i == 0)),
        chance(pairs, lambda i, j: i < j and j % i == 0),
    ],
    "What is the probability of winning?|1/2|2/3|List outcomes by the first spinner.|Include wins in either direction and exclude ties.|For first results 1, 2, 3, 4 the winning second results are respectively {2,3,4,5,6}, {1,4,6}, {1,6}, {1,2}.|There are 12 wins out of 24, giving 1/2.",
    "What is the probability of winning with the first result smaller?|1/3|1/2|Keep only larger second results.|Count row by row.|The four counts become 5, 2, 1 and 0.|8/24 = 1/3.",
)

grid = list(product(range(4), repeat=3))


def faces(x, y, z):
    return int(x in (0, 3)) + int(y in (0, 3)) + int(z in (0, 3))


add(
    "4-781",
    4,
    "A cube with its corners removed",
    "A solid cube of side 4 cm is painted on the outside and cut into unit cubes. The eight corner cubes are discarded. One remaining cube is chosen uniformly.",
    [
        sum(faces(*p) == 2 for p in grid),
        chance([p for p in grid if faces(*p) < 3], lambda *p: faces(*p) == 1),
        chance([p for p in grid if faces(*p) < 3], lambda *p: faces(*p) == 0),
    ],
    "How many remaining cubes have exactly two painted faces?|24|32|Locate cubes on edges.|Exclude the two ends of each edge.|Each of 12 edges has two non-corner cubes.|That gives 24.",
    "Find the probability of exactly one painted face.|3/7|3/8|Look at the centre of each face.|Count only the remaining cubes in the denominator.|Each face has four interior squares. There are 24 such cubes among 56.|This gives 3/7.",
    "Find the probability of no painted faces.|1/7|1/8|Look inside the original cube.|The inner side is two.|Eight of 56 are unpainted.|The chance is 1/7.",
)

triples = list(product(range(1, 5), repeat=3))
good = [p for p in triples if sum(p) == 8 and len(set(p)) == 2]
add(
    "5-501",
    3,
    "Repeated scores",
    "A fair spinner numbered 1 to 4 is spun independently three times. A win requires a total of 8 with exactly two results equal.",
    [F(len(good), 64), F(sum(p[0] == p[-1] for p in good), 64)],
    "Find the probability of a win.|3/32|3/16|Choose the repeated value first.|Subtract twice that value from eight and check the remaining score.|The only triples before ordering are 2,2,4 and 3,3,2. Each has three positions for its different score.|Six out of 64 ordered outcomes win, giving 3/32.",
    "Find the probability of a win in which the first and last results agree.|1/32|1/3|Count all plays in the denominator.|Only one position can hold the different score.|The winning strings are 242 and 323.|Two of 64 give 1/32.",
)

words = list(product("ABC", repeat=4))
add(
    "5-505",
    4,
    "A three-letter lock",
    "Four independent wheels each show A, B or C with equal probability. A code is accepted if it uses all three letters and has no equal neighbours.",
    [
        chance(words, lambda *p: len(set(p)) == 3 and all(p[i] != p[i + 1] for i in range(3))),
        chance(words, lambda *p: len(set(p)) == 3 and p[0] == p[3]),
    ],
    "What is the chance of acceptance?|2/9|8/27|Which letter must repeat?|List the possible positions of the equal pair.|One letter occurs twice. Its positions may be (1,3), (1,4) or (2,4). Choose its letter in three ways and order the two others in two ways.|There are 18 accepted codes among 81, giving 2/9.",
    "What is the chance of acceptance with matching ends?|2/27|1/3|Fix the repeated positions.|Keep both orders of the middle letters.|Three choices for the ends and two for the middle give six codes.|6/81 = 2/27.",
)

k = unique(k for k in R if (2 * k + 5) * 2 == 5 * k)
add(
    "5-507",
    3,
    "Changing colours without changing the total",
    "Red and white counters are in the ratio 2 to 3. Repainting five white counters red makes both colours equally likely on a random draw.",
    [5 * k, F(2 * k - 5, 5 * k), unique(i for i in R if (2 * k + i) * 2 == 5 * k + i)],
    "How many counters are there?|50|25|One repaint affects both colours.|Track the original difference.|Five repaints close a gap of ten. The gap is one ratio part.|Five parts give 50.",
    "Starting from the original bag, repaint five red counters white instead. What is the chance of red?|3/10|1/2|Start with the original red count.|Repainting keeps the total fixed.|There are 20 − 5 = 15 reds among 50.|The chance is 3/10.",
    "Starting again with the original bag, how many extra red counters would make the colours equally likely without repainting?|10|5|Which colour count stays fixed?|Only one count changes this time.|Red must rise from 20 to 30.|Add 10 counters.",
)

v = [
    (i, j, 12 - i - j)
    for i in range(1, 12)
    for j in range(1, 12 - i)
    if i < j < 12 - i - j and i + j > 12 - i - j
]
a, b, c = unique(v)
add(
    "5-508",
    4,
    "Twelve sectors",
    "A spinner has 12 equal sectors, each red, green or blue. Red is less likely than green, green less likely than blue, but red and green together are more likely than blue. All colours occur.",
    [c, F(a, 12), min(i for i in range(c + 1) if a + i > max(b, c - i))],
    "How many sectors are blue?|5|6|Compare the largest count with the average.|The largest count is less than half the total.|It must exceed 4 because the counts differ, and be below 6.|Only 5 works.",
    "What is the probability of red?|1/4|1/6|Split the remaining seven.|Both counts must be below five and unequal.|Only 3 and 4 are possible, with red smaller.|3/12 = 1/4.",
    "What is the least number of blue sectors to repaint red so that red becomes strictly more likely than either other colour?|2|1|Compare all three colours.|One repaint makes a three-way tie.|After two changes the counts are 5, 4 and 3.|Two are needed.",
)

rates = [
    (w, n) for n in range(1, 40) for w in range(n + 1) if F(w, n) > F(1, 3) and F(w, n) < F(3, 8)
]
add(
    "5-509",
    3,
    "A claim about a bag",
    "A bag contains black and white beads. Its owner says the chance of white on a uniform draw is strictly between 1/3 and 3/8. Both colours are present.",
    [
        min(n for w, n in rates),
        unique(w for w, n in rates if n == 11),
        min(n for w, n in rates if n > 11),
    ],
    "What is the smallest possible number of beads?|11|8|Try small white counts before small totals.|For w whites, the total must be above 8w/3 but below 3w.|For 1, 2 or 3 whites no whole total lies strictly between the bounds. Four whites allow 11.|The least total is 11.",
    "For that smallest bag, how many are white?|4|3|Use the strict bounds.|Compare a third of 11 and three eighths of 11.|Only four lies between them.|Four beads are white.",
    "Find the next larger possible total.|14|12|Consider five whites next.|Apply the same strict bounds.|Five whites give 13 and a third < n < 15, so 14 works. Six or more need over 16.|The next total is 14.",
)

sides = [
    (a, b) for a in range(3, 35) for b in range(a, 35) if 2 * (a + b) - 4 == 30 and a * b == 60
]
a, b = unique(sides)
add(
    "5-510",
    4,
    "A tray with a missing label",
    "A rectangular tray has one cake in every cell, with at least three rows and at least three columns. The 30 cakes on the outer border include the four corners. A cake selected uniformly has probability 1/2 of being on the border.",
    [b, F(2 * (b - 2), a * b)],
    "How many cakes lie along a longer side, including its corners?|12|10|Recover both the area and the sum of the side lengths.|Corner cakes would be counted twice in four complete sides.|There are 30 × 2 = 60 cakes. For sides a and b, 2(a + b) − 4 = 30 so a + b = 17. Of the factor pairs of 60 only 5 and 12 sum to 17.|The longer side has 12 cakes.",
    "What is the probability of picking a non-corner cake on either of the two longer sides?|1/3|2/5|Remove two ends per long side.|Use the whole tray as the sample space.|There are 2 × 10 = 20 such cakes.|20/60 = 1/3.",
)

n = unique(n for n in R if n % 6 == 0 and (n // 6 + 6) * 4 == n + 6)
add(
    "5-752",
    3,
    "Sealed prize envelopes",
    "Exactly one sixth of the envelopes in a box are winners. Six more winning envelopes are put in. The chance of a win on a uniform draw is now one quarter.",
    [n, n // 6, F(n * 5 // 6, n + 6), unique(i for i in R if 4 * (n // 6 + 6 + i) == 2 * (n + 6))],
    "How many envelopes were in the box at first?|54|36|Focus on losing envelopes.|Their number remains fixed.|Five sixths of the old total equal three quarters of the new. Thus 10n = 9(n + 6).|The original total is 54.",
    "How many were winners originally?|9|12|Use the old share.|Divide by six.|A sixth of 54 is 9.|There were 9 winners.",
    "After the addition what is the chance of drawing a loser?|3/4|5/6|There are just two results.|Use the new winning chance.|The complement is 1 − 1/4.|It is 3/4.",
    "After the addition, how many losers must be converted to winners to give equal chances?|15|30|The new total stays fixed.|Aim for half of it.|There must be 30 winners instead of 15.|Convert 15.",
)

pairs = list(combinations(range(9), 2))
r = unique(i for i in range(1, 9) if i < 9 - i and sum((a < i) != (b < i) for a, b in pairs) == 18)
add(
    "5-755",
    4,
    "A pair with different colours",
    "Nine discs are red or blue, with fewer red than blue. Two different discs are chosen uniformly as an unordered pair. The chance of different colours is one half.",
    [len(pairs), r, F(r * (r - 1), 9 * 8), F((9 - r) * (8 - r), 9 * 8)],
    "How many different pairs of individual discs can be drawn?|36|72|Imagine drawing in order.|Each unordered pair occurs twice.|9 × 8 ordered draws give 72.|Halving gives 36.",
    "How many discs are red?|3|6|There are 18 mixed pairs.|Their count is the product of the two colour counts.|The counts sum to nine and multiply to 18.|They are 3 and 6, with 3 red.",
    "What is the chance of two reds?|1/12|1/9|List the pairs of red discs.|Use the full set of pairs below the line.|Three reds form three pairs.|3/36 = 1/12.",
    "What is the chance of two blues?|5/12|1/2|Use the remaining outcomes.|Remove different colours and two reds.|There are 36 − 18 − 3 = 15 blue pairs.|15/36 = 5/12.",
)

pairs = list(combinations(range(1, 11), 2))
even = [(a, b) for a, b in pairs if (a + b) % 2 == 0]
add(
    "5-763",
    3,
    "Even totals on a draw",
    "Cards 1 to 10 are shuffled and two are drawn without replacement. Every unordered pair is equally likely.",
    [
        F(len(even), 45),
        chance(pairs, lambda a, b: (a + b) % 4 == 0),
        chance(even, lambda a, b: (a + b) % 4 == 0),
        len(pairs) - len(even),
    ],
    "What is the chance that their sum is even?|4/9|1/2|Which pairs give odd totals?|Count the opposite parities first.|There are 45 pairs in all and 5 × 5 = 25 odd totals.|20/45 = 4/9.",
    "What is the chance that the sum is a multiple of four?|2/9|1/4|Group the cards by remainder on division by four.|Pair remainders 1 and 3, or two 0s, or two 2s.|The groups have sizes 2, 3, 3, 2 for remainders 0 through 3. The counts are 6 + 1 + 3 = 10.|10/45 = 2/9.",
    "Among just the pairs with even totals, what fraction have totals divisible by four?|1/2|2/9|Restrict the denominator.|There were 20 even pairs.|Of these, 10 qualify.|The fraction is 1/2.",
    "How many pairs have an odd total?|25|20|Pair different parities.|Choose one of each.|Five choices for each give 5 × 5.|There are 25 pairs.",
)

n = unique(n for n in range(4, 50) if n % 2 == 0 and F((n // 2) ** 2, n * (n - 1) // 2) == F(5, 9))
add(
    "5-764",
    4,
    "The size of a bag",
    "A bag has equal positive numbers of black and white balls. Two balls are drawn uniformly without replacement. The chance of different colours is 5/9.",
    [n, F(n // 2 - 1, n - 1), F(1, 2), F(2 * (n // 2 + 1) * (n // 2 - 1), n * (n - 1))],
    "How many balls are in the bag?|10|18|Fix the colour of the first ball.|Whichever colour comes first, the same number of opposite balls remain.|With k of each, the chance is k ÷ (2k − 1) = 5/9. Thus 9k = 10k − 5 and k = 5.|There are 10 balls.",
    "What is the probability of matching colours?|4/9|1/2|Consider the balls left.|How many match the first?|Four of the nine match.|The probability is 4/9.",
    "If the first ball were replaced before the second draw, what would be the chance of different colours?|1/2|5/9|The original balance is restored.|Half are opposite to the first.|Five of ten are opposite.|That gives 1/2.",
    "Instead, repaint one white ball black in the original bag and draw two without replacement. Find the probability of different colours.|8/15|5/9|Now the first colour matters.|Count mixed pairs directly.|Six black and four white make 24 mixed pairs among 45.|24/45 = 8/15.",
)

x = unique(n for n in range(1, 81) if n % 10 == 0 and (n // 2) % 7 == 0)
add(
    "5-765",
    4,
    "Sealed sets of ribbons",
    "A box contains at most 80 ribbons. A uniform draw gives red with probability 3/10 and blue with probability 1/5. All others are gold. All the red and blue ribbons together can be packed into sets of seven with no leftovers.",
    [x, 3 * x // 10 - 2 * (x // 14), F(1, 2), F(5, 7)],
    "How many ribbons are in the box?|70|35|Which totals allow whole numbers of each colour?|Half the ribbons fill sets of seven.|The total must be a multiple of 10 and of 14. The smallest common multiple is 70, and the next exceeds 80.|There are 70 ribbons.",
    "How many reds must be dyed blue to allow packing with two reds and five blues in each set?|11|10|Find the number of sets.|Compare the required and actual red counts.|Five sets need ten red ribbons. There were 21 red ribbons.|Dye 11 blue.",
    "What is the probability of gold in a uniform draw from all the ribbons after dyeing?|1/2|3/10|Gold is unchanged.|Use the original probabilities.|1 − 3/10 − 1/5 = 1/2.|That is the gold share.",
    "What is the chance of blue when drawing one ribbon uniformly from the packed sets after dyeing?|5/7|5/14|Leave out gold.|Every set has the same composition.|Five of each seven ribbons are now blue.|The chance is 5/7.",
)

x = unique(i for i in R if 4 * i == 48)
both = 27 + 21 - (48 - x)
add(
    "5-766",
    3,
    "Sports club lists",
    "Among 48 students, 27 swim and 21 play badminton. A student picked uniformly has probability 1/4 of doing neither.",
    [x, both, F(48 - x - both, 48), F(27 - both, 48 - x)],
    "How many students do neither?|12|16|Use the whole group.|Find one quarter.|48 ÷ 4 = 12.|Twelve do neither.",
    "How many do both?|12|0|The club totals happen to sum to 48.|Compare the total entries with the number taking part.|There are 36 participants but 48 entries.|The excess 12 are counted twice.",
    "What is the probability of doing exactly one sport?|1/2|3/4|Start with those taking part.|Remove the overlap.|36 − 12 = 24 students do just one.|24/48 = 1/2.",
    "For a uniform draw among participants only, what is the chance of swimming only?|5/12|5/16|Exclude those in neither club.|Remove dual members from the swimming list.|There are 27 − 12 = 15 swimmers only among 36 participants.|15/36 = 5/12.",
)

pairs = list(permutations(range(1, 9), 2))
w = [(a, b) for a, b in pairs if a < b and (10 * a + b) % 3 == 0]
add(
    "5-775",
    3,
    "Increasing two-digit numbers",
    "Eight balls are numbered 1 to 8. Two are drawn uniformly in order without replacement. The first number is the tens digit and the second is the units digit.",
    [
        F(len(w), 56),
        F(2 * len(w), 56),
        F(sum(a % 2 == 0 for a, b in w), len(w)),
        F(sum(a + b == 9 for a, b in w), 56),
    ],
    "What is the chance that the number is divisible by 3 and the tens digit is smaller?|5/28|5/14|Divisibility depends on the digit sum.|Pair one digit of remainder 1 with one of remainder 2, or use 3 and 6.|The groups {1,4,7} and {2,5,8} give nine pairs. The pair {3,6} adds one. Each has one increasing order.|10/56 = 5/28.",
    "What is the probability of divisibility by 3 without the increasing condition?|5/14|1/3|Reverse each winning pair.|The sum stays fixed.|Both orders of each pair now qualify.|20/56 = 5/14.",
    "Among the increasing multiples of three, what fraction have an even tens digit?|2/5|1/2|List only the ten increasing winners.|Group by their first digit.|The list is 12, 15, 18, 24, 27, 36, 45, 48, 57, 78. Four start even.|4/10 = 2/5.",
    "Find the probability of increasing digits with sum 9.|1/14|1/7|Count pairs with total nine.|Use each pair once.|18, 27, 36 and 45 qualify.|4/56 = 1/14.",
)

n = unique(
    i for i in range(1, 61) if i % 4 == 0 and (60 - i) % 3 == 0 and i // 4 + 2 * (60 - i) // 3 == 30
)
add(
    "5-782",
    3,
    "Cyclists in two year groups",
    "One quarter of Year A and two thirds of Year B cycle to school. There are 60 students across the two groups, and a student picked uniformly from both groups together has a one-half chance of cycling.",
    [n, n // 4, F(n // 4, 30), F(3 * n // 4, 60), F(3 * n // 4, 30)],
    "How many students are in Year A?|24|30|The two groups need not have equal sizes.|If everyone cycled at Year B’s rate there would be 40 cyclists.|Each Year A student lowers that estimate by 2/3 − 1/4 = 5/12. The shortfall is 10.|10 × 12/5 = 24.",
    "How many Year A students cycle?|6|8|Use the Year A rate.|Divide the group into quarters.|24 ÷ 4 = 6.|Six cycle.",
    "If a cyclist is picked uniformly, what is the chance they are in Year A?|1/5|1/4|Only cyclists enter the draw.|There are 30 cyclists.|Six are in Year A.|6/30 = 1/5.",
    "If a student is picked uniformly from all 60, what is the chance of a Year A non-cyclist?|3/10|3/5|Count Year A non-cyclists.|Restore the full denominator.|18 of the 60 qualify.|18/60 = 3/10.",
    "If a non-cyclist is picked uniformly, what is the chance they are in Year A?|3/5|3/10|Restrict the sample space.|There are 30 non-cyclists.|The same 18 now count out of 30.|18/30 = 3/5.",
)

pairs = list(product(range(3), range(4)))


def red(i, j):
    return j == 0 or (j == 3 and i < 2)


add(
    "5-783",
    4,
    "An unseen transfer",
    "Bag A contains two red balls and one blue. Bag B contains one red and two blue. A uniformly chosen ball from A is put in B without looking. A ball is then chosen uniformly from B.",
    [
        chance(pairs, lambda i, j: i < 2),
        chance(pairs, red),
        chance(pairs, lambda i, j: j == 3),
        chance([p for p in pairs if red(*p)], lambda i, j: j == 3),
    ],
    "What is the chance the transferred ball is red?|2/3|1/3|Start with A.|Use its original contents.|There are two reds among three balls.|The chance is 2/3.",
    "What is the probability that the ball drawn from B is red?|5/12|1/2|Label balls of the same colour separately.|For each transfer, list the four possible draws.|The two red transfers each leave two red choices. The blue transfer leaves one. That makes five red outcomes among twelve equally likely ones.|The chance is 5/12.",
    "What is the chance the selected ball is the very one just transferred?|1/4|1/3|Focus on identity rather than colour.|B now contains four balls.|Exactly one of four is the transferred ball.|Its chance is 1/4.",
    "Among the equally likely outcomes ending in red, what fraction draw the transferred ball itself?|2/5|1/4|Use only red-ending outcomes.|A red transfer must be selected again.|Each of the two red transfers contributes one such outcome out of five red endings.|That gives 2/5.",
)

space = list(product(range(1, 5), range(2), range(2)))


def score(n, a, b):
    return n + 2 * (a + b)


add(
    "5-784",
    3,
    "A spinner and two coins",
    "A fair spinner numbered 1 to 4 is spun once and two fair coins are tossed. All results are independent. The score is the spinner number plus two for each head.",
    [
        max(score(*p) for p in space),
        chance(space, lambda *p: score(*p) == 5),
        chance(space, lambda *p: score(*p) >= 6),
        chance(space, lambda n, a, b: score(n, a, b) == n * 2),
    ],
    "What is the highest possible score?|8|6|Maximise both contributions.|Use two heads.|4 + 4 = 8.|The maximum is 8.",
    "Find the chance of a score of 5.|3/16|1/8|Count the two orders of a single head.|Pair each head count with a spinner value.|A 3 with one head gives two outcomes and a 1 with two heads gives one.|Three of 16 give 3/16.",
    "Find the chance of scoring at least 6.|5/16|1/4|Split by number of heads.|One head requires a 4.|One head gives two outcomes. Two heads allow 2, 3 or 4, giving three more.|Five of 16 give 5/16.",
    "Find the chance that the score is twice the spinner number.|3/16|1/4|The added points must equal the spinner value.|Zero is not on the spinner.|A 2 with one head or a 4 with two heads gives three outcomes.|The probability is 3/16.",
)

orders = list(permutations("ABCD"))
adj = [s for s in orders if abs(s.index("A") - s.index("B")) == 1]
add(
    "5-785",
    4,
    "Four seats in a row",
    "An, Ben, Cai and Dev sit in a row. All seating orders are equally likely.",
    [
        len(orders),
        F(len(adj), 24),
        F(sum(abs(s.index("C") - s.index("D")) == 1 for s in adj), 24),
        F(sum(s[0] in "AB" for s in adj), len(adj)),
        F(sum(s.index("A") < s.index("B") and s.index("C") < s.index("D") for s in orders), 24),
    ],
    "How many orders are possible?|24|16|Fill seats from left to right.|Choices decrease by one.|4 × 3 × 2 × 1 = 24.|There are 24 orders.",
    "Find the chance An and Ben sit together.|1/2|1/3|Count the possible adjacent seat pairs.|Allow both orders in each pair.|Three locations, two orders for An and Ben and two orders for the others give 12.|12/24 = 1/2.",
    "Find the chance An sits next to Ben and Cai sits next to Dev.|1/3|1/4|Both pairs must fit.|The middle two seats cannot form a pair here.|Choose which pair goes first and the order inside each pair. This gives 2 × 2 × 2 = 8.|8/24 = 1/3.",
    "Among orders where An and Ben sit together, what fraction have one of them in the leftmost seat?|1/3|1/2|Compare the three locations of their pair.|Only one location includes that seat.|Four of the twelve orders use the first two seats for An and Ben.|4/12 = 1/3.",
    "Find the chance that An is left of Ben and Cai is left of Dev, with no requirement to sit together.|1/4|1/3|First choose two seats for An and Ben.|Both internal orders are fixed.|The six choices of seats for An and Ben each give exactly one order.|6/24 = 1/4.",
)

if __name__ == "__main__":
    raise SystemExit(bank.run())
