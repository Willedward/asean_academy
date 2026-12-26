"use client";

import type { Stage } from "../../art/hornbill-art";
import { EnglishMock } from "./english-mock";
import { EssayCheckpoint } from "./essay-checkpoint";
import { MathsMock } from "./maths-mock";
import type { MockOpen } from "./mock-cards";
/** The mock list, the targets and the T2-15 notes live in mock-cards.ts (no bank import); re-exported here. */
export { MOCK_CARDS, MOCK_DEVICE_NOTE, MOCK_FORMAT_NOTE, MOCK_RESULTS_NOTE, parseMock, type MockCard, type MockOpen } from "./mock-cards";

/* ------------------------------------------------------------------------------------------------
 * Full mocks (phase 18): one layer that opens each mock from a target (the list is in mock-cards.ts).
 *   mock:maths:sec1 | mock:maths:sec3 [:results]   the maths mock (":results" = sample results, Demo)
 *   mock:english [:results]                        English Paper 1
 *   mock:essay [:sec1|:sec3]                        the essay checkpoint
 *   gat-mock:2024 | gat-mock:classic               the GAT mocks (opened by the GAT screen, not here)
 * Every mock is exam conditions. NEVER show the AI tutor, clues or hints inside any mock (tutor-source.ts NoTutorPlace).
 * ---------------------------------------------------------------------------------------------- */

export function MocksLayer({ open, stage, onClose, onAction }: { open: MockOpen; stage: Stage; onClose: () => void; /** phase 43: results open the mistakes and the practice set */ onAction?: (target: string) => string | void }) {
  if (open.kind === "maths") return <MathsMock version={open.version} sample={open.sample} stage={stage} onClose={onClose} onAction={onAction} />;
  if (open.kind === "english") return <EnglishMock sample={open.sample} stage={stage} onClose={onClose} onAction={onAction} />;
  return <EssayCheckpoint level={open.level} stage={stage} onClose={onClose} />;
}
