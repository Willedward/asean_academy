/* Living Islands: the shapes every screen is drawn from. Since audit F-069 (2 Dec 2026) this file only re-exports:
 *   api-types.ts    what the API returns or the app saves (William: the backend contract for the map)
 *   map-builder.ts  the view models buildMap() makes from them (cards, copy, tap areas, the hornbill's spot)
 * Same convention as src/beta-kit/types.ts: `// API:` = the learning API already returns it, `// NEW` = backend work.
 * Screens render from sample data (sample-data.ts) until wired up. New code can import from either file directly. */
export * from "./api-types";
export type { HornbillSpot, MapPlace, MapState, Rect, RegionHud, RegionState, SubjectMeta, UpNext } from "./map-builder";
