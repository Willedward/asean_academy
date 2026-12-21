"""Round 5 • Secondary 1 data handling. Enumerate feasible tables and scales."""

from fractions import Fraction as F

from stage3_round5 import Round, unique

bank = Round(1, "s1")
add = bank.add
R = range(1, 401)
x = unique(t for t in range(41) if 2 * (40 - t) + 3 * t == 94)
add(
    "4-019",
    4,
    "Borrowers counted more than once",
    "Each of 40 readers borrowed either two or three different books from a display of three titles. The borrowing table shows 32 readers for A, 33 for B and 29 for C. Each reader is counted once for each title they borrowed.",
    [x],
    "How many readers borrowed all three titles?|14|27|Count the entries made by one reader.|Give each reader two entries first.|There are 94 entries. Two each would make 80, and each reader of all three adds exactly one extra entry.|94 − 80 = 14 readers.",
)

x = unique(n for n in R if 70 <= n <= 90 and n % 8 == 0 and n % 5 == 0)
add(
    "4-020",
    4,
    "A smudged survey total",
    "A pie chart shows how between 70 and 90 pupils travel to school. Each chose one mode. The cycling sector is 135° and the walking sector is 72°. The rest go by bus or car. The bus count is one more than twice the car count.",
    [unique(b for b in R if b == 2 * (x - 3 * x // 8 - x // 5 - b) + 1)],
    "How many pupils go by bus?|23|22|Use the fact that every sector counts whole pupils.|Which totals allow both 3/8 and 1/5 of the pupils to be whole numbers?|The total is a multiple of 8 and 5, hence 80. After 30 cyclists and 16 walkers, 34 remain. If c travel by car then 3c + 1 = 34, giving c = 11.|The bus count is 23.",
)

add(
    "4-021",
    4,
    "The missing age boundary",
    "A grouped bar chart records 9, 14, 11 and 6 pupils in the age bands 10–11, 12–13, 14–15 and 16–17. Only these totals survive. A new pie chart must show the share aged 13 to 15 inclusive, using ages in completed years.",
    [F(14, 40) * 360],
    "What is the difference in degrees between the largest and smallest possible angles of that sector?|126|225|Identify the band cut by the new boundary.|Consider both extreme splits of the band.|All 11 in the third band count. Between 0 and 14 in the second band can be 13, so the range spans 14 pupils.|The difference is 14/40 × 360° = 126°.",
)

a = unique(x for x in range(31) if x + 2 * (30 - x) == 38)
add(
    "4-707",
    3,
    "A double entry on the register",
    "Of 30 pupils each joins art, music or both. The two club rolls contain 38 names in total, counting a pupil twice if on both rolls. Art has six more members than music.",
    [a, (38 + 6) // 2 - (30 - a)],
    "How many pupils join only one club?|22|8|Count each pupil once to start.|What accounts for every extra name?|The 8 extra names represent 8 pupils on both rolls.|30 − 8 = 22 join only one.",
    "How many join art only?|14|22|Find the size of the full art roll.|Remove those counted on both rolls.|Art has (38 + 6)/2 = 22 members.|Art only has 22 − 8 = 14.",
)

x = unique(i for i in R if i + 2 * i + 4 * i + 8 * i == 180)
add(
    "4-709",
    3,
    "A cumulative line graph",
    "A line graph shows the cumulative number of orders at the end of each of four days, starting from zero. The four plotted totals add to 180. Each plotted total after the first is twice the preceding total.",
    [4 * x - 2 * x, F(8 * x - 4 * x, 8 * x) * 100],
    "How many orders came in on day 3 alone?|24|48|The plotted points include earlier sales.|Express the four heights as multiples of the first.|The heights are in the ratio 1 to 2 to 4 to 8. One part is 180 ÷ 15 = 12.|Day 3 adds 48 − 24 = 24 orders.",
    "What percentage of all four days’ orders arrived on day 4?|50|80|Use the final cumulative total.|Subtract day 3’s height.|The last day adds 96 − 48 = 48.|That is 50% of 96.",
)

x = unique(i for i in R if i % 4 == 0 and 11 * F(i, 4) + 4 * i + F(3 * i, 2) == 99)
add(
    "4-710",
    3,
    "The lost pictogram key",
    "In a pictogram a full wheel stands for the same number of bicycles in every row. Row A shows two and three quarter wheels, B four wheels and C one and a half wheels. The total is 99 bicycles.",
    [x, 4 * x - 11 * x // 4, unique(i for i in R if 2 * (4 * x - i) == 3 * x + 2 * i)],
    "How many bicycles does one full wheel represent?|12|9|Use a smaller symbol as your unit.|Count quarter wheels.|There are 11 + 16 + 6 = 33 quarters. Each represents 3 bicycles.|One full wheel represents 12.",
    "How many more bicycles are in B than A?|15|12|Compare quarter wheels.|There are five extra quarters.|Five groups of three give 15.|B has 15 more.",
    "How many bicycles must move from B to C to equalise those rows?|15|30|Each move affects both rows.|The gap closes by two.|B and C have 48 and 18.|Move (48 − 18)/2 = 15.",
)

unit, mango = unique(
    (k, b)
    for k in R
    if 15 * k < 100
    for a in [2, 3, 4, 6]
    for b in [2, 3, 4, 6]
    if (b - a) * k == 18
)
add(
    "4-711",
    4,
    "An unlabelled sector",
    "A pie chart shows four fruit choices. The sector angles are in the ratio 2 to 3 to 4 to 6 in increasing order. Mango was chosen by 18 more pupils than pear. Each pupil made one choice and there were fewer than 100 pupils.",
    [15 * unit, mango * 360 // 15],
    "Find the total number of pupils.|90|60|Each ratio part must count a whole number of pupils.|Test which possible gaps between ratio terms can account for 18.|There are 15 parts. With fewer than 100 pupils, one part is at most 6. Only the gap of 3 with 6 per part works.|Thus there are 90 pupils.",
    "Find the angle of the mango sector in degrees.|144|72|Identify the pair three parts apart.|Mango is the larger of those two.|The only pair is 3 and 6, so mango takes 6 parts.|Its angle is 6/15 × 360° = 144°.",
)

splits = [(x, y) for x in range(9) for y in range(13) if x + y == 10]
add(
    "4-715",
    4,
    "Reclassifying parcels",
    "A table groups 8 parcels from 0 to under 2 kg, 12 from 2 to under 4 kg and 5 from 4 to under 6 kg. A second tally says exactly 10 parcels are from 1 to under 3 kg.",
    [max(y for x, y in splits), min(y for x, y in splits), max(17 - y for x, y in splits)],
    "What is the largest possible number from 2 to under 3 kg?|10|12|Compare the two groupings.|Every parcel here is in the second tally.|All ten tallied parcels can be in this group.|The maximum is 10.",
    "What is the smallest possible number from 2 to under 3 kg?|2|0|How many can be below 2 kg?|Use all eight places in the first group.|At most 8 of the 10 can be below 2 kg.|At least 2 remain, and this is possible.",
    "At most how many parcels weigh at least 3 kg?|15|17|Keep as few as possible below 3 kg.|Consider the upper part of the middle group.|At most 12 − 2 = 10 in the middle group can qualify.|With the last 5 that makes 15.",
)

x = unique(i for i in range(1, 240) if 3 * i + 5 * (240 - i) == 10 * 108)
add(
    "4-717",
    3,
    "Two sports surveys",
    "A pair of pie charts shows that 30% of School A and 50% of School B chose swimming. Across the two schools, 108 of 240 pupils chose it. Each pupil chose one sport.",
    [x, F(5 * (240 - x), 10) - F(3 * x, 10)],
    "How many pupils were surveyed at School A?|60|120|Imagine both schools at the higher percentage.|How many swimmers are missing from that estimate?|Half of 240 is 120. The shortfall of 12 comes from the 20 percentage point gap for A.|12 ÷ 0.2 = 60 pupils.",
    "How many more swimmers were there at B than at A?|72|48|Use each school’s own total.|Subtract the two counts.|B has 90 swimmers and A has 18.|The difference is 72.",
)

x = unique(k for k in R if F(360 * 13, k) > 90 and F(360 * 12, k) <= 90 and k % 5 == 0)
add(
    "4-719",
    4,
    "Reconstructing the full vote",
    "A bar chart lists 13 votes for red and 12 for blue. The other colours are not shown. On the corresponding pie chart, red occupies more than a right angle but blue occupies at most a right angle. The total number of votes is a multiple of five.",
    [x, 360 * (x - 25) // x],
    "How many votes were cast?|50|25|A right angle represents one quarter.|Bound the total from both colours.|Blue requires at least 48 votes in all, while red requires fewer than 52.|Only 50 is divisible by five.",
    "What combined angle in degrees would the omitted colours occupy?|180|90|The bar chart is incomplete.|Find their share of the full vote.|The omitted 25 votes make up half the total.|Their angle is 180°.",
)

add(
    "4-721",
    3,
    "A forest of oversized trees",
    "In a pictogram, the second tree is drawn three times as wide and three times as tall as the first, with the same shape. Its height correctly shows the change in the number of trees planted. A reader instead uses the areas and reports an increase of 640 trees, using the correct starting number.",
    [9, 640 // 8, 640 // 8 * 2],
    "How many times as large is the second picture’s area?|9|3|Consider both dimensions.|Combine the two scale factors.|Area scales by 3 × 3.|The factor is 9.",
    "How many trees were actually planted in the first year?|80|320|The reader reported an increase.|Subtract the original one share from nine shares.|Eight original shares correspond to 640.|The first year had 80.",
    "By how many trees did planting really increase?|160|240|Return to the height key.|An increase excludes the starting value.|Height gives 3 × 80 = 240.|The increase was 240 − 80 = 160.",
)

add(
    "4-722",
    4,
    "Two equally steep lines",
    "Two rising line segments on a cumulative distance–time chart have the same printed length and slope. The first covers 2 hours and the second covers 5 hours because the horizontal scale changes. The vertical scale is constant. The total distance covered in these two periods is 80 km.",
    [80 // 2, F(40, 2) - F(40, 5), F(5, 2) * 100],
    "How far in kilometres did the traveller go during the second period?|40|50|Which axis keeps its scale?|Equal rises mean equal distances.|Both rises are equal and together represent 80 km.|Each represents 40 km.",
    "By how many km/h was the first average speed greater?|12|0|Use the actual durations.|Do not use printed slopes.|The speeds are 20 and 8 km/h.|The difference is 12 km/h.",
    "With a uniform time scale, what percentage of the first segment’s horizontal width should the second span?|250|150|Compare elapsed times.|Use the first width as the base.|The width ratio should be 5/2.|That is 250%.",
)

add(
    "5-008",
    4,
    "A misleading fundraising poster",
    "Two bars show donations on the same linear scale. The taller bar is four times the visible height of the shorter. If the axis started 20 dollars lower, with both donations unchanged, the taller bar would look twice as high as the shorter. The donations total 170 dollars.",
    [
        unique(
            b
            for b in range(86)
            if (170 - 2 * b) % 5 == 0
            and 4 * ((170 - 2 * b) // 5) + 20 == 2 * ((170 - 2 * b) // 5 + 20)
        )
    ],
    "At what dollar value did the axis originally start?|60|50|Measure each visible height in dollars above the baseline.|Moving the baseline adds 20 to each height.|If the shorter visible amount is x, then 4x + 20 = 2(x + 20), giving x = 10. The two visible amounts total 50.|The other 120 dollars count the baseline twice. It starts at 60 dollars.",
)

tables = [
    (a, b, c)
    for a in range(31)
    for b in range(31)
    for c in range(31)
    if a + b + c == 30 and a + 2 * b + 3 * c == 58 and a == 2 * c
]
a, b, c = unique(tables)
add(
    "5-708",
    3,
    "Entries on three registers",
    "Each of 30 pupils attends one, two or three workshops. There are 58 attendance entries in all. Twice as many pupils attend just one workshop as attend all three.",
    [c, b, b * 2],
    "How many attend all three workshops?|2|4|Imagine two entries per pupil.|Those attending one and three make opposite adjustments.|Compared with 60, the deficit is 2. Each group of two singles and one triple produces a deficit of one.|Thus 2 pupils attend all three.",
    "How many attend exactly two?|24|26|Exclude the two extreme groups.|The singles are twice the triples.|There are 4 singles and 2 triples.|That leaves 30 − 6 = 24.",
    "How many entries come from pupils attending exactly two workshops?|48|24|Count entries instead of people.|Each contributes twice.|Double the 24 pupils.|They contribute 48 entries.",
)

x = unique(n for n in R if n % 4 == 0 and 360 * (n // 4 + 12) == 120 * (n + 12))
add(
    "5-712",
    3,
    "New voters in a reader poll",
    "In a pie chart, adventure books occupy 90°. After 12 new readers all vote for adventure, that sector becomes 120°. Each reader has one vote. The mystery sector originally measured 135°. No original votes change.",
    [x, 360 * F(x * 135, 360) / (x + 12), unique(k for k in R if 4 * (x // 4 + 12) == x + 12 + k)],
    "How many readers voted originally?|96|144|Which votes stay unchanged?|Compare the shares outside adventure.|Three quarters of the original total equal two thirds of the new total. So 9n = 8(n + 12).|There were 96 readers.",
    "What is the new mystery angle in degrees?|120|135|Keep the mystery count fixed.|Only its share changes.|Originally 135/360 of the readers chose mystery.|The new angle is 135 × 96/108 = 120°.",
    "How many further readers, all choosing other genres, would return adventure to 90°?|36|12|Keep the adventure count at 36.|It must become a quarter again.|The total must become 144.|That needs 144 − 108 = 36 readers.",
)

x = unique(v for v in range(11) if 2 * v + 3 * (10 - v) == 26)
add(
    "5-713",
    3,
    "Missing bars on a scoreboard",
    "A bar chart shows the number of matches in which a team scored 0, 1, 2 or 3 goals. The first two bars show 3 and 7 matches. There were 20 matches and 33 goals in all. No match had more than three goals.",
    [x, 10 - x, unique(i for i in R if 3 * i + 33 == 2 * (20 + i)), 7 + 2 * x],
    "How many matches had two goals?|4|6|First remove the known matches and goals.|Imagine every hidden match had three goals.|Ten matches account for 26 goals. Against a possible 30 there is a deficit of four.|Each two-goal match loses one, so there were 4.",
    "How many matches had three goals?|6|4|Use the remaining matches.|Ten matches are split between the missing bars.|Remove four from ten.|Six had three goals.",
    "How many more three-goal matches would make the total goals exactly twice the number of matches?|7|14|Track the gap to the moving target.|Each match adds three goals but raises the target by two.|The gap is 40 − 33 = 7 and closes by one per match.|Seven matches are needed.",
    "How many goals came from matches with fewer than three goals?|15|14|Use goal counts as weights.|The zero bar contributes nothing.|7 + 2 × 4 = 15.|They contributed 15 goals.",
)

x = unique(i for i in R if 3 * i == 2 * (i + 8))
add(
    "5-716",
    4,
    "Counting households through children",
    "In a village every family has either two or three children. Every child lists their number of siblings once in a survey. The table has equally many entries for one sibling and two siblings. There are eight more two-child families than three-child families.",
    [x, x + 8, 6 * x],
    "How many three-child families are there?|16|8|Families do not all contribute the same number of replies.|Compare the number of children in each group.|For x larger families the two counts are 3x and 2(x + 8). Equating gives x = 16.|There are 16 three-child families.",
    "How many two-child families are there?|24|16|Use the difference in family counts.|Add eight.|16 + 8 = 24.|There are 24.",
    "How many entries are in the survey?|96|48|Count both groups of children.|They contribute equally.|Each group contributes 3 × 16 = 48 entries.|There are 96 in total.",
)

x = unique(k for k in R if k % 2 == 0 and 7 * k // 2 + 18 == 5 * k)
add(
    "5-718",
    4,
    "Finding the largest pictogram key",
    "A pictogram uses only whole and half stars. In row A there are three and a half stars, in row B five stars. Row B represents 18 more visitors than A. A redesign must show exactly the same counts with the largest possible whole number of visitors per star.",
    [x, max(k for k in R if 7 * x % k == 0 and 10 * x % k == 0), 7 * x // 12 + 10 * x // 12],
    "How many visitors did one original star stand for?|12|9|Compare the two rows.|The difference is three half-stars.|Three halves mean 18 visitors, so a half means 6.|A full star means 12.",
    "How many visitors can one new star represent at most?|12|6|The half-star is the smallest allowed drawing.|The full-star value must divide twice each visitor count.|The counts are 42 and 60. The largest common factor of 84 and 120 is 12.|A full star can represent at most 12.",
    "How many half-star units are used in total with this largest key?|17|9|Count each full star as two units.|Use the total number of visitors.|There are 102 visitors, six per unit.|That gives 17 units.",
)

add(
    "5-720",
    4,
    "Two budgets shown as pies",
    "Two equal-sized pie charts show a club’s spending in successive years. In year one equipment occupies 120° and travel 90°. In year two equipment occupies 90° and travel 108°. The amount spent on equipment is unchanged.",
    [
        F(120, 90),
        F(108 * 120, 90 * 90),
        unique(i for i in R if F(i * 3, 10) * F(4, 3) - F(i, 4) == 54),
    ],
    "What fraction of the first year’s total is the second year’s total?|4/3|3/4|Equal circles can represent different amounts.|Use the matching equipment amounts.|A third of year one equals a quarter of year two.|Year two is 4/3 of year one.",
    "What fraction of the first travel bill is the second travel bill?|8/5|6/5|Compare both the angles and the annual totals.|Use the total multiplier from the first part.|The ratio is (108/90) × (4/3).|This gives 8/5.",
    "If travel cost 54 dollars more in year two, what was the entire first-year budget in dollars?|360|90|The increase is a fraction of the first travel bill.|Recover travel spending before total spending.|The increase is 3/5 of the first travel bill, so that bill was 90 dollars.|It was a quarter of the budget, giving 360 dollars.",
)

if __name__ == "__main__":
    raise SystemExit(bank.run())
