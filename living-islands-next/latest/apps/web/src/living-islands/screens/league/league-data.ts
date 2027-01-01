/* Phase 22: the League's sample data (// NEW: sample until the league API has it). Dimas is in a Reef group of 20
 * for the week of 2 to 8 November; "today" is Tuesday 3 November (student-store.ts). Others are only nicknames from
 * the safe list, avatars and points. */
import { DIVISIONS, nickname, rankRows, zoneFor, type AvatarId, type Zone } from "./league-rules";

export const YOU_ID = "you";
/** The sample student's division: Reef (division 3 of 10). */
export const SAMPLE_DIVISION = 2;
export const SAMPLE_NICKNAME = "Swift Hornbill 27";
export const SAMPLE_AVATAR: AvatarId = "bird";
/** Dimas's league points before this session: 290 on Monday, 60 so far today. */
export const SAMPLE_YOU = { week: 350, today: 60 };

export interface GroupMember { id: string; nickname: string; avatar: AvatarId; points: number; /** minutes into the week they got there */ at: number; cheers: number }

const AV: AvatarId[] = ["fish", "turtle", "rabbit", "squirrel", "cat", "snail", "shell", "bird"];
const POINTS = [520, 480, 455, 420, 380, 335, 320, 300, 275, 250, 230, 205, 180, 160, 130, 110, 80, 50, 20];
const CHEERS = [3, 1, 0, 2, 0, 1, 0, 0, 2, 0, 1, 0, 0, 1, 0, 0, 2, 1, 0];
/** Seeds for the others' nicknames (from the safe list). */
const seedOf = (i: number, salt = 0) => 11 + i * 29 + salt * 7;
/** A nickname that doesn't look like the sample student's ("Swift Hornbill 28" next to "Swift Hornbill 27"). */
const otherName = (seed: number) => { const n = nickname(seed); return n.startsWith("Swift Hornbill") ? nickname(seed + 1) : n; };

/** The 19 others in Dimas's group (you are added by groupRows). */
export const SAMPLE_GROUP: GroupMember[] = POINTS.map((points, i) => ({
  id: `m${i}`, nickname: otherName(seedOf(i)), avatar: AV[i % AV.length]!, points, at: 600 + i * 37, cheers: CHEERS[i]!,
}));

/** A new week in division d (after the end-of-week card): Monday morning, so only a few have points yet. */
export function newWeekGroup(d: number): GroupMember[] {
  const early = [40, 30, 30, 20, 10];
  return POINTS.map((_, i) => ({ id: `w${d}-${i}`, nickname: otherName(seedOf(i, d + 3)), avatar: AV[(i + d) % AV.length]!, points: early[i] ?? 0, at: 300 + i * 11, cheers: 0 }));
}

/** End of the sample week: everyone's final points, so the result card can say where Dimas finished. */
export const FINAL_FACTOR = 1.6;
export const FINAL_YOU = { promoted: 700, "building-up": 100 } as const;

export interface Row extends GroupMember { rank: number; zone: Zone; you: boolean }
/** The ranked group with you in it: you are `youPoints`, reached just now (the end of the ties). */
export function groupRows(others: GroupMember[], youPoints: number, d = SAMPLE_DIVISION, me: { nickname: string; avatar: AvatarId; cheers?: number } = { nickname: SAMPLE_NICKNAME, avatar: SAMPLE_AVATAR }, withYou = true): Row[] {
  const all: GroupMember[] = withYou ? [...others, { id: YOU_ID, nickname: me.nickname, avatar: me.avatar, points: youPoints, at: 99999, cheers: me.cheers ?? 0 }] : others;
  const ranked = rankRows(all);
  return ranked.map((r) => ({ ...r, zone: zoneFor(r.rank, ranked.length, d, r.points), you: r.id === YOU_ID }));
}

/** Cheers Dimas has had this week (sample). */
export const SAMPLE_RECEIVED: { from: string; avatar: AvatarId; cheer: string; when: string }[] = [
  { from: SAMPLE_GROUP[3]!.nickname, avatar: SAMPLE_GROUP[3]!.avatar, cheer: "nice", when: "Today" },
  { from: SAMPLE_GROUP[8]!.nickname, avatar: SAMPLE_GROUP[8]!.avatar, cheer: "keep", when: "Yesterday" },
];

export const DIVISION_COUNT = DIVISIONS.length;
