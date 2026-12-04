/* Phase 35 (1 Dec 2026): hook classes for the world art, so one drawing serves both looks
 * (design/grown-up-look-plan-2026-12.md, sections 4.4 and 5).
 *
 * The map and island drawings are big generated SVG strings (region-art.ts, island-art.ts). Rather than hand-edit
 * them, this file runs once at module load: it splits each string into its top-level elements, works out what each
 * one is (sea, wave, rock, boat, jetty, island side, island top, grass, palm, bush, house, sign, prop, sandy path)
 * and wraps it in <g class="li-...">. Then:
 *
 *   both looks   a few things are dropped from the string for good (calmer world, plan 4.4 "Explorer"):
 *                every island prop except its one landmark (MAIN_PROP below), the floating formula signs, the houses,
 *                the sailing boats round an island (its ferry stays), the whale on the world map, two of the three English harbour boats,
 *                one drifting cloud and one fish on the island view.
 *   Focus        look-world.css reads the hook classes under [data-look="focus"] and redraws the same elements as a
 *                sea chart: no boats, rocks, palms, bushes, waves or drifting clouds; flat islands (the dark side
 *                layer is hidden); 1.5px outlines; the landmark as a small line icon; a deeper sea.
 *
 * To change which landmark an island keeps, change MAIN_PROP (the index counts only the elements classed "prop",
 * in drawing order; world-look.test.ts checks every island keeps at least one). New art exported from the prototype
 * gets the same treatment as long as it keeps the prototype's element order and signatures.
 */

import { ISLAND_AMBIENT, ISLAND_SCENES } from "./island-art";
import { ENGLISH_BACKGROUND, ENGLISH_STOP_ART, GAT_BACKGROUND, GAT_ISLET_ART, MATHS_BACKGROUND, MATHS_HOME, MATHS_ISLAND_ART } from "./region-art";

/** Split an SVG fragment into its top-level elements (no parsing beyond tag depth). */
export function splitTop(svg: string): string[] {
  const out: string[] = [];
  const re = /<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g;
  let depth = 0, start = 0, t: RegExpExecArray | null;
  while ((t = re.exec(svg))) {
    if (t[1]) { depth--; if (depth === 0) { out.push(svg.slice(start, re.lastIndex)); start = re.lastIndex; } }
    else if (t[3]) { if (depth === 0) { out.push(svg.slice(start, re.lastIndex)); start = re.lastIndex; } }
    else depth++;
  }
  if (start < svg.length && svg.slice(start).trim()) out.push(svg.slice(start));
  return out;
}

const wrap = (cls: string, el: string) => `<g class="${cls}">${el}</g>`;

/** Island shapes are drawn as: shallow water ring, (foam), dark side, top, grass, then any extra land detail.
 *  The colours change from island to island, so the order decides which "land" is which (it restarts at each ring). */
function layerLand(kinds: ArtKind[]): ArtKind[] {
  const order: ArtKind[] = ["side", "top", "grass"];
  let n = 3;
  return kinds.map((k) => {
    if (k === "shallow") { n = 0; return k; }
    if (k !== "land") return k;
    return n < 3 ? order[n++]! : "land";
  });
}

export type ArtKind =
  | "sea" | "wave" | "rock" | "boat" | "dock" | "shallow" | "foam" | "side" | "top" | "grass" | "land"
  | "palm" | "bush" | "house" | "sign" | "path" | "prop";

const RE = {
  rock: /^<g transform="translate\([^)]*\) scale\([^)]*\)"><ellipse cx="0" cy="6" rx="30" ry="8" fill="#ffffff" opacity="\.55"/,
  dock: /^<g transform="translate\([^)]*\) rotate\(/,
  bush: /^<g transform="[^"]*"><ellipse cx="0" cy="4" rx="22" ry="7"[^>]*\/><path [^>]*\/>(<path [^>]*\/>)?<\/g>$/,
  house: /^<g transform="[^"]*"><ellipse [^>]*\/><rect x="-26" y="-34" width="52" height="38"/,
  sign: /^<g transform="translate\([^)]*\)"><rect [^>]*\/><text [^>]*>[^<]*<\/text><\/g>$/,
};

/** What one top-level element of a zoomed-in island drawing is. `routeStart` is the island's sandy path ("M300 610"). */
export function classifyIslandEl(el: string, i: number, routeStart: string): ArtKind {
  if (i === 0 && el.startsWith("<rect")) return "sea";
  if (el.startsWith('<path d="M0 655')) return "sea";
  if (el.startsWith('<g class="wave')) return "wave";
  if (el.includes('class="boat"')) return "boat";
  if (el.includes('class="sway"')) return "palm";
  if (RE.rock.test(el)) return "rock";
  if (RE.dock.test(el)) return "dock";
  if (RE.house.test(el)) return "house";
  if (RE.bush.test(el)) return "bush";
  if (RE.sign.test(el) && el.length < 320) return "sign";
  if (el.startsWith("<path") || el.startsWith("<ellipse")) {
    if (el.startsWith(`<path d="${routeStart}`)) return "path";
    if (/stroke-width="70"/.test(el)) return "shallow";
    if (/stroke-dasharray/.test(el) && /fill="none"/.test(el)) return "foam";
    /* a stroke-only path that is not the route (a market street, a road) belongs to the props */
    if (/fill="none"/.test(el) || !/fill="/.test(el)) return "prop";
    return "land";
  }
  return "prop";
}

/** The one landmark each zoomed-in island keeps, as indexes into its "prop" elements (drawing order). A few
 *  landmarks are drawn in several pieces (the Equations balance and its blocks, the two crossing lines of
 *  Simultaneous equations, the two similar triangles and their bridge), so they list every piece.
 *  Chosen from a contact sheet of all 19 islands (1 Dec 2026). */
export const MAIN_PROP: Record<string, number[] | "all"> = {
  n1: [1],            /* Numbers: the tree with number fruit (drops the calculator, crate, sign, shore number line) */
  n2: [0],            /* Ratio: the balance on the hill */
  n3: [2],            /* Percentage: the water tower at 75% (drops the market stalls, street and pie chart) */
  n4: [0],            /* Rate and speed: the race track (drops the speed sign) */
  n5: [3],            /* Algebra: the 1, 3, 5, 7 stacks (drops the big x, y and n letters) */
  n6: [0],            /* Graphs: the graph board */
  n7: "all",          /* Equations: the balance beam and its blocks are one landmark */
  g1: [1],            /* Angles: the protractor (drops the pillars and the triangle flags) */
  g5: [0],            /* Mensuration: the silo (drops the cans and boxes) */
  s1: [0],            /* Data: the bar chart skyline */
  l2n2: [0],          /* Map scales: the compass rose */
  l2n5: [2],          /* Algebra 2: the area model (drops the brackets) */
  l2n6: [0],          /* Quadratics: the parabola fountain */
  l2n7: [1, 2, 3],    /* Simultaneous: the two lines and where they cross (drops the number line pier) */
  l2g2: [0, 1, 2, 3], /* Similarity: the bridge and the pair of triangles */
  l2g4: [0],          /* Pythagoras: the 3, 4, 5 triangle (drops the lighthouse) */
  l2g5: [0],          /* Volume: the cone (drops the sphere and pyramid) */
  l2s1: [0],          /* Statistics: the histogram skyline (drops the stem and leaf post) */
  l2s2: [0],          /* Probability: the die (drops the spinner and coins) */
};
const keeps = (key: string, p: number) => { const m = MAIN_PROP[key] ?? [0]; return m === "all" || m.includes(p); };

export interface HookedScene { art: string; kinds: ArtKind[]; props: string[] }

/** Wrap a zoomed-in island drawing in hook classes and drop the extras (see the header). */
export function hookIslandScene(art: string, key: string, route: string): HookedScene {
  const routeStart = (/^M[\d.]+ [\d.]+/.exec(route) ?? [""])[0];
  const els = splitTop(art);
  const kinds = layerLand(els.map((el, i) => classifyIslandEl(el, i, routeStart)));
  const props: string[] = [];
  let p = -1;
  const out = els.map((el, i) => {
    const k = kinds[i]!;
    if (k === "prop") {
      p++; props.push(el);
      return keeps(key, p) ? wrap("li-prop li-prop-main", el) : "";
    }
    /* the ferry waiting at the checkpoint is the island's boat now, so the decorative sailing boats go */
    if (k === "sign" || k === "house" || k === "boat") return "";
    if (k === "wave") return el; /* already class="wave" */
    return wrap(`li-${k}`, el);
  });
  return { art: out.join(""), kinds, props };
}

/** One place drawing on a map (maths mini island, English stop, GAT islet): [shallow, side, top, grass?, prop]. */
export function hookPlaceBody(body: string): string {
  const els = splitTop(body), last = els.length - 1;
  /* a ring is the first element, or a stroke-only path (the second island of Similarity) */
  const kinds = layerLand(els.map((el, i): ArtKind =>
    i === last && el.startsWith("<g") ? "prop" : el.startsWith("<g") ? "prop" : i === 0 || /fill="none"/.test(el) ? "shallow" : "land"));
  return els.map((el, i) => (kinds[i] === "prop" && i === last ? wrap("li-prop li-prop-main", el) : wrap(`li-${kinds[i]}`, el))).join("");
}

/** The maths world map background (both levels): sea, waves, rocks, boats, the Level 2 lighthouses, region names. */
export function hookMathsBackground(bg: string): string {
  return splitTop(bg).map((el, i) => {
    if (el.includes('class="puff"')) return ""; /* the whale: both looks keep one boat per level instead */
    if (i === 0 && el.startsWith("<rect")) return wrap("li-sea", el);
    if (el.startsWith('<path d="M0 655')) return wrap("li-sea", el);
    if (el.startsWith('<g transform="translate(1280 0)"><rect')) return wrap("li-sea-l2", el);
    if (el.includes('class="boat"')) return wrap("li-boat", el);
    if (RE.rock.test(el)) return wrap("li-rock", el);
    if (el.startsWith("<text")) return wrap("li-region-name", el);
    if (/scale\(\.32\)/.test(el)) return wrap("li-prop li-lighthouse", el);
    return el;
  }).join("");
}

/** Home harbour on the maths map: [shallow, side, top, house, house, palm, label]. */
export function hookHome(s: string): string {
  return splitTop(s).map((el, i) => {
    if (i === 0) return wrap("li-shallow", el);
    if (/fill="#c79f55"/.test(el)) return wrap("li-side", el);
    if (/fill="#f6e3b4"/.test(el)) return wrap("li-top", el);
    if (el.includes('class="sway"')) return wrap("li-palm", el);
    if (/<text/.test(el)) return wrap("li-label", el);
    return wrap("li-prop", el);
  }).join("");
}

/** English harbour town: sea, waves, three little boats (keep one), the shore and town. */
export function hookEnglishBackground(bg: string): string {
  let boats = 0;
  return splitTop(bg).map((el, i) => {
    if (i === 0 && el.startsWith("<rect")) return wrap("li-sea", el);
    if (/^<path d="M[\d.]+ [\d.]+ q 10 -6 20 0/.test(el)) return wrap("li-wave", el);
    if (/^<path d="M[\d.]+ [\d.]+ L[\d.]+ [\d.]+ L[\d.]+ [\d.]+ L[\d.]+ [\d.]+Z M/.test(el)) return ++boats > 1 ? "" : wrap("li-boat", el);
    return el;
  }).join("");
}

/** Pattern Atoll: sea, waves, the reef dots round the lagoon. */
export function hookGatBackground(bg: string): string {
  return splitTop(bg).map((el, i) => {
    if (i === 0 && el.startsWith("<rect")) return wrap("li-sea", el);
    if (/^<path d="M[\d.]+ [\d.]+ q 10 -6 20 0/.test(el)) return wrap("li-wave", el);
    if (/^<circle [^>]*r="[345]" fill="#(ffffff|ff9f7a)" opacity="\.9"\/>$/.test(el)) return wrap("li-reef", el);
    return el;
  }).join("");
}

/** The island view's drifting clouds and fish: keep two clouds and one fish, all hidden in Focus. */
export function hookAmbient(s: string): string {
  let fish = 0;
  return splitTop(s).map((el) => {
    if (el.includes('class="cloud c2"')) return "";
    if (el.includes('class="fish"')) return ++fish > 1 ? "" : wrap("li-animal", el);
    return wrap("li-ambient", el);
  }).join("");
}

/* ---------- the hooked art, built once at module load ---------- */

/** Zoomed-in island drawings (same order as ISLAND_SCENES). */
export const ISLAND_ART: string[] = ISLAND_SCENES.map((s) => hookIslandScene(s.art, s.key, s.route).art);
export const ISLAND_AMBIENT_ART = hookAmbient(ISLAND_AMBIENT);
/** Map place drawings (same order as their region-art arrays). */
export const MATHS_ISLAND_BODY: string[] = MATHS_ISLAND_ART.map((a) => hookPlaceBody(a.body));
export const ENGLISH_STOP_BODY: string[] = ENGLISH_STOP_ART.map((a) => hookPlaceBody(a.body));
export const GAT_ISLET_BODY: string[] = GAT_ISLET_ART.map((a) => hookPlaceBody(a.body));
export const MATHS_BACKGROUND_ART = hookMathsBackground(MATHS_BACKGROUND);
export const MATHS_HOME_ART = hookHome(MATHS_HOME);
export const ENGLISH_BACKGROUND_ART = hookEnglishBackground(ENGLISH_BACKGROUND);
export const GAT_BACKGROUND_ART = hookGatBackground(GAT_BACKGROUND);
