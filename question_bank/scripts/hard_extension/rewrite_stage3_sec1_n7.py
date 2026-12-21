"""Round 5 • Secondary 1 equations. Independent arithmetic and finite searches."""

from fractions import Fraction as F

from stage3_round5 import Round, unique

bank = Round(1, "n7")
add = bank.add
R = range(1, 501)

add(
    "4-016",
    3,
    "Queues at the ferry",
    "A passenger in a single queue counts twice as many people ahead as behind. After 21 people board and leave the queue, there are twice as many behind as ahead. Nobody else moves in or out.",
    [unique(3 * b + 1 for b in R if 2 * (2 * b - 21) == b)],
    "How many people were in the queue at first, including the passenger?|43|42|Which count stays fixed?|Use the number behind as the unknown.|With b behind, there were 2b ahead. Now b = 2(2b − 21), so b = 14.|Including the passenger gives 28 + 14 + 1 = 43.",
)

x = unique(i for i in R if F(i, 6) - F(i, 9) == 20)
add(
    "4-702",
    4,
    "One train at two speeds",
    "A train takes 20 seconds longer to clear a tunnel at 6 m/s than at 9 m/s. At 9 m/s it takes 12 seconds to pass a signal post.",
    [x, x - 9 * 12],
    "How far does the front of the train travel while the whole train passes through the tunnel, in metres?|360|180|Consider where the front ends up.|Both speeds cover the same distance.|For distance d, d/6 − d/9 = 20. Multiply by 18 to get 3d − 2d = 360.|The front travels 360 m.",
    "Find the length of the tunnel in metres.|252|360|What passes the fixed post?|The front must go beyond the exit.|The train is 9 × 12 = 108 m long.|The tunnel is 360 − 108 = 252 m.",
)

x = unique(i for i in R if F(i + 5, 3) - F(i - 1, 4) == 4)
add(
    "4-707",
    3,
    "Ink on the right side",
    "A pupil copies (x + 5)/3 − (x − 1)/4 = 4. The original had a plus sign between the fractions and a different right side, but exactly the same solution.",
    [F(x + 5, 3) + F(x - 1, 4), 2 * F(x - 1, 4)],
    "What was the original right side?|16|12|Work with the legible equation first.|Clear both denominators together.|4(x + 5) − 3(x − 1) = 48 gives x = 25.|The sum is 10 + 6 = 16.",
    "Keeping the plus sign, by how much must the right side fall if the second numerator changes from x − 1 to 1 − x and the solution stays fixed?|12|6|Compare the old term with the new term.|A change of sign crosses zero.|The second term changes from 6 to −6.|The fall is 12.",
)

x = unique(i for i in R if F(i, 12) + F(60 - i, 20) == 4)
add(
    "4-708",
    3,
    "Two surfaces on a cycle track",
    "A cyclist covers a 60 km route in 4 hours, riding at 12 km/h on gravel and 20 km/h on sealed road. There are no stops.",
    [x, unique(i for i in R if F(x, i) + F(60 - x, 20) == F(7, 2))],
    "How many kilometres are gravel?|30|15|Compare with a journey entirely on sealed road.|Each gravel kilometre costs extra time.|All sealed would take 3 hours. The extra hour equals x(1/12 − 1/20) = x/30.|So x = 30 km.",
    "On the same route the sealed speed stays fixed. What constant gravel speed in km/h saves half an hour overall?|15|14|Keep the sealed time fixed.|Only gravel time falls.|The gravel now takes 3.5 − 30/20 = 2 hours.|Its speed is 30/2 = 15 km/h.",
)

x = unique(i for i in R if 4 * i + 6 == 6 * (i - 2) - 2)
add(
    "4-711",
    3,
    "A rehearsal room",
    "Four pupils per bench leave six standing. If two benches are removed, six pupils per remaining bench leave two places empty.",
    [4 * x + 6, (4 * x + 10) // 5],
    "How many pupils are there?|46|40|Count pupils in two ways.|Empty places are subtracted from capacity.|For b benches, 4b + 6 = 6(b − 2) − 2, so b = 10.|There are 46 pupils.",
    "If each bench seats five, what is the fewest benches needed for all the pupils?|10|9|A partly filled bench counts.|Test the smaller whole number.|Nine benches seat only 45.|Ten are needed.",
)

add(
    "4-715",
    4,
    "Two readings of a smudge",
    "An equation reads a(x − 3) + 8 = 4x + b, where a and b are constants.",
    [
        unique(a for a in R if a * (2 - 3) + 8 - 4 * 2 == a * (5 - 3) + 8 - 4 * 5),
        8 - 4 * 3,
        unique(a for a in R if a * (5 - 3) + 8 == 4 * 5 + 2),
    ],
    "If both 2 and 5 solve the equation, find a.|4|3|Compare the two substitutions.|The constant terms disappear on subtraction.|Increasing x by 3 raises the two sides by 3a and 12.|So a = 4.",
    "For this same equation, find b.|-4|4|Substitute either solution.|Use x = 2.|−4 + 8 = 8 + b.|Thus b = −4.",
    "A different copy has b = 2 and solution x = 5. Find its value of a.|7|4|This is a new pair of constants.|Keep the brackets.|2a + 8 = 22.|So a = 7.",
)

add(
    "4-716",
    3,
    "Two balances",
    "For the same value of x, (x + 2)/5 and (x − 4)/3 give the same reading.",
    [
        unique(i for i in R if 3 * (i + 2) == 5 * (i - 4)),
        unique(k for k in R if F(k, 5) == F(k, 3) - 2),
    ],
    "Find x.|13|11|The readings have a common value.|Write the two numerators as five and three copies of it.|Their difference is 6, so two copies equal 6 and one equals 3.|Then x = 15 − 2 = 13.",
    "Increase x by a positive whole number k. The first reading now rises by two less than the second. Find k.|15|10|Compare changes, not final readings.|Each rise is a fraction of k.|k/3 − k/5 = 2.|Thus 2k = 30 and k = 15.",
)

add(
    "4-717",
    4,
    "A moving walkway",
    "At a steady walking pace, Lin takes 4 minutes to cross a moving walkway in its direction and 6 minutes against it. The belt speed is constant.",
    [unique(i for i in R if F(1, 4) - F(1, 6) == F(2, i)), F(2, 1) / (F(1, 4) + F(1, 6)) * 60],
    "How many minutes would a person standing still on the moving belt take to cross?|24|12|Use one walkway length as the unit.|Reversing direction changes the belt contribution twice.|The two rates differ by 1/4 − 1/6 = 1/12, twice the belt rate.|The belt moves 1/24 length per minute, taking 24 minutes.",
    "How many seconds would Lin take to walk across with the belt stopped?|288|300|Cancel the effect of the belt.|Average the rates.|The walking rate is (1/4 + 1/6) ÷ 2 = 5/24 length per minute.|The time is 24/5 × 60 = 288 seconds.",
)

x = unique(i for i in R if 12 * (i - 9) == 9 * i + 18)
add(
    "4-720",
    3,
    "A damaged consignment",
    "A grocer buys pears at 9 cents each. Nine are damaged and cannot be sold. Selling all the rest at 12 cents each gives an overall profit of 18 cents.",
    [x, unique(i for i in R if 12 * (x - i) >= 9 * x > 12 * (x - i - 1))],
    "How many pears were bought?|42|36|Account for the damaged pears too.|Compare with selling every pear.|Without damage the profit would be 18 + 9 × 12 = 126 cents.|At 3 cents each this needs 42 pears.",
    "For another consignment of the same size and prices, what is the largest number that can be lost without making a loss?|10|11|The revenue must cover all costs.|How many sales cover 378 cents?|378/12 = 31.5 so at least 32 must sell.|At most 42 − 32 = 10 can be lost.",
)

add(
    "5-003",
    4,
    "The folded programme",
    "A booklet is made of nested sheets folded in half. Pages are numbered from 1 in order, including both covers. The four page numbers printed on one sheet total 114.",
    [unique(i for i in R if i % 4 == 0 and sum([3, 4, i - 2, i - 3]) == 114)],
    "How many pages are there in the booklet?|56|57|Picture the outer sheet first.|As you go in one sheet, the first two numbers rise as the last two fall.|For n pages the outer sheet has 1, 2, n − 1 and n. Every sheet has this same sum, 2n + 2.|2n + 2 = 114 gives 56 pages.",
)

all_taps = (F(1, 12) + F(1, 15) + F(1, 20)) / 2
add(
    "5-006",
    4,
    "Three taps in pairs",
    "Working at constant rates, taps A and B fill an empty tank in 12 minutes, B and C in 15 minutes, and C and A in 20 minutes.",
    [1 / all_taps, 1 / (all_taps - F(1, 15)), 1 / (all_taps - F(1, 12))],
    "How many minutes would all three need together?|10|5|Measure work in tankfuls per minute.|Count how often each tap appears.|The rates sum to (5 + 4 + 3)/60, counting every tap twice.|Together they fill 1/10 per minute, taking 10 minutes.",
    "Find A’s time alone in minutes.|30|20|Remove the other two rates together.|Which pair excludes A?|A fills 1/10 − 1/15 = 1/30 per minute.|It takes 30 minutes.",
    "Find C’s time alone in minutes.|60|40|Choose a different pair.|Subtract the A and B rate.|C fills 1/10 − 1/12 = 1/60 per minute.|It takes 60 minutes.",
)

rows = [r for n in range(1, 70) for r in range(1, n + 1) if 3 * (3 * n + r) == 207]
add(
    "5-007",
    5,
    "Fences in a row",
    "A row of identical square animal pens shares sides between neighbours. Each side takes three rails. A farmer uses 207 rails in several separate straight rows, with no sides shared between rows.",
    [3 * 3, min(rows), max(rows)],
    "How many rails extend an existing row by one pen?|9|12|One side is already built.|Count the new sides.|Three new sides are needed.|That is 9 rails.",
    "What is the least possible number of rows?|3|1|Each row needs one extra end.|Express 69 sides as three per pen plus ends.|For n pens and r rows, 3n + r = 69, so r must be a positive multiple of 3.|Three rows work with 22 pens, for example 8, 7 and 7.",
    "What is the largest possible number of rows?|15|17|Each row needs at least one pen.|Use the same remainder condition as before.|Each row uses at least four sides so r is at most 17. It must be a multiple of 3.|Fifteen rows work with 18 pens, three doubles and twelve singles.",
)

pump = F(1, 8) - F(1, 12)
leak = F(1, 12) - pump
add(
    "5-008",
    5,
    "Draining a tank",
    "A full tank has a leak of constant rate. One pump running at a constant rate and working with the leak empties it in 12 hours. With two identical pumps and the same leak, it empties in 8 hours. A fresh full tank is drained by the leak alone for a while, then by the leak and three such pumps. It is empty exactly 9 hours after the start.",
    [unique(i for i in range(10) if 9 * leak + 3 * (9 - i) * pump == 1)],
    "For how many hours did the leak act alone?|4|3|Compare the two observed rates to isolate one pump.|The leak acts throughout all nine hours.|One pump drains 1/8 − 1/12 = 1/24 per hour. The leak also drains 1/24. If it acts alone for x hours, 9/24 + 3(9 − x)/24 = 1.|Hence 36 − 3x = 24, giving 4 hours.",
)

x = unique(i for i in R if (i - 4) % 3 == 0 and (i - 4) // 3 + 4 == i // 2 and i % 2 == 0)
add(
    "5-705",
    3,
    "Beads on loan",
    "Red beads are one third of a collection. After four extra red beads are borrowed, exactly half are red.",
    [x - 4, x // 2, unique(i for i in R if 3 * (x // 2 - i) < x <= 3 * (x // 2 - i + 1))],
    "How many beads were there originally?|12|24|Track the beads that are not red.|Their count is two thirds of the old total and half the new.|For original total n, 2n/3 = (n + 4)/2.|Hence 4n = 3n + 12, giving 12.",
    "How many are red after borrowing?|8|6|Include the loan.|Half of the enlarged collection is red.|The new total is 16.|Eight are red.",
    "Instead of returning the loan, some red beads are repainted blue. What is the fewest to repaint so that fewer than one third are red?|3|2|The total stays fixed.|Compare with 16/3.|At most 5 may remain red.|Repaint 8 − 5 = 3.",
)

add(
    "5-709",
    3,
    "Two discounts in dispute",
    "A voucher takes 6 dollars off an item. Applying a one-third discount to the price after using the voucher saves the same total amount as taking one fifth off the original price and then using a 6-dollar voucher plus an extra 2-dollar credit.",
    [unique(i for i in R if F(i - 6, 3) == F(i, 5) + 2), F(30 - 6, 3) * 2, F(15 * 4, 5) - 10],
    "What is the original price in dollars?|30|45|Compare the savings beyond the common voucher.|Only one percentage uses the reduced price.|The equation is (p − 6)/3 = p/5 + 2. Hence 5p − 30 = 3p + 30.|The price is 30 dollars.",
    "How many dollars are paid under the first offer?|16|15|Deduct the voucher first.|Keep two thirds.|The balance is 24 dollars.|Two thirds is 16 dollars.",
    "If the price rises by 15 dollars, how much more in dollars does the second offer cost than the first?|2|3|They start equal.|Compare how much of the rise each passes on.|The extra amounts are 15 × 4/5 and 15 × 2/3.|The difference is 12 − 10 = 2 dollars.",
)


def fill_time(first, second):
    volume = 0
    for seconds in range(1, 1201):
        volume += first if (seconds - 1) % 120 < 60 else second
        if volume >= 2160:
            assert volume == 2160
            return seconds
    raise AssertionError("tank never filled")


duration = fill_time(3, 2)
add(
    "5-710",
    4,
    "A repeating pump cycle",
    "Pump A fills a tank in 12 minutes, B in 18 minutes. Starting with an empty tank, they alternate, A for one minute then B for one minute, at constant rates until the tank is full.",
    [duration, duration // 120, fill_time(2, 3)],
    "How many seconds does filling take?|860|864|Count full two-minute cycles first.|Each cycle fills 5/36 of the tank.|Seven cycles fill 35/36. The last 1/36 takes A one third of a minute.|The total is 840 + 20 = 860 seconds.",
    "How many whole minutes does B run?|7|8|Identify the final pump.|Count complete cycles.|B finishes seven turns.|That is 7 minutes.",
    "If B goes first instead, how many seconds does filling take?|870|860|The complete cycles do not change.|The slower pump now fills the last gap.|B needs 18/36 minute for the last 1/36.|The time is 840 + 30 = 870 seconds.",
)

x = unique(i for i in R if 4 * (2 * i - 72) == 24)
add(
    "5-713",
    4,
    "A game with three purses",
    "Ana, Bo and Chi share 72 tokens. In that order, each takes one turn giving each of the other two as many tokens as that person currently holds. At the end all have equal numbers.",
    [x, unique(i for i in R if 2 * (4 * i - 72) == 24), 72 - x - 21],
    "How many tokens did Ana start with?|39|45|Reverse the last turn first.|A recipient had half their later amount.|Before Chi’s turn the counts were 12, 12, 48. Before Bo’s turn they were 6, 42, 24.|Ana started with 72 − 21 − 12 = 39.",
    "How many did Bo start with?|21|15|Trace Bo’s holding backwards.|Only Bo’s own turn reduced it.|Before Ana’s turn Bo had half of 42.|This gives 21 tokens.",
    "How many did Chi start with?|12|24|Use conservation of tokens.|Subtract the other two starting amounts.|The three amounts total 72.|Chi had 72 − 39 − 21 = 12.",
)

x = unique(i for i in R if 3 * (i - 6) + 6 == 2 * (i + 6) - 6)
add(
    "5-714",
    3,
    "Two birthdays",
    "Six years ago a parent was three times a child’s age. In six years the parent will be twice the child’s age. Their birthdays coincide.",
    [x, 3 * (x - 6) + 6, unique(i for i in R if 3 * (x + i) == 2 * (3 * (x - 6) + 6 + i))],
    "How old is the child now, in years?|18|12|The age gap never changes.|Six years ago the gap was twice the child’s age then.|For current age x, 2(x − 6) = x + 6.|The child is 18.",
    "How old is the parent now?|42|36|Use the earlier birthday.|Advance both ages by six.|3 × 12 + 6 = 42.|The parent is 42.",
    "In how many years will the child be two thirds of the parent’s age?|30|24|Write both ages at the same future date.|Add the same time to each.|3(18 + t) = 2(42 + t).|So t = 30 years.",
)

add(
    "5-718",
    4,
    "A travelling rice mill",
    "Three millers can each finish the same order alone in 3, 4 and 6 hours respectively. They start together at constant rates. One leaves after 45 minutes. The others finish exactly 90 minutes after the start.",
    [
        unique(i for i in (3, 4, 6) if F(3, 2) * F(3, 4) - F(3, 4 * i) == 1),
        F(1, 2) * F(3, 4) * 80,
        80 - 30,
    ],
    "How many hours would the miller who left need alone for the full order?|6|4|Imagine nobody left.|The missing output corresponds to 45 minutes of one miller’s work.|In 90 minutes all three would finish 9/8 of the order. The missing 1/8 is 45 minutes’ work at a rate of 1/6 per hour.|The absent miller would take 6 hours.",
    "For an 80 kg order, how many kilograms were milled in the first half-hour?|30|60|All three were working.|Use their combined rate.|Half an hour gives 3/8 of the order.|That is 30 kg.",
    "How many kilograms of that 80 kg order were processed during the remaining hour?|50|40|Use the original order size.|Subtract the first output.|80 − 30 = 50.|They processed 50 kg.",
)

pairs = [
    (a, b)
    for a in range(1, 10)
    for b in range(1, 10)
    if 10 * b + a - (10 * a + b) == 36 and (10 * a + b) % 13 == 0
]
a, b = unique(pairs)
add(
    "5-721",
    3,
    "The backwards locker number",
    "A two-digit locker number is divisible by 13. Reversing its digits increases it by 36.",
    [10 * a + b, a + b, 9 * (b - a) // 4],
    "Find the original number.|26|37|How does reversing change the place values?|The difference is nine times the digit gap.|The units digit is 4 greater. The candidates are 15, 26, 37, 48 and 59.|Only 26 is divisible by 13.",
    "Find the sum of the original digits.|8|9|Use both digits.|Reversal preserves their sum.|Add the tens and units digits.|The sum is 8.",
    "If the two digits were one apart instead, what would be the positive difference between the number and its reverse?|9|1|Consider one change in the tens place.|The units place offsets part of it.|A change of 10 is offset by 1.|The gap is 9.",
)

add(
    "5-722",
    3,
    "The price on the label",
    "A shop increases a price by 25%. It then discounts the new price by 25%. The final price is 9 dollars below the original.",
    [unique(i for i in R if 15 * i == 16 * (i - 9)), 144 * 5 // 4, F(180 - 144, 180) * 100],
    "Find the original price in dollars.|144|36|The percentages use different bases.|Work with fractions of the original.|The two factors give (5/4)(3/4) = 15/16. The missing sixteenth is 9 dollars.|The original is 144 dollars.",
    "Find the increased price in dollars.|180|153|Return to the original price.|Add one quarter.|One quarter of 144 is 36.|The increased price is 180 dollars.",
    "What percentage discount on the increased price would restore the original price exactly?|20|25|Choose the base for the discount.|Divide the reduction by the higher price.|The required fraction is 36/180 = 1/5.|The discount is 20%.",
)

if __name__ == "__main__":
    raise SystemExit(bank.run())
