"use client";

import { createContext, useContext } from "react";

/**
 * True when the essay editor, self-review and feedback are shown to learners in
 * the Living Islands UI. The flow and every API call are the same; the wording
 * is plain, and the test-only marking controls are replaced by an honest
 * "not open yet" line until the server says feedback is available.
 */
export const EssayLearnerViewContext = createContext(false);
export const useEssayLearnerView = () => useContext(EssayLearnerViewContext);
