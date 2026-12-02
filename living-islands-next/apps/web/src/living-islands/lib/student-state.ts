/* ------------------------------------------------------------------------------------------------
 * Per-student state stays in the browser (audit F-024, 2 Dec 2026).
 * The stores are module singletons. In a browser tab that is one copy for the one signed-in student, which is fine.
 * On a Next.js server one module copy serves every request, so a store written there could show one family's data to
 * another. Three rules keep that from happening:
 *   1. guardWrite(): every store write throws on the server, so per-student data can only ever be put in a store by
 *      the browser (after the API answers). A server render only ever sees each store's starting value.
 *   2. registerStudentStore(): every store that holds anything about the student registers a reset to its start.
 *   3. resetStudentStores(): StudentSession (lib/student-session.tsx) calls it whenever the signed-in student changes
 *      or signs out, so a brother or sister on the same computer never sees the last student's numbers.
 * No React here, so lib/dates.ts and the rules can import it. structure.test.ts checks that every store file follows rules 1 and 2.
 * ---------------------------------------------------------------------------------------------- */

type ProcessLike = { process?: { env?: Record<string, string | undefined> } };
const inTestRunner = () => !!(globalThis as ProcessLike).process?.env?.VITEST;

let serverModeForTests: boolean | null = null;

/** True during a server render (no window). Unit tests run without a window too, so they count as the browser unless
 *  a test turns server mode on with setServerModeForTests(true). */
export function onServer(): boolean {
  if (serverModeForTests !== null) return serverModeForTests;
  return typeof window === "undefined" && !inTestRunner();
}
/** Tests only: pretend to be the server (true), the browser (false), or go back to detecting it (null). */
export function setServerModeForTests(on: boolean | null): void {
  serverModeForTests = on;
}

/** Call first in every store write. Throws on the server: per-student state may only change in the browser. */
export function guardWrite(store: string): void {
  if (onServer()) throw new Error(`${store}: per-student state can only change in the browser (audit F-024).`);
}

const studentResets = new Map<string, () => void>();

/** Register a store's reset (back to its starting value) so resetStudentStores() clears it. */
export function registerStudentStore(name: string, reset: () => void): void {
  studentResets.set(name, reset);
}
/** The names of the registered stores (tests). */
export const studentStoreNames = (): string[] => [...studentResets.keys()];
/** Back to the start for every store that holds something about the student. Browser only. */
export function resetStudentStores(): void {
  guardWrite("resetStudentStores");
  studentResets.forEach((reset) => reset());
}
