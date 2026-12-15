import type { Stage } from "../../art/hornbill-art";
import type { MapProgress, MapState, Subject } from "../../types";
import type { MasteryLog } from "../review/mastery";

export type PageKey = "map" | "plan" | "practise" | "me" | "try-again" | "reports" | "shared-links" | "streak" | "quests" | "group";

/** What every page gets. Pages are drawn from the same progress as the map, so they always agree with it. */
export interface PageProps {
  map: MapState;
  progress: MapProgress;
  /** The subject chosen on the map; pages open on it (Alvaro, v25.18). */
  subject: Subject;
  /** Hornbill growth stage, for the hornbill pictures. */
  stage: Stage;
  /** Go to another page (and optionally a tab or subject on it). */
  onNavigate: (page: PageKey, opts?: { tab?: string; subject?: Subject }) => void;
  /** A button whose screen isn't on this page (e.g. "lesson:n3:3", "review", "recheck"). Returns a line the hornbill can say. */
  onAction: (target: string) => string | void;
  /** This session's skill meter events (the shell's mastery log), so meters here match the map. */
  mastery?: MasteryLog;
}
