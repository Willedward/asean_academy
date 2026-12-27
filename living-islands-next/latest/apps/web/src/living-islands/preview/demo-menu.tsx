"use client";

/* The Demo menu: for reviewers, not part of the app (same idea and button names as the prototype's Demo menu).
 * Groups for parts already rebuilt here work; the rest are listed greyed out so reviewers can see what is still to come. */
import { STAGE_INFO } from "../art/hornbill-art";
import type { Subject } from "../types";
import { MISC_DEMO_GROUPS, type MiscDemo } from "../screens/misc/misc-demo-list";
import type { SignupStart } from "../screens/signup";
import { EXTRA_DEMOS } from "./extra";
import type { PlanKind } from "../billing/plan-rules";
import { usePlan } from "../billing/plan-store";
import { useState } from "react";

export type DemoCommand =
  | { kind: "subject"; subject: Subject }
  | { kind: "maths"; step: "lesson" | "allLessons" | "checkpoint" | "level2" | "singapore" | "reset" }
  | { kind: "english"; step: "lesson" | "reset" }
  | { kind: "gat"; step: "rule" | "daily" | "reset" }
  | { kind: "level"; level: number | "grow" }
  | { kind: "music"; on: boolean }
  | { kind: "sounds"; on: boolean }
  | { kind: "whoosh"; inward: boolean }
  | { kind: "island"; open: boolean }
  | { kind: "checkpoint"; pass: boolean }
  /** Anything the app router opens, e.g. "gat-daily", "parent-view:email". */
  | { kind: "go"; target: string }
  | { kind: "misc"; demo: MiscDemo }
  | { kind: "first-visit" }
  /** 4 Dec 2026: straight to the welcome questions, as a child whose parent just signed up */
  | { kind: "welcome" }
  | { kind: "signup"; start: SignupStart; lang?: "en" | "id" }
  | { kind: "readiness"; check: "first" | "final"; sample: boolean }
  | { kind: "recheck"; demo: "pass" | "fail" }
  | { kind: "parent"; view: "message" | "report" | "compare" | "expired" | "email"; lang?: "en" | "id" }
  | { kind: "shared-links" }
  | { kind: "gat-results"; arg: "2024" | "classic" }
  | { kind: "practise-mocks" }
  | { kind: "home"; state: "normal" | "first" | "back" | "done" }
  | { kind: "replay" }
  /** phase 21: tutoring */
  | { kind: "tutoring"; side: "family" | "tutor" | "student" | "reset"; view?: string }
  /** phase 21: switch the family's plan */
  | { kind: "plan"; plan: PlanKind }
  /** phase 22: study Groups (the student's group state; "friends": two friends join a group you made) */
  | { kind: "group"; state: "none" | "waiting" | "progress" | "finished" | "friends" }
  /** phase 22: the parent dashboard's Group card (request: with Dimas's join request waiting) */
  | { kind: "parent-group"; request: boolean };

export interface Item { label: string; cmd?: DemoCommand; pressed?: boolean }
export interface Group { title: string; items: Item[]; later?: boolean }

function Seg({ group, run }: { group: Group; run: (c: DemoCommand) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={group.title}>
      <span className="w-full text-xs font-black uppercase tracking-[0.06em] text-ns-muted">{group.title}</span>
      {group.items.map((it) => (
        <button
          key={it.label}
          type="button"
          disabled={group.later || !it.cmd}
          aria-pressed={it.pressed}
          title={group.later ? "Comes in a later phase of the rebuild" : undefined}
          onClick={() => it.cmd && run(it.cmd)}
          className="min-h-[36px] rounded-full border-2 border-ns-line bg-white px-3 py-1 text-[13px] font-extrabold text-ns-ink focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ns-ink disabled:cursor-not-allowed disabled:opacity-45 aria-pressed:border-ns-ink aria-pressed:bg-ns-ink aria-pressed:text-white"
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

/** Notes for reviewers that used to sit on student screens (QA T4-05). Students see the plain line in brackets. */
export const REVIEWER_NOTES: string[] = [
  "Phase 21: the sample family is on the full plan, so nothing is locked. \"Plan: free\" shows the locks; app prices are not set yet (\"Price to be set\"). Codes to try at checkout: RAKA10 (creator, 10% off one month), WEB-0007 (webinar ticket, one of the first 10), WEB-0042 (webinar ticket).",
  "English checkpoint pass mark 80% is our assumption, to confirm with William (students see \"Pass mark: 80%\").",
  "English lessons still being written are added one by one by William's team and checked first (students see \"Coming soon\").",
  "The English course is William's draft and not reviewed yet.",
  "Mock formats are from past candidates' reports, to be confirmed with recent candidates (students see \"Mock tests follow the format past students describe\").",
  "Maths mock questions come from William's bank.",
  "Phase 22 Groups: sample group code K7P-4QX (Coral Crew, 3 friends), full group M3T-9RW. Friends' planks are sample numbers; only the student's own work adds planks in the preview. Mocks don't add planks yet.",
];
export function ReviewerNotes() {
  return (
    <div className="flex flex-col gap-1">
      <h4 className="m-0 text-xs font-black uppercase tracking-[0.08em] text-ns-muted">Notes for reviewers</h4>
      <ul className="m-0 flex list-disc flex-col gap-0.5 pl-5 text-[13px] text-ns-ink">{REVIEWER_NOTES.map((n) => <li key={n}>{n}</li>)}</ul>
    </div>
  );
}

/** Every Demo group, in the old order (10 Dec 2026: the bar's Jump to menu sorts them into areas, see DEMO_AREAS). */
export function useDemoGroups({ subject, level }: { subject: Subject; level: number }): Group[] {
  const planKind = usePlan().kind;
  const stageOf = (lv: number) => STAGE_INFO.reduce((s, x, i) => (lv >= x.lv ? i : s), 0);
  const working: Group[] = [
    {
      title: "Subjects (map)",
      items: [
        { label: "Maths islands", cmd: { kind: "subject", subject: "maths" }, pressed: subject === "maths" },
        { label: "English harbour town", cmd: { kind: "subject", subject: "english" }, pressed: subject === "english" },
        { label: "GAT: Pattern Atoll", cmd: { kind: "subject", subject: "patterns" }, pressed: subject === "patterns" },
      ],
    },
    {
      title: "World map",
      items: [
        { label: "Zoom into my island", cmd: { kind: "island", open: true } },
        { label: "Back to the world map", cmd: { kind: "island", open: false } },
      ],
    },
    {
      title: "Checkpoint",
      items: [
        { label: "Checkpoint: pass", cmd: { kind: "checkpoint", pass: true } },
        { label: "Checkpoint: not passed", cmd: { kind: "checkpoint", pass: false } },
      ],
    },
    {
      title: "Maths progress",
      items: [
        { label: "Finish the current lesson", cmd: { kind: "maths", step: "lesson" } },
        { label: "All lessons done", cmd: { kind: "maths", step: "allLessons" } },
        { label: "Pass the checkpoint", cmd: { kind: "maths", step: "checkpoint" } },
        { label: "Jump to Level 2", cmd: { kind: "maths", step: "level2" } },
        { label: "Reach Singapore", cmd: { kind: "maths", step: "singapore" } },
        { label: "Back to the sample", cmd: { kind: "maths", step: "reset" } },
      ],
    },
    {
      title: "English progress",
      items: [
        { label: "Finish the current lesson", cmd: { kind: "english", step: "lesson" } },
        { label: "Open E1 Vocabulary", cmd: { kind: "go", target: "english-lesson:E1" } },
        { label: "Word chest", cmd: { kind: "go", target: "words" } }, { label: "Word review", cmd: { kind: "go", target: "words-review" } }, { label: "Harbour board", cmd: { kind: "go", target: "board" } }, { label: "Lesson E1.1", cmd: { kind: "go", target: "english-lesson:E1:1" } },
        { label: "Lesson E5.2 (reading)", cmd: { kind: "go", target: "english-lesson:E5:2" } }, { label: "New lesson: E7.1 Paragraph purpose", cmd: { kind: "go", target: "english-lesson:E7:1" } }, { label: "New lesson: E2.2 Agreement", cmd: { kind: "go", target: "english-lesson:E2:2" } }, // NEW (4 Dec 2026): the rebuilt sample lessons
        { label: "Practice: E4 open cloze", cmd: { kind: "go", target: "english-practice:E4" } },
        { label: "Checkpoint: E3 banked cloze", cmd: { kind: "go", target: "english-checkpoint:english-checkpoint-e3-banked-cloze-a-v1" } }, { label: "Not written yet: E1.2", cmd: { kind: "go", target: "english-lesson:E1:2" } },
        { label: "Essay: start", cmd: { kind: "go", target: "english-essay:E6" } }, { label: "Essay: draft comments back", cmd: { kind: "go", target: "english-essay:E6:draft" } },
        { label: "Essay: final feedback back", cmd: { kind: "go", target: "english-essay:E6:final" } }, { label: "Model essay", cmd: { kind: "go", target: "english-essay:E7:model" } },
        { label: "Back to the sample", cmd: { kind: "english", step: "reset" } },
      ],
    },
    {
      title: "GAT progress",
      items: [
        { label: "Learn the next lesson", cmd: { kind: "gat", step: "rule" } },
        { label: "Today's 5: done / not done", cmd: { kind: "gat", step: "daily" } },
        { label: "Back to the sample", cmd: { kind: "gat", step: "reset" } },
      ],
    },
    {
      title: "Hornbill growth",
      items: [
        ...STAGE_INFO.map((s, i) => ({ label: s.name, cmd: { kind: "level", level: s.lv } as DemoCommand, pressed: stageOf(level) === i })),
        { label: "Grow to the next stage", cmd: { kind: "level", level: "grow" } },
      ],
    },
    {
      title: "Map sounds",
      items: [
        { label: "Whoosh in", cmd: { kind: "whoosh", inward: true } },
        { label: "Whoosh out", cmd: { kind: "whoosh", inward: false } },
      ],
    },
    { title: "Free plan and billing", items: [
      { label: "Plan: free", cmd: { kind: "plan", plan: "free" }, pressed: planKind === "free" },
      { label: "Plan: full", cmd: { kind: "plan", plan: "full" }, pressed: planKind === "full" },
      { label: "Plan: beta", cmd: { kind: "plan", plan: "beta" }, pressed: planKind === "beta" },
      { label: "Parent: billing", cmd: { kind: "go", target: "billing:home" } },
      { label: "Parent: checkout", cmd: { kind: "go", target: "billing:checkout" } },
      { label: "Parent: stopping a plan", cmd: { kind: "go", target: "billing:cancel" } },
      { label: "Student: locked feature", cmd: { kind: "go", target: "locked:tutor" } },
    ] },
  ];
  const misc = (title: string): Group => {
    const g = MISC_DEMO_GROUPS.find((x) => x.title === title);
    return { title, items: (g?.items ?? []).map((i) => ({ label: i.label, cmd: { kind: "misc", demo: i.cmd } as DemoCommand })) };
  };
  const more: Group[] = [
    { title: "Start over", items: [{ label: "Start as a new student", cmd: { kind: "first-visit" } }, { label: "Welcome questions", cmd: { kind: "welcome" } }, { label: "What the test looks like", cmd: { kind: "go", target: "test-look" } }, { label: "Find your starting point", cmd: { kind: "readiness", check: "first", sample: false } }, { label: "Readiness check with sample answers", cmd: { kind: "readiness", check: "first", sample: true } }] },
    /* phase 21: the one public check is the short one (the old "results before sign-in" full check is gone, T3-16) */
    { title: "Short public check", items: [{ label: "Public: short check", cmd: { kind: "go", target: "short-check" } }, { label: "Public: short check result (after sign-up)", cmd: { kind: "go", target: "short-check:result" } }] },
    { title: "Sign-up and consent", items: ([
      ["Sign-up: welcome", "welcome"], ["Sign-up: email code", "code"], ["Sign-up: not invited", "not-invited"], ["Sign-up: invite expired", "expired"],
      ["Sign-up: invite revoked", "revoked"], ["Sign-up: wrong account", "wrong-account"], ["Sign-up: sign-in error", "error"], ["Sign-up: parent details", "parent"],
      ["Sign-up: parent consent", "consent"], ["Sign-up: privacy notice", "privacy"], ["Sign-up: add child", "child"], ["Sign-up: child is 18+", "child-18"],
      ["Sign-up: child's sign-in details", "done"], ["Sign-up: child alone", "child-alone"], ["Parent dashboard", "dashboard"],
    ] as [string, SignupStart][]).map(([label, start]) => ({ label, cmd: { kind: "signup", start } as DemoCommand })).concat([{ label: "Sign-up in Bahasa Indonesia", cmd: { kind: "signup", start: "welcome", lang: "id" } }]) },
    { title: "Recheck and plan", items: [{ label: "Recheck: pass", cmd: { kind: "recheck", demo: "pass" } }, { label: "Recheck: not passed", cmd: { kind: "recheck", demo: "fail" } }, { label: "Review list", cmd: { kind: "go", target: "review-list" } }] },
    { title: "GAT", items: [
      { label: "GAT home", cmd: { kind: "go", target: "gat-home" } }, { label: "Pattern guide", cmd: { kind: "go", target: "gat-guide" } }, { label: "Today's 5", cmd: { kind: "go", target: "gat-daily" } },
      { label: "Lesson: The checklist", cmd: { kind: "go", target: "gat-lesson:look" } }, { label: "Lesson: Say it first", cmd: { kind: "go", target: "gat-lesson:say" } }, { label: "Lesson: Check it", cmd: { kind: "go", target: "gat-lesson:check" } }, { label: "Lesson: One of each", cmd: { kind: "go", target: "gat-lesson:each" } }, { label: "Lesson: Turning parts", cmd: { kind: "go", target: "gat-lesson:turn" } }, { label: "Lesson: Two and three rules", cmd: { kind: "go", target: "gat-lesson:grids" } }, { label: "Lesson: Put them together", cmd: { kind: "go", target: "gat-lesson:overlays" } }, { label: "Lesson: Special grids", cmd: { kind: "go", target: "gat-lesson:space" } }, { label: "Lesson: Speed and test day", cmd: { kind: "go", target: "gat-lesson:speed" } },
      { label: "Spot the pattern (15)", cmd: { kind: "go", target: "gat-spot" } }, { label: "Speed set (20)", cmd: { kind: "go", target: "gat-drill:speed" } },
      { label: "New type: turning parts", cmd: { kind: "go", target: "gat-drill:turn" } }, { label: "New type: one of each", cmd: { kind: "go", target: "gat-drill:swap" } }, { label: "New type: turn and one of each", cmd: { kind: "go", target: "gat-drill:turnswap" } }, { label: "New type: everyday pictures", cmd: { kind: "go", target: "gat-drill:pics" } }, { label: "New type: pie slices", cmd: { kind: "go", target: "gat-drill:slices" } }, { label: "New type: four corners", cmd: { kind: "go", target: "gat-drill:corners" } }, { label: "New type: shape in shape", cmd: { kind: "go", target: "gat-drill:nested" } }, { label: "New type: inside out", cmd: { kind: "go", target: "gat-drill:inout" } }, { label: "New type: both ways at once", cmd: { kind: "go", target: "gat-drill:bothways" } }, { label: "New type: dot sums", cmd: { kind: "go", target: "gat-drill:dotsum" } }, { label: "New type: two and a blank", cmd: { kind: "go", target: "gat-drill:twoblank" } },
      { label: "Other type: next in the row", cmd: { kind: "go", target: "gat-drill:series" } }, { label: "Other type: fill the middle", cmd: { kind: "go", target: "gat-drill:middle" } }, { label: "Other type: mirror grid", cmd: { kind: "go", target: "gat-drill:mirror" } }, { label: "Other type: instruction picture", cmd: { kind: "go", target: "gat-drill:instruct" } }, { label: "Other type: complete the picture", cmd: { kind: "go", target: "gat-drill:picture" } }, { label: "Other type: odd one out", cmd: { kind: "go", target: "gat-drill:odd" } }, { label: "Other type: number series", cmd: { kind: "go", target: "gat-drill:number" } },
      { label: "Mock test", cmd: { kind: "go", target: "gat-mock:2024" } },
      { label: "Mock results (sample)", cmd: { kind: "gat-results", arg: "2024" } }] },
    { title: "Full mocks", items: [
      { label: "Practise: full mocks", cmd: { kind: "practise-mocks" } },
      { label: "Mock: maths Sec 1", cmd: { kind: "go", target: "mock:maths:sec1" } }, { label: "Mock: maths Sec 3", cmd: { kind: "go", target: "mock:maths:sec3" } },
      { label: "Mock: maths results (sample)", cmd: { kind: "go", target: "mock:maths:sec1:results" } },
      { label: "Mock: English Paper 1", cmd: { kind: "go", target: "mock:english" } }, { label: "Mock: English results (sample)", cmd: { kind: "go", target: "mock:english:results" } },
      { label: "Mock: essay checkpoint", cmd: { kind: "go", target: "mock:essay:sec3" } }, { label: "Mock: essay checkpoint (Sec 1)", cmd: { kind: "go", target: "mock:essay:sec1" } }] },
    { title: "Final readiness check", items: [{ label: "Take it", cmd: { kind: "readiness", check: "final", sample: false } }, { label: "Take it with sample answers", cmd: { kind: "readiness", check: "final", sample: true } }] },
    { title: "Parent's view", items: [
      { label: "Message with the link", cmd: { kind: "parent", view: "message" } }, { label: "Report: first check", cmd: { kind: "parent", view: "report" } },
      { label: "Report: first vs final", cmd: { kind: "parent", view: "compare" } }, { label: "In Bahasa Indonesia", cmd: { kind: "parent", view: "report", lang: "id" } },
      { label: "Link expired", cmd: { kind: "parent", view: "expired" } }, { label: "Monthly email (V2)", cmd: { kind: "parent", view: "email" } },
      { label: "Student: shared links", cmd: { kind: "shared-links" } }] },
    { title: "Study groups", items: [
      { label: "Group: none yet", cmd: { kind: "group", state: "none" } },
      { label: "Group: waiting for parent", cmd: { kind: "group", state: "waiting" } },
      { label: "Group: bridge in progress", cmd: { kind: "group", state: "progress" } },
      { label: "Group: bridge finished", cmd: { kind: "group", state: "finished" } },
      { label: "Group: friends join (made group)", cmd: { kind: "group", state: "friends" } },
      { label: "Parent: approve group", cmd: { kind: "parent-group", request: true } },
      { label: "Parent: group card", cmd: { kind: "parent-group", request: false } }] },
    ...EXTRA_DEMOS.map((g) => ({ title: g.title, items: g.items.map(([label, target]) => ({ label, cmd: { kind: "go", target } as DemoCommand })) })),
    /* 4 Dec 2026: essay review screens; 16 Dec 2026: AI feedback only, no marker */
    { title: "Essay feedback (AI)", items: ([
      ["Student: AI feedback with comments", "english-essay:E6:review"], ["Student: rewrite one paragraph", "english-essay:E6:rewrite"], ["Student: error log and drills", "english-essay:E6:errors"],
      ["Student: check the photo text", "english-essay:E6:photo"], ["Student: where my essay is", "english-essay:E6:waiting"], ["Student: feedback failed its checks", "english-essay:E6:failed"], ["Student: safety message", "english-essay:E6:hold"],
      ["Student: my essays (new)", "english-essay:E6:mine"], ["Student: month's feedback used (new)", "english-essay:E6:limit"], ["Student: feedback paused (new)", "english-essay:E6:paused"], ["Student: feedback didn't arrive (new)", "english-essay:E6:slow"],
      ["Admin: automatic checks", "essay-monitor:overview"], ["Admin: feedback held back", "essay-monitor:held"], ["Admin: safety check", "essay-monitor:safety"], ["Admin: release gate", "essay-monitor:gate"],
    ] as const).map(([label, target]) => ({ label, cmd: { kind: "go", target } as DemoCommand })) },
    { title: "Application helper", items: ([
      ["Application (parent): getting ready", "application:early"], ["Application: form open", "application:open"], ["Application: ready to submit", "application:press"],
      ["Application: deadline missed", "application:missed"], ["Application: submitted", "application:sent"], ["Application: test invitation", "application:invited"],
      ["Application in Bahasa Indonesia", "application:early:id"], ["Application (student)", "my-application:early"], ["Application (student): empty", "my-application:fresh"],
    ] as const).map(([label, target]) => ({ label, cmd: { kind: "go", target } as DemoCommand })) },
    { title: "Tutoring", items: [
      { label: "Mentors (public page)", cmd: { kind: "go", target: "mentors" } },
      { label: "Mentor profile (public)", cmd: { kind: "go", target: "mentors:rina" } },
      { label: "Mentors (parent)", cmd: { kind: "tutoring", side: "family", view: "mentors" } },
      { label: "Mentor profile (parent)", cmd: { kind: "tutoring", side: "family", view: "mentor" } },
      { label: "Tutoring (parent)", cmd: { kind: "tutoring", side: "family", view: "home" } },
      { label: "Tutoring: packs (parent)", cmd: { kind: "tutoring", side: "family", view: "packs" } },
      { label: "Tutoring: book a session", cmd: { kind: "tutoring", side: "family", view: "book" } },
      { label: "Tutoring: rating prompt", cmd: { kind: "tutoring", side: "family", view: "rate" } },
      { label: "Tutoring: report a problem", cmd: { kind: "tutoring", side: "family", view: "problem" } },
      { label: "Mentors (student)", cmd: { kind: "tutoring", side: "student" } },
      { label: "Tutor dashboard", cmd: { kind: "tutoring", side: "tutor", view: "home" } },
      { label: "Tutor: student and homework", cmd: { kind: "tutoring", side: "tutor", view: "student" } },
      { label: "Tutor: after-session report", cmd: { kind: "tutoring", side: "tutor", view: "report" } },
      { label: "Tutor: agreement", cmd: { kind: "tutoring", side: "tutor", view: "agreement" } },
      { label: "Tutoring: back to the sample", cmd: { kind: "tutoring", side: "reset" } }] },
    /* phase 22 */
    { title: "League", items: [
      { label: "League: this week", cmd: { kind: "go", target: "league:this-week" } },
      { label: "League: end of week (promoted)", cmd: { kind: "go", target: "league:promoted" } },
      { label: "League: end of week (building up)", cmd: { kind: "go", target: "league:building-up" } },
      { label: "League: turned off by parent", cmd: { kind: "go", target: "league:parent-off" } },
      { label: "League: under 13 (off until parent)", cmd: { kind: "go", target: "league:under13" } },
      { label: "Parent: League switch", cmd: { kind: "go", target: "league:parent" } }] },
    misc("Connection and errors"), misc("Celebrations"), misc("Interest page"), misc("Brand"),
  ];
  more.unshift(
    { title: "Home screen", items: [{ label: "Normal day", cmd: { kind: "home", state: "normal" } }, { label: "First visit", cmd: { kind: "home", state: "first" } }, { label: "Back after a break", cmd: { kind: "home", state: "back" } }, { label: "Done for today", cmd: { kind: "home", state: "done" } }] },
    { title: "Sailing", items: [{ label: "Replay the arrival", cmd: { kind: "replay" } }] },
    { title: "Streak and quests", items: [{ label: "Streak page", cmd: { kind: "go", target: "streak" } }, { label: "Quests", cmd: { kind: "go", target: "quests" } }] },
    { title: "Finished lessons", items: [{ label: "Island 1: read the notes of lesson 2", cmd: { kind: "go", target: "notes:n1:1" } }, { label: "Island 1: practise lesson 2 again", cmd: { kind: "go", target: "practise:n1:1" } }] },
    { title: "Smarter review and mastery", items: [
      { label: "Mastery: island 1, every level and slips", cmd: { kind: "go", target: "island:n1" } },
      { label: "Practise again: mixed paper", cmd: { kind: "go", target: "practise:n3:2" } },
      { label: "Mixed review", cmd: { kind: "go", target: "mixed-review" } },
      { label: "Review: coming back later", cmd: { kind: "go", target: "review-list:later" } },
      { label: "Review: test in 12 days", cmd: { kind: "go", target: "review-list:squeeze" } },
      { label: "Review: today's session", cmd: { kind: "go", target: "review" } }] },
  );
  return [...working, ...more];
}

/** 10 Dec 2026 (Alvaro: "all the buttons are all over the place"): the Demo groups sorted into a few areas for the
 *  preview bar's Jump to menu. A group not listed here lands in "Other" (a test checks nothing is left over). */
export const DEMO_AREAS: { key: string; label: string; groups: string[] }[] = [
  { key: "map", label: "Map and home", groups: ["Subjects (map)", "World map", "Home screen", "Hornbill growth", "Sailing", "Streak and quests", "Celebrations", "League", "Study groups", "Map sounds"] },
  { key: "learn", label: "Lessons and practice", groups: ["Maths progress", "English progress", "GAT progress", "Checkpoint", "Finished lessons", "GAT", "Smarter review and mastery", "Recheck and plan", "Short test", "Monthly tryout", "Messages and reminders"] },
  { key: "mocks", label: "Mocks and review", groups: ["Full mocks", "Final readiness check", "After a mock, and mistakes", "Mock day on paper", "Essay feedback (AI)", "Test season (student)", "Plan gaps and the recap"] },
  { key: "start", label: "Starting out", groups: ["Start over", "Short public check", "Sign-up and consent", "Interest page"] },
  { key: "parent", label: "Parent and family", groups: ["Parent home", "Parent's view", "Free plan and billing", "Plans and paying (parents)", "Payment status (parents)", "Plan states on the parent card", "Child and parent links", "Application helper", "Applying and test day", "After the test"] },
  { key: "people", label: "Tutors and team", groups: ["Tutoring", "Live hour", "Interview practice", "NextScholar team", "Tutoring changes (parent)", "Team: updates and numbers"] },
  { key: "other", label: "Other", groups: ["Help and privacy", "Connection and errors", "Brand"] },
];

/** The groups of each area, in the area's order; groups no area names go to "Other". */
export function sortIntoAreas(groups: Group[]): { key: string; label: string; groups: Group[] }[] {
  const byTitle = new Map(groups.map((g) => [g.title, g]));
  const used = new Set<string>();
  const out = DEMO_AREAS.map((a) => ({ key: a.key, label: a.label, groups: a.groups.flatMap((t) => { const g = byTitle.get(t); if (!g) return []; used.add(t); return [g]; }) }));
  const rest = groups.filter((g) => !used.has(g.title));
  out[out.length - 1]?.groups.push(...rest);
  return out.filter((a) => a.groups.length > 0);
}

/** The Jump to panel: area tabs on the left (a chip row on phones), the area's groups on the right, and a search box
 *  that looks through every button. Picking a button runs it; the caller closes the panel. */
export function DemoPanel({ subject, level, run }: { subject: Subject; level: number; run: (c: DemoCommand) => void }) {
  const groups = useDemoGroups({ subject, level });
  const areas = sortIntoAreas(groups);
  const [areaKey, setAreaKey] = useState(areas[0]?.key ?? "map");
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const area = areas.find((a) => a.key === areaKey) ?? areas[0] ?? { key: "none", label: "", groups: [] };
  const shown: Group[] = query
    ? areas.flatMap((a) => a.groups.map((g) => ({ ...g, title: `${a.label} › ${g.title}`, items: g.items.filter((it) => it.label.toLowerCase().includes(query) || g.title.toLowerCase().includes(query)) })).filter((g) => g.items.length > 0))
    : area.groups;
  return (
    <div className="flex min-h-0 flex-col gap-3 font-ns min-[760px]:flex-row">
      <div className="flex shrink-0 flex-col gap-2 min-[760px]:w-[200px]">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search screens" aria-label="Search every demo button"
          className="h-10 w-full rounded-full border-2 border-ns-line bg-white px-4 text-sm font-semibold text-ns-ink placeholder:text-ns-muted focus-visible:border-ns-ink focus-visible:outline-none" />
        <div className="flex gap-1.5 overflow-x-auto pb-1 min-[760px]:flex-col min-[760px]:overflow-visible min-[760px]:pb-0" role="group" aria-label="Areas">
          {areas.map((a) => (
            <button key={a.key} type="button" aria-pressed={!query && a.key === area.key} onClick={() => { setAreaKey(a.key); setQ(""); }}
              className="shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-left text-sm font-extrabold text-ns-ink hover:bg-[#f3efe4] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ns-ink aria-pressed:bg-ns-ink aria-pressed:text-white min-[760px]:rounded-[12px]">
              {a.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {shown.length === 0 && <p className="m-0 text-sm text-ns-muted">No screen matches “{q}”.</p>}
        {shown.map((g) => <Seg key={g.title} group={g} run={run} />)}
      </div>
    </div>
  );
}
