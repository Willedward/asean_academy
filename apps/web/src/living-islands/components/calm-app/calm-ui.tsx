/* ------------------------------------------------------------------------------------------------
 * Calm islands (Dec 2026, design/calm-islands-direction-2026-12.md, "The app" items 4 and 5): the question and
 * lesson grammar shared by lessons, practice papers, checkpoints, GAT, English and the mocks, and the week row on
 * the map's journey card. Taken from the Talkie study (design/landing-page-study-2026-12/talkie/notes.md):
 *   QuizProgress   a thin bar plus "4 of 10" (segments for short rounds, one bar for long ones like a 100 question mock)
 *   optRow/optKey  answer options as full-width rows: white with a hairline, selected in sea with a teal border,
 *                  correct in mint, wrong in coral (12px corners)
 *   ResultTiles    three tiles at the end of a round (questions, accuracy, time) with Fraunces numbers
 *   WeekIslands    a row of 7 small islands for the days practised this week (Monday first)
 * Corners use rem values (0.75rem = 12px, 1rem = 16px, 1.25rem = 20px) so the study layer's corner rules in look.css
 * (which match rounded-[12px] ... rounded-[24px]) leave them as designed. No shadows on cards; depth is colour.
 * ---------------------------------------------------------------------------------------------- */
import { useMemo } from "react";

import { DISPLAY_NUM } from "../calm/tokens";

import { today } from "../../lib/dates";
import { useStreakDays } from "../../student-store";
import { useLiveData } from "../../api/live-data";
import { weekFromDays } from "../../api/calendar";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Fraunces for display numbers and titles (preview: build.mjs sets --font-display; app: next/font/google).
 *  The palette is PALETTE in ../calm/tokens.ts (audit F-017: the old CALM copy is archived). */
export const DISPLAY = DISPLAY_NUM;

/* ---------------- options ---------------- */

export type OptLook = "" | "sel" | "right" | "wrong" | "missed" | "peek";
const OPT_FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";
/** One answer option as a full-width row (12px corners). `locked`: already marked (no hover lift). */
export const optRow = (s: OptLook, locked = false) => cx(
  `group flex min-h-[48px] w-full items-center gap-3 rounded-[0.75rem] border px-3.5 py-2.5 text-left text-[16px] leading-[1.4] text-[#0f3d40] transition-[background-color,border-color,box-shadow,scale] duration-150 motion-reduce:transition-none ${OPT_FOCUS}`,
  /* audit F-078: a marked option is not pressable any more, so no pointer and no press */
  locked ? "cursor-default" : "cursor-pointer hover:border-[#1b7f88] active:scale-[.99] motion-reduce:active:scale-100",
  s === "sel" ? "border-[#1b7f88] bg-[#e6f0ef] [box-shadow:inset_0_0_0_1px_#1b7f88]"
    : s === "right" ? "border-[#17796f] bg-[#e5f2ee] [box-shadow:inset_0_0_0_1px_#17796f]"
    : s === "wrong" ? "border-[#b5462d] bg-[#fbeee9] [box-shadow:inset_0_0_0_1px_#b5462d]"
    : s === "missed" ? "border-dashed border-[#17796f] bg-white"
    : s === "peek" ? "border-[#c9a24a] bg-[#fdf5e1]"
    : "border-[#e4e1d8] bg-white",
);
/** The letter in front of an option (a circle, or a rounded square when several can be picked). */
export const optKey = (s: OptLook, multi = false) => cx(
  "flex h-7 w-7 flex-none items-center justify-center border text-[13px] font-extrabold transition-colors duration-150 motion-reduce:transition-none",
  multi ? "rounded-[0.5rem]" : "rounded-full",
  s === "sel" ? "border-[#1b7f88] bg-[#1b7f88] text-white"
    : s === "right" ? "border-[#17796f] bg-[#17796f] text-white"
    : s === "wrong" ? "border-[#b5462d] bg-[#b5462d] text-white"
    : "border-[#d6d2c6] bg-white text-[#4e6667]",
);
/** The feedback line above Continue ("Right first try." / "Not quite."), and the calm box for the worked step. */
export const FEEDBACK = {
  line: (ok: boolean) => cx("m-0 flex items-center gap-2 text-[17px] font-extrabold [&_svg]:h-5 [&_svg]:w-5 [&_svg]:flex-none", ok ? "text-[#17796f]" : "text-[#b5462d]"),
  step: "rounded-[0.75rem] border border-[#e4e1d8] bg-white px-4 py-3 text-[15px] leading-[1.5] text-[#0f3d40]",
};

/* ---------------- progress ---------------- */

export type SegLook = "done" | "wrong" | "now" | "";
/**
 * The thin bar at the top of a question flow, with "4 of 10" beside it. Pass `segments` for a short round (one
 * segment a question: answered mint, with a small coral dot on a missed one, now ink) or `value` (0..1) for one
 * continuous bar. Audit F-101: coral means "wrong", so progress itself is never coral.
 * Audit F-062: `of` and `label` carry the words, so the parent's bilingual pages can pass Bahasa.
 */
export function QuizProgress({ at, total, segments, value, label, of = "of", className, compact }: {
  /** the question shown now, counting from 1 */
  at: number;
  total: number;
  segments?: SegLook[];
  value?: number;
  /** the screen-reader name (default "Question 4 of 10") */
  label?: string;
  /** the word in "4 of 10" (Bahasa: "dari") */
  of?: string;
  className?: string;
  compact?: boolean;
}) {
  const pct = Math.round(Math.max(0, Math.min(1, value ?? (segments ? segments.filter((s) => s === "done" || s === "wrong").length / Math.max(1, total) : (at - 1) / Math.max(1, total)))) * 100);
  const name = label ?? `Question ${at} ${of} ${total}`;
  return (
    <div className={cx("flex min-w-0 items-center gap-3", className)}>
      {segments && segments.length <= 24 ? (
        <div role="img" aria-label={name} className="grid h-1.5 min-w-0 flex-1 gap-[3px]" style={{ gridTemplateColumns: `repeat(${segments.length},1fr)` }}>
          {segments.map((s, i) => (
            <i key={i} className={cx("relative block h-full rounded-full transition-colors duration-300 motion-reduce:transition-none", s === "done" || s === "wrong" ? "bg-[#17796f]" : s === "now" ? "bg-[#0f3d40]" : "bg-[#e4e1d8]")}>
              {s === "wrong" && <b className="absolute left-1/2 top-1/2 block size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#b5462d] ring-2 ring-white" />}
            </i>
          ))}
        </div>
      ) : (
        <div role="progressbar" aria-label={name} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#e4e1d8]">
          <i className={BAR_FILL} style={{ transform: `scaleX(${pct / 100})` }} />
        </div>
      )}
      <span className={cx("flex-none whitespace-nowrap font-bold text-[#4e6667] tabular-nums", compact ? "text-[13px]" : "text-[14px]")} aria-hidden>{at} {of} {total}</span>
    </div>
  );
}

/** Audit F-093: bars grow with transform (scaleX from the left), not width, so the browser does no layout per frame. */
const BAR_FILL = "block h-full origin-left rounded-full bg-[#17796f] transition-transform duration-300 ease-out motion-reduce:transition-none";

/** A thin progress line on its own (lesson parts, the journey card). */
export function ThinBar({ value, label, tone = "mint", className }: { value: number; label: string; tone?: "mint" | "teal"; className?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className={cx("h-1.5 overflow-hidden rounded-full bg-[#e4e1d8]", className)}>
      <i className={cx(BAR_FILL, tone === "teal" && "bg-[#1b7f88]!")} style={{ transform: `scaleX(${pct / 100})` }} />
    </div>
  );
}

/* ---------------- end of a round ---------------- */

export interface ResultTile { label: string; value: string; unit?: string; note?: string }
/** Three tiles at the end of a lesson or round: questions, accuracy, time. Fraunces numbers on sea. */
export function ResultTiles({ tiles, compact, className }: { tiles: ResultTile[]; compact?: boolean; className?: string }) {
  return (
    <dl className={cx("m-0 grid gap-2.5", tiles.length === 2 ? "grid-cols-2" : "grid-cols-3", className)}>
      {tiles.map((t) => (
        <div key={t.label} className={cx("flex min-w-0 flex-col gap-0.5 rounded-[1rem] bg-[#e6f0ef]", compact ? "px-3 py-2.5" : "px-4 py-3")}>
          <dt className="order-2 text-[13px] font-bold text-[#4e6667]">{t.label}</dt>
          <dd className="order-1 m-0 flex items-baseline gap-1 text-[#0f3d40]">
            <span className={cx(DISPLAY, "whitespace-nowrap leading-none", t.value.length > 5 ? (compact ? "text-[22px]" : "text-[28px]") : compact ? "text-[28px]" : "text-[34px]")}>{t.value}</span>
            {t.unit && <span className="text-[14px] font-bold text-[#4e6667]">{t.unit}</span>}
          </dd>
          {t.note && <dd className="order-3 m-0 text-[13px] font-semibold text-[#4e6667]">{t.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** "45%" from a score. */
export const pctOf = (got: number, max: number) => `${max > 0 ? Math.round((got / max) * 100) : 0}%`;
/** "3:05" or "45 s" from seconds. */
export function clockOf(secs: number): { value: string; unit?: string } {
  const s = Math.max(0, Math.round(secs));
  if (s < 60) return { value: String(s), unit: "s" };
  const m = Math.floor(s / 60);
  if (m < 60) return { value: `${m}:${String(s % 60).padStart(2, "0")}`, unit: "min" };
  return { value: `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`, unit: "h" };
}

/* ---------------- the week row ---------------- */

export type DayLook = "done" | "today" | "missed" | "later";

/** Audit F-062: every word the week row shows or reads out, so the parent's bilingual pages can pass Bahasa. */
export interface WeekWords {
  title: string;
  /** "3 of 7 days" */
  count: (n: number) => string;
  /** Monday first */
  letters: string[];
  names: string[];
  /** the row's spoken name: "Practised 3 of 7 days this week: Monday, Tuesday" */
  spoken: (n: number, names: string) => string;
}
export const WEEK_EN: WeekWords = {
  title: "This week",
  count: (n) => `${n} of 7 days`,
  letters: ["M", "T", "W", "T", "F", "S", "S"],
  names: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  spoken: (n, names) => `Practised ${n} of 7 days this week${names ? `: ${names}` : ""}`,
};
export const WEEK_ID: WeekWords = {
  title: "Minggu ini",
  count: (n) => `${n} dari 7 hari`,
  letters: ["S", "S", "R", "K", "J", "S", "M"],
  names: ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"],
  spoken: (n, names) => `Berlatih ${n} dari 7 hari minggu ini${names ? `: ${names}` : ""}`,
};

/**
 * This week's days (Monday first) from the streak: the streak counts back from today (or from yesterday when today
 * isn't done yet). // NEW: in the app the practice-days API gives the real days; the streak is the stand-in.
 */
export function weekFromStreak(streakDays: number, todayDone: boolean, on: Date = today()): DayLook[] {
  const idx = (on.getDay() + 6) % 7;
  return WEEK_EN.letters.map((_, i) => {
    if (i > idx) return "later";
    if (i === idx) return todayDone ? "done" : "today";
    const back = idx - i; /* days before today */
    const covered = todayDone ? back < streakDays : back <= streakDays;
    return covered ? "done" : "missed";
  });
}

function Islet({ look }: { look: DayLook }) {
  /* a small island: sand rim and a green top; "done" in full colour, today with a gold ring, other days pale */
  const done = look === "done";
  return (
    <svg viewBox="0 0 28 18" width={32} height={21} aria-hidden className="block">
      <ellipse cx="14" cy="11" rx="12.5" ry="6" fill={done ? "#e9d3a0" : look === "today" ? "#fbf3df" : "#f1efe8"} stroke={done ? "#0f3d40" : look === "today" ? "#c98a1e" : "#cfcabd"} strokeWidth={look === "today" ? 1.6 : 1.2} strokeDasharray={look === "later" ? "2.2 2" : undefined} />
      {done && <ellipse cx="14" cy="9.6" rx="8.4" ry="3.6" fill="#7fc6a4" />}
      {done && <path d="M17.5 8.6v-5.2l3.4 1.5-3.4 1.4" fill="#f2a93b" stroke="#0f3d40" strokeWidth={0.9} strokeLinejoin="round" />}
    </svg>
  );
}

/**
 * Seven small islands for the days practised this week, with "3 of 7 days" beside the title. `compact` is the small
 * row for cards (the map's journey card and the phone map sheet). Audit F-006: every day letter is at least the muted
 * ink (#4e6667, about 6:1); the state is in the islet drawing (full colour, gold ring for today, dashed for later).
 */
export function WeekIslands({ days, title, words = WEEK_EN, compact, className }: { days: DayLook[]; title?: string; words?: WeekWords; compact?: boolean; className?: string }) {
  const n = days.filter((d) => d === "done").length;
  const names = days.map((d, i) => (d === "done" ? words.names[i] : null)).filter(Boolean).join(", ");
  return (
    <div className={cx("flex w-full max-w-[380px] flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-extrabold text-[#0f3d40]">{title ?? words.title}</span>
        <span className="text-[13px] font-bold text-[#4e6667] tabular-nums">{words.count(n)}</span>
      </div>
      <ol className={cx("m-0 grid list-none grid-cols-7 p-0", compact ? "gap-0.5" : "gap-1")} aria-label={words.spoken(n, names)}>
        {days.map((d, i) => (
          <li key={i} className="flex flex-col items-center gap-0.5" aria-hidden>
            <Islet look={d} />
            <span className={cx("text-[13px] leading-none", d === "today" ? "font-black text-[#8a5a10]" : d === "done" ? "font-extrabold text-[#0f3d40]" : "font-bold text-[#4e6667]")}>{words.letters[i]}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** This week's days for the student on screen, from the streak in the student store (a new account starts at 0;
 *  audit F-065). `todayDone`: they practised today (true on the end of a round). // NEW: practice days from the API */
export function useWeek(todayDone: boolean): DayLook[] {
  const streak = useStreakDays();
  /* port slice 6: in the app the week comes from the server's practice days */
  const live = useLiveData();
  /* audit F-096: the same array between renders while nothing changed */
  return useMemo(() => (live ? weekFromDays(live.today, live.practiceDays, todayDone) : weekFromStreak(streak, todayDone)), [live, streak, todayDone]);
}
