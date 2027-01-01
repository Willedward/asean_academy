/* ------------------------------------------------------------------------------------------------
 * Essay writing (E6 to E9 compositions): the pure rules behind the essay screens. No React here.
 *   wordCount, lengthCheck   live word count and the length note
 *   essayTarget              the length by entry track (B5 a, 3 Nov 2026): Sec 1 entry about 200 words,
 *                            Sec 3 entry 250 to 350; essay practice and the essay checkpoint both use it
 *   startView                where "Where are you starting from?" sends the student
 *   segmentParagraph         splits a paragraph into plain text and highlighted spans for the comments
 *   groupByCriterion         comments grouped under the five rubric criteria, in rubric order
 *   markTotal                the total of a final mark (4 bands per criterion)
 * ---------------------------------------------------------------------------------------------- */

/** The five rubric criteria (English plan v2, section 6.2: William's five-criterion rubric, four bands each). */
export type CriterionKey = "task" | "organisation" | "vocabulary" | "grammar" | "mechanics";
export const CRITERION_ORDER: CriterionKey[] = ["task", "organisation", "vocabulary", "grammar", "mechanics"];
/** Bands 1 to 4: Limited, Developing, Secure, Strong. */
export const BAND_NAME = ["", "Limited", "Developing", "Secure", "Strong"] as const;
export const BAND_MAX = 4;

export type StartPoint = "none" | "plan" | "started" | "finished";
export type EssayView = "helper" | "outline" | "editor" | "submit";

/** No idea yet: the prompt and the planning helper. A plan: the outline. Started: the editor. Finished: hand it in. */
export function startView(start: StartPoint): EssayView {
  switch (start) {
    case "none": return "helper";
    case "plan": return "outline";
    case "started": return "editor";
    case "finished": return "submit";
  }
}

const WORD = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;
/** Words as a marker counts them: "don't" and "well-known" are one word each, numbers count, lone punctuation doesn't. */
export function wordCount(text: string): number {
  return text.match(WORD)?.length ?? 0;
}

export interface LengthTarget { min: number; max: number; about: number }
/** The student's entry track: Sec 1 entry (in Grade 6 now) or Sec 3 entry. */
export type EssayTrack = "sec1" | "sec3";
/** Essay length by entry track (B5 a, decided 3 Nov 2026, until alumni confirm): Sec 1 entry about 200 words (a 2013
 * Sec 1 candidate reports a "200-word guide"), Sec 3 entry 250 to 350 (about 300). */
export const ESSAY_TARGETS: Record<EssayTrack, LengthTarget> = {
  sec1: { min: 150, max: 250, about: 200 },
  sec3: { min: 250, max: 350, about: 300 },
};
export const essayTarget = (track: EssayTrack): LengthTarget => ESSAY_TARGETS[track];
/** The Sec 3 entry length (was misnamed SEC1_TARGET: it meant the course's Sec 1 plan, not Sec 1 entry). */
export const SEC3_ENTRY_TARGET: LengthTarget = ESSAY_TARGETS.sec3;

export type LengthState = "empty" | "short" | "nearly" | "ok" | "long";
export function lengthCheck(words: number, t: LengthTarget = SEC3_ENTRY_TARGET): { state: LengthState; note: string } {
  if (words === 0) return { state: "empty", note: `Aim for about ${t.about} words.` };
  if (words < t.min * 0.6) return { state: "short", note: `Keep going. Aim for ${t.min} to ${t.max} words.` };
  if (words < t.min) return { state: "nearly", note: `Nearly there. ${t.min - words} more to reach ${t.min}.` };
  if (words <= t.max) return { state: "ok", note: "A good length. Now make every sentence count." };
  return { state: "long", note: `Over ${t.max}. The test asks for about ${t.about}: cut, don't pad.` };
}

/** One marker's comment, anchored to an exact quote from the essay. good = a strength, fix = something to work on. */
export interface EssayComment { id: string; criterion: CriterionKey; kind: "good" | "fix"; quote: string; note: string }

export interface Segment { text: string; commentId?: string }
/** Splits one paragraph into plain and highlighted pieces. Each comment's quote is found once (first match);
 * a quote that isn't in this paragraph, or overlaps one placed earlier, is left out. Never drops text. */
export function segmentParagraph(paragraph: string, comments: Pick<EssayComment, "id" | "quote">[]): Segment[] {
  const spans: { start: number; end: number; id: string }[] = [];
  for (const c of comments) {
    if (!c.quote) continue;
    const start = paragraph.indexOf(c.quote);
    if (start < 0) continue;
    const end = start + c.quote.length;
    if (spans.some((s) => start < s.end && end > s.start)) continue;
    spans.push({ start, end, id: c.id });
  }
  spans.sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let at = 0;
  for (const s of spans) {
    if (s.start > at) out.push({ text: paragraph.slice(at, s.start) });
    out.push({ text: paragraph.slice(s.start, s.end), commentId: s.id });
    at = s.end;
  }
  if (at < paragraph.length || out.length === 0) out.push({ text: paragraph.slice(at) });
  return out;
}

/** Which paragraph (0-based) holds each comment's quote, or -1 when it can't be found. */
export function paragraphOf(paragraphs: string[], quote: string): number {
  return paragraphs.findIndex((p) => quote.length > 0 && p.includes(quote));
}

/** Comments under their criterion, in rubric order; inside a criterion, strengths first, then in essay order.
 * Every criterion appears, even with no comments, so the marks line up. */
export function groupByCriterion<C extends EssayComment>(comments: C[], paragraphs: string[]): { criterion: CriterionKey; comments: C[] }[] {
  const pos = (c: C) => {
    const p = paragraphOf(paragraphs, c.quote);
    return p < 0 ? Number.MAX_SAFE_INTEGER : p * 100000 + paragraphs[p]!.indexOf(c.quote);
  };
  return CRITERION_ORDER.map((criterion) => ({
    criterion,
    comments: comments.filter((c) => c.criterion === criterion).sort((a, b) => (a.kind === b.kind ? pos(a) - pos(b) : a.kind === "good" ? -1 : 1)),
  }));
}

export type Marks = Record<CriterionKey, number>;
/** Total of a final mark: each criterion 1 to 4, out of 20. Throws on a missing or out-of-range band. */
export function markTotal(marks: Partial<Marks>): { total: number; max: number } {
  let total = 0;
  for (const k of CRITERION_ORDER) {
    const b = marks[k];
    if (b === undefined || !Number.isInteger(b) || b < 1 || b > BAND_MAX) throw new Error(`Band for ${k} must be 1 to ${BAND_MAX}`);
    total += b;
  }
  return { total, max: CRITERION_ORDER.length * BAND_MAX };
}

/** Splits typed text into paragraphs (blank lines or single new lines), dropping empty ones. */
export function toParagraphs(text: string): string[] {
  return text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
}

/** An outline is ready to write from when the main point and both body paragraphs have something in them. */
export interface Outline { focus: string; opening: string; body1: string; body2: string; ending: string }
export const EMPTY_OUTLINE: Outline = { focus: "", opening: "", body1: "", body2: "", ending: "" };
export function outlineGaps(o: Outline): (keyof Outline)[] {
  return (["focus", "body1", "body2"] as const).filter((k) => !o[k].trim());
}

/** Handing in: a draft gets comments only, a final gets a mark. Needs some writing, or a photo of it. */
export type SubmitKind = "draft" | "final";
export function canSubmit(words: number, hasPhoto: boolean): boolean {
  return hasPhoto || words >= 20;
}
