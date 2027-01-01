import { GAT_LESSONS } from "./lib/gat-curriculum-data";
/* Course content the map is drawn from: maths islands (from the learning API's topic list), English modules
 * (William's English course plan) and the 8 GAT lessons. Progress lives separately (MapProgress). */
import type { EnglishModule, GatRule, MathsIsland } from "./types";

export const ISLANDS: Omit<MathsIsland, "state" | "lessonsDone">[] = [
  { key: "n1", n: 1, level: 1, code: "N1", title: "Numbers and their operations", lessons: ["Primes and prime factorisation", "HCF, LCM, squares, cubes and roots", "Number sets and operations", "Calculations by hand", "Number lines and ordering", "Inequalities", "Approximation and estimation"] },
  { key: "n2", n: 2, level: 1, code: "N2", title: "Ratio and proportion", lessons: ["Ratios involving rational numbers", "Writing a ratio in its simplest form", "Problems involving ratio"] },
  { key: "n3", n: 3, level: 1, code: "N3", title: "Percentage", lessons: ["Expressing one quantity as a percentage of another", "Comparing two quantities by percentage", "Percentages greater than 100%", "Increasing or decreasing a quantity by a given percentage, including the concept of percentage point", "Reverse percentages", "Problems involving percentages"] },
  { key: "n4", n: 4, level: 1, code: "N4", title: "Rate and speed", lessons: ["Concepts of average rate, speed, constant speed and average speed", "Conversion of units such as kilometres per hour to metres per second", "Problems involving rate and speed"] },
  { key: "n5", n: 5, level: 1, code: "N5", title: "Algebraic expressions and formulae", lessons: ["Using letters to represent numbers", "Interpreting algebraic notation", "Evaluation of algebraic expressions and formulae", "Translation of simple real-world situations into algebraic expressions", "Recognising and representing patterns and relationships by finding an algebraic expression for the nth term", "Addition and subtraction of linear expressions", "Simplification of linear expressions", "Use of brackets and extraction of common factors"] },
  { key: "n6", n: 6, level: 1, code: "N6", title: "Functions and graphs", lessons: ["Cartesian coordinates in two dimensions", "Graph of ordered pairs as a relationship between two variables", "Linear functions y = ax + b", "Graphs of linear functions", "Gradient of a linear graph as the ratio of vertical change to horizontal change"] },
  { key: "n7", n: 7, level: 1, code: "N7", title: "Equations and inequalities", lessons: ["Concept of equation", "Solving linear equations in one variable", "Solving simple fractional equations reducible to linear equations", "Formulating a linear equation in one variable to solve problems"] },
  { key: "g1", n: 8, level: 1, code: "G1", title: "Angles, triangles and polygons", lessons: ["Right, acute, obtuse and reflex angles", "Vertically opposite angles, angles on a straight line and angles at a point", "Angles formed by two parallel lines and a transversal", "Properties of triangles, special quadrilaterals and regular polygons, including symmetry properties", "Classifying special quadrilaterals by their properties", "Angle sum of interior and exterior angles of any convex polygon", "Construction of simple geometrical figures from given data using compasses, ruler, set squares and protractors where appropriate"] },
  { key: "g5", n: 9, level: 1, code: "G5", title: "Mensuration", lessons: ["Area of a parallelogram and trapezium", "Problems involving perimeter and area of composite plane figures", "Volume and surface area of prism and cylinder", "Conversion between square and cubic metric units, including cm² and m², and cm³ and m³", "Volume and surface area of composite solids"] },
  { key: "s1", n: 10, level: 1, code: "S1", title: "Data handling and analysis", lessons: ["Collecting, classifying and tabulating data", "Analysis and interpretation of tables, bar graphs, pictograms, line graphs and pie charts", "Purposes, uses, advantages and disadvantages of statistical representations", "Explaining why a statistical diagram leads to misinterpretation of data"] },
  { key: "l2n2", n: 11, level: 2, code: "N2", title: "Ratio and proportion", lessons: ["Map scales involving distance and area", "Direct and inverse proportion"] },
  { key: "l2n5", n: 12, level: 2, code: "N5", title: "Algebraic expressions and formulae", lessons: ["Expansion of the product of algebraic expressions", "Changing the subject of a formula", "Finding the value of an unknown quantity in a formula", "Use of standard algebraic identities", "Factorisation of linear expressions", "Factorisation of quadratic expressions", "Multiplication and division of simple algebraic fractions", "Addition and subtraction of algebraic fractions with linear or quadratic denominators"] },
  { key: "l2n6", n: 13, level: 2, code: "N6", title: "Functions and graphs", lessons: ["Quadratic functions y = ax² + bx + c", "Graphs of quadratic functions and their properties"] },
  { key: "l2n7", n: 14, level: 2, code: "N7", title: "Equations and inequalities", lessons: ["Concept of equation and inequality", "Solving simple linear inequalities and representing solutions on a number line", "Graphs of linear equations in two variables, ax + by = c", "Solving simultaneous linear equations in two variables by substitution, elimination and graphical methods", "Solving quadratic equations by factorisation", "Formulating a pair of linear equations in two variables to solve problems"] },
  { key: "l2g2", n: 15, level: 2, code: "G2", title: "Congruence and similarity", lessons: ["Congruent figures", "Similar figures", "Properties of similar triangles and polygons", "Enlargement and reduction of a plane figure", "Problems involving congruence and similarity"] },
  { key: "l2g4", n: 16, level: 2, code: "G4", title: "Pythagoras' theorem and trigonometry", lessons: ["Use of Pythagoras' theorem", "Determining whether a triangle is right-angled from three side lengths", "Use of sine, cosine and tangent of acute angles to calculate unknown sides and angles in right-angled triangles"] },
  { key: "l2g5", n: 17, level: 2, code: "G5", title: "Mensuration", lessons: ["Volume and surface area of pyramid, cone and sphere"] },
  { key: "l2s1", n: 18, level: 2, code: "S1", title: "Data handling and analysis", lessons: ["Analysis and interpretation of dot diagrams, histograms and stem-and-leaf diagrams", "Purposes, uses, advantages and disadvantages of statistical representations", "Explaining why a statistical diagram leads to misinterpretation of data", "Mean, mode and median as measures of central tendency for a set of data", "Purposes and use of mean, mode and median", "Calculation of the mean for grouped data"] },
  { key: "l2s2", n: 19, level: 2, code: "S2", title: "Probability", lessons: ["Probability as a measure of chance", "Probability of single events"] },
];

export const MODULES: Omit<EnglishModule, "state" | "onLesson">[] = [
  { code: "E0", title: "Orientation", lessons: 3, stage: "Orientation" },
  { code: "E1", title: "Vocabulary", lessons: 6, stage: "A" },
  { code: "E2", title: "Sentences", lessons: 6, stage: "A" },
  { code: "E3", title: "Banked cloze", lessons: 4, stage: "B" },
  { code: "E4", title: "Open cloze", lessons: 5, stage: "B" },
  { code: "E5", title: "Reading", lessons: 7, stage: "B" },
  { code: "E6", title: "Plan your essay", lessons: 3, stage: "C" },
  { code: "E7", title: "Paragraphs", lessons: 3, stage: "C" },
  { code: "E8", title: "Essay language", lessons: 5, stage: "C" },
  { code: "E9", title: "Stories and timed writing", lessons: 2, stage: "C" },
]; // lesson counts from William's English catalogue (44 lessons; the 8 Essay Writing chapters spread over E6, E7 and E9, 2 Jan 2027)

/** Rule islets in sailing order: the 8 GAT lessons (3 toolkit + 5 rule groups, study plan of 2 Nov 2026). */
export const RULES: Omit<GatRule, "practised">[] = GAT_LESSONS.map((l) => ({ id: l.id, name: l.name, tag: l.tag, short: l.short }));
