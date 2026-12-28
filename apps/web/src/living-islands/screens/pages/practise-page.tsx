"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { MATHS_ISLAND_LABELS } from "../../art/island-labels";
import { MODULES, RULES } from "../../course";
import { PageFrame } from "../../components/page-frame";
import { CSheet, SCROLL_HINT, useCompact } from "../../components/compact";
import type { MathsIsland, Subject } from "../../types";
import type { PageProps } from "./types";
import { GOLD_BTN, TEAL_BTN, btnOutline } from "../../components/game-ui";
import { MathsMockLink } from "../mocks/maths-mock-live";
import { MOCK_CARDS, MOCK_DEVICE_NOTE, MOCK_FORMAT_NOTE } from "../mocks/mock-cards";
import { GAT_DAILY_MINUTES, GAT_DAILY_NAME } from "../../lib/gat-curriculum-data";
import { GatReviewNote } from "../gat/gat-review-note";
import { MasteryLegend, MasteryMeter } from "../../components/mastery-meter";
import { masteryAt, slipShort, spotOfIslands } from "../review/mastery";
import { nextBackLine, useTryAgainCounts } from "../../student-store";
import { CheckIcon } from "../../components/icons";
import { PAGE_TITLE, SectionLabel } from "../../components/calm/calm";
import { useLiveData } from "../../api/live-data";
import { SubjectHero, type SceneSubject } from "../../components/calm/subject-scene";

/* ------------------------------------------------------------------------------------------------
 * Practise, by subject (prototype v24 pracInner / pickerInner, extended in v25.14 by psChips, psEnglish,
 * psPatterns and psAll). Chips at the top switch between All, English, Maths and GAT; the page opens on the
 * subject chosen on the map.
 *   Maths:   Today's review, Mixed review, the Recheck card (or "How review works"), and "Pick an island",
 *            whose tiles open a lesson picker.
 *   English: Today's review, the word chest, Mixed English and "Pick a harbour stop".
 *   GAT:     Today's 5, rules to drill, mock tests and "Pick a rule".
 *   All:     every subject's review in one list, with a card per subject on the right.
 *   Mocks:   (phase 18) the full mocks shaped like the real test: maths Sec 1 and Sec 3, English Paper 1, the essay
 *            checkpoint, the GAT mock (100 in 60), each with its length and what to bring.
 * Buttons for screens that are not on this page call props.onAction(target); a line it returns is shown in
 * a small plain note (phase 35: was the hornbill's speech bubble).
 * Phase 35 (1 Dec 2026, grown-up look plan 4.4 and 5): no hero island art and no hornbill bubble on this study
 * screen. A calm status line says what is due ("5 to review today"), and "Pick an island" is a list of rows with a number
 * badge, a progress ring and "3 of 6 lessons" in place of island thumbnails. Title and button words are the
 * constants under "words" below (2 Dec 2026: they no longer come from the look's copy table).
 * Calm islands (Dec 2026): a bento. The review card is the big white card (gold tile until 2 Dec), the middle card a sea
 * tile, the third a dark teal tile (recheck, mocks, Mixed English), then the island list on a white card. Numbered
 * section labels ("01 Today") sit above each card title; colours for data-tile live in look.css.
 * Audit fixes (2 Dec 2026, design/audit-2026-12-02/00-fix-list.md, batch 3):
 *   decision 1  the page title equals the nav label, "Practise", on every subject; the spaced queue is "Review"
 *               ("5 to review today"); Mixed review, Recheck, Today's 5 and Full mocks keep their names.
 *   F-010       one filled gold button per view (the single next step); the others are the white secondary pill.
 *               The review card is white (was the gold tile), so gold means "press this" and nothing else.
 *   F-011       no text under 13px. F-046: no "ladder". F-061: "saw the answer", not "gave up". F-081: 44px targets.
 * ---------------------------------------------------------------------------------------------- */

type Chip = "all" | Subject | "mocks";

const html = (s: string) => ({ __html: s });
const acc = (c: string) => ({ "--acc": c }) as CSSProperties;

/* ---------------- sample data ---------------- */

/** Today's maths review (prototype dueItems / taItems). `island` is the island index, `cp` = missed in its checkpoint. */
// NEW: sample until the API has it (Review queue: question, island, why it is back)
const MATHS_DUE_SAMPLE: { island: number; title: string; why: string; cp?: boolean }[] = [
  /* T3-04: reasons on the spaced ladder (1, 3, 7, 16, 35 days), the same words as retry-rules TA_WHY */
  { island: 0, title: "Highest common factor", why: "saw the answer yesterday" },
  { island: 0, title: "Rounding to significant figures", why: "used a hint yesterday" },
  { island: 2, title: "Comparing opposite changes", why: "step 3, the 7-day check" },
  { island: 0, title: "Evaluate a decimal expression", why: "missed in a checkpoint", cp: true },
  { island: 1, title: "Simplifying three rational terms", why: "step 4, the 16-day check" },
];
/** William's rule: at most 5 review questions a day. */
const MAX_DUE = 5;

/** The recheck that is ready (prototype rcCard, "Ready" case). Shown once that island has finished lessons. */
// NEW: sample until the API has it (recheck offers)
const RECHECK_SAMPLE = { island: 2, lessons: [0, 1], weeksAgo: 3 };
const RC_N = 5, RC_PASS = 4, RC_XP = 50;

/** English words back today (prototype PS_EN_DUE): module code, skill, item, why. */
// NEW: sample until the API has it (English review queue)
const ENGLISH_DUE_SAMPLE: [string, string, string, string][] = [
  ["E1", "Word family", "decide → decision", "back after 2 days"],
  ["E1", "Prefixes", "un- or dis-: “disagree”", "used a hint 4 days ago"],
  ["E1", "Collocation", "make a decision, not do", "7-day check"],
  ["E1", "Word in context", "“reluctant”", "missed in lesson 1"],
  ["E0", "Spelling", "accommodation", "14-day check, last one"],
];

/** Word chest split (wordsMet and wordsDue come from progress). */
// NEW: sample until the API has it (word chest by stage)
const WORD_CHEST_SAMPLE = { fresh: 12, learning: 21, known: 15 };

/** Today's 5 score once done (prototype PT.daily.got). */
// NEW: sample until the API has it (GAT daily result)
const GAT_DAILY_GOT_SAMPLE = 4;

/* ---------------- icons (prototype SUBJ_TABS, psChips, PT_ICON) ---------------- */

/* V-09 (6 Nov 2026): the Full mocks chip is teal #1b7f88 (white text 4.73:1), not purple. */
const CHIPS: { key: Chip; label: string; accent: string; fill: string; icon: string }[] = [
  { key: "all", label: "All", accent: "#0f3d40", fill: "#0f3d40", icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/></g></svg>' },
  { key: "english", label: "English", accent: "#e07a5f", fill: "#b5462d", icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5 Q8 3 12 6 Q16 3 21 5 V19 Q16 17 12 20 Q8 17 3 19Z" fill="#fffaf0" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 6 V20" stroke="currentColor" stroke-width="2"/></svg>' },
  { key: "maths", label: "Maths", accent: "#2fb5a5", fill: "#17796f", icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20 L3 5 L18 20Z" fill="#fffaf0" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M7 16 L7 13 L10 16Z" fill="currentColor"/><rect x="14" y="3" width="7" height="12" rx="1" transform="rotate(30 17 9)" fill="#fffaf0" stroke="currentColor" stroke-width="2"/></svg>' },
  { key: "patterns", label: "GAT", accent: "#c87a1e", fill: "#94560f", icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><rect x="3" y="3" width="5" height="5"/><rect x="10" y="3" width="5" height="5" opacity=".45"/><rect x="17" y="3" width="4" height="5"/><rect x="3" y="10" width="5" height="5" opacity=".45"/><rect x="10" y="10" width="5" height="5"/><rect x="17" y="10" width="4" height="5" opacity=".45"/><rect x="3" y="17" width="5" height="4"/><rect x="10" y="17" width="5" height="4" opacity=".45"/></g><rect x="16.5" y="16.5" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 1.4"/></svg>' },
  { key: "mocks", label: "Full mocks", accent: "#1b7f88", fill: "#1b7f88", icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2" fill="#fffaf0" stroke="currentColor" stroke-width="2"/><path d="M8 8h8M8 12h8M8 16h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="18" cy="18" r="4" fill="currentColor"/><path d="M18 16v2l1.4 1" stroke="#fffaf0" stroke-width="1.6" stroke-linecap="round"/></svg>' },
];
const chipOf = (k: Chip) => CHIPS.find((c) => c.key === k)!;

const PT_ICON = '<svg viewBox="0 0 26 26" aria-hidden="true"><rect x="1.5" y="1.5" width="23" height="23" rx="5" fill="#fffaf0" stroke="#0a2a2c" stroke-width="2"/><g fill="#0f3d40"><rect x="5" y="5" width="4.5" height="4.5"/><rect x="11" y="5" width="4.5" height="4.5" fill="#2fb5a5"/><rect x="17" y="5" width="4.5" height="4.5"/><rect x="5" y="11" width="4.5" height="4.5" fill="#2fb5a5"/><rect x="11" y="11" width="4.5" height="4.5"/><rect x="17" y="11" width="4.5" height="4.5" fill="#2fb5a5"/><rect x="5" y="17" width="4.5" height="4.5"/><rect x="11" y="17" width="4.5" height="4.5" fill="#2fb5a5"/></g><rect x="16.5" y="16.5" width="5.5" height="5.5" fill="none" stroke="#c87a1e" stroke-width="1.6" stroke-dasharray="2 1.5"/></svg>';

/* ---------------- words (decision 1, 2 Dec 2026) ---------------- */
/** The page title is the nav label on every subject; the line under it says what the subject view holds. */
const PAGE_H = "Practise";
const REVIEW_SUB = "Missed questions come back after 1, 3, 7, 16 and 35 days, so they stick.";
/** The one count phrase for the Review queue. */
const toReview = (n: number) => `${n} to review today`;
const startReview = (min: number) => `Start review (${min} min)`;

/* ---------------- styles (Tailwind; these were the prototype's pages.css classes) ----------------
 * Some text elements end in "!" (important) on size or margin: the shared page stylesheet still sets h1, h2 and p
 * margins and sizes for everything inside .li-page while other screens move over, and these must win over it.
 * The card entrance and the palm sway use keyframes from practise-anim.css. */
const TITLE_FONT = "li-title font-ns";
const MUTED = "text-[#4e6667]";
const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink";
const CARD_BOX = "box-border flex flex-col rounded-[16px] border border-[#e4e1d8] bg-white";
/** A card on the page: position and size are added per card. */
const CARD = `absolute ${CARD_BOX}`;
const H2_D = `m-0 text-[20px] font-semibold text-ns-ink ${TITLE_FONT}`;
const EYE = `text-[13px] font-black uppercase tracking-[0.08em] ${MUTED}`;
const SMALL_D = `m-0 text-[13px] ${MUTED}`;
const PHEAD = "flex items-center justify-between gap-2.5";
const PBADGE = "whitespace-nowrap rounded-full px-2.5 py-[3px] text-[13px] font-bold";
/* calm: pill chips, no outline. Due is a small coral accent; on a dark tile the soft one turns translucent (look.css) */
const BADGE = { due: `${PBADGE} bg-[#fbe4dc] text-[#8a3418]`, ok: `${PBADGE} bg-[#e6f0ef] text-[#17796f]`, soft: `${PBADGE} bg-white/70 text-ns-ink` };
/** The chunky game button (prototype .kb). `size` sets padding, text size and the bottom edge. */
const KB_MD_D = "px-5 py-[11px] text-[14px] border-b-[5px]";
const KB_RC_D = "px-4 py-[9px] text-[14px] border-b-[5px]";
function kb(style: "" | "g" | "s", size = KB_MD_D, extra = "") {
  const tone = style === "g" ? "border-2 border-[#e2d5b8] bg-white text-ns-ink"
    : style === "s" ? btnOutline(TEAL_BTN, size)
    : btnOutline(GOLD_BTN, size);
  return `cursor-pointer rounded-[16px] font-black uppercase tracking-[0.04em] active:enabled:translate-y-[3px] active:enabled:border-b-2 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ns-ink ${tone} ${size} ${extra}`;
}
const X = `cursor-pointer border-0 bg-transparent px-1.5 py-[2px] text-[22px] leading-none ${MUTED} focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ns-ink`;
/** A row in a review list. */
const ROW_D = "flex items-center gap-2.5 whitespace-nowrap rounded-[12px] bg-white px-2.5 py-[5px] text-[13px] leading-[1.25] text-ns-ink";
const ROW_MARK = "flex h-6 flex-[0_0_24px] items-center justify-center rounded-full font-black";
const ROW_TEXT_D = "block min-w-0 flex-1 overflow-hidden text-ellipsis";
const ROW_WHY_D = `flex-none text-[13px] not-italic ${MUTED}`;
const PILLS = "flex flex-wrap gap-2";
const PILL = "rounded-full border border-[#e2d5b8] bg-white px-[11px] py-[3px] text-[13px] font-bold text-ns-ink";
/** A tile in "Pick an island / stop / rule"; it lifts on hover. */
const TILE = `flex h-[150px] flex-[0_0_172px] flex-col items-center rounded-[16px] border-2 border-[#efe4cc] hover:border-[#f2a93b] ${FOCUS} transition-[transform,translate,box-shadow] duration-150 ease-[ease] hover:-translate-y-[2px] hover:shadow-[0_4px_0_#efe4cc] motion-reduce:transition-none`;
const TILES = "flex gap-3 overflow-x-auto pb-1";
/** Cards slide in when you switch subject; each card starts a little later (prototype .psv.psin). */
const CARD_IN = "animate-[li-cardin_0.38s_cubic-bezier(0.2,0.8,0.2,1)_both]";
/** The subject's colour as a band along the top, inside the card outline (replaces the thick left stripe). */
const BAND = <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-[var(--acc)]" />;
const CARD_DELAY = ["", "", "[animation-delay:40ms]", "[animation-delay:80ms]", "[animation-delay:120ms]"];

/* ---------------- small pieces ---------------- */

/** New design item 1 (28 Dec 2026): `scene` adds the subject's drawn band (components/calm/subject-scene.tsx): above the
 *  title on phone and tablet, in the free space top right on laptop. */
function Title({ h, p, scene }: { h: string; p: string; scene?: SceneSubject }) {
  /* bolder subjects (28 Dec 2026): the subject's scene runs the full width of the page, the title sits on its sky */
  if (useCompact()) {
    const t = (<><h1 className={`${PAGE_TITLE} text-[30px]!`}>{h}</h1><p className={`m-0 text-[15px] ${MUTED}`}>{p}</p></>);
    return scene
      ? <SubjectHero subject={scene} compact className="order-first! -mx-4 -mt-4" innerClassName="flex flex-col gap-1 px-4 pt-5">{t}</SubjectHero>
      : <div className="order-first! flex flex-col gap-1">{t}</div>;
  }
  return (
    <>
      {scene && <SubjectHero subject={scene} className="absolute! inset-x-0 top-0 h-[126px]" artClassName="right-10" />}
      <div className="absolute left-10 top-[20px] z-[1] flex w-[700px] flex-col gap-1">
        <h1 className={`${PAGE_TITLE} text-[36px]!`}>{h}</h1>
        <p className={`m-0 max-w-[60ch] whitespace-nowrap text-[16px] ${MUTED}`}>{p}</p>
      </div>
    </>
  );
}

function Tag({ subj }: { subj: Subject }) {
  const c = chipOf(subj);
  return <span className="box-border inline-flex size-[26px] flex-none items-center justify-center rounded-full border-2 border-[var(--acc)] bg-[#fffaf0] text-[var(--acc)] [&_svg]:size-[15px]" style={acc(c.accent)} title={c.label} dangerouslySetInnerHTML={html(c.icon)} />;
}

/** A tiny 3 x 3 grid with the gap in the corner, shaded per rule so the tiles are told apart (prototype psGlyph). */
function RuleGlyph({ k }: { k: number }) {
  return (
    <svg className="size-[46px]" viewBox="0 0 44 44" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => {
        const x = 4 + (i % 3) * 13, y = 4 + Math.floor(i / 3) * 13;
        return i === 8
          ? <rect key={i} x={x} y={y} width={11} height={11} rx={2} fill="none" stroke="#c87a1e" strokeWidth={2} strokeDasharray="3 2" />
          : <rect key={i} x={x} y={y} width={11} height={11} rx={2} fill={(i + k) % 3 === 0 ? "#c87a1e" : (i + k) % 3 === 1 ? "#f3d9a8" : "#fffaf0"} stroke="#0a2a2c" strokeWidth={1.6} />;
      })}
    </svg>
  );
}

/** Phase 35: a small progress ring for an island row (replaces the island thumbnail). */
function ProgressRing({ done, total, size = 30 }: { done: number; total: number; size?: number }) {
  const r = (size - 5) / 2, c = 2 * Math.PI * r, f = total ? Math.min(1, done / total) : 0;
  return (
    <svg className="flex-none" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e9e2d0" strokeWidth={4} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#17796f" strokeWidth={4} strokeLinecap="round" strokeDasharray={`${c * f} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  );
}

const lessonsLabel = (ks: number[]) => (ks.length === 1 ? `Lesson ${ks[0]! + 1}` : `Lessons ${ks.slice(0, -1).map((k) => k + 1).join(", ")} and ${ks[ks.length - 1]! + 1}`);

/* ---------------- the page ---------------- */

/** tab "mocks" opens the page on Full mocks (phase 18). */
export function PractisePage(props: PageProps & { tab?: string }) {
  const live = useLiveData();
  return live ? <PractiseLive props={props} gat={!!live.gat} /> : <PractiseSample {...props} />;
}

function PractiseLive({ props, gat }: { props: PageProps & { tab?: string }; gat: boolean }) {
  const options = [
    { title: "Question bank", detail: "Browse every maths question by topic. Filter by difficulty, search, and save questions for later.", target: "question-bank" },
    { title: "Try again", detail: "Review questions due today, coming back later and cleared.", target: "review-list" },
    { title: "Readiness check", detail: "Take or revisit your Mathematics readiness check.", target: "readiness" },
    { title: "English check", detail: "Take or revisit your English readiness check.", target: "english-readiness" },
    { title: "Words", detail: "Five new English words a day, then quick reviews of the words due.", target: "english-words" },
    { title: "English mocks", detail: "Work through a full English Paper 1 mock, one question at a time.", target: "english-mocks" },
    { title: "Essay practice", detail: "Write or resume an essay draft and complete a self review.", target: "english-essay" },
    ...(gat ? [{ title: "GAT", detail: "Take a timed test and see how you did by question type.", target: "gat-home" }] : []),
  ];
  return (
    <PageFrame layer="pageL" label="Practise">
      <div className="h-full overflow-y-auto p-5 text-ns-ink md:p-10">
        <h1 className="text-[32px] font-bold">Practise</h1>
        <p className="mt-2 text-[16px]">Choose what you want to work on today.</p>
        <div className="mt-6 grid gap-4 md:grid-cols-2 in-[.pv-desk]:grid-cols-3">
          <MathsMockLink />
          {options.map(({ title, detail, target }) => (
            <div className="rounded-[18px] border border-[#e4e1d8] bg-white p-5" key={target}>
              <h2 className="text-[21px] font-bold">{title}</h2>
              <p className="mt-2 text-[15px]">{detail}</p>
              <button className="mt-4 min-h-11 rounded-[12px] bg-[#0f3d40] px-5 font-bold text-white" type="button" onClick={() => props.onAction(target)}>Open</button>
            </div>
          ))}
          <div className="rounded-[18px] border border-[#e4e1d8] bg-white p-5">
            <h2 className="text-[21px] font-bold">Lessons</h2>
            <p className="mt-2 text-[15px]">Choose an island or English stop to practise what you have learned.</p>
            <button className="mt-4 min-h-11 rounded-[12px] bg-[#0f3d40] px-5 font-bold text-white" type="button" onClick={() => props.onNavigate("map")}>Open map</button>
          </div>
        </div>
      </div>
    </PageFrame>
  );
}

function PractiseSample(props: PageProps & { tab?: string }) {
  const { map, progress, onAction, onNavigate } = props;
  const tryAgainNow = useTryAgainCounts();
  const [subj, setSubj] = useState<Chip>(props.tab === "mocks" ? "mocks" : props.subject);
  const [switched, setSwitched] = useState(false);
  const [mixedDone, setMixedDone] = useState(false);
  const [showHow, setShowHow] = useState(false);
  const [picker, setPicker] = useState<number | null>(null);
  const [bubble, setBubble] = useState<{ text: string; on: boolean }>({ text: "", on: false });
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const pickerX = useRef<HTMLButtonElement>(null);
  /* phone and tablet: the cards stack in one column (P drops the desktop position and size) */
  const compact = useCompact();
  const P = (cls: string) => (compact ? "" : cls);
  const SMALL = compact ? "m-0 text-[15px] leading-[1.4] text-[#4e6667]" : SMALL_D;
  const ROW = compact ? "flex flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-[12px] bg-white px-2.5 py-2 text-[15px] leading-[1.3] text-ns-ink" : ROW_D;
  const ROW_TEXT = compact ? "block min-w-0 flex-1 basis-[60%]" : ROW_TEXT_D;
  const ROW_WHY = compact ? `ml-[34px] w-full text-[14px] not-italic ${MUTED}` : ROW_WHY_D;
  const LIST = compact ? "m-0 flex list-none flex-col gap-1.5 p-0" : LIST_D;
  const KB_MD = compact ? "min-h-12 px-4 py-2.5 text-[15px] border-b-[5px]" : KB_MD_D;
  const KB_RC = compact ? "min-h-12 px-4 py-2.5 text-[15px] border-b-[5px]" : KB_RC_D;
  const H2 = compact ? `${H2_D} text-[20px]!` : H2_D;

  /* phase 35 (plan 4.3): gold only for the one main action per view; the other starts are the teal second button */
  /* ---- maths progress, from the map ---- */
  const islands: MathsIsland[] = map.regions.maths.places.flatMap((p) => (p.kind === "island" ? [p.island] : []));
  const doneIn = (isl: MathsIsland) => (isl.state === "done" ? isl.lessons.length : isl.state === "current" ? Math.min(isl.lessons.length, isl.lessonsDone ?? 0) : 0);
  const finished = islands.map((isl, i) => ({ isl, i, done: doneIn(isl) })).filter((x) => x.done > 0);
  const finishedLessons = finished.reduce((a, x) => a + x.done, 0);
  const finishedSet = new Set(finished.map((x) => x.i));
  const short = (i: number) => MATHS_ISLAND_LABELS[i] ?? islands[i]?.title ?? "";
  const mathsDue = MATHS_DUE_SAMPLE.filter((d) => finishedSet.has(d.island)).slice(0, Math.min(MAX_DUE, finishedLessons));

  /* ---- English and GAT progress ---- */
  const en = progress.english;
  const gat = progress.gat;
  const drilled = new Set(gat.practised);

  const due = (s: Chip): number =>
    s === "maths" ? mathsDue.length : s === "english" ? ENGLISH_DUE_SAMPLE.length : s === "patterns" ? (gat.dailyDone ? 0 : 5) : s === "mocks" ? 0 : due("maths") + due("english") + due("patterns");

  /** Entrance animation for the card that is the n-th div in its view (only after switching subject). */
  const cardIn = (n: number) => (switched ? `${CARD_IN} ${CARD_DELAY[n] ?? ""}` : "");

  /* ---- a short plain note after a button (phase 35: was the hornbill's speech bubble, prototype pracSay) ---- */
  const say = (text: string, ms = 2800) => {
    setBubble({ text, on: true });
    clearTimeout(bubbleTimer.current);
    bubbleTimer.current = setTimeout(() => setBubble((b) => ({ ...b, on: false })), ms);
  };
  const act = (target: string) => { const r = onAction(target); if (typeof r === "string" && r) say(r, 3000); };

  useEffect(() => { setSubj(props.tab === "mocks" ? "mocks" : props.subject); }, [props.subject, props.tab]);
  useEffect(() => () => clearTimeout(bubbleTimer.current), []);

  /* the lesson picker closes with Escape; its close button takes focus when it opens */
  useEffect(() => {
    if (picker === null) return;
    pickerX.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPicker(null); };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (t && !t.closest("[data-ppicker]") && !t.closest("[data-pi]")) setPicker(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
  }, [picker]);

  const pick = (s: Chip) => {
    setSubj(s); setSwitched(true); setPicker(null);
    /* the view is redrawn (so the cards animate in); keep focus on the chip that was pressed */
    requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>(`[data-chip="${s}"]`)?.focus());
  };

  /* ---------------- chips ---------------- */
  const chips = (
    <div className={compact ? `-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] ${SCROLL_HINT}` : "absolute left-10 top-[134px] z-[2] flex gap-2"} role="group" aria-label="Subject">
      {CHIPS.map((c) => {
        /* no count badge on the chips (critique 8 Nov 2026): the count lives only on the Review card */
        const on = subj === c.key;
        return (
          <button
            key={c.key}
            type="button"
            className={(compact ? "flex-none h-11! " : "") + "inline-flex h-[38px] cursor-pointer items-center gap-[7px] rounded-[20px] border-[3px] border-b-4 border-ns-dark py-0 pl-2.5 pr-3.5 font-ns text-[14px] font-bold leading-none [transition:transform_0.15s,translate_0.15s,background_0.2s,color_0.2s] hover:-translate-y-px focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:active:not-disabled:translate-y-0 [&_svg]:size-[18px] "
              + (on ? "bg-[var(--accf)] text-white [&_svg]:text-white" : "bg-[#fffaf0] text-ns-ink [&_svg]:text-[var(--acc)]")}
            data-psub={c.key}
            data-chip={c.key}
            style={{ ...acc(c.accent), "--accf": c.fill } as CSSProperties}
            aria-pressed={on}
            onClick={() => pick(c.key)}
          >
            <span style={{ display: "contents" }} dangerouslySetInnerHTML={html(c.icon)} />
            <span>{c.label}</span>
          </button>
        );
      })}
    </div>
  );

  /* phase 35: a calm plain line about what is due, in place of the island art and the hornbill's opening bubble */
  const statusText = subj === "english" ? `${en.wordsDue} words to review today`
    : subj === "patterns" ? (gat.dailyDone ? "Today's 5 is done" : "Today's 5 is ready")
    : subj === "mocks" ? ""
    : subj === "all" ? toReview(due("all"))
    : !finishedLessons ? "" : mathsDue.length ? toReview(mathsDue.length) : "All caught up for today";
  const status = statusText ? (
    <p className={compact ? `m-0 text-[15px] font-extrabold text-ns-ink` : (subj === "maths" || subj === "english" || subj === "patterns" ? "absolute right-10 top-[142px] z-[2] " : "absolute right-10 top-[44px] ") + "m-0 max-w-[400px] text-right text-[16px] font-extrabold text-ns-ink"} data-due-line>{statusText}</p>
  ) : null;

  /* card boxes shared by the subject views (left column review, right column top and bottom, the tiles row) */
  const prevCard = `${CARD_BOX} ${P("absolute left-10 top-[186px] h-[352px] w-[620px]")} gap-2.5 px-5 py-4 ${cardIn(2)}`;
  const mixCard = `${CARD_BOX} ${P("absolute left-[684px] top-[186px] h-[176px] w-[556px]")} ${cardIn(3)}`;
  const rcCard = `${CARD_BOX} ${P("absolute left-[684px] top-[374px] h-[164px] w-[556px]")} gap-2 px-5 py-4 ${cardIn(4)}`;
  const pickCard = `${CARD_BOX} ${P("absolute left-10 top-[552px] h-[222px] w-[1200px]")} gap-2.5 px-5 py-4 ${cardIn(5)}`;
  /* calm bento: which tile colour each card gets (look.css [data-tile]) */
  /* F-010: the review card is white (no tile colour); gold is only ever the main button */
  const SEA = { "data-tile": "sea" } as const, DARK = { "data-tile": "dark" } as const;
  /** A card head: the numbered label over the title, with the badge on the right. */
  const head = (n: number, title: ReactNode, right?: ReactNode, tone: "light" | "dark" | "gold" = "light") => (
    <div className={compact ? "flex flex-col items-start gap-2" : PHEAD}>
      <div className="flex min-w-0 items-center gap-2.5"><SectionLabel n={n} tone={tone} className="self-center!" /><h2 className={H2}>{title}</h2></div>
      {right ? <div className={compact ? "flex flex-wrap items-center gap-2" : "flex flex-none items-center gap-2"}>{right}</div> : null}
    </div>
  );

  /* ---------------- Maths ---------------- */
  const mathsView = (): ReactNode => {
    if (!finishedLessons) {
      return (
        <>
          <Title h={PAGE_H} p={REVIEW_SUB} scene="maths" />
          <div className={`${CARD_BOX} ${P("absolute left-10 top-[190px] w-[620px]")} gap-2.5 px-5 py-4 ${cardIn(2)}`}>
            <h2 className={H2}>Nothing to practise yet</h2>
            <p className={SMALL}>Finish your first lessons on island 1 and they will show up here. Questions you get wrong will come back a few days later.</p>
            <button className={kb("", KB_MD, "self-start")} type="button" onClick={() => onNavigate("map", { subject: "maths" })}>Back to the map</button>
          </div>
        </>
      );
    }
    const mix = finished.slice(-3);
    const rc = finishedSet.has(RECHECK_SAMPLE.island) ? RECHECK_SAMPLE : null;
    const rcIsland = rc ? islands[rc.island] : undefined;
    return (
      <>
        <Title h={PAGE_H} p={REVIEW_SUB} scene="maths" />
        <div className={prevCard}>
          {head(1, "Review", <>
            {rc ? <button className={`ml-auto min-h-11 cursor-pointer rounded-[12px] border-2 border-[#e2d5b8] bg-white px-3 py-1 ${compact ? "text-[14px]" : "text-[13px]"} font-extrabold text-ns-ink ${FOCUS}`} type="button" aria-expanded={showHow} onClick={() => setShowHow((v) => !v)}>How review works</button> : null}
            {mathsDue.length ? <span className={BADGE.due}>{toReview(mathsDue.length)}</span> : <span className={BADGE.ok}>All caught up</span>}
          </>)}
          {mathsDue.length ? (
            <>
              <ul className={LIST}>
                {mathsDue.map((d, k) => (
                  <li key={k} className={ROW}>
                    <span className={`${ROW_MARK} bg-[#f2e6c9] text-[13px] text-ns-ink`}>{d.island + 1}</span>
                    <span className={ROW_TEXT}><b>{short(d.island)}</b> {d.title}</span>
                    <em className={ROW_WHY}>{d.cp ? `missed in ${islands[d.island]?.code ?? ""} checkpoint` : d.why}</em>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <button className={kb("")} type="button" onClick={() => act("review")}>{startReview(Math.max(4, mathsDue.length * 2))}</button>
                <button className={kb("g")} type="button" onClick={() => act("review-list")}>See the whole list</button>
              </div>
            </>
          ) : (
            <>
              <p className={SMALL}>Nothing to review today. {nextBackLine(tryAgainNow)} Try a mixed review or pick an island below.</p>
              <button className={kb("g", KB_MD, "self-start")} type="button" onClick={() => act("review-list")}>See the whole list</button>
            </>
          )}
        </div>
        <div className={`${mixCard} gap-2.5 px-5 py-4`} {...SEA} data-tint="">
          {head(2, "Mixed review", mixedDone ? <span className={BADGE.ok}>Done · new set in 12 h</span> : <span className={BADGE.soft}>9 questions · 9 min</span>)}
          <p className={SMALL}>3 from your latest lesson and 6 from earlier ones across {compact ? (mix.length === 1 ? "your island" : "your islands") : mix.map((x) => short(x.i)).join(", ").replace(/, ([^,]*)$/, " and $1")}, weaker ones first, so older topics don&apos;t fade.</p>
          {/* T4-07: on the laptop the pills and the button share a row, so the button stays inside the card */}
          <div className={compact ? "flex flex-col gap-2.5" : "mt-auto flex items-end justify-end gap-2"}>
            {/* laptop: the islands are named in the line above, so the button always fits inside the card */}
            {compact && <div className={PILLS}>
              {mix.map((x) => <span key={x.i} className={PILL}>{x.i + 1} · {short(x.i)}</span>)}
            </div>}
            {/* F-010: gold only when there is nothing to review (then mixed review is the next step) */}
            {mixedDone ? null : <button className={kb(mathsDue.length ? "g" : "", KB_RC, "flex-none self-start")} type="button" onClick={() => { setMixedDone(true); act("mixed-review"); }}>Start mixed review</button>}
          </div>
        </div>
        {rc && rcIsland && !showHow ? (
          <div className={rcCard} {...DARK}>
            {head(3, "Recheck", <span className={`${BADGE.soft} bg-white/15! text-white!`}>Ready</span>, "dark")}
            <p className={SMALL}>
              {lessonsLabel(rc.lessons)} on {rcIsland.title}, finished {rc.weeksAgo} weeks ago. {RC_N} questions, no hints. Get {RC_PASS} right to show {rc.lessons.length === 1 ? "it" : "they"} stuck.
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2">
              <button className={kb("g", KB_RC)} type="button" onClick={() => act("recheck")}>Start recheck · +{RC_XP} XP</button>
              <button className={`min-h-11 cursor-pointer border-0 bg-transparent p-0 text-[14px] font-bold text-white underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-white`} type="button" onClick={() => pick("mocks")}>Full mock papers</button>
            </div>
          </div>
        ) : (
          <div className={`${CARD_BOX} ${P("absolute left-[684px] top-[374px] h-[164px] w-[556px]")} relative gap-2.5 px-5 py-4 ${cardIn(4)}`}>
            {rc ? <button className={`${X} absolute right-3 top-2.5`} type="button" aria-label="Close" onClick={() => setShowHow(false)}>×</button> : null}
            {head(3, "How review works")}
            <ol className={`m-0 grid list-none gap-2 p-0 ${compact ? "grid-cols-2" : "grid-cols-4"}`}>
              {([["Saw the answer or needed help", "Step 1: back tomorrow"], ["Right first try", "Up a step: 3, 7, 16 days"], ["Step 5 (35 days)", "Each time a new version"], ["Right on step 5", "Cleared"]] as const).map(([b, s]) => (
                <li key={b} className={`relative flex flex-col gap-[2px] rounded-[16px] border-2 border-[#efe4cc] bg-white px-[9px] py-[7px] text-[13px] ${MUTED} not-last:after:absolute not-last:after:right-[-8px] not-last:after:top-1/2 not-last:after:font-black not-last:after:text-ns-ink not-last:after:content-['›'] not-last:after:[transform:translateY(-50%)]`}>
                  <b className="text-[14px] text-ns-ink">{b}</b><span>{s}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        <div className={pickCard}>
          {head(4, "Pick an island", <span className={SMALL}>Same practice as &quot;Practise again&quot; on the island itself</span>)}
          {/* phase 35: a list of compact rows (number badge, name, progress ring, "3 of 6 lessons"), no island thumbnails */}
          <ul className={compact ? "m-0 flex list-none flex-col gap-1.5 p-0" : "m-0 grid list-none grid-cols-3 gap-3 overflow-y-auto p-0"}>
            {finished.map(({ isl, i, done }) => {
              const n = isl.lessons.length;
              return (
                <li key={isl.key}>
                  {/* laptop: a skill tile (Talkie): number and name on top, lessons and a mint line under; phone: a row */}
                  <button className={`flex w-full cursor-pointer rounded-[16px] border border-[#e4e1d8] bg-white text-left text-ns-ink hover:border-[#1b7f88] hover:bg-[#f7fbfa] ${compact ? "min-h-12 items-center gap-2.5 px-3 py-2" : "h-[96px] flex-col justify-between gap-2 px-4 py-3"} ${FOCUS}`} type="button" data-pi={i} onClick={() => setPicker(i)}>
                    <span className="flex w-full min-w-0 items-center gap-2.5">
                      <span className={`${ROW_MARK} bg-[#e6f0ef] text-[13px] text-[#17796f]`}>{i + 1}</span>
                      <b className={`min-w-0 flex-1 truncate ${compact ? "text-[15px]" : "text-[16px]"}`}>{short(i)}</b>
                      {compact && <span className={`${SMALL} whitespace-nowrap`}>{done} of {n} lessons</span>}
                      <ProgressRing done={done} total={n} />
                    </span>
                    {!compact && (
                      <span className="flex w-full flex-col gap-1.5">
                        <span className={`${SMALL} whitespace-nowrap`}>{done} of {n} lessons{done === n ? " · all done" : ""}</span>
                        <span className="h-1.5 w-full overflow-hidden rounded-full bg-[#ece9e0]"><i className="block h-full rounded-full bg-[#17796f]" style={{ width: `${Math.round((done / Math.max(1, n)) * 100)}%` }} /></span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
            <li className={`flex items-center px-2.5 py-1.5 text-[13px] ${MUTED}`}>More islands appear here as you finish them</li>
          </ul>
        </div>
      </>
    );
  };

  const pickerPop = (): ReactNode => {
    if (picker === null || subj !== "maths") return null;
    const isl = islands[picker];
    if (!isl) return null;
    const upto = doneIn(isl);
    const list = (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {isl.lessons.map((t, k) => {
            const done = k < upto, sm = masteryAt(spotOfIslands(islands), picker, k, props.mastery), slip = slipShort(sm);
            return (
              <li key={k} className={(compact ? "flex flex-wrap items-center gap-2 rounded-[12px] border-2 border-[#efe4cc] bg-white px-2.5 py-2 text-[15px]" : "flex items-center gap-2.5 rounded-[12px] border-2 border-[#efe4cc] bg-white px-2.5 py-1.5 text-[13px]") + (done ? "" : " opacity-60")}>
                <span className={compact ? "flex w-full min-w-0 flex-col" : "flex min-w-0 flex-1 flex-col"}>{k + 1}. {t}{done && slip ? <em className={(compact ? "text-[14px]" : "text-[13px]") + " not-italic text-[#8a3418]"}>{slip}</em> : null}</span>
                {done ? (
                  <>
                    <MasteryMeter m={sm} wide />
                    <button className={kb("g", compact ? "ml-auto min-h-11 px-3 py-2 text-[14px] border-b-[5px]" : "min-h-11 px-3 py-1.5 text-[13px] border-b-[5px]")} type="button" aria-label={`Practise lesson ${k + 1}, ${t}`} onClick={() => { setPicker(null); act(`practise:${isl.key}:${k}`); }}>Practise</button>
                  </>
                ) : <span>Not finished yet</span>}
              </li>
            );
          })}
        </ul>
    );
    if (compact) return (
      <CSheet label={`Practise ${isl.title}`} onClose={() => setPicker(null)}>
        <span className={EYE}>Island {isl.n} · {isl.code}</span>
        <h3 className="m-0 li-title font-ns text-[22px] font-bold leading-[1.15]">{isl.title}</h3>
        <MasteryLegend />
        {list}
        <button className={kb("g", KB_MD, "w-full")} type="button" onClick={() => { setPicker(null); act(`island:${isl.key}`); }}>See it on the map</button>
      </CSheet>
    );
    return (
      <div className="absolute left-[340px] top-[150px] z-30 flex max-h-[520px] w-[600px] flex-col gap-2 overflow-auto rounded-[20px] border-[3px] border-b-[7px] border-ns-dark bg-[#fffaf0] px-[18px] py-4" id="ppicker" data-ppicker role="dialog" aria-label={`Practise ${isl.title}`}>
        <div className="flex items-center justify-between gap-2">
          <span className={EYE}>Island {isl.n} · {isl.code}</span>
          <button ref={pickerX} className={X} type="button" aria-label="Close" onClick={() => setPicker(null)}>×</button>
        </div>
        <h3 className="m-0 li-title font-ns text-[22px] font-bold leading-[1.15]">{isl.title}</h3>
        <MasteryLegend />
        {list}
        <button className={kb("g", KB_MD, "self-start")} type="button" onClick={() => { setPicker(null); act(`island:${isl.key}`); }}>See it on the map</button>
      </div>
    );
  };

  /* ---------------- English ---------------- */
  const englishView = (): ReactNode => {
    const done = en.done, cur = en.module;
    const mixMods = [...done, cur].filter((k, i, a) => a.indexOf(k) === i);
    return (
      <>
        <Title h={PAGE_H} p="English: words and sentence skills come back after a few days, so they stick." scene="english" />
        <div className={prevCard}>
          {head(1, "Review", <span className={BADGE.due}>{toReview(ENGLISH_DUE_SAMPLE.length)}</span>)}
          <ul className={LIST}>
            {ENGLISH_DUE_SAMPLE.map((r, k) => (
              <li key={k} className={ROW}><span className={`${ROW_MARK} bg-[#f2e6c9] text-[13px] text-ns-ink`}>{r[0]}</span><span className={ROW_TEXT}><b>{r[1]}</b> {r[2]}</span><em className={ROW_WHY}>{r[3]}</em></li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button className={kb("")} type="button" onClick={() => act("english-review")}>{startReview(8)}</button>
            <button className={kb("g")} type="button" onClick={() => act("english-review-list")}>See the whole list</button>
          </div>
        </div>
        <div className={`${mixCard} gap-2.5 px-5 py-4`} {...SEA} data-tint="">
          {head(2, "Word chest", <span className={BADGE.soft}>{toReview(en.wordsDue)}</span>)}
          <p className={SMALL}>{en.wordsMet} words met. Words ready to review come back in new sentences, not as a list.</p>
          <div className={`flex ${compact ? "flex-wrap [&>span]:min-w-[70px] [&>button]:w-full" : ""} items-stretch gap-2 [&>span]:flex [&>span]:flex-1 [&>span]:flex-col [&>span]:items-center [&>span]:rounded-[12px] [&>span]:py-1 [&>span]:text-[13px] [&>span]:font-bold [&>span]:text-[#4e6667] [&_b]:font-[family-name:var(--font-display)] [&_b]:text-[22px] [&_b]:font-semibold [&_b]:leading-[1.1] [&_b]:text-ns-ink`}>
            <span className="bg-[#f6ecd6]"><b>{WORD_CHEST_SAMPLE.fresh}</b>new</span>
            <span className="bg-[#f6ecd6]"><b>{WORD_CHEST_SAMPLE.learning}</b>started</span>
            <span className="bg-[#dff0ea]"><b>{WORD_CHEST_SAMPLE.known}</b>learned</span>
            <button className={kb("g", KB_MD, "m-0 flex-none self-center")} type="button" onClick={() => act("words-review")}>Review {en.wordsDue} words</button>
          </div>
        </div>
        <div className={rcCard} {...DARK}>
          {head(3, "Mixed English", <span className={`${BADGE.soft} bg-white/15! text-white!`}>6 questions</span>, "dark")}
          <div className={`${PILLS} mb-1`}>
            {mixMods.map((k) => { const m = MODULES[k]; return m ? <span key={k} className={PILL}>{m.code} · {m.title}</span> : null; })}
          </div>
          <button className={kb("g", KB_RC, "mt-auto self-start")} type="button" onClick={() => act("english-mixed")}>Start mixed English · 6 min</button>
        </div>
        <div className={pickCard}>
          {head(4, "Pick a harbour stop", <span className={SMALL}>Practise any stop you have started</span>)}
          <div className={TILES}>
            {MODULES.slice(0, 4).map((m, k) => {
              const isDone = done.includes(k), isCur = k === cur, open = isDone || isCur;
              const inner = (
                <>
                  <span className={"mx-auto mb-[2px] mt-2 box-border flex size-[54px] items-center justify-center rounded-[16px] border-[3px] border-b-[5px] border-ns-dark li-title font-ns text-[18px] font-extrabold leading-none " + (open ? "bg-[var(--acc)] text-white" : "bg-[#e9dfc8] text-[#8a9a97]")} style={acc("#b5462d")}>{m.code}</span>
                  <b className="text-[14px]">{m.title}</b>
                  <span className={SMALL}>{isDone ? `${m.lessons} of ${m.lessons} lessons · Learned` : isCur ? `${en.lesson} of ${m.lessons} lessons` : `Opens after ${MODULES[k - 1]?.code ?? "the one before"}`}</span>
                </>
              );
              return open
                ? <button key={m.code} className={`${TILE} text-ns-ink cursor-pointer gap-px bg-white px-2 pb-2 pt-1.5 hover:bg-[#fffdf6]`} type="button" onClick={() => act(`english-lesson:${m.code}`)}>{inner}</button>
                : <div key={m.code} className={`${TILE} text-ns-ink cursor-default gap-px bg-white px-2 pb-2 pt-1.5 opacity-50 hover:bg-[#fffdf6]`}>{inner}</div>;
            })}
          </div>
        </div>
      </>
    );
  };

  /* ---------------- GAT ---------------- */
  const gatView = (): ReactNode => {
    const d = gat.dailyDone, got = GAT_DAILY_GOT_SAMPLE;
    const todo = RULES.filter((r) => !drilled.has(r.id)).slice(0, 3);
    return (
      <>
        <Title h={PAGE_H} p="GAT: five puzzles a day keeps the rules fresh. Drill a rule, or sit a timed mock." scene="gat" />
        <GatReviewNote />
        <div className={prevCard}>
          {head(1, GAT_DAILY_NAME, d ? <span className={BADGE.ok}>Done · {got} of 5</span> : <span className={BADGE.soft}>5 puzzles</span>)}
          <div className={compact ? "my-1 flex gap-2" : "my-1 flex gap-3"}>
            {[0, 1, 2, 3, 4].map((k) => <span key={k} className={(compact ? "size-[52px]! " : "") + "flex size-[62px] items-center justify-center rounded-[16px] border-[3px] border-b-[5px] border-ns-dark [&_svg]:size-[38px] " + (d ? (k < got ? "bg-[#dff0ea]" : "bg-[#f9e1d8]") : "bg-[#fff6e4]")} dangerouslySetInnerHTML={html(PT_ICON)} />)}
          </div>
          <p className={SMALL}>{d ? "New puzzles tomorrow. Any you missed come back in a later Today's 5." : `A mix of rules you know and one you are still learning. About ${GAT_DAILY_MINUTES} minutes, and it keeps your streak.`}</p>
          <div className="mt-auto flex flex-wrap gap-2">
            <button className={kb(d ? "g" : "")} type="button" onClick={() => act(d ? "gat-home" : "gat-daily")}>{d ? "See your patterns" : `Start · ${GAT_DAILY_MINUTES} min`}</button>
            <button className={kb("g")} type="button" onClick={() => act("gat-home")}>How the rules work</button>
          </div>
        </div>
        <div className={`${mixCard} gap-1.5 px-5 py-3`} {...SEA} data-tint="">
          {head(2, "Rules to drill", <span className={BADGE.soft}>{todo.length ? `${todo.length} suggested` : "All done"}</span>)}
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {todo.length
              ? todo.map((f) => (
                  <li key={f.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-2.5 rounded-[12px] bg-white! py-[2px] pl-2.5 pr-1">
                    <b className="whitespace-nowrap text-[14px] text-ns-ink">{f.name}</b>
                    <span className={`m-0 truncate text-[13px] ${MUTED}`}>{f.tag || "Core"}</span>
                    {/* F-081: 36px on the laptop stage (three rows must fit the fixed card), 44px on phone */}
                    <button className={kb("g", `${compact ? "min-h-11" : "min-h-9"} px-3 py-[3px] text-[13px] border-b-[3px]`, "mt-auto self-start")} type="button" aria-label={`Drill ${f.name}`} onClick={() => act(`gat-drill:${f.id}`)}>Drill</button>
                  </li>
                ))
              : <li className="grid grid-cols-[auto_1fr_auto] items-center gap-2.5 rounded-[12px] bg-[#f8f0dd] py-[2px] pl-2.5 pr-1"><span className={`m-0 truncate text-[13px] ${MUTED}`}>Every rule drilled. Time for a mock.</span></li>}
          </ul>
        </div>
        <div className={rcCard} {...DARK}>
          {head(3, "Mock tests", <span className={`${BADGE.soft} bg-white/15! text-white!`}>Timed</span>, "dark")}
          <p className={SMALL}>Like the real paper: no hints, no feedback until the end.</p>
          <div className="mt-auto flex gap-2 self-start">
            <button className={kb(d ? "" : "g", KB_RC)} type="button" onClick={() => act("gat-mock:2024")}>Start a mock · 100 in 60 min</button>
          </div>
        </div>
        <div className={pickCard}>
          {head(4, "Pick a rule", <span className={SMALL}>Learn it, then drill it</span>)}
          {/* one column per rule, so the row stays full however many rules there are */}
          <div className="grid gap-2 overflow-x-auto pb-1" style={{ gridTemplateColumns: `repeat(${Math.max(RULES.length, 1)}, 1fr)` }}>
            {RULES.map((f, k) => {
              const ok = drilled.has(f.id);
              return (
                <button key={f.id} className={`${TILE} text-ns-ink cursor-pointer gap-1 px-1 py-2 text-center ${ok ? "bg-[#e7f4ef]" : "bg-white hover:bg-[#fffdf6]"}`} type="button" onClick={() => act(`gat-lesson:${f.id}`)}>
                  <RuleGlyph k={k} />
                  <b className="text-[13px] leading-[1.15]">{f.name}</b>
                  <span className={`m-0 text-[13px] ${MUTED}`}>{ok ? <>Drilled <CheckIcon /></> : f.tag || "Core"}</span>
                </button>
              );
            })}
          </div>
        </div>
      </>
    );
  };

  /* ---------------- All ---------------- */
  const allView = (): ReactNode => {
    const card = (s: Subject, title: string, line: string, btn: string, n: number) => {
      const count = due(s);
      return (
        <div className={`relative ${CARD_BOX} flex-1 gap-1.5 overflow-hidden px-5 pt-5 pb-4 ${cardIn(n)}`} style={acc(chipOf(s).accent)}>
          {BAND}
          <div className={PHEAD}><Tag subj={s} /><h2 className={`${H2} mr-auto!`}>{title}</h2>{count ? <span className={BADGE.soft}>{count} ready</span> : <span className={BADGE.ok}>Clear</span>}</div>
          <p className={SMALL}>{line}</p>
          <button className={kb("g", KB_MD, "mt-auto self-start")} type="button" data-psub={s} onClick={() => pick(s)}>{btn}</button>
        </div>
      );
    };
    return (
      <>
        <Title h={PAGE_H} p="Everything to review today, from all three subjects, in one place." />
        <div className={`${CARD_BOX} ${P("absolute left-10 top-[186px] h-[588px] w-[620px]")} gap-2.5 px-5 py-4 ${cardIn(2)}`}>
          {head(1, "Review", <span className={BADGE.due}>{toReview(due("all"))}</span>)}
          <ul className={LIST}>
            {mathsDue.map((d, k) => (
              <li key={`m${k}`} className={ROW}><span className={`${ROW_MARK} w-auto text-[13px] text-ns-ink`}><Tag subj="maths" /></span><span className={ROW_TEXT}><b>{short(d.island)}</b> {d.title}</span><em className={ROW_WHY}>{d.why}</em></li>
            ))}
            {ENGLISH_DUE_SAMPLE.map((r, k) => (
              <li key={`e${k}`} className={ROW}><span className={`${ROW_MARK} w-auto text-[13px] text-ns-ink`}><Tag subj="english" /></span><span className={ROW_TEXT}><b>{r[1]}</b> {r[2]}</span><em className={ROW_WHY}>{r[3]}</em></li>
            ))}
            {gat.dailyDone ? null : (
              <li className={ROW}><span className={`${ROW_MARK} w-auto text-[13px] text-ns-ink`}><Tag subj="patterns" /></span><span className={ROW_TEXT}><b>Today&apos;s 5</b> pattern puzzles</span><em className={ROW_WHY}>daily</em></li>
            )}
          </ul>
          <p className={SMALL}>The review mixes the subjects, so switching between them keeps you sharp.</p>
          <div className="mt-auto"><button className={kb("")} type="button" onClick={() => act("all-review")}>Start review · about 15 min</button></div>
        </div>
        <div className={compact ? "flex flex-col gap-3.5" : "absolute left-[684px] top-[186px] flex h-[588px] w-[556px] flex-col gap-3.5"}>
          {card("maths", "Maths", "Review, mixed review across islands, and any finished island.", "Open Maths", 1)}
          {card("english", "English", "Words from your word chest and the stops you have started.", "Open English", 2)}
          {card("patterns", "GAT", gat.dailyDone ? "Today's 5 done. Drill a rule or sit a mock." : "Today's 5 is waiting. Then drill a rule or sit a mock.", "Open GAT", 3)}
        </div>
      </>
    );
  };

  /* ---------------- Full mocks (phase 18) ----------------
   * Never show the AI tutor or clues inside any mock: the mocks open their own exam-condition screens. */
  const mocksView = (): ReactNode => (
    <>
      <Title h={PAGE_H} p="Full mocks: timed like the real test, marked at the end." />
      <div className={`${compact ? "grid gap-3.5 @min-[560px]:grid-cols-2" : "absolute left-10 top-[186px] grid w-[1200px] grid-cols-3 gap-3.5"} ${cardIn(2)}`}>
        {MOCK_CARDS.map((m) => (
          <div key={m.key} className={`relative ${CARD_BOX} ${P("h-[262px]")} gap-1.5 overflow-hidden px-5 pt-5 pb-4`} style={acc(chipOf(m.subject).accent)}>
            {BAND}
            <div className={PHEAD}><Tag subj={m.subject} /><h2 className={`${H2} mr-auto! text-[20px]!`}>{m.title}</h2></div>
            <p className="m-0 text-[14px] font-extrabold text-ns-ink">{m.length}</p>
            {m.note ? <p className={`${SMALL} font-extrabold`}>{m.note}</p> : null}
            {compact && m.long ? <p className={`${SMALL} font-extrabold`}>{MOCK_DEVICE_NOTE}</p> : null}
            <p className={SMALL}><b className="text-ns-ink">Bring:</b> {m.bring}</p>
            <div className="mt-auto flex flex-wrap gap-2">
              {/* F-010: five equal choices, so no gold here; each Start says which mock it opens */}
              <button className={kb("g", KB_RC)} type="button" aria-label={`Start ${m.title}`} onClick={() => act(m.target)}>Start</button>
              {m.alt ? <button className={kb("g", KB_RC)} type="button" onClick={() => act(m.alt!.target)}>{m.alt.label}</button> : null}
            </div>
          </div>
        ))}
      </div>
      <p className={`${P("absolute left-10 top-[740px] w-[1200px]")} ${SMALL}`}>Mock tests follow the format past students describe. No hints and no AI tutor in a mock.</p>
    </>
  );

  /* bolder subjects (28 Dec 2026): the page takes the subject's colour (components/calm/subject-colour.css); All and Full mocks stay cream */
  const subjKey = subj === "maths" ? "maths" : subj === "english" ? "english" : subj === "patterns" ? "gat" : undefined;
  const body = subj === "english" ? englishView() : subj === "patterns" ? gatView() : subj === "all" ? allView() : subj === "mocks" ? mocksView() : mathsView();

  if (compact) return (
    <PageFrame layer="pracL" label="Practise">
      <div className="absolute inset-0 overflow-y-auto overflow-x-hidden" ref={root}>
        <div key={subj} data-subj={subjKey} className="@container mx-auto flex w-full max-w-[720px] flex-col gap-4 px-4 pt-4 pb-24">
          {chips}
          {status}
          {/* phase 35: the note after a button is plain (no hornbill). 8 Nov 2026 (Impeccable): it opens in the page flow under the chips, so it never covers the title or a button; it folds away after a few seconds */}
          <div className={"grid transition-[grid-template-rows,opacity] duration-200 motion-reduce:transition-none " + (bubble.on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")} role="status" aria-live="polite">
            <div className="overflow-hidden"><p className="m-0 rounded-[12px] border border-[#e4e1d8] bg-white px-3.5 py-2.5 text-[15px] font-bold text-ns-ink">{bubble.text}</p></div>
          </div>
          {body}
        </div>
      </div>
      {pickerPop()}
    </PageFrame>
  );

  return (
    <PageFrame layer="pracL" label="Practise">
      <div className="absolute inset-0" ref={root}>
        <div key={subj} data-subj={subjKey} className="absolute inset-0">
          {status}
          {body}
          {chips}
        </div>
        <div className={"pointer-events-none absolute right-10 top-[80px] z-[8] w-[320px] rounded-[12px] border border-[#e4e1d8] bg-white px-3.5 py-2.5 text-[14px] font-bold text-ns-ink shadow-[0_2px_10px_rgb(10_42_44/0.08)] transition-[opacity,transform,translate] duration-200 motion-reduce:transition-none " + (bubble.on ? "opacity-100" : "translate-y-2 opacity-0")} id="pbubble" role="status" aria-live="polite">{bubble.text}</div>
        {pickerPop()}
      </div>
    </PageFrame>
  );
}

/** The review list (fills the card, rows cut off at the bottom). */
const LIST_D = "m-0 flex flex-1 list-none flex-col gap-[5px] overflow-hidden p-0";
