/* A timed mock left part way ("Leave the mock", then Save and leave): its answers, the question on screen and the
 * time left, so opening the same mock again carries on where the student stopped (the checkpoint keeps its run the
 * same way). The clock stops while the mock is closed. Cleared once the paper is marked.
 * Kept in memory for the preview. // NEW: in the app, the mock session API saves this. */
const saved = new Map<string, unknown>();

export const mockResume = {
  get: <T>(key: string): T | undefined => saved.get(key) as T | undefined,
  save: (key: string, run: unknown) => { saved.set(key, run); },
  clear: (key: string) => { saved.delete(key); },
};

/** "You stopped at question 3 of 11 with 1:12:40 left. Your answers are saved." */
export const resumeLine = (n: number, of: number, left: string) => `You stopped at question ${n + 1} of ${of} with ${left} left. Your answers are saved.`;
