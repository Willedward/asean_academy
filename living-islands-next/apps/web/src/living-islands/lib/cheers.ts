/* Preset cheers (decided by Alvaro on 4 Nov 2026): the only messages students can send each other in the League
 * and in study Groups. No typing, nothing personal, so there is no stranger contact (PP Tunas). Shared by both.
 * In the app the API stores which cheer was sent, by whom (nickname), to whom, and when; parents can see them. */

/** icon: a lucide-react icon name (no emoji: emoji render differently on each phone, QA T3-19). */
export interface Cheer { id: string; text: string; icon: "Sparkles" | "Flame" | "Hammer" | "Hand" | "PartyPopper" | "Star" }

export const CHEERS: Cheer[] = [
  { id: "nice", text: "Nice work!", icon: "Sparkles" },
  { id: "keep", text: "Keep going!", icon: "Flame" },
  { id: "bridge", text: "Let's finish the bridge!", icon: "Hammer" },
  { id: "wave", text: "Hi, good luck today!", icon: "Hand" },
  { id: "high5", text: "High five!", icon: "PartyPopper" },
  { id: "proud", text: "That was a great week!", icon: "Star" },
];

export const cheerById = (id: string): Cheer | undefined => CHEERS.find((c) => c.id === id);

/** At most this many cheers a student can send in a day (keeps it friendly, not spammy). */
export const CHEERS_PER_DAY = 10;
