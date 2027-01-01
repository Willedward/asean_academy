/* ------------------------------------------------------------------------------------------------
 * Phase 22: the League (approved by Alvaro on 4 Nov 2026: "Duolingo-style, made safe"). Pure rules, no React.
 *   divisions   10, named along the journey to Singapore, from Harbour up to Lion City
 *   groups      about 20 students in the same division, matched by how much they study (grouping by activity)
 *   week        Monday to Sunday (from the shared "today" in student-store.ts)
 *   zones       the top 5 move up, the bottom 3 build up in the division below next week, everyone else stays
 *               (scaled for a smaller group; nobody moves up from Lion City or down from Harbour; 0 points never moves up)
 *   points      10 for each right answer and 20 each time a skill meter goes up a level; never for time spent;
 *               at most 300 a day, so nobody can grind
 *   cheers      preset only (lib/cheers.ts), CHEERS_PER_DAY a day and one a day to the same student
 *   safety      others see a nickname from a safe list, an avatar, the division and this week's points, nothing else
 *   access      a parent switch; under 13 the league stays off until a parent turns it on
 *   wording     calm: a "Keep going" zone (no red, no rank numbers there), "build up" instead of "drop". U-07 (5 Nov 2026):
 *               "How it works" says plainly what happens to the last 3 (zonesLine), with the real zone sizes
 * In the app the server runs these (// NEW: league API); the preview runs them on sample data (league-data.ts).
 * ---------------------------------------------------------------------------------------------- */
import { CHEERS_PER_DAY } from "../../lib/cheers";
import { masteryAt, type MasteryLog } from "../review/mastery";
import type { MathsSpot } from "../review/retry-rules";

/* ---------------- skill steps up ---------------- */

/** Skill levels gained between two mastery logs (only skills the new log touches). Each one is worth
 *  POINTS_PER_LEVEL_UP. // NEW: in the app the server works this out when it records the result (audit F-16). */
export function levelsGained(spot: MathsSpot, before: MasteryLog, after: MasteryLog): number {
  let up = 0;
  for (const key of Object.keys(after)) {
    if (before[key] === after[key]) continue;
    const [i, k] = key.split(":").map(Number) as [number, number];
    up += Math.max(0, masteryAt(spot, i, k, after).level - masteryAt(spot, i, k, before).level);
  }
  return up;
}

/* ---------------- divisions ---------------- */

/** Lowest first. The journey of the map: from the home harbour to Singapore. */
export const DIVISIONS = ["Harbour", "Lagoon", "Reef", "Mangrove", "Rainforest", "Highlands", "Lighthouse", "Straits", "Skyline", "Lion City"] as const;
export type DivisionName = (typeof DIVISIONS)[number];
export const TOP_DIVISION = DIVISIONS.length - 1;
export const clampDivision = (d: number) => Math.max(0, Math.min(TOP_DIVISION, Math.round(d)));
export const divisionName = (d: number): DivisionName => DIVISIONS[clampDivision(d)]!;
/** "Division 3 of 10". */
export const divisionStep = (d: number) => `Division ${clampDivision(d) + 1} of ${DIVISIONS.length}`;

/* ---------------- points ---------------- */

export const POINTS_PER_CORRECT = 10;
export const POINTS_PER_LEVEL_UP = 20;
export const DAILY_CAP = 300;

/** League points for one piece of work: right answers and skill meter steps up. Time spent never counts. */
export function pointsFor(e: { correct?: number; levelsUp?: number }): number {
  const c = Math.max(0, Math.floor(e.correct ?? 0)), l = Math.max(0, Math.floor(e.levelsUp ?? 0));
  return c * POINTS_PER_CORRECT + l * POINTS_PER_LEVEL_UP;
}

/** Add points to today's total without going over the daily cap. */
export function addCapped(today: number, raw: number, cap = DAILY_CAP): { added: number; today: number; atCap: boolean; justHitCap: boolean } {
  const before = Math.max(0, Math.min(cap, today));
  const added = Math.max(0, Math.min(cap - before, Math.floor(raw)));
  const after = before + added;
  return { added, today: after, atCap: after >= cap, justHitCap: before < cap && after >= cap };
}

/** "60 of 300", after the "League points today" label (U-07: "today" once). */
export const capLine = (today: number, cap = DAILY_CAP) => `${Math.min(today, cap)} of ${cap}`;
/** The line under the bar. Never about missing out. */
export const capNote = (today: number, cap = DAILY_CAP) =>
  today >= cap ? "That's the most for one day. Anything else you do today still helps your skills." : `${cap - Math.max(0, today)} more points can count today.`;

/* ---------------- the week ---------------- */

const DAY = 86400000;
const dayNo = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
/** Monday = 0 ... Sunday = 6. */
export const weekday = (d: Date) => (d.getDay() + 6) % 7;
/** The Monday the week of `d` starts on. */
export function weekStart(d: Date): Date { return new Date(d.getFullYear(), d.getMonth(), d.getDate() - weekday(d)); }
/** The Sunday the week of `d` ends on. */
export function weekEnd(d: Date): Date { const s = weekStart(d); return new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6); }
export const sameWeek = (a: Date, b: Date) => dayNo(weekStart(a)) === dayNo(weekStart(b));
/** Days left in the week, today included: 7 on Monday, 1 on Sunday. */
export const daysLeft = (d: Date) => 7 - weekday(d);
export const daysLeftLine = (d: Date) => (daysLeft(d) === 1 ? "Last day of the week" : `${daysLeft(d)} days left`);
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2 to 8 Nov" (or "28 Dec to 3 Jan"). */
export function weekLabel(d: Date): string {
  const s = weekStart(d), e = weekEnd(d);
  return s.getMonth() === e.getMonth() ? `${s.getDate()} to ${e.getDate()} ${MON[e.getMonth()]}` : `${s.getDate()} ${MON[s.getMonth()]} to ${e.getDate()} ${MON[e.getMonth()]}`;
}

/* ---------------- groups and ranks ---------------- */

export const GROUP_SIZE = 20;

/**
 * Split one division's students into groups of about GROUP_SIZE, matched by activity: sorted by how much each studied
 * lately (points over the last weeks), then cut into near-equal runs, so a busy student meets other busy students.
 */
export function groupByActivity<T extends { id: string; activity: number }>(students: T[], size = GROUP_SIZE): T[][] {
  if (!students.length) return [];
  const sorted = [...students].sort((a, b) => b.activity - a.activity || a.id.localeCompare(b.id));
  const k = Math.max(1, Math.round(sorted.length / size));
  const out: T[][] = [];
  for (let g = 0, at = 0; g < k; g++) {
    const n = Math.floor(sorted.length / k) + (g < sorted.length % k ? 1 : 0);
    out.push(sorted.slice(at, at + n));
    at += n;
  }
  return out;
}

export interface Standing { id: string; points: number; /** when the student reached these points (earlier wins a tie) */ at?: number }
/** Highest points first; a tie goes to whoever got there first, then by id, so every rank is different. */
export function rankRows<T extends Standing>(rows: T[]): (T & { rank: number })[] {
  return [...rows]
    .sort((a, b) => b.points - a.points || (a.at ?? 0) - (b.at ?? 0) || a.id.localeCompare(b.id))
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

/* ---------------- zones ---------------- */

export type Zone = "up" | "stay" | "keep-going";

/** How many move up and how many build up below, for a group of n in division d (5 and 3 for 20). */
export function zoneSizes(n: number, d: number): { up: number; down: number } {
  if (n < 2) return { up: 0, down: 0 };
  let up = clampDivision(d) === TOP_DIVISION ? 0 : Math.max(1, Math.round(n / 4));
  let down = clampDivision(d) === 0 ? 0 : Math.max(1, Math.round((n * 3) / 20));
  /* always somebody in the middle */
  while (up + down > n - 1) { if (down > 0 && down >= up) down--; else up--; }
  return { up, down };
}

/** What happens at the end of the week, with this division's real zone sizes for a full group (U-07). */
export function zonesLine(d: number, n = GROUP_SIZE): string {
  const z = zoneSizes(n, d);
  const up = z.up ? `the top ${z.up} move up a division` : `nobody moves up from ${divisionName(d)}, the top division`;
  const down = z.down ? ` The last ${z.down} play in the division below next week.` : "";
  return `At the end of the week, ${up}.${down} Everyone else stays.`;
}

/** Which zone a rank is in. A student with 0 points this week never moves up. */
export function zoneFor(rank: number, n: number, d: number, points = 1): Zone {
  const z = zoneSizes(n, d);
  if (rank <= z.up && points > 0) return "up";
  if (rank > n - z.down) return "keep-going";
  return "stay";
}

/** The rank shown in a row: none in the "Keep going" zone (no "18th of 20"). */
export const rankLabel = (rank: number, zone: Zone): string | null => (zone === "keep-going" ? null : String(rank));

/* ---------------- end of the week ---------------- */

export type WeekResult = "promoted" | "stayed" | "building-up";
export function weekResult(zone: Zone): WeekResult { return zone === "up" ? "promoted" : zone === "keep-going" ? "building-up" : "stayed"; }
/** The division next week. */
export const nextDivision = (d: number, r: WeekResult) => clampDivision(d + (r === "promoted" ? 1 : r === "building-up" ? -1 : 0));

/* ---------------- wording (calm; tested for words that shame) ---------------- */

export const ZONE_LABEL: Record<Zone, string | null> = { up: "Move-up zone", stay: null, "keep-going": "Keep going" };

/** The line next to a zone in the list. */
export function zoneLine(zone: Zone, d: number): string {
  if (zone === "up") return `The top of the group moves up to ${divisionName(d + 1)} next week.`;
  if (zone === "keep-going") return "Keep going: every right answer moves you up the list.";
  return `Everyone here stays in ${divisionName(d)}.`;
}

/** The line about you at the top of the league. `gap` is the points to the next zone up (0 when there isn't one). */
export function youLine(zone: Zone, rank: number, d: number, gap: number): string {
  if (zone === "up") return rank === 1 ? `You're at the top of your group. Keep it up to move up to ${divisionName(d + 1)}.` : `You're in the move-up zone. Finish here to move up to ${divisionName(d + 1)}.`;
  if (zone === "keep-going") return `You're ${gap} points from the middle of the group. Every right answer counts.`;
  if (clampDivision(d) === TOP_DIVISION) return "You're in Lion City, the top division. Every point this week counts.";
  return `You're ${gap} points from the move-up zone. Every right answer counts.`;
}

/** Points you need to reach the zone above (the last row of that zone, plus one). 0 when nothing is above. */
export function gapToNextZone(rows: { rank: number; points: number }[], you: { rank: number; points: number }, d: number): number {
  const n = rows.length, z = zoneSizes(n, d), zone = zoneFor(you.rank, n, d, you.points);
  const target = zone === "keep-going" ? n - z.down : zone === "stay" && z.up > 0 ? z.up : 0;
  if (!target) return 0;
  const row = rows.find((r) => r.rank === target);
  return row ? Math.max(1, row.points - you.points + 1) : 0;
}

/** The end-of-week card. */
export function resultCopy(r: WeekResult, from: number): { eyebrow: string; title: string; line: string; note: string } {
  const to = nextDivision(from, r);
  if (r === "promoted") return { eyebrow: "Week done", title: `You moved up to ${divisionName(to)}!`, line: `Next week you're in ${divisionName(to)}, ${divisionStep(to).toLowerCase()}.`, note: "A new group, matched to how much you study." };
  if (r === "building-up") return { eyebrow: "Week done", title: "Time to build up", line: `Next week you'll build up in ${divisionName(to)} again.`, note: "Every right answer still counts, and the week starts fresh." };
  return { eyebrow: "Week done", title: `You stay in ${divisionName(from)}`, line: `A steady week. Next week you start fresh in ${divisionName(from)}.`, note: "A new group, matched to how much you study." };
}

/** Words the league never says to a student (tests check every line above). */
export const NOT_SAID = /\b(last|lost|lose|losing|fail|failed|drop|dropped|demot\w*|relegat\w*|worst|bottom|behind|danger)\b/i;

/* ---------------- cheers ---------------- */

export interface SentCheer { to: string; cheer: string; day: number }
/** Can a student send a cheer to `to` on `day`? CHEERS_PER_DAY a day, one a day to the same student, never to yourself. */
export function canCheer(sent: SentCheer[], to: string, day: number, me: string, perDay = CHEERS_PER_DAY): "ok" | "limit" | "already" | "self" {
  if (to === me) return "self";
  const today = sent.filter((s) => s.day === day);
  if (today.some((s) => s.to === to)) return "already";
  if (today.length >= perDay) return "limit";
  return "ok";
}
export const cheersLeft = (sent: SentCheer[], day: number, perDay = CHEERS_PER_DAY) => Math.max(0, perDay - sent.filter((s) => s.day === day).length);

/* ---------------- nicknames and avatars ---------------- */

const ADJ = ["Swift", "Brave", "Calm", "Bright", "Kind", "Clever", "Steady", "Happy", "Lucky", "Sunny", "Quiet", "Bold", "Gentle", "Keen"];
const ANIMAL = ["Hornbill", "Turtle", "Dolphin", "Kingfisher", "Gecko", "Otter", "Heron", "Manta", "Tarsier", "Pangolin", "Egret", "Seahorse"];
/** A nickname from the safe list: "Swift Hornbill 27". Same seed, same name. Never free text. */
export function nickname(seed: number): string {
  const s = Math.abs(Math.floor(seed));
  return `${ADJ[s % ADJ.length]} ${ANIMAL[Math.floor(s / ADJ.length) % ANIMAL.length]} ${10 + ((s * 37) % 90)}`;
}
/** n different nicknames to pick from (the "Show me others" button moves `round` on). */
export function nicknameChoices(round: number, n = 4): string[] {
  const out: string[] = [];
  for (let i = 0; out.length < n && i < n * 4; i++) { const x = nickname(round * 53 + i * 17 + 5); if (!out.includes(x)) out.push(x); }
  return out;
}
/** Only names the generator makes are allowed (the server checks this too). */
export function isSafeNickname(s: string): boolean {
  const m = /^([A-Z][a-z]+) ([A-Z][a-z]+) (\d{2})$/.exec(s);
  return !!m && ADJ.includes(m[1]!) && ANIMAL.includes(m[2]!) && +m[3]! >= 10;
}

/** Avatars: a drawn animal on a colour (lucide-react icon names), never a photo. */
export const AVATARS = [
  { id: "bird", icon: "Bird", bg: "#f2a93b" },
  { id: "fish", icon: "Fish", bg: "#9bdccf" },
  { id: "turtle", icon: "Turtle", bg: "#bfe8d8" },
  { id: "rabbit", icon: "Rabbit", bg: "#ffc8b0" },
  { id: "squirrel", icon: "Squirrel", bg: "#f6d58e" },
  { id: "cat", icon: "Cat", bg: "#d6e3f5" },
  { id: "snail", icon: "Snail", bg: "#e4d6f2" },
  { id: "shell", icon: "Shell", bg: "#fbe3a8" },
] as const;
export type AvatarId = (typeof AVATARS)[number]["id"];
export const avatarOf = (id: string) => AVATARS.find((a) => a.id === id) ?? AVATARS[0];
/** Colour names for the avatar picker (the stored id stays the same). */
export const AVATAR_COLOUR: Record<AvatarId, string> = { bird: "Orange", fish: "Sea green", turtle: "Mint", rabbit: "Peach", squirrel: "Sand", cat: "Sky blue", snail: "Lilac", shell: "Cream" };

/** 8 Nov 2026 (Impeccable critique): the picture matches the name. Animals in the nickname list that have a drawing
 *  show it ("Bold Hornbill" a bird); the rest show the name's initials ("Gentle Dolphin" GD), never a different animal. */
const NAME_ART: Partial<Record<(typeof ANIMAL)[number], "Bird" | "Turtle">> = { Hornbill: "Bird", Kingfisher: "Bird", Heron: "Bird", Egret: "Bird", Turtle: "Turtle" };
export function nameArt(nick: string): { icon: "Bird" | "Turtle" } | { initials: string } {
  const [adj = "", animal = ""] = nick.trim().split(/\s+/);
  const icon = NAME_ART[animal as (typeof ANIMAL)[number]];
  return icon ? { icon } : { initials: `${adj.charAt(0)}${animal.charAt(0)}`.toUpperCase() || "?" };
}

/* ---------------- what others see, and who takes part ---------------- */

/** Tapping a row shows only this. */
export interface PublicCard { nickname: string; avatar: AvatarId; division: DivisionName; points: number }
export function publicCard(r: { nickname: string; avatar: AvatarId; points: number }, d: number): PublicCard {
  return { nickname: r.nickname, avatar: r.avatar, division: divisionName(d), points: r.points };
}

/** on: in the league. parent-off: the parent turned it off. waiting: under 13 and the parent hasn't turned it on yet. */
export type LeagueAccess = "on" | "parent-off" | "waiting";
/** `parent`: the parent's switch (null: not chosen yet). 13 and over: on unless the parent turns it off. */
export function leagueAccess(parent: boolean | null, age: number): LeagueAccess {
  if (parent === false) return "parent-off";
  if (parent === true) return "on";
  return age < 13 ? "waiting" : "on";
}
/** What the parent's switch shows when they haven't chosen yet. */
export const parentSwitchShows = (parent: boolean | null, age: number) => parent ?? age >= 13;
/** The student's own "Show me in the league": off whenever the league is off for them; else their choice (on to start). */
export const showsMe = (access: LeagueAccess, own: boolean | null) => access === "on" && (own ?? true);
export function accessLine(a: LeagueAccess): string | null {
  if (a === "parent-off") return "Your parent has turned the league off.";
  if (a === "waiting") return "The league is off until your parent turns it on.";
  return null;
}
