/* ------------------------------------------------------------------------------------------------
 * Short titles for children (Impeccable critique, 8 Nov 2026, decided by Alvaro).
 * The syllabus names lessons in full ("Increasing or decreasing a quantity by a given percentage, including the
 * concept of percentage point"). Students see a short title of 2 to 6 words instead ("Percentage increase and
 * decrease"); the full syllabus line stays available as a small second line in lessons and in parent reports.
 *
 * Keys are the content's own ids: maths lessons by island key and lesson number ("n3-lesson-04", "l2n5-lesson-01"),
 * maths islands by island key ("g5"), English lessons by stable key ("e5-lesson-05") and English modules by code
 * ("E5"). Anything without an entry keeps its original title (the helpers fall back), so a new lesson never shows
 * blank. lib/child-titles.test.ts checks every short title is under 40 characters.
 * DRAFT wording by Claude, for William's team to check.
 * ---------------------------------------------------------------------------------------------- */

/** Maths lessons, keyed `${islandKey}-lesson-${nn}` (the same keys as content/course-summary.json). */
export const MATHS_LESSON_TITLES: Readonly<Record<string, string>> = {
  /* N1 Numbers and their operations */
  "n1-lesson-01": "Primes and prime factors",
  "n1-lesson-02": "HCF, LCM, squares and roots",
  "n1-lesson-04": "Using a calculator",
  "n1-lesson-07": "Rounding and estimating",
  /* N2 Ratio and proportion */
  "n2-lesson-01": "Ratios with fractions and decimals",
  "n2-lesson-02": "Simplifying ratios",
  "n2-lesson-03": "Ratio word problems",
  /* N3 Percentage */
  "n3-lesson-01": "One amount as a percentage",
  "n3-lesson-02": "Comparing with percentages",
  "n3-lesson-03": "Percentages over 100%",
  "n3-lesson-04": "Percentage increase and decrease",
  "n3-lesson-05": "Finding the original amount",
  "n3-lesson-06": "Percentage word problems",
  /* N4 Rate and speed */
  "n4-lesson-01": "Rate, speed and average speed",
  "n4-lesson-02": "Changing speed units",
  "n4-lesson-03": "Rate and speed problems",
  /* N5 Algebraic expressions and formulae */
  "n5-lesson-01": "Letters for numbers",
  "n5-lesson-02": "Reading algebra",
  "n5-lesson-03": "Substituting into formulas",
  "n5-lesson-04": "Writing algebra from stories",
  "n5-lesson-05": "Number patterns and the nth term",
  "n5-lesson-06": "Adding and subtracting terms",
  "n5-lesson-07": "Simplifying expressions",
  "n5-lesson-08": "Brackets and common factors",
  /* N6 Functions and graphs */
  "n6-lesson-01": "Coordinates on a grid",
  "n6-lesson-02": "Plotting pairs of numbers",
  "n6-lesson-03": "Straight-line graph rules",
  "n6-lesson-04": "Drawing straight-line graphs",
  "n6-lesson-05": "Gradient: how steep a line is",
  /* N7 Equations and inequalities */
  "n7-lesson-01": "What an equation is",
  "n7-lesson-02": "Solving equations",
  "n7-lesson-03": "Equations with fractions",
  "n7-lesson-04": "Writing equations to solve problems",
  /* G1 Angles, triangles and polygons */
  "g1-lesson-01": "Types of angles",
  "g1-lesson-02": "Angles on lines and points",
  "g1-lesson-03": "Angles and parallel lines",
  "g1-lesson-04": "Triangles, quadrilaterals and polygons",
  "g1-lesson-05": "Sorting special quadrilaterals",
  "g1-lesson-06": "Angles inside and outside polygons",
  "g1-lesson-07": "Constructing shapes",
  /* G5 Mensuration */
  "g5-lesson-01": "Parallelograms and trapeziums",
  "g5-lesson-02": "Area and perimeter of combined shapes",
  "g5-lesson-03": "Prisms and cylinders",
  "g5-lesson-04": "Changing area and volume units",
  "g5-lesson-05": "Combined solids",
  /* S1 Data handling and analysis */
  "s1-lesson-01": "Collecting and sorting data",
  "s1-lesson-02": "Reading tables and charts",
  "s1-lesson-03": "Choosing the right chart",
  "s1-lesson-04": "Spotting misleading charts",
  /* Level 2 */
  "l2n2-lesson-01": "Map scales",
  "l2n5-lesson-01": "Expanding brackets",
  "l2n5-lesson-02": "Changing the subject",
  "l2n5-lesson-03": "Finding an unknown in a formula",
  "l2n5-lesson-04": "Special algebra patterns",
  "l2n5-lesson-05": "Factorising linear expressions",
  "l2n5-lesson-06": "Factorising quadratics",
  "l2n5-lesson-07": "Multiplying algebraic fractions",
  "l2n5-lesson-08": "Adding algebraic fractions",
  "l2n6-lesson-01": "Quadratic rules",
  "l2n6-lesson-02": "Quadratic graphs",
  "l2n7-lesson-01": "Equations and inequalities",
  "l2n7-lesson-02": "Solving inequalities",
  "l2n7-lesson-03": "Graphs of two-unknown equations",
  "l2n7-lesson-04": "Simultaneous equations",
  "l2n7-lesson-05": "Solving quadratics by factorising",
  "l2n7-lesson-06": "Writing a pair of equations",
  "l2g2-lesson-03": "Similar triangles and polygons",
  "l2g2-lesson-04": "Enlarging and shrinking shapes",
  "l2g2-lesson-05": "Congruence and similarity problems",
  "l2g4-lesson-01": "Using Pythagoras' theorem",
  "l2g4-lesson-02": "Is it a right-angled triangle?",
  "l2g4-lesson-03": "Sine, cosine and tangent",
  "l2g5-lesson-01": "Pyramids, cones and spheres",
  "l2s1-lesson-01": "Dot diagrams and histograms",
  "l2s1-lesson-02": "Choosing the right chart",
  "l2s1-lesson-03": "Spotting misleading charts",
  "l2s1-lesson-04": "Mean, mode and median",
  "l2s1-lesson-05": "Using mean, mode and median",
  "l2s1-lesson-06": "Mean of grouped data",
  "l2s2-lesson-01": "Probability: measuring chance",
  "l2s2-lesson-02": "The chance of one event",
};

/** Maths islands (topics), keyed by island key. Only the ones whose syllabus name is jargon. */
export const MATHS_ISLAND_TITLES: Readonly<Record<string, string>> = {
  n5: "Algebra and formulas",
  g5: "Area and volume",
  s1: "Data and charts",
  l2n5: "Algebra and formulas",
  l2g5: "Area and volume",
  l2s1: "Data and charts",
};

/** English lessons, keyed by stable key. Only the ones whose catalogue title is jargon. */
export const ENGLISH_LESSON_TITLES: Readonly<Record<string, string>> = {
  "e0-lesson-02": "Starting check",
  "e0-lesson-03": "Learn from your mistakes",
  "e1-lesson-01": "Guess meaning from nearby words",
  "e1-lesson-02": "Word types and word families",
  "e1-lesson-03": "Word parts: start, middle, end",
  "e1-lesson-04": "Picking the exact word",
  "e1-lesson-05": "Words that go together",
  "e1-lesson-06": "When you meet a new word",
  "e2-lesson-01": "Where sentences start and end",
  "e2-lesson-02": "Words that match and point back",
  "e2-lesson-03": "Tenses and point of view",
  "e2-lesson-04": "Building describing phrases",
  "e2-lesson-05": "Small words: in, on, at",
  "e2-lesson-06": "Linking ideas: because, but, so",
  "e3-lesson-02": "Check the grammar fits",
  "e3-lesson-03": "Check the meaning fits",
  "e3-lesson-04": "Check the whole story",
  "e4-lesson-01": "Gaps for small words",
  "e4-lesson-02": "Gaps for the right word form",
  "e4-lesson-03": "Gaps for words that go together",
  "e4-lesson-04": "Gaps that link sentences",
  "e4-lesson-05": "Timed gap practice",
  "e5-lesson-02": "This, that, these, those",
  "e5-lesson-03": "Word meaning in the passage",
  "e5-lesson-04": "Find the proof in the text",
  "e5-lesson-05": "Read between the lines",
  "e5-lesson-07": "Timing two passages",
  "e6-lesson-01": "Understand the question",
  "e6-lesson-02": "Find good ideas",
  "e6-lesson-03": "Pick and order your ideas",
  "e6-lesson-04": "Find your main point",
  "e7-lesson-02": "Add details and examples",
  "e7-lesson-03": "Link ideas smoothly",
  "e8-lesson-01": "Choosing exact words",
  "e8-lesson-02": "Mix up your sentences",
  "e8-lesson-03": "Show how ideas connect",
  "e8-lesson-04": "Fix the biggest things first",
  "e8-lesson-05": "My mistakes list",
  "e9-lesson-01": "Personal and reflective writing",
  "e9-lesson-04": "Plan and write faster",
  "e9-lesson-05": "Full practice paper",
};

/** English modules (harbour stops), keyed by module code. */
export const ENGLISH_MODULE_TITLES: Readonly<Record<string, string>> = {
  E0: "Getting started",
  E1: "Words you can use anywhere",
  E2: "Building clear sentences",
  E3: "Fill gaps from a word bank",
  E4: "Fill gaps with your own words",
  E5: "Reading and understanding",
  E6: "From question to plan",
  E7: "Strong paragraphs",
  E8: "Clear, accurate writing",
  E9: "Essay types and timed writing",
};

const pick = (map: Readonly<Record<string, string>>, key: string | undefined, full: string) => (key && map[key]) || full;

/** The maths lesson key the content uses: island "n3", lesson index 3 is "n3-lesson-04". */
export const mathsLessonKey = (islandKey: string, index: number) => `${islandKey}-lesson-${String(index + 1).padStart(2, "0")}`;

/** A maths lesson's short title for students; the full title when there is no short one. */
export function mathsLessonTitle(islandKey: string, index: number, full: string): string {
  return pick(MATHS_LESSON_TITLES, mathsLessonKey(islandKey, index), full);
}
/** A maths island's short title for students; the full title when there is no short one. */
export function mathsIslandTitle(islandKey: string, full: string): string {
  return pick(MATHS_ISLAND_TITLES, islandKey, full);
}
/** An English lesson's short title for students; the full title when there is no short one. */
export function englishLessonTitle(stableKey: string | undefined, full: string): string {
  return pick(ENGLISH_LESSON_TITLES, stableKey, full);
}
/** An English module's short title for students; the full title when there is no short one. */
export function englishModuleTitle(code: string | undefined, full: string): string {
  return pick(ENGLISH_MODULE_TITLES, code, full);
}
/** True when the student sees a different title, so the screen can show the syllabus line under it. */
export const differs = (short: string, full: string) => short.trim() !== full.trim();
