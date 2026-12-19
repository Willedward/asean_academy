/* ------------------------------------------------------------------------------------------------
 * Study Groups (phase 22, approved by Alvaro on 4 Nov 2026): the pure rules, tested in group-rules.test.ts.
 *
 *   Invite codes  6 letters and numbers shown as "K7P-4QX". No O, 0, I, 1 or L, so a code read out over WhatsApp
 *                 can't be mistyped. Spaces, dashes and small letters are fine when typing.
 *   Joining       a child can enter a code (or make a group), but is only in the group once their own parent
 *                 approves on the parent dashboard. Until then they are "waiting" and hold a seat.
 *   Size          3 to 6 friends. A waiting friend holds a seat, so a group can never go over 6. Under 3 approved
 *                 members the quest hasn't started ("Invite 1 more friend to start the quest").
 *   One group     a student is in (or waiting for) one group at a time (assumption, noted in the README).
 *   Weekly quest  build a bridge together. Work in the app adds planks:
 *                   every 5 correct answers          1 plank (the rest carries over to the next answers)
 *                   a lesson or practice paper done  2 planks (English and GAT lessons too)
 *                   a Try again session done         2 planks
 *                 One member adds at most 6 planks a day, so nobody has to carry the group and friends get a turn.
 *                 The bridge needs 10 planks for each approved member (3 friends: 30, 6 friends: 60).
 *                 It starts again every Monday (the week of the shared "today" in student-store.ts).
 *   Reward        when the bridge is finished, every approved member gets +50 XP, once a week.
 *   Cheers        preset cheers only (lib/cheers.ts): at most CHEERS_PER_DAY a day, and 2 a day to the same friend.
 *                 Not to yourself, and only between approved members.
 *   Names         inside a group a member is only their first name as the parent entered it at sign-up, and their
 *                 hornbill. No photos, schools, levels or anything typed.
 * In the app: // NEW (groups API). The rules here are what the server should check too.
 * ---------------------------------------------------------------------------------------------- */
import { CHEERS_PER_DAY, cheerById } from "../../lib/cheers";

/* ---------------- invite codes ---------------- */

/** The letters and numbers a code can use (no O, 0, I, 1, L). */
export const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

/** What the student typed, without spaces or dashes, in capitals. */
export const normalizeCode = (input: string) => input.toUpperCase().replace(/[\s\-_.]/g, "");
/** "K7P4QX" -> "K7P-4QX" (also tidies what the student typed). */
export const formatCode = (input: string) => { const c = normalizeCode(input); return c.length === CODE_LENGTH ? `${c.slice(0, 3)}-${c.slice(3)}` : c; };

/** A code from a number (the server picks a random one; the preview passes a seed so it is the same each time). */
export function makeCode(seed: number): string {
  let x = Math.abs(Math.floor(seed)) * 2654435761 + 97;
  let out = "";
  for (let i = 0; i < CODE_LENGTH; i++) { x = (x * 1103515245 + 12345) % 2147483648; out += CODE_CHARS[x % CODE_CHARS.length]; }
  return formatCode(out);
}

export type CodeError = "empty" | "parent-code" | "length" | "chars" | "unknown" | "full" | "own" | "already";
export type CodeCheck = { ok: true; code: string } | { ok: false; error: CodeError };

/** Only the shape of the code (before asking the server). */
export function checkCodeFormat(input: string): CodeCheck {
  const raw = input.trim();
  if (!raw) return { ok: false, error: "empty" };
  /* the parent's sign-up invite looks like NS-7K2P-QX4M */
  if (/^NS[-\s]?/i.test(raw) && normalizeCode(raw).length > CODE_LENGTH) return { ok: false, error: "parent-code" };
  const c = normalizeCode(raw);
  if ([...c].some((ch) => !CODE_CHARS.includes(ch))) return { ok: false, error: "chars" };
  if (c.length !== CODE_LENGTH) return { ok: false, error: "length" };
  return { ok: true, code: formatCode(c) };
}

/** The whole check: shape, then whether the group exists, has a seat, and the student isn't in a group already. */
export function checkCode(input: string, groups: Group[], me: { id: string; groupCode?: string | null }): CodeCheck {
  const f = checkCodeFormat(input);
  if (!f.ok) return f;
  if (me.groupCode && me.groupCode === f.code) return { ok: false, error: "own" };
  if (me.groupCode) return { ok: false, error: "already" };
  const g = groups.find((x) => x.code === f.code);
  if (!g) return { ok: false, error: "unknown" };
  if (g.members.some((m) => m.id === me.id)) return { ok: false, error: "own" };
  if (seatsTaken(g) >= MAX_MEMBERS) return { ok: false, error: "full" };
  return f;
}

/** What the student sees for each problem (plain, never blaming). */
export const CODE_ERROR_TEXT: Record<CodeError, string> = {
  empty: "Type the code your friend sent you.",
  "parent-code": "That looks like your parent's sign-up code. Group codes are 6 letters and numbers, like K7P-4QX.",
  length: "Group codes are 6 letters and numbers, like K7P-4QX.",
  chars: "Group codes never use O, 0, I, 1 or L. Check the code with your friend.",
  unknown: "We can't find a group with that code. Check it with your friend.",
  full: "That group already has 6 friends, the most a group can have.",
  own: "You're already in that group.",
  already: "You can be in one group at a time. Leave your group first to join another.",
};

/* ---------------- groups and members ---------------- */

export const MIN_MEMBERS = 3;
export const MAX_MEMBERS = 6;

export type MemberStatus = "waiting" | "member";
export interface GroupMember {
  id: string;
  /** The first name the parent entered at sign-up. The only name shown inside the group. */
  nickname: string;
  /** Hornbill growth stage (0 to 4), for the avatar. */
  stage: number;
  status: MemberStatus;
  /** Planks added this week. */
  planks: number;
  /** Correct answers this week that haven't made a plank yet (0 to 4). */
  carry: number;
  /** The day (dayKey) dayPlanks counts for. */
  day: string;
  dayPlanks: number;
  /** Got this week's reward. */
  rewarded: boolean;
}
export interface CheerSent { from: string; to: string; cheer: string; day: string }
export interface Group {
  code: string;
  /** Picked from GROUP_NAMES (no typing). */
  name: string;
  /** The Monday of the week the planks count for (dayKey). */
  weekOf: string;
  members: GroupMember[];
  /** This week's cheers, oldest first. */
  cheers: CheerSent[];
  /** Planks this week from members who have left (they stay on the bridge). */
  keptPlanks?: number;
}

/** Group names to pick from, so nothing is typed. */
export const GROUP_NAMES = ["Coral Crew", "Mango Team", "Harbour Friends", "Kite Club", "Lighthouse Gang", "Turtle Squad"];

export const approved = (g: Group) => g.members.filter((m) => m.status === "member");
/** Waiting friends hold a seat too. */
export const seatsTaken = (g: Group) => g.members.length;

export function newMember(id: string, nickname: string, stage: number, today: Date, status: MemberStatus = "waiting"): GroupMember {
  return { id, nickname, stage, status, planks: 0, carry: 0, day: dayKey(today), dayPlanks: 0, rewarded: false };
}

/** A new group: its maker is waiting for their own parent too. */
export function createGroup(code: string, name: string, maker: { id: string; nickname: string; stage: number }, today: Date): Group {
  return { code: formatCode(code), name, weekOf: weekStart(today), members: [newMember(maker.id, maker.nickname, maker.stage, today)], cheers: [] };
}

/** A child entered the code: waiting for their parent. (Check with checkCode first.) */
export function requestJoin(g: Group, child: { id: string; nickname: string; stage: number }, today: Date): Group {
  if (g.members.some((m) => m.id === child.id) || seatsTaken(g) >= MAX_MEMBERS) return g;
  return { ...g, members: [...g.members, newMember(child.id, child.nickname, child.stage, today)] };
}
/** The parent said yes. */
export const approve = (g: Group, id: string): Group => ({ ...g, members: g.members.map((m) => (m.id === id ? { ...m, status: "member" } : m)) });
/** The parent said no, the parent removed the child, or the child left: gone from the group (their planks stay on the bridge). */
export function removeMember(g: Group, id: string): Group {
  const gone = g.members.find((m) => m.id === id);
  if (!gone) return g;
  /* the bridge keeps the planks they added this week, so nobody else loses work */
  const kept = gone.status === "member" ? gone.planks : 0;
  const members = g.members.filter((m) => m.id !== id);
  return { ...g, members, cheers: g.cheers.filter((c) => c.from !== id && c.to !== id), keptPlanks: (g.keptPlanks ?? 0) + kept };
}
export const decline = removeMember;

/* ---------------- dates ---------------- */

const pad = (n: number) => String(n).padStart(2, "0");
/** "2026-11-03" (local date). */
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** The Monday of d's week, as a dayKey. */
export function weekStart(d: Date): string {
  const back = (d.getDay() + 6) % 7; /* Monday 0 ... Sunday 6 */
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back));
}
/** Days until the bridge starts again (next Monday): 1 on a Sunday, 7 on a Monday. */
export const daysToReset = (d: Date) => 7 - ((d.getDay() + 6) % 7);
export const resetLine = (d: Date) => { const n = daysToReset(d); return n === 1 ? "A new bridge starts tomorrow (Monday)." : `A new bridge starts on Monday, in ${n} days.`; };

/** A new week: planks, carries, rewards and cheers start again. Members stay. */
export function rollWeek(g: Group, today: Date): Group {
  const wk = weekStart(today);
  if (g.weekOf === wk) return g;
  return { ...g, weekOf: wk, keptPlanks: 0, cheers: [], members: g.members.map((m) => ({ ...m, planks: 0, carry: 0, dayPlanks: 0, day: dayKey(today), rewarded: false })) };
}

/* ---------------- the bridge quest ---------------- */

export const PLANKS_PER_MEMBER = 10;
export const CORRECT_PER_PLANK = 5;
export const PLANKS_PER_LESSON = 2;
export const PLANKS_PER_TRY_AGAIN = 2;
export const DAILY_PLANK_CAP = 6;
export const REWARD_XP = 50;

/** Work done in the app, from one finished screen. */
export interface Work { correct?: number; lessons?: number; tryAgain?: number }

/** Planks the bridge needs: 10 for each approved member (at least 3 members). */
export const targetFor = (members: number) => PLANKS_PER_MEMBER * Math.max(MIN_MEMBERS, Math.min(MAX_MEMBERS, members));

/** Planks on the bridge this week (approved members, plus planks from anyone who left this week). */
export const bridgePlanks = (g: Group) => approved(g).reduce((a, m) => a + m.planks, 0) + (g.keptPlanks ?? 0);

export interface QuestState { started: boolean; needMore: number; planks: number; target: number; finished: boolean; members: number }
export function questState(g: Group): QuestState {
  const n = approved(g).length, target = targetFor(n), planks = Math.min(target, bridgePlanks(g));
  const started = n >= MIN_MEMBERS;
  return { started, needMore: Math.max(0, MIN_MEMBERS - n), planks: started ? planks : 0, target, finished: started && planks >= target, members: n };
}
/** "Invite 1 more friend to start the quest" / "Invite 2 more friends ...". */
export const inviteLine = (needMore: number) => `Invite ${needMore} more friend${needMore === 1 ? "" : "s"} to start the quest`;

/** Planks from some work, before the daily cap: [planks, the correct answers left over]. */
export function planksFrom(w: Work, carry = 0): [number, number] {
  const correct = carry + Math.max(0, w.correct ?? 0);
  const planks = Math.floor(correct / CORRECT_PER_PLANK) + PLANKS_PER_LESSON * Math.max(0, w.lessons ?? 0) + PLANKS_PER_TRY_AGAIN * Math.max(0, w.tryAgain ?? 0);
  return [planks, correct % CORRECT_PER_PLANK];
}

export interface WorkResult {
  group: Group;
  /** Planks that went on the bridge. */
  added: number;
  /** Some planks didn't fit under today's cap. */
  capped: boolean;
  /** This work finished the bridge. */
  finishedNow: boolean;
  /** XP the member gets now (the reward, once a week). */
  rewardXp: number;
}

/** Add one member's work. Only approved members of a started quest add planks; a finished bridge takes no more. */
export function addWork(g0: Group, id: string, w: Work, today: Date): WorkResult {
  const g = rollWeek(g0, today);
  const me = g.members.find((m) => m.id === id);
  const q = questState(g);
  if (!me || me.status !== "member" || !q.started || q.finished) return { group: g, added: 0, capped: false, finishedNow: false, rewardXp: 0 };
  const day = dayKey(today);
  const usedToday = me.day === day ? me.dayPlanks : 0;
  const [raw, carry] = planksFrom(w, me.carry);
  const room = Math.max(0, Math.min(DAILY_PLANK_CAP - usedToday, q.target - q.planks));
  const added = Math.min(raw, room);
  const capped = raw > added && usedToday + added >= DAILY_PLANK_CAP;
  let next: Group = { ...g, members: g.members.map((m) => (m.id === id ? { ...m, planks: m.planks + added, carry, day, dayPlanks: usedToday + added } : m)) };
  const finishedNow = added > 0 && questState(next).finished;
  let rewardXp = 0;
  if (finishedNow) {
    rewardXp = me.rewarded ? 0 : REWARD_XP;
    next = { ...next, members: next.members.map((m) => (m.status === "member" ? { ...m, rewarded: true } : m)) };
  }
  return { group: next, added, capped, finishedNow, rewardXp };
}

/** A warm line for a member's planks this week. Never compares members, never "lowest". */
export function contributionLine(planks: number, you = false): string {
  if (planks <= 0) return you ? "Your first plank is one lesson away" : "Getting ready to build";
  return `Added ${planks} plank${planks === 1 ? "" : "s"}`;
}

/* ---------------- cheers ---------------- */

export const CHEERS_PER_FRIEND_PER_DAY = 2;
export type CheerCheck = "ok" | "self" | "not-member" | "day-limit" | "friend-limit" | "unknown-cheer";

export const cheersSentToday = (g: Group, from: string, today: Date) => g.cheers.filter((c) => c.from === from && c.day === dayKey(today)).length;
export const cheersLeftToday = (g: Group, from: string, today: Date) => Math.max(0, CHEERS_PER_DAY - cheersSentToday(g, from, today));

export function canCheer(g: Group, from: string, to: string, today: Date, cheer = "nice"): CheerCheck {
  if (!cheerById(cheer)) return "unknown-cheer";
  if (from === to) return "self";
  const a = g.members.find((m) => m.id === from), b = g.members.find((m) => m.id === to);
  if (!a || !b || a.status !== "member" || b.status !== "member") return "not-member";
  if (cheersSentToday(g, from, today) >= CHEERS_PER_DAY) return "day-limit";
  if (g.cheers.filter((c) => c.from === from && c.to === to && c.day === dayKey(today)).length >= CHEERS_PER_FRIEND_PER_DAY) return "friend-limit";
  return "ok";
}
export function sendCheer(g0: Group, from: string, to: string, cheer: string, today: Date): { group: Group; check: CheerCheck } {
  const g = rollWeek(g0, today);
  const check = canCheer(g, from, to, today, cheer);
  return check === "ok" ? { group: { ...g, cheers: [...g.cheers, { from, to, cheer, day: dayKey(today) }] }, check } : { group: g, check };
}
export const CHEER_LIMIT_TEXT: Record<Exclude<CheerCheck, "ok">, string> = {
  self: "Cheers are for friends.",
  "not-member": "Cheers work once everyone is in the group.",
  "day-limit": `That's ${CHEERS_PER_DAY} cheers today, the most for one day. More tomorrow!`,
  "friend-limit": `You've cheered this friend ${CHEERS_PER_FRIEND_PER_DAY} times today. More tomorrow!`,
  "unknown-cheer": "Pick one of the cheers.",
};

/** "today", "yesterday" or the weekday ("Mon"), for a cheer's day. */
export function dayLabel(day: string, today: Date): string {
  if (day === dayKey(today)) return "today";
  const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (day === dayKey(y)) return "yesterday";
  const [yy, mm, dd] = day.split("-").map(Number);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(yy!, mm! - 1, dd!).getDay()]!;
}
