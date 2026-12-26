/* ------------------------------------------------------------------------------------------------
 * The question bank page's rules (25 Dec 2026). Pure: no React, no fetching.
 * Words for difficulty and progress, the filter state and what it sends to the API, which questions
 * "Practise these" takes, and the empty-state line for each tab.
 * ---------------------------------------------------------------------------------------------- */
import type {
  BankTab,
  CalculatorFilter,
  DifficultyBand,
  QuestionBankFilters,
  QuestionBankItem,
} from "@/lib/api/question-bank";

export const TABS: { key: BankTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "not_tried", label: "Not tried" },
  { key: "missed", label: "Missed" },
  { key: "saved", label: "Saved" },
];

export const DIFFICULTIES: { key: DifficultyBand; label: string; bars: number }[] = [
  { key: "easy", label: "Easy", bars: 1 },
  { key: "medium", label: "Medium", bars: 2 },
  { key: "hard", label: "Hard", bars: 3 },
];

export const difficultyOf = (band: DifficultyBand) => DIFFICULTIES.find((d) => d.key === band)!;

export const PROGRESS_LABEL: Record<QuestionBankItem["progress"], string> = {
  not_tried: "Not tried",
  tried: "Tried",
  correct: "Got it right",
  missed: "Missed",
};

export interface BankFilter {
  courseKey: string | null;
  unitKey: string | null;
  lessonKey: string | null;
  difficulty: DifficultyBand[];
  calculator: CalculatorFilter | null;
  tab: BankTab;
  q: string;
}

export const EMPTY_FILTER: BankFilter = {
  courseKey: null,
  unitKey: null,
  lessonKey: null,
  difficulty: [],
  calculator: null,
  tab: "all",
  q: "",
};

export const PAGE_SIZE = 20;

/** What one page request sends. */
export function filtersToQuery(f: BankFilter, cursor?: string): QuestionBankFilters {
  return {
    courseKey: f.courseKey ?? undefined,
    unitKey: f.unitKey ?? undefined,
    lessonKey: f.lessonKey ?? undefined,
    difficulty: f.difficulty.length ? f.difficulty : undefined,
    calculator: f.calculator ?? undefined,
    tab: f.tab,
    q: f.q.trim() || undefined,
    cursor,
    limit: PAGE_SIZE,
  };
}

/** Picking a topic clears the lesson; picking a lesson keeps its topic. Picking the same one again clears it. */
export function pickTopic(f: BankFilter, unitKey: string | null): BankFilter {
  return { ...f, unitKey: f.unitKey === unitKey ? null : unitKey, lessonKey: null };
}
export function pickLesson(f: BankFilter, unitKey: string, lessonKey: string): BankFilter {
  return f.lessonKey === lessonKey ? { ...f, lessonKey: null } : { ...f, unitKey, lessonKey };
}
export function toggleDifficulty(f: BankFilter, band: DifficultyBand): BankFilter {
  const has = f.difficulty.includes(band);
  const next = has ? f.difficulty.filter((b) => b !== band) : [...f.difficulty, band];
  /* all three on means no filter */
  return { ...f, difficulty: next.length === DIFFICULTIES.length ? [] : DIFFICULTIES.map((d) => d.key).filter((k) => next.includes(k)) };
}
export function pickLevel(f: BankFilter, courseKey: string | null): BankFilter {
  return { ...f, courseKey, unitKey: null, lessonKey: null };
}

/** True when anything narrows the list beyond the tab. */
export const isNarrowed = (f: BankFilter) =>
  !!(f.courseKey || f.unitKey || f.lessonKey || f.difficulty.length || f.calculator || f.q.trim());

/** How many filters are on (the "Filters" button badge on phones). Search and the tab are not counted. */
export const activeFilterCount = (f: BankFilter) =>
  (f.courseKey ? 1 : 0) + (f.unitKey || f.lessonKey ? 1 : 0) + (f.difficulty.length ? 1 : 0) + (f.calculator ? 1 : 0);

/** "Practise these": the first questions shown that are open on this plan, at most `limit`. */
export function practiseKeys(items: QuestionBankItem[], limit: number): string[] {
  return items.filter((i) => !i.locked).slice(0, limit).map((i) => i.question_key);
}

/** The line under the title of the result list: "134 questions" or "12 of 134 shown". */
export function resultLine(total: number, shown: number): string {
  if (total === 0) return "No questions";
  const noun = total === 1 ? "question" : "questions";
  return shown >= total ? `${total} ${noun}` : `${shown} of ${total} ${noun} shown`;
}

/** The empty state for a tab with no questions. */
export function emptyState(f: BankFilter): { title: string; body: string } {
  if (f.q.trim() && isNarrowed({ ...f, q: "" }))
    return { title: `No questions match “${f.q.trim()}” here`, body: "Try fewer filters, or check the spelling." };
  if (f.q.trim()) return { title: `No questions match “${f.q.trim()}”`, body: "Try a topic name, such as ratio or angles, or check the spelling." };
  switch (f.tab) {
    case "saved":
      return { title: "No saved questions yet", body: "Star any question to keep it here for later." };
    case "missed":
      return isNarrowed(f)
        ? { title: "Nothing missed with these filters", body: "Questions you get wrong, or see the answer to, show up here." }
        : { title: "Nothing missed yet", body: "Questions you get wrong, or see the answer to, show up here so you can try them again." };
    case "not_tried":
      return { title: "You have tried every question here", body: "Pick another topic, or practise the ones you missed." };
    default:
      return { title: "No questions with these filters", body: "Clear a filter to see more questions." };
  }
}

/** Button words for "Practise these". */
export const practiseLabel = (n: number) => (n === 1 ? "Practise this question" : `Practise these ${n}`);

/* The filter is kept for the browser tab, so coming back from a practice set shows the same list. */
const FILTER_KEY = "question-bank:filter";
const BANDS = new Set(DIFFICULTIES.map((d) => d.key));
const TAB_KEYS = new Set(TABS.map((t) => t.key));

/** Reads a stored filter back; anything that does not fit is dropped. */
export function parseStoredFilter(raw: string | null): BankFilter {
  if (!raw) return EMPTY_FILTER;
  try {
    const v = JSON.parse(raw) as Partial<Record<keyof BankFilter, unknown>>;
    const text = (x: unknown, max = 80) => (typeof x === "string" && x.length <= max ? x : null);
    return {
      courseKey: text(v.courseKey),
      unitKey: text(v.unitKey),
      lessonKey: text(v.lessonKey),
      difficulty: Array.isArray(v.difficulty) ? v.difficulty.filter((d): d is DifficultyBand => BANDS.has(d as DifficultyBand)) : [],
      calculator: v.calculator === "allowed" || v.calculator === "not_allowed" ? v.calculator : null,
      tab: TAB_KEYS.has(v.tab as BankTab) ? (v.tab as BankTab) : "all",
      q: text(v.q) ?? "",
    };
  } catch {
    return EMPTY_FILTER;
  }
}

export function loadFilter(): BankFilter {
  try { return parseStoredFilter(window.sessionStorage.getItem(FILTER_KEY)); } catch { return EMPTY_FILTER; }
}

export function storeFilter(f: BankFilter): void {
  try { window.sessionStorage.setItem(FILTER_KEY, JSON.stringify(f)); } catch { /* private mode: nothing kept */ }
}
