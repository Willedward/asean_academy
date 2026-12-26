/* Sample study groups for the preview (phase 22). // NEW: sample until the groups API has them.
 * Friends are classmates of Dimas from the sample story; inside a group they are only a first name and a hornbill. */
import { SAMPLE_TODAY_DATE } from "../../student-store";
import { dayKey, newMember, weekStart, type Group, type GroupMember } from "./group-rules";

const TODAY = SAMPLE_TODAY_DATE;
const YESTERDAY = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - 1);
/** The student using the app, inside a group. */
export const ME = "me";

const friend = (id: string, nickname: string, stage: number, planks: number): GroupMember => ({ ...newMember(id, nickname, stage, TODAY, "member"), planks, day: dayKey(YESTERDAY) });

/** The group the sample code opens: three friends, waiting for a fourth. */
export const SAMPLE_CODE = "K7P-4QX"; // NEW
/** A group that already has 6 friends (to show "full"). */
export const FULL_CODE = "M3T-9RW"; // NEW

export const SAMPLE_GROUPS: Group[] = [ // NEW
  { code: SAMPLE_CODE, name: "Coral Crew", weekOf: weekStart(TODAY), members: [friend("ayu", "Ayu", 2, 4), friend("bima", "Bima", 1, 3), friend("citra", "Citra", 2, 2)], cheers: [] },
  {
    code: FULL_CODE, name: "Kite Club", weekOf: weekStart(TODAY), cheers: [],
    members: [friend("eka", "Eka", 2, 6), friend("fajar", "Fajar", 1, 5), friend("gita", "Gita", 3, 8), friend("hana", "Hana", 2, 4), friend("indra", "Indra", 1, 2), friend("joko", "Joko", 2, 7)],
  },
];

/** Two friends who join a group the student made (Demo: "Group: friends join"). */
export const SAMPLE_JOINERS = [{ id: "ayu", nickname: "Ayu", stage: 2 }, { id: "bima", nickname: "Bima", stage: 1 }]; // NEW

/**
 * Coral Crew with the student in it:
 *   waiting   the student entered the code; their parent hasn't approved yet
 *   progress  34 of 40 planks (two practice papers finish it), with a few cheers
 *   finished  40 of 40, everyone got the reward
 */
export function sampleGroup(kind: "waiting" | "progress" | "finished", name: string, stage: number): Group {
  const base = SAMPLE_GROUPS[0]!;
  const me: GroupMember = { ...newMember(ME, name, stage, TODAY, kind === "waiting" ? "waiting" : "member") };
  if (kind === "waiting") return { ...base, members: [...base.members, me] };
  const planks = kind === "finished" ? [10, 10, 10, 10] : [10, 9, 8, 7];
  const members = [...base.members, { ...me, carry: kind === "progress" ? 2 : 0 }].map((m, i) => ({ ...m, planks: planks[i]!, rewarded: kind === "finished" }));
  const y = dayKey(YESTERDAY), t = dayKey(TODAY);
  const cheers = [
    { from: "ayu", to: ME, cheer: "keep", day: y },
    { from: ME, to: "ayu", cheer: "nice", day: y },
    { from: "bima", to: ME, cheer: "bridge", day: t },
    { from: "citra", to: "bima", cheer: "high5", day: t },
    ...(kind === "finished" ? [{ from: "citra", to: ME, cheer: "proud", day: t }] : []),
  ];
  return { ...base, members, cheers };
}
