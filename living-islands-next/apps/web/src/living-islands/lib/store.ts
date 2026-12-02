/* ------------------------------------------------------------------------------------------------
 * Selector hooks for the small module stores (audit F-12). Every store here has the same shape:
 * { get(): State; subscribe(f): unsubscribe }. useStoreSelector(store, select) re-renders a screen only when the
 * value it selects changes (Object.is), not on every change to the store.
 * The selector must return a value from the state or a primitive. A selector that builds a new object or array each
 * call would never be equal to the last one, so derive those with useMemo over selected parts instead.
 * In the app this can become Zustand's useStore(store, selector), which works the same way.
 * ---------------------------------------------------------------------------------------------- */
import { useSyncExternalStore } from "react";

export interface ReadableStore<S> {
  get: () => S;
  subscribe: (f: () => void) => () => void;
}

export function useStoreSelector<S, T>(store: ReadableStore<S>, select: (s: S) => T): T {
  const read = () => select(store.get());
  return useSyncExternalStore(store.subscribe, read, read);
}


/* Per-student state safety (audit F-024) lives in student-state.ts (no React), re-exported here for the stores. */
export {
  guardWrite,
  onServer,
  registerStudentStore,
  resetStudentStores,
  setServerModeForTests,
  studentStoreNames,
} from "./student-state";
