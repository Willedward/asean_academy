/* What the app hands the shell when it runs on real data (port slice 1, 3 Dec 2026). The preview passes nothing and
 * keeps its sample student, the Demo menu and the bundled course. */
import type { MapProgress } from "./api-types";
import type { ReviewLive } from "./review-live";
import type { LiveData } from "./api/live-data";

export interface LiveApp {
  /** The map's numbers from the learning API (api/maths-map.ts). */
  progress: MapProgress;
  /** Review questions waiting today (the API's unresolved retries). */
  reviewDue: number;
  /** Days practised in a row, from the server's practice days (port slices 6 and 11). */
  streakDays: number;
  /**
   * Called before the shell opens anything. false: the shell handles the target itself. true: it was opened
   * elsewhere (a page of the app as it is today). A string: stay here and say this line.
   */
  open: (target: string) => boolean | string;
  /** True when the target opens something real, so a link to it is worth showing. */
  supports: (target: string) => boolean;
  /** The Try again page on the real review queue (port slice 3b). */
  review?: ReviewLive;
  /** The learner's own data for Me, Plan and the streak page (port slice 6). */
  data?: LiveData;
}
