/* GAT from the learning API's test-only routes (port slice 10, 3 Dec 2026). Pure: no React, no fetching.
 * The contract has text prompts and text choices only: pictures need an asset field first (Q10-2). Answers and
 * explanations are never sent. Daily puzzles, lessons and drills have no backend, so the app does not show them. */
import type { components } from "@/lib/api/schema";

import type { GatHomeView, GatResultView, GatTestView } from "../screens/gat/gat-live-view";

type S = components["schemas"];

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
      .sort((a, b) => a.score / (a.max || 1) - b.score / (b.max || 1) || a.label.localeCompare(b.label)),
  };
}

const PURPOSE: Record<S["GatFormSummary"]["purpose"], string> = { practice: "Practice test", baseline: "First test", endline: "Final test" };

/** `forms` and `progress` for the GAT page. The server allows one first and one final test, and one open practice. */
export function gatHomeFromApi(forms: S["GatForms"], progress: S["GatProgress"]): GatHomeView {
  const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Jakarta" }).format(new Date(iso));
  return {
    forms: forms.forms.map((f) => {
      const mine = progress.sessions.filter((s) => s.purpose === f.purpose);
      const action = mine.some((s) => s.status === "in_progress") ? "Continue" : f.purpose !== "practice" && mine.length ? "See result" : "Start";
      return { key: f.form_key, title: f.title, questions: f.question_count, minutes: Math.round(f.duration_seconds / 60), action };
    }),
    sessions: [...progress.sessions].sort((a, b) => b.started_at.localeCompare(a.started_at)).map((s) => ({
      id: s.session_id,
      label: PURPOSE[s.purpose],
      startedOn: day(s.started_at),
      score: s.result ? `${s.result.score} of ${s.result.max_score}` : null,
    })),
  };
}
