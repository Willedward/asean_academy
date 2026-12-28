/* GAT from the learning API (port slice 10, 3 Dec 2026; real sets and practice, 4 Dec). Pure: no React, no fetching.
 * Two sources with the same screens: /api/v1/gat for enrolled learners, and the synthetic /api/v1/test/gat preview,
 * which has text only. A timed test never carries answers. Daily puzzles and lessons have no backend. */
import type { components } from "@/lib/api/schema";

import type { GatHomeView, GatPracticeItemView, GatQuestionView, GatResultView, GatTestView } from "../screens/gat/gat-live-view";

type S = components["schemas"];

const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Jakarta" }).format(new Date(iso));
const weakestFirst = (a: GatResultView["families"][number], b: GatResultView["families"][number]) => a.score / (a.max || 1) - b.score / (b.max || 1) || a.label.localeCompare(b.label);

/* ---------- enrolled learners: /api/v1/gat ---------- */

function question(q: S["GatTestItem"] | S["GatPracticeItem"]): GatQuestionView {
  return {
    position: q.position,
    prompt: q.prompt,
    picture: q.picture ? { src: q.picture.url, alt: q.picture.alt_text } : null,
    choices: q.choices.map((c) => ({ key: c.key, text: c.text, picture: c.picture_url })),
  };
}

export function gatSetFromApi(s: S["GatTestSession"]): GatTestView {
  return {
    title: s.title,
    instructions: s.instructions,
    items: [...s.items].sort((a, b) => a.position - b.position).map((i) => ({ ...question(i), marks: i.marks, saved: i.saved_choice })),
  };
}

export function gatSetResultFromApi(r: S["GatTestResult"]): GatResultView {
  return {
    score: r.score, max: r.max_score, percentage: r.percentage, answered: r.answered, unanswered: r.unanswered, timedOut: r.timed_out, retake: r.is_retake,
    families: r.types.map((t) => ({ key: t.type_key, label: t.name, score: t.score, max: t.max_score })).sort(weakestFirst),
  };
}

export function gatPracticeFromApi(s: S["GatPracticeSession"]): GatPracticeItemView[] {
  return [...s.items].sort((a, b) => a.position - b.position).map((i) => ({ ...question(i), marked: gatMarkedFromApi(i.feedback) }));
}

export function gatMarkedFromApi(f: S["GatPracticeFeedback"] | null): GatPracticeItemView["marked"] {
  return f ? { choice: f.choice, correct: f.correct, right: f.correct_choice, explanation: f.explanation } : null;
}

/** A test still open on the server whose time ran out: it is marked when it is next opened, so it offers its result. */
const timeUp = (s: { status: string; deadline_at: string }, now: number) => s.status === "in_progress" && Date.parse(s.deadline_at) <= now;

export function gatLiveHomeFromApi(a: S["GatAvailability"], history: S["GatHistory"], now: number = Date.now()): GatHomeView {
  const open = history.sessions.find((s) => s.status === "in_progress");
  const openTimeUp = !!open && timeUp(open, now);
  const next = a.next_set;
  return {
    synthetic: false,
    forms: open
      ? [openTimeUp
          ? { key: "next", title: open.title, questions: 0, minutes: 0, action: "See result", note: "The time for this test ran out. Your saved answers are marked." }
          : { key: "next", title: open.title, questions: 0, minutes: 0, action: "Continue", note: "You have started this test. The clock is running." }]
      : next
        ? [{
            key: "next", title: next.title, questions: next.question_count, minutes: Math.round((next.duration_seconds ?? 0) / 60), action: "Start",
            note: next.is_retake ? "You have taken every test, so this one is a retake. You may remember some questions." : a.sets_total > 1 ? `${a.sets_taken ?? 0} of ${a.sets_total} tests taken. Each one has different questions.` : undefined,
          }]
        : [],
    practice: (a.practice_types ?? []).map((t) => ({ key: t.type_key, label: t.name, questions: t.question_count })),
    sessions: history.sessions.map((s) => ({
      id: s.session_id,
      label: s.is_retake ? `${s.title} (retake)` : s.title,
      startedOn: day(s.started_at),
      score: s.result ? `${s.result.score} of ${s.result.max_score}` : null,
      timeUp: timeUp(s, now),
    })),
  };
}

/* ---------- the synthetic test preview: /api/v1/test/gat ---------- */

/** "gat-family-1" -> "Family 1". The API has keys only; real names come with the blueprint (checklist step 3). */
export function familyLabel(key: string): string {
  const words = key.replace(/^gat-/, "").replace(/-/g, " ").trim() || key;
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function gatTestFromApi(s: S["GatSession"]): GatTestView {
  return {
    title: s.title,
    instructions: s.instructions,
    items: [...s.items].sort((a, b) => a.position - b.position).map((i) => ({
      position: i.position,
      marks: i.marks,
      prompt: i.prompt,
      choices: i.choices.map((c) => ({ key: c.key, text: c.text })),
      saved: i.saved_choice ?? null,
    })),
  };
}

export function gatResultFromApi(r: S["GatResult"]): GatResultView {
  return {
    score: r.score,
    max: r.max_score,
    percentage: r.percentage,
    answered: r.answered,
    unanswered: r.unanswered,
    timedOut: r.timed_out,
    families: r.families
      .map((f) => ({ key: f.family, label: familyLabel(f.family), score: f.score, max: f.max_score }))
      .sort(weakestFirst),
  };
}

const PURPOSE: Record<S["GatFormSummary"]["purpose"], string> = { practice: "Practice test", baseline: "First test", endline: "Final test" };

/** `forms` and `progress` for the GAT page. The server allows one first and one final test, and one open practice. */
export function gatHomeFromApi(forms: S["GatForms"], progress: S["GatProgress"], now: number = Date.now()): GatHomeView {
  return {
    synthetic: true,
    practice: [],
    forms: forms.forms.map((f) => {
      const mine = progress.sessions.filter((s) => s.purpose === f.purpose);
      const running = mine.find((s) => s.status === "in_progress");
      const action = running ? (timeUp(running, now) ? "See result" : "Continue") : f.purpose !== "practice" && mine.length ? "See result" : "Start";
      return { key: f.form_key, title: f.title, questions: f.question_count, minutes: Math.round(f.duration_seconds / 60), action };
    }),
    sessions: [...progress.sessions].sort((a, b) => b.started_at.localeCompare(a.started_at)).map((s) => ({
      id: s.session_id,
      label: PURPOSE[s.purpose],
      startedOn: day(s.started_at),
      score: s.result ? `${s.result.score} of ${s.result.max_score}` : null,
      timeUp: timeUp(s, now),
    })),
  };
}
