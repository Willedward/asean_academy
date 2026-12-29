"use client";
/* ------------------------------------------------------------------------------------------------
 * The question bank (25 Dec 2026): every maths question in the learner's course, by topic.
 * Focus look: cream page, white cards with a 1px line, Fraunces title, Figtree body, one filled gold button
 * ("Practise these"), everything else white outline pills, sentence case.
 *   Laptop (the 1280 x 800 stage): topics on the left (Save My Exams' topic tree, RevisionDojo's topic progress),
 *            tabs, filters and the question list on the right, the gold button in a bar under the list.
 *   Phone and tablet: one column. Topics open in a sheet from a "Topic" button; the gold button sits in a bar
 *            at the bottom.
 * A row opens that one question in the normal practice paper; the star saves it (RevisionDojo's bookmark).
 * Locked rows (free plan) open the plan sheet. No question content is shown here: only titles and labels.
 * ---------------------------------------------------------------------------------------------- */
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import type { QuestionBankItem, QuestionBankResponse, QuestionBankTopic } from "@/lib/api/question-bank";

import { useCompact } from "../../components/compact";
import { StarIcon, StarOutlineIcon } from "../../components/icons";
import { Sheet } from "../../components/sheet";
import { PAGE_TITLE } from "../../components/calm/calm";
import type { QuestionBankState } from "../../api/use-question-bank";
import {
  DIFFICULTIES,
  EMPTY_FILTER,
  PROGRESS_LABEL,
  TABS,
  activeFilterCount,
  difficultyOf,
  emptyState,
  isNarrowed,
  pickLesson,
  pickLevel,
  pickTopic,
  practiseKeys,
  practiseLabel,
  resultLine,
  toggleDifficulty,
  type BankFilter,
} from "./question-bank-rules";

/* ---------------- shared classes ---------------- */
const INK = "text-[var(--qb-ink)]";
const MUTED = "text-[var(--qb-muted)]";
const CARD = "rounded-[16px] border border-[var(--qb-line)] bg-[var(--qb-card)]";
/** A white outline pill (secondary action or filter). */
const PILL = `qb-press inline-flex min-h-11 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[var(--qb-line)] bg-[var(--qb-card)] px-4 text-[15px] font-semibold ${INK} hover:border-[var(--qb-line-strong)] disabled:cursor-not-allowed disabled:opacity-60`;
/** The same pill when it is switched on. */
const PILL_ON = "border-[var(--qb-ink)]! bg-[var(--qb-sea)]!";
/** The one filled main button. */
const GOLD = `qb-press inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[var(--qb-gold-edge)] bg-[var(--qb-gold)] px-6 text-[16px] font-bold text-[var(--qb-gold-ink)] hover:brightness-[1.03] disabled:cursor-not-allowed disabled:opacity-55`;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ---------------- small pieces ---------------- */

function DifficultyBars({ bars, className = "" }: { bars: number; className?: string }) {
  return (
    <svg viewBox="0 0 14 12" width="14" height="12" aria-hidden="true" className={`flex-none ${className}`}>
      {[0, 1, 2].map((i) => (
        <rect key={i} x={i * 5} y={8 - i * 4} width="3.4" height={4 + i * 4} rx="1" fill={i < bars ? "currentColor" : "var(--qb-bar-off)"} />
      ))}
    </svg>
  );
}

function CalculatorIcon() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" className="flex-none" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <rect x="3" y="1.5" width="10" height="13" rx="2" />
      <path d="M5.5 4.5h5M5.5 8h.01M8 8h.01M10.5 8h.01M5.5 11h.01M8 11h.01M10.5 11h.01" strokeLinecap="round" strokeWidth="1.9" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="8.5" cy="8.5" r="5.5" /><path d="M13 13l4 4" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <rect x="3" y="7" width="10" height="7.5" rx="1.8" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}

function Chevron({ open, back }: { open?: boolean; back?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className={`flex-none ${open ? "rotate-90" : back ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  );
}

/** How the question went for this learner: an empty ring, a teal tick, a coral cross or a half ring. */
const PROGRESS_MARK: Record<QuestionBankItem["progress"], (base: string, label: string) => ReactNode> = {
  correct: (base, label) => <span className={`${base} bg-[var(--qb-teal-soft)] text-[var(--qb-teal)]`} title={label}><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" /></svg></span>,
  missed: (base, label) => <span className={`${base} bg-[var(--qb-coral-soft)] text-[var(--qb-coral)]`} title={label}><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8" /></svg></span>,
  tried: (base, label) => <span className={`${base} border-2 border-[var(--qb-teal)]`} title={label}><span className="size-2 rounded-full bg-[var(--qb-teal)]" /></span>,
  not_tried: (base, label) => <span className={`${base} border-2 border-[var(--qb-line-strong)]`} title={label} />,
};

function ProgressMark({ progress }: { progress: QuestionBankItem["progress"] }) {
  const base = "flex size-7 flex-none items-center justify-center rounded-full";
  return PROGRESS_MARK[progress](base, PROGRESS_LABEL[progress]);
}

/* ---------------- the question row ---------------- */

function QuestionRow({ item, compact, showTopic, onOpen, onToggleSave, onLocked, busy }: {
  item: QuestionBankItem; compact: boolean; showTopic: boolean; busy: boolean;
  onOpen: (key: string) => void; onToggleSave: (key: string) => void; onLocked: () => void;
}) {
  const d = difficultyOf(item.difficulty_band);
  const marks = plural(item.total_marks, "mark");
  const dot = <span aria-hidden="true" className="text-[var(--qb-line-strong)]">·</span>;
  const open = () => (item.locked ? onLocked() : onOpen(item.question_key));
  return (
    <li className={`qb-row group relative flex items-start gap-3 border-b border-[var(--qb-line)] px-4 last:border-b-0 hover:bg-[var(--qb-sea)]/60 ${compact ? "py-3.5" : "py-3"}`}>
      <span className="mt-px"><ProgressMark progress={item.progress} /></span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        {/* the title button covers the whole row (a stretched link), so the row is one big target */}
        <button type="button" disabled={busy} onClick={open}
          className={`m-0 cursor-pointer border-0 bg-transparent p-0 text-left text-[16px] font-semibold leading-[1.3] ${INK} after:absolute after:inset-0 after:content-[''] disabled:cursor-wait`}
          aria-label={`${item.title}. ${item.lesson_title}. ${d.label}, ${marks}. ${PROGRESS_LABEL[item.progress]}.${item.locked ? " Needs the full plan." : ""}`}>
          {item.title}
        </button>
        <span className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[14px] leading-[1.35] ${MUTED}`}>
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--qb-ink)]"><DifficultyBars bars={d.bars} className="text-[var(--qb-teal)]" />{d.label}</span>
          {dot}<span>{marks}</span>
          {dot}{item.calculator_allowed ? <span className="inline-flex items-center gap-1"><CalculatorIcon />Calculator</span> : <span>No calculator</span>}
          {!compact && <>{dot}<span className="min-w-0 truncate">{showTopic ? `${item.topic_title} · ${item.lesson_title}` : item.lesson_title}</span></>}
          {item.locked && <span className="inline-flex items-center gap-1 rounded-full bg-[var(--qb-gold-soft)] px-2 py-[1px] text-[13px] font-semibold text-[var(--qb-ink)]"><LockIcon />Full plan</span>}
        </span>
        {compact && <span className={`text-[14px] leading-[1.35] ${MUTED}`}>{showTopic ? `${item.topic_title} · ${item.lesson_title}` : item.lesson_title}</span>}
      </span>
      <button type="button" onClick={() => onToggleSave(item.question_key)} data-on={item.saved}
        aria-pressed={item.saved} aria-label={item.saved ? `Remove “${item.title}” from saved` : `Save “${item.title}”`}
        className={`qb-star qb-press relative z-10 -my-1.5 -mr-2 flex size-11 flex-none cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[22px] hover:bg-[var(--qb-sea)] ${item.saved ? "text-[var(--qb-gold-edge)]" : MUTED}`}>
        {item.saved ? <StarIcon /> : <StarOutlineIcon />}
      </button>
      {!compact && <span className={`mt-1 flex-none ${MUTED}`} aria-hidden="true">{item.locked ? <LockIcon /> : <Chevron />}</span>}
    </li>
  );
}

/* ---------------- topics ---------------- */

function TopicList({ data, filter, onFilter }: { data: QuestionBankResponse; filter: BankFilter; onFilter: (f: BankFilter) => void }) {
  const topics = data.topics.filter((t) => !filter.courseKey || t.course_key === filter.courseKey);
  const levels = [...new Set(topics.map((t) => t.level))];
  const row = (on: boolean) => `qb-press flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-[10px] border-0 px-3 py-2 text-left text-[15px] ${on ? "bg-[var(--qb-sea)] font-bold" : "bg-transparent font-medium hover:bg-[var(--qb-sea)]/60"} ${INK}`;
  const total = topics.reduce((a, t) => a + t.question_count, 0);
  return (
    <nav aria-label="Topics" className="flex flex-col gap-1">
      <button type="button" className={row(!filter.unitKey)} aria-current={!filter.unitKey ? "true" : undefined} onClick={() => onFilter({ ...filter, unitKey: null, lessonKey: null })}>
        <span className="flex-1">All topics</span><span className={`text-[14px] font-medium tabular-nums ${MUTED}`}>{total}</span>
      </button>
      {levels.map((level) => (
        <div key={level} className="flex flex-col gap-1">
          {levels.length > 1 && <h3 className={`m-0 mt-3 px-3 text-[13px] font-semibold ${MUTED}`}>Level {level}</h3>}
          {topics.filter((t) => t.level === level).map((t) => <TopicRow key={t.unit_key} t={t} filter={filter} onFilter={onFilter} row={row} />)}
        </div>
      ))}
    </nav>
  );
}

function TopicRow({ t, filter, onFilter, row }: { t: QuestionBankTopic; filter: BankFilter; onFilter: (f: BankFilter) => void; row: (on: boolean) => string }) {
  const on = filter.unitKey === t.unit_key;
  const pct = t.question_count ? Math.round((t.tried_count / t.question_count) * 100) : 0;
  return (
    <div className="flex flex-col">
      <button type="button" className={row(on && !filter.lessonKey)} aria-expanded={on} aria-current={on && !filter.lessonKey ? "true" : undefined} onClick={() => onFilter(pickTopic(filter, t.unit_key))}>
        <Chevron open={on} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="leading-[1.25]">{t.title}</span>
          <span className="flex items-center gap-2">
            <span className="h-1 w-16 overflow-hidden rounded-full bg-[var(--qb-line)]" aria-hidden="true"><span className="block h-full rounded-full bg-[var(--qb-teal)]" style={{ width: `${pct}%` }} /></span>
            <span className={`text-[13px] font-medium tabular-nums ${MUTED}`}>{t.tried_count} of {t.question_count} tried</span>
          </span>
        </span>
      </button>
      {on && (
        <ul className="m-0 ml-[22px] flex list-none flex-col gap-0.5 border-l border-[var(--qb-line)] p-0 pl-2">
          {t.lessons.map((l) => (
            <li key={l.lesson_key}>
              <button type="button" className={`${row(filter.lessonKey === l.lesson_key)} text-[14px]!`} aria-current={filter.lessonKey === l.lesson_key ? "true" : undefined} onClick={() => onFilter(pickLesson(filter, t.unit_key, l.lesson_key))}>
                <span className="flex-1 leading-[1.25]">{l.title}</span><span className={`tabular-nums ${MUTED}`}>{l.question_count}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------- filters ---------------- */

function LevelSwitch({ data, filter, onFilter }: { data: QuestionBankResponse; filter: BankFilter; onFilter: (f: BankFilter) => void }) {
  if (data.levels.length < 2) return null;
  const opts = [{ key: null as string | null, label: "All levels" }, ...data.levels.map((l) => ({ key: l.course_key, label: l.title }))];
  return (
    <div role="group" aria-label="Level" className="flex flex-wrap gap-2">
      {opts.map((o) => (
        <button key={o.label} type="button" aria-pressed={filter.courseKey === o.key} onClick={() => onFilter(pickLevel(filter, o.key))} className={`${PILL} min-h-10! px-3.5 text-[14px] ${filter.courseKey === o.key ? PILL_ON : ""}`}>{o.label}</button>
      ))}
    </div>
  );
}

function FilterChips({ filter, onFilter }: { filter: BankFilter; onFilter: (f: BankFilter) => void }) {
  const calc: { key: BankFilter["calculator"]; label: string }[] = [
    { key: "not_allowed", label: "No calculator" },
    { key: "allowed", label: "Calculator" },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Difficulty" className="flex flex-wrap gap-2">
        {DIFFICULTIES.map((d) => {
          const on = filter.difficulty.includes(d.key);
          return (
            <button key={d.key} type="button" aria-pressed={on} onClick={() => onFilter(toggleDifficulty(filter, d.key))} className={`${PILL} ${on ? PILL_ON : ""}`}>
              <DifficultyBars bars={d.bars} className="text-[var(--qb-teal)]" />{d.label}
            </button>
          );
        })}
      </div>
      <span className="mx-1 hidden h-6 w-px bg-[var(--qb-line)] sm:block" aria-hidden="true" />
      <div role="group" aria-label="Calculator" className="flex flex-wrap gap-2">
        {calc.map((c) => {
          const on = filter.calculator === c.key;
          return (
            <button key={c.label} type="button" aria-pressed={on} onClick={() => onFilter({ ...filter, calculator: on ? null : c.key })} className={`${PILL} ${on ? PILL_ON : ""}`}>
              {c.key === "allowed" && <CalculatorIcon />}{c.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Tabs({ data, filter, onFilter, compact = false, panelId }: { data: QuestionBankResponse | null; filter: BankFilter; onFilter: (f: BankFilter) => void; compact?: boolean; panelId: string }) {
  // arrow keys move between tabs and pick one (the APG tabs pattern, automatic activation)
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.key === filter.tab);
    const next = e.key === "ArrowRight" ? (i + 1) % TABS.length : e.key === "ArrowLeft" ? (i - 1 + TABS.length) % TABS.length
      : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    onFilter({ ...filter, tab: TABS[next]!.key });
    (e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next])?.focus();
  };
  return (
    <div role="tablist" aria-label="Show" onKeyDown={onKey} className={`qb-scroll -mb-px flex overflow-x-auto border-b border-[var(--qb-line)] ${compact ? "gap-0" : "gap-1"}`}>
      {TABS.map((t) => {
        const on = filter.tab === t.key;
        const n = data?.counts[t.key];
        return (
          <button key={t.key} type="button" role="tab" aria-selected={on} aria-controls={panelId} tabIndex={on ? 0 : -1} onClick={() => onFilter({ ...filter, tab: t.key })}
            className={`flex min-h-11 cursor-pointer items-center whitespace-nowrap border-0 ${compact ? "" : "flex-none"} border-b-2 bg-transparent ${compact ? "flex-1 justify-center gap-1 px-1 text-[14px]" : "gap-2 px-3 text-[15px]"} ${on ? "border-[var(--qb-ink)] font-bold" : "border-transparent font-medium hover:border-[var(--qb-line-strong)]"} ${INK}`}>
            {t.label}
            {n !== undefined && <span className={`rounded-full px-2 py-[1px] text-[13px] font-semibold tabular-nums ${on ? "bg-[var(--qb-ink)] text-[var(--qb-page)]" : `bg-[var(--qb-sea)] ${MUTED}`}`}>{n}</span>}
          </button>
        );
      })}
    </div>
  );
}

function SearchBox({ value, onChange, className = "" }: { value: string; onChange: (v: string) => void; className?: string }) {
  const id = useId();
  return (
    <div className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">Search questions and topics</label>
      <span className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 ${MUTED}`}><SearchIcon /></span>
      <input id={id} type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Search questions and topics" maxLength={80} autoComplete="off" enterKeyHint="search"
        className={`box-border min-h-12 w-full rounded-full border border-[var(--qb-field)] bg-[var(--qb-card)] pl-11 pr-11 text-[16px] ${INK} placeholder:text-[var(--qb-muted)] focus-visible:border-[var(--qb-ink)] [&::-webkit-search-cancel-button]:hidden`} />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Clear search" className={`absolute right-1 top-1/2 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent ${MUTED} hover:bg-[var(--qb-sea)]`}><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8" /></svg></button>
      )}
    </div>
  );
}

function Subjects({ data, compact = false }: { data: QuestionBankResponse | null; compact?: boolean }) {
  const subjects = data?.subjects ?? [{ key: "maths", title: "Maths", available: true }];
  if (compact) {
    // one line on a phone: the current subject, then the ones still to come as plain text
    const soon = subjects.filter((s) => !s.available).map((s) => s.title);
    return (
      <p className={`m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] ${MUTED}`}>
        <span className={`inline-flex min-h-8 items-center rounded-full border border-[var(--qb-ink)] bg-[var(--qb-sea)] px-3 text-[14px] font-semibold ${INK}`}>{subjects.find((s) => s.available)?.title ?? "Maths"}</span>
        {soon.length > 0 && <span>{soon.join(" and ")} coming soon</span>}
      </p>
    );
  }
  return (
    <div role="group" aria-label="Subject" className="flex flex-wrap items-center gap-2">
      {subjects.map((s) => s.available
        ? <span key={s.key} className={`${PILL} ${PILL_ON} cursor-default`} aria-current="true">{s.title}</span>
        : <span key={s.key} className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-dashed border-[var(--qb-line-strong)] px-4 text-[15px] font-semibold ${MUTED}`}>{s.title}<span className="text-[13px] font-medium">coming soon</span></span>)}
    </div>
  );
}

/* ---------------- states ---------------- */

function Empty({ filter, onFilter }: { filter: BankFilter; onFilter: (f: BankFilter) => void }) {
  const e = emptyState(filter);
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <span className={`flex size-12 items-center justify-center rounded-full bg-[var(--qb-sea)] text-[22px] ${MUTED}`} aria-hidden="true">{filter.tab === "saved" ? <StarOutlineIcon /> : <SearchIcon />}</span>
      <h3 className={`m-0 text-[18px] font-bold ${INK}`}>{e.title}</h3>
      <p className={`m-0 max-w-[42ch] text-pretty text-[15px] leading-[1.45] ${MUTED}`}>{e.body}</p>
      {isNarrowed(filter) && <button type="button" className={`${PILL} mt-2`} onClick={() => onFilter({ ...EMPTY_FILTER, tab: filter.tab })}>Clear filters</button>}
    </div>
  );
}

function Skeleton() {
  return (
    <ul className="m-0 list-none p-0" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="flex items-start gap-3 border-b border-[var(--qb-line)] px-4 py-4 last:border-b-0">
          <span className="size-7 rounded-full bg-[var(--qb-sea)]" />
          <span className="flex flex-1 flex-col gap-2"><span className="h-4 w-2/3 rounded bg-[var(--qb-sea)]" /><span className="h-3 w-1/2 rounded bg-[var(--qb-sea)]" /></span>
        </li>
      ))}
    </ul>
  );
}

/* ---------------- the page ---------------- */

export interface QuestionBankPageProps {
  bank: QuestionBankState;
  backHref: string;
  /** Starts a set and opens it; the caller navigates. */
  onPractise: (keys: string[]) => void;
  onLocked: () => void;
}

export function QuestionBankPage({ bank, backHref, onPractise, onLocked }: QuestionBankPageProps) {
  const compact = useCompact();
  const { data, items, filter, setFilter } = bank;
  const [topicsOpen, setTopicsOpen] = useState(false);
  const panelId = useId();
  const topicButton = useRef<HTMLButtonElement>(null);
  const limit = data?.practice_set_limit ?? 10;
  const keys = practiseKeys(items, limit);
  const total = data?.total ?? 0;
  const topicName = filter.lessonKey
    ? data?.topics.flatMap((t) => t.lessons).find((l) => l.lesson_key === filter.lessonKey)?.title
    : data?.topics.find((t) => t.unit_key === filter.unitKey)?.title;

  const list: ReactNode = bank.error ? (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <p className={`m-0 text-[16px] ${INK}`}>{bank.error}</p>
      <button type="button" className={PILL} onClick={bank.retry}>Try again</button>
    </div>
  ) : bank.loading && !items.length ? <Skeleton /> : !items.length ? <Empty filter={filter} onFilter={setFilter} /> : (
    <>
      <ul className={`m-0 list-none p-0 ${bank.loading ? "opacity-60" : ""}`} aria-busy={bank.loading}>
        {items.map((item) => (
          <QuestionRow key={item.question_key} item={item} compact={compact} showTopic={!filter.unitKey} busy={bank.starting}
            onOpen={(k) => onPractise([k])} onToggleSave={bank.toggleSaved} onLocked={onLocked} />
        ))}
      </ul>
      {data?.next_cursor && (
        <div className="flex justify-center border-t border-[var(--qb-line)] p-3">
          <button type="button" className={PILL} onClick={bank.more} disabled={bank.loadingMore}>{bank.loadingMore ? "Loading…" : "Show more questions"}</button>
        </div>
      )}
    </>
  );

  const practiseBar = (
    <div className={`flex items-center gap-3 ${compact ? "flex-col-reverse items-stretch" : "justify-between"}`}>
      <p className={`m-0 text-[14px] ${MUTED} ${compact ? "text-center" : ""}`}>
        {bank.notice ?? (keys.length ? `Starts a set of the first ${plural(keys.length, "question")} in this list.` : data && data.locked_count && data.locked_count === total ? "These questions need the full plan." : resultLine(total, items.length))}
      </p>
      {(keys.length > 0 || bank.starting) && (
        <button type="button" className={GOLD} disabled={bank.starting || bank.loading} onClick={() => onPractise(keys)}>
          {bank.starting ? "Starting…" : practiseLabel(keys.length)}
        </button>
      )}
    </div>
  );

  // one polite status for screen readers: the latest notice, else how many questions match (not every badge)
  const status = (
    <p role="status" aria-atomic="true" className="sr-only">
      {bank.notice ?? (bank.loading || !data ? "" : `${resultLine(total, items.length)} in ${TABS.find((t) => t.key === filter.tab)?.label ?? "All"}.`)}
    </p>
  );

  const header = (
    <div className="flex flex-col gap-1.5">
      <a href={backHref} className={`inline-flex min-h-11 items-center gap-1 self-start text-[15px] font-semibold text-[var(--qb-ink)]! underline-offset-4 hover:underline`}><Chevron back /> Practise</a>
      <h1 className={`li-display ${PAGE_TITLE} text-[var(--qb-ink)]! ${compact ? "text-[30px]!" : "text-[36px]!"}`}>Question bank</h1>
      <p className={`m-0 text-pretty text-[16px] leading-[1.45] ${MUTED}`}>Every maths question in your course, by topic. Open one to practise it, or star it for later.</p>
    </div>
  );

  if (compact) {
    const n = activeFilterCount(filter);
    return (
      <div className="qb absolute inset-0 flex flex-col bg-[var(--qb-page)] font-ns">
        <div className="qb-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-4 @container">
          <div className="mx-auto flex max-w-[720px] flex-col gap-4">
            {header}
            {status}
            <SearchBox value={filter.q} onChange={(q) => setFilter({ ...filter, q })} />
            <Subjects data={data} compact />
            <div className="flex flex-wrap items-center gap-2">
              <button ref={topicButton} type="button" className={`${PILL} max-w-full ${filter.unitKey ? PILL_ON : ""}`} onClick={() => setTopicsOpen(true)} disabled={!data} aria-haspopup="dialog">
                <span className="truncate">Topic: {topicName ?? "All topics"}</span><Chevron />
              </button>
              {n > 0 && <button type="button" className={`${PILL} px-3.5`} onClick={() => setFilter({ ...EMPTY_FILTER, tab: filter.tab, q: filter.q })}>Clear {plural(n, "filter")}</button>}
            </div>
            <FilterChips filter={filter} onFilter={setFilter} />
            <Tabs data={data} filter={filter} onFilter={setFilter} compact panelId={panelId} />
            <section id={panelId} role="tabpanel" aria-label="Questions" className={`${CARD} overflow-hidden`}>{list}</section>
          </div>
        </div>
        {(keys.length > 0 || bank.starting || bank.notice) && (
          <div className="border-t border-[var(--qb-line)] bg-[var(--qb-card)] px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
            <div className="mx-auto max-w-[720px]">{practiseBar}</div>
          </div>
        )}
        {topicsOpen && data && (
          <Sheet label="Choose a topic" onClose={() => setTopicsOpen(false)}
            backdropClassName="qb absolute inset-0 z-[70] flex items-end justify-center bg-[rgba(10,42,44,.45)]"
            className="qb-scroll box-border flex max-h-[85%] w-full max-w-[720px] flex-col gap-3 overflow-y-auto rounded-t-[20px] border border-[var(--qb-line)] bg-[var(--qb-card)] p-4 font-ns">
            <div className="flex items-center justify-between gap-2">
              <h2 className={`li-display ${PAGE_TITLE} text-[22px]! text-[var(--qb-ink)]!`}>Choose a topic</h2>
              <button type="button" className={`${PILL} px-4`} onClick={() => setTopicsOpen(false)}>Done</button>
            </div>
            <LevelSwitch data={data} filter={filter} onFilter={setFilter} />
            <TopicList data={data} filter={filter} onFilter={(f) => { setFilter(f); if (f.lessonKey || (f.unitKey && f.unitKey === filter.unitKey) || !f.unitKey) setTopicsOpen(false); }} />
          </Sheet>
        )}
      </div>
    );
  }

  /* laptop: the 1280 x 800 stage */
  return (
    <div className="qb absolute inset-0 flex flex-col bg-[var(--qb-page)] font-ns">
      <div className="flex items-end justify-between gap-8 px-10 pb-5 pt-6">
        {header}
        {status}
        <SearchBox value={filter.q} onChange={(q) => setFilter({ ...filter, q })} className="w-[380px] flex-none" />
      </div>
      <div className="flex min-h-0 flex-1 gap-6 px-10 pb-6">
        <aside className={`${CARD} flex w-[300px] flex-none flex-col gap-3 overflow-hidden p-3`}>
          <div className="flex flex-col gap-3 px-1 pt-1">
            <h2 className={`m-0 text-[17px] font-bold ${INK}`}>Topics</h2>
            {data && <LevelSwitch data={data} filter={filter} onFilter={setFilter} />}
          </div>
          <div className="qb-scroll min-h-0 flex-1 overflow-y-auto">
            {data ? <TopicList data={data} filter={filter} onFilter={setFilter} /> : <Skeleton />}
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <Subjects data={data} />
          </div>
          <FilterChips filter={filter} onFilter={setFilter} />
          <div className={`${CARD} flex min-h-0 flex-1 flex-col overflow-hidden`}>
            <div className="px-3 pt-1"><Tabs data={data} filter={filter} onFilter={setFilter} panelId={panelId} /></div>
            <div id={panelId} role="tabpanel" aria-label="Questions" className="qb-scroll min-h-0 flex-1 overflow-y-auto">{list}</div>
            {(items.length > 0 || bank.notice) && <div className="border-t border-[var(--qb-line)] px-4 py-3">{practiseBar}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
