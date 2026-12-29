/* The live tutor as the panel sees it (port slice 9). Types only, with no app imports, so the preview tooling can
 * type-check the panel and the paper; api/use-live-tutor.ts builds it from the shared useTutor client. */
export interface LiveTutorBlock { type: "text" | "inline_math" | "display_math" | "bullets" | "diagram"; content: string; alt?: string | null }
export interface LiveTutorMessage { id: string; from: "student" | "tutor"; blocks: LiveTutorBlock[]; failed: boolean }
export interface LiveTutorNotice { title: string; body: string; retry: boolean; blocksSending: boolean }

export interface LiveTutorView {
  messages: LiveTutorMessage[];
  /** Starting the chat or waiting for a reply. */
  busy: boolean;
  suggestions: string[];
  nextStep: string | null;
  notice: LiveTutorNotice | null;
  maxLength: number;
  send: (text: string) => void;
  retry: () => void;
}
