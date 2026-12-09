import { isCompact, useDevice } from "../lib/viewport";
import { FRAC, FRAC_BOT, FRAC_TOP, QKEYS } from "./learn-keys";

import type { AnswerSpec } from "../content/types";

/* The maths keys under an answer box (prototype keysBar): power, times, divide, brackets, fraction, minus.
 * Square root and pi appear only for an exact answer (comparison mode exact_surd, the API's exact_form), the only
 * answers that may contain them; typing sqrt( and pi works too. */
const KEYS: [string, string][] = [["^", "Power"], ["×", "Times"], ["÷", "Divide"], ["(", "Open bracket"], [")", "Close bracket"], ["a/b", "Fraction"], ["−", "Minus"]];
const EXACT_KEYS: [string, string][] = [["^", "Power"], ["×", "Times"], ["÷", "Divide"], ["√", "Square root"], ["π", "Pi"], ["(", "Open bracket"], [")", "Close bracket"], ["a/b", "Fraction"], ["−", "Minus"]];

/** Whether an answer may be given exactly with square roots and pi, so the √ and π keys are shown. */
export const acceptsExact = (response: AnswerSpec | undefined | null): boolean =>
  Boolean(response && (response.exact || response.comparison_mode === "exact_surd"));

/** Inserts a key at the caret of `input` and returns the new value (the caret moves after it on the next frame). */
export function insertAtCaret(input: HTMLInputElement, key: string): string {
  let ins = key === "a/b" ? "/" : key;
  if (ins === "×" || ins === "÷") ins = ` ${ins} `;
  const a = input.selectionStart ?? input.value.length, b = input.selectionEnd ?? a;
  const value = input.value.slice(0, a) + ins + input.value.slice(b), caret = a + ins.length;
  requestAnimationFrame(() => { input.focus(); try { input.setSelectionRange(caret, caret); } catch { /* some input types refuse */ } });
  return value;
}

/** size "sm" (default) is the exam paper's compact row; "lg" is the lesson's "Check yourself" row.
 *  `exact` adds the √ and π keys (see acceptsExact). */
export function MathsKeys({ onKey, size = "sm", exact = false }: { onKey: (key: string) => void; size?: "sm" | "lg"; exact?: boolean }) {
  /* phase 19: on phone and tablet the keys are 44 px; V-14: they sit in two rows of four instead of a clipped row
   * (an exact answer's nine keys sit in rows of five) */
  const compact = isCompact(useDevice());
  return (
    <div className={compact ? (exact ? QKEYS.compact.replace("grid-cols-4", "grid-cols-5") : QKEYS.compact) : QKEYS[size]} role="toolbar" aria-label="Maths keys">
      {(exact ? EXACT_KEYS : KEYS).map(([k, name]) => (
        <button key={k} type="button" className={`${QKEYS.key} ${compact ? QKEYS.keyCompact : size === "lg" ? QKEYS.keyLg : QKEYS.keySm}`} aria-label={name} onMouseDown={(e) => e.preventDefault()} onClick={() => onKey(k)}>
          {k === "a/b" ? <span className={FRAC}><i className={FRAC_TOP}>a</i><i className={FRAC_BOT}>b</i></span> : k}
        </button>
      ))}
    </div>
  );
}
