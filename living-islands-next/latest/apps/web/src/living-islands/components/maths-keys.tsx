import { isCompact, useDevice } from "../lib/viewport";
import { FRAC, FRAC_BOT, FRAC_TOP, QKEYS } from "./learn-keys";

/* The maths keys under an answer box (prototype keysBar): power, times, divide, root, brackets, fraction, minus. */
const KEYS: [string, string][] = [["^", "Power"], ["×", "Times"], ["÷", "Divide"], ["√", "Square root"], ["(", "Open bracket"], [")", "Close bracket"], ["a/b", "Fraction"], ["−", "Minus"]];

/** Inserts a key at the caret of `input` and returns the new value (the caret moves after it on the next frame). */
export function insertAtCaret(input: HTMLInputElement, key: string): string {
  let ins = key === "a/b" ? "/" : key;
  if (ins === "×" || ins === "÷") ins = ` ${ins} `;
  const a = input.selectionStart ?? input.value.length, b = input.selectionEnd ?? a;
  const value = input.value.slice(0, a) + ins + input.value.slice(b), caret = a + ins.length;
  requestAnimationFrame(() => { input.focus(); try { input.setSelectionRange(caret, caret); } catch { /* some input types refuse */ } });
  return value;
}

/** size "sm" (default) is the exam paper's compact row; "lg" is the lesson's "Check yourself" row. */
export function MathsKeys({ onKey, size = "sm" }: { onKey: (key: string) => void; size?: "sm" | "lg" }) {
  /* phase 19: on phone and tablet the keys are 44 px; V-14: they sit in two rows of four instead of a clipped row */
  const compact = isCompact(useDevice());
  return (
    <div className={compact ? QKEYS.compact : QKEYS[size]} role="toolbar" aria-label="Maths keys">
      {KEYS.map(([k, name]) => (
        <button key={k} type="button" className={`${QKEYS.key} ${compact ? QKEYS.keyCompact : size === "lg" ? QKEYS.keyLg : QKEYS.keySm}`} aria-label={name} onMouseDown={(e) => e.preventDefault()} onClick={() => onKey(k)}>
          {k === "a/b" ? <span className={FRAC}><i className={FRAC_TOP}>a</i><i className={FRAC_BOT}>b</i></span> : k}
        </button>
      ))}
    </div>
  );
}
