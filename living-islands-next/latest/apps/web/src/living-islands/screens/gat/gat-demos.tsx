"use client";

import { useState, type ReactNode } from "react";

import { GAT_CHECKPOINTS, type LessonId } from "../../lib/gat-curriculum";
import { describe } from "../../lib/gat-describe";
import { cellSVG, type Cell } from "../../lib/gatgen";
import { SMALL, kb, word } from "./gat-ui";
import { Svg } from "./puzzle";

/* ------------------------------------------------------------------------------------------------
 * The small thing to touch in each GAT lesson ("How it works", 4 Dec 2026). One idea each, no score, no timer, nothing
 * to get wrong: the student taps and sees what the rule does. Pictures are drawn by the puzzle generator, so they look
 * exactly like the real puzzles. Each result is also said in words (aria-live), because a picture alone says nothing
 * to a screen reader.
 * ---------------------------------------------------------------------------------------------- */

const shape = (o: Partial<Cell>): Cell => ({ shape: 0, size: 1, fill: 0, count: 1, rot: 0, ...o });
const thing = (n: number): Cell => shape({ shape: n, obj: 1, size: 2 });
const CIRCLE = 0, SQUARE = 1, TRIANGLE = 2;

type Tone = "" | "on" | "off" | "new";
const TONE: Record<Tone, string> = { "": "border-[#d6d2c6] bg-white", on: "border-[#1b7f88] bg-[#e6f0ef] [box-shadow:inset_0_0_0_2px_#1b7f88]", off: "border-[#d6d2c6] bg-white opacity-30", new: "border-[#17796f] bg-[#e5f2ee] [box-shadow:inset_0_0_0_2px_#17796f]" };
function Pic({ c, tone = "", size = 66 }: { c: Cell | null; tone?: Tone; size?: number }) {
  return (
    <span role="img" aria-label={c ? describe(c, false) + (tone === "off" ? ", crossed out" : "") : "gap"} style={{ width: size + 8, height: size + 8 }}
      className={`inline-flex flex-none items-center justify-center rounded-lg border text-[28px] font-black text-[#4e6667] transition-[opacity,background-color] duration-200 motion-reduce:transition-none ${TONE[tone]}`}>
      {c ? <Svg markup={cellSVG(c, size)} /> : "?"}
    </span>
  );
}
const Row = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center gap-1.5">{children}</div>;
const Say = ({ children }: { children: ReactNode }) => <p className="m-0 min-h-[44px] text-[15px] leading-[1.45]" role="status">{children}</p>;
function Tabs<T extends string>({ list, value, onPick, label }: { list: readonly (readonly [T, string])[]; value: T | ""; onPick: (v: T) => void; label: string }) {
  return <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>{list.map(([id, name]) => <button key={id} type="button" aria-pressed={value === id} className={word(value === id ? "sel" : "", "!px-3 !text-[14px]")} onClick={() => onPick(id)}>{name}</button>)}</div>;
}

/** The checklist: one row, six questions. */
function Checklist() {
  const [on, setOn] = useState<"" | "shape" | "size" | "fill" | "count" | "rot" | "pos">("");
  const said = { "": "Tap one thing. Follow only that along the row.", shape: "Shape: triangle, triangle, triangle. It stays the same.", size: "Size: the same all along the row. Nothing to do.", fill: "Shading: white, grey, black. It changes! One step darker each time.", count: "Number: 1, 2, 3. It changes! One more each time.", rot: "Direction: they all point up. It stays the same.", pos: "Position: the pictures sit in the middle of the box each time. Nothing moves." }[on];
  const hit = on === "fill" || on === "count";
  return (
    <>
      <Row>{[0, 1, 2].map((i) => <Pic key={i} c={shape({ shape: TRIANGLE, fill: i, count: i + 1, size: 2 })} tone={hit ? "on" : ""} />)}</Row>
      <Tabs label="The checklist" value={on} onPick={setOn} list={[["shape", "Shape"], ["size", "Size"], ["fill", "Shading"], ["count", "Number"], ["rot", "Direction"], ["pos", "Position"]]} />
      <Say>{said}</Say>
    </>
  );
}

/** Four choices; every word you say crosses some out. */
function SayWords() {
  const all: [string, Cell][] = [["A", shape({ shape: CIRCLE, size: 2, fill: 2 })], ["B", shape({ shape: CIRCLE, size: 0, fill: 2 })], ["C", shape({ shape: SQUARE, size: 2, fill: 2 })], ["D", shape({ shape: CIRCLE, size: 2, fill: 0 })]];
  const [on, setOn] = useState<string[]>([]);
  const words: [string, (c: Cell) => boolean][] = [["circle", (c) => c.shape === CIRCLE], ["black", (c) => c.fill === 2], ["big", (c) => c.size === 2]];
  const left = all.filter(([, c]) => words.every(([w, f]) => !on.includes(w) || f(c)));
  return (
    <>
      <Row>{all.map(([l, c]) => <Pic key={l} c={c} tone={!on.length ? "" : left.some((x) => x[0] === l) ? (left.length === 1 ? "new" : "on") : "off"} />)}</Row>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Words you say">{words.map(([w]) => <button key={w} type="button" aria-pressed={on.includes(w)} className={word(on.includes(w) ? "sel" : "", "!px-3 !text-[14px]")} onClick={() => setOn(on.includes(w) ? on.filter((x) => x !== w) : [...on, w])}>{w}</button>)}</div>
      <Say>{!on.length ? "The answer is a big black circle. Tap the words one at a time." : left.length === 1 ? `"${on.join(", ")}": only choice ${left[0]![0]} is left. All three words, one answer.` : `"${on.join(", ")}": ${left.length} choices still fit. Say one more word.`}</Say>
    </>
  );
}

/** Two rules that both work in row 1. Only one works in row 2. */
function TestRule() {
  const [rule, setRule] = useState<"" | "dark" | "each">("");
  const rows = [[0, 1, 2], [1, 2, 0]];
  return (
    <>
      <div className="flex flex-col gap-1.5">{rows.map((r, i) => { const works = !!rule && (i === 0 || rule === "each"); return (
        <Row key={i}>{r.map((f, j) => <Pic key={j} size={52} c={shape({ fill: f, size: 2 })} tone={works ? "on" : ""} />)}<b className={`ml-1 text-[15px] ${!rule ? "invisible" : works ? "text-[#17796f]" : "text-[#9a3a24]"}`}>{works ? "Works" : "Doesn't work"}</b></Row>); })}
      </div>
      <Tabs label="Test a rule" value={rule} onPick={setRule} list={[["dark", "It gets darker"], ["each", "One of each shading"]]} />
      <Say>{!rule ? "Two ideas for the same grid. Test each one on both rows." : rule === "dark" ? "Row 1: white, grey, black. Good. Row 2 ends in white, so it did not get darker. The rule is wrong." : "Both rows have one white, one grey and one black. This is the rule."}</Say>
    </>
  );
}

/** Who is missing? Train, car, bicycle. */
function WhoIsMissing() {
  const NAMES = ["train", "car", "bicycle"], rows = [[0, 1, 2], [1, 2, 0], [2, 0]];
  const [on, setOn] = useState<"" | "0" | "1" | "2">("");
  const k = on === "" ? -1 : Number(on), missing = k === 1;
  return (
    <>
      <div className="flex flex-col gap-1.5">{rows.map((r, i) => <Row key={i}>{r.map((n, j) => <Pic key={j} size={52} c={thing(n)} tone={n === k ? "on" : ""} />)}{i === 2 ? <Pic size={52} c={missing ? thing(1) : null} tone={missing ? "new" : ""} /> : null}</Row>)}</div>
      <Tabs label="Look for one thing in every row" value={on} onPick={setOn} list={[["0", "Train"], ["1", "Car"], ["2", "Bicycle"]]} />
      <Say>{k < 0 ? "Tap one. Can you find it in every row?" : missing ? "The car is in row 1 and row 2. Row 3 doesn't have it yet, so the car goes in the gap." : `The ${NAMES[k]} is in row 1, row 2 and row 3 already. So it can't go in the gap.`}</Say>
    </>
  );
}

/** The roundabout: 8 stops, choose the step and the direction. */
function Roundabout() {
  const STOPS = ["top", "top right", "right", "bottom right", "bottom", "bottom left", "left", "top left"];
  const [step, setStep] = useState<"1" | "2" | "3">("2"), [way, setWay] = useState<"cw" | "acw">("cw"), [at, setAt] = useState([0]);
  const move = (Number(step) * (way === "cw" ? 1 : 7)) % 8, last = at[at.length - 1]!;
  const pick = (f: () => void) => { f(); setAt([0]); };
  return (
    <>
      <Row>{[0, 1, 2].map((i) => <Pic key={i} size={78} c={at[i] === undefined ? null : { parts: { core: 0, half: 0, p1: at[i]!, f1: 2, p2: -1 } }} tone={i === at.length - 1 ? "on" : ""} />)}</Row>
      <Tabs label="How many stops" value={step} onPick={(v) => pick(() => setStep(v))} list={[["1", "1 stop"], ["2", "2 stops"], ["3", "3 stops"]]} />
      <Tabs label="Which way round" value={way} onPick={(v) => pick(() => setWay(v))} list={[["cw", "Clockwise ↻"], ["acw", "Anticlockwise ↺"]]} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={kb("p", "sm", "min-h-[44px]")} onClick={() => setAt(at.length < 3 ? [...at, (last + move) % 8] : [0])}>{at.length < 3 ? "Move it" : "Start again"}</button>
      </div>
      <Say>{at.length === 1 ? "There are 8 stops round the circle. The triangle starts at the top. Tap Move it, twice." : `The triangle went from ${STOPS[at[at.length - 2]!]} to ${STOPS[last]}. ${step === "2" ? "2 stops is a quarter turn." : step === "1" ? "1 stop is half of a quarter turn." : "3 stops is a quarter turn and a bit more."}${at.length === 3 ? " The same move each time." : ""}`}</Say>
    </>
  );
}

/** Two rules: each one crosses out choices. */
function CrossOut() {
  const all: [string, Cell][] = [["A", shape({ shape: SQUARE, fill: 2, size: 2 })], ["B", shape({ shape: CIRCLE, fill: 2, size: 2 })], ["C", shape({ shape: SQUARE, fill: 0, size: 2 })], ["D", shape({ shape: CIRCLE, fill: 0, size: 2 })]];
  const grid: [number, number][][] = [[[CIRCLE, 0], [SQUARE, 1], [TRIANGLE, 2]], [[SQUARE, 0], [TRIANGLE, 1], [CIRCLE, 2]], [[TRIANGLE, 0], [CIRCLE, 1]]];
  const [on, setOn] = useState<string[]>([]);
  const ok = (c: Cell) => (!on.includes("shape") || c.shape === SQUARE) && (!on.includes("fill") || c.fill === 2), left = all.filter(([, c]) => ok(c));
  return (
    <>
      <div className="flex flex-col gap-1">{grid.map((r, i) => <Row key={i}>{r.map(([s, f], j) => <Pic key={j} size={40} c={shape({ shape: s, fill: f, size: 2 })} />)}{i === 2 ? <Pic size={40} c={on.length === 2 ? all[0]![1] : null} tone={on.length === 2 ? "new" : ""} /> : null}</Row>)}</div>
      <b className="text-[14px]">The choices</b>
      <Row>{all.map(([l, c]) => <Pic key={l} size={48} c={c} tone={!on.length ? "" : !ok(c) ? "off" : left.length === 1 ? "new" : "on"} />)}</Row>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Use a rule">{([["shape", "Use the shape rule"], ["fill", "Use the shading rule"]] as const).map(([id, n]) => <button key={id} type="button" aria-pressed={on.includes(id)} className={word(on.includes(id) ? "sel" : "", "!px-3 !text-[14px]")} onClick={() => setOn(on.includes(id) ? on.filter((x) => x !== id) : [...on, id])}>{n}</button>)}</div>
      <Say>{!on.length ? "This grid has two rules. Use them one at a time." : on.length === 2 ? "Both rules together leave one choice: the black square." : on[0] === "shape" ? "Shape is one of each. Row 3 needs a square. Two choices are still left, so look for one more rule." : "Shading gets darker along the row. The gap is black. Two choices are still left, so look for one more rule."}</Say>
    </>
  );
}

/** Same two pictures, three rules. */
function ThreeLineRules() {
  const a = 0b0101 | (1 << 4), b = 0b0101 | (1 << 1) | (1 << 3); // the standing line is in both
  const [rule, setRule] = useState<"" | "join" | "keep" | "cancel">("");
  const c = rule === "join" ? a | b : rule === "keep" ? a & b : rule === "cancel" ? a ^ b : -1;
  return (
    <>
      <Row><Pic c={{ segs: a }} /><b aria-hidden>and</b><Pic c={{ segs: b }} /><b aria-hidden>make</b><Pic c={c < 0 ? null : { segs: c }} tone={c < 0 ? "" : "new"} /></Row>
      <Tabs label="Choose a rule" value={rule} onPick={setRule} list={[["join", "Join"], ["keep", "Keep"], ["cancel", "Cancel"]]} />
      <Say>{{ "": "The long standing line is in both pictures. Try the three rules and watch that line.", join: "Join: every line from both pictures is there.", keep: "Keep: only the standing line stays, because it is in both.", cancel: "Cancel: the standing line is in both, so it goes. The other lines stay." }[rule]}</Say>
    </>
  );
}

/** Mirror or half turn? */
function MirrorOrTurn() {
  const [rule, setRule] = useState<"" | "mirror" | "turn">("");
  const p = (p1: number): Cell => ({ parts: { core: 1, half: 0, p1, f1: 2, p2: -1 } });
  return (
    <>
      <Row><Pic size={78} c={p(7)} /><b aria-hidden className="text-[22px]">→</b><Pic size={78} c={rule === "mirror" ? p(1) : rule === "turn" ? p(3) : null} tone={rule ? "new" : ""} /></Row>
      <Tabs label="Choose a change" value={rule} onPick={setRule} list={[["mirror", "Mirror"], ["turn", "Half turn"]]} />
      <Say>{{ "": "The triangle is at the top left. Where does it go?", mirror: "Mirror: left and right change places. It was at the top, so it is still at the top.", turn: "Half turn: it goes to the other side AND to the bottom. Not the same as a mirror." }[rule]}</Say>
    </>
  );
}

/** Where should I be on the clock? */
function ClockCheck() {
  const [i, setI] = useState(0);
  const [q, m] = GAT_CHECKPOINTS[i]!;
  return (
    <>
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="After each part">{GAT_CHECKPOINTS.map(([qq], k) => <button key={qq} type="button" aria-pressed={k === i} className={word(k === i ? "sel" : "", "!px-1 !text-center !text-[14px]")} onClick={() => setI(k)}>Q{qq}</button>)}</div>
      <div className="relative h-5 overflow-hidden rounded-full bg-[#e8dcc3]" aria-hidden><i className="absolute inset-y-0 left-0 rounded-full bg-[#2fb5a5] transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(m / 60) * 100}%` }} /><i className="absolute inset-y-0 w-[3px] bg-[#c87a1e]" style={{ left: `${(50 / 60) * 100}%` }} /></div>
      <Say><b>Question {q} done: about minute {m}.</b> {["The first ones are easier, so be quick and careful.", "Still easier than the end. Keep going.", "More than half the questions, less than half the time. Good.", "Now they are harder. Guess, flag and move on when you are stuck.", "10 minutes left to fill empty questions and go back to your flags."][i]}</Say>
      <p className={SMALL}>This is our plan for 100 questions in 60 minutes. If your test says something different, use its numbers.</p>
    </>
  );
}

const DEMOS: Record<LessonId, [string, () => ReactNode]> = {
  look: ["Try the checklist", Checklist], say: ["Say it, cross out", SayWords], check: ["Test two rules", TestRule], each: ["Who is missing?", WhoIsMissing],
  turn: ["The roundabout", Roundabout], grids: ["Two rules, one answer", CrossOut], overlays: ["Same pictures, three rules", ThreeLineRules], space: ["Mirror or half turn?", MirrorOrTurn], speed: ["Where should you be?", ClockCheck],
};

/** The touch-and-see box of one lesson. */
export function GatDemo({ id }: { id: LessonId }) {
  const [title, Demo] = DEMOS[id];
  return (
    <div className="flex w-full flex-col gap-2.5">
      <b className="text-[17px]">{title}</b>
      <Demo />
    </div>
  );
}
