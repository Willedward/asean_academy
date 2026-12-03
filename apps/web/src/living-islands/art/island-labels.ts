/* The maths island names on the map, in course order (F-086, 2 Dec 2026). The same labels as MATHS_ISLAND_ART in
 * ./region-art.ts, kept in this tiny module so screens that only need a name (Practise, the parent's report) don't
 * pull in the 75 kB of island drawings. island-labels.test.ts fails if the two lists drift apart. */
export const MATHS_ISLAND_LABELS: readonly string[] = [
  "Numbers", "Ratio", "Percentage", "Rate and speed", "Algebra", "Graphs", "Equations", "Angles", "Mensuration", "Data",
  "Map scales", "Algebra 2", "Quadratics", "Simultaneous", "Similarity", "Pythagoras", "Volume", "Statistics", "Probability",
];
