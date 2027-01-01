import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import type { LessonSectionType } from "../../lib/english-course";
import { hasEssayTasks, parseComposition, parseEssayTasks, reviewBlockFor, type EssayPiece, type WriteTask } from "./essay-task-text";

interface RawSection { section_type: LessonSectionType; content: string[] }
/* vitest runs from apps/web */
const LESSONS = resolve(process.cwd(), "../../backend_resources/english/v1/lessons") + "/";
const sections = (n: number): RawSection[] => (JSON.parse(readFileSync(`${LESSONS}e6-lesson-0${n}.json`, "utf8")) as { sections: RawSection[] }).sections;
const own = (n: number) => sections(n).find((s) => s.section_type === "independent_application")!;
const tasks = (p: EssayPiece[]): WriteTask[] => p.flatMap((x) => (x.kind === "task" ? [x.task] : []));
const flat = (p: EssayPiece[]): string[] => p.flatMap((x) => x.kind === "text" ? x.content : x.kind === "task"
  ? [...(x.task.title ? [x.task.title] : []), ...x.task.prompt, ...x.task.checks, ...x.task.after, ...x.task.model] : []);

describe("Essay Writing task parser, chapter 4", () => {
  const s = own(4);
  const pieces = parseEssayTasks(s.content, s.section_type);

  it("finds the main task and the three fix tasks with their ids", () => {
    expect(tasks(pieces).map((t) => t.id)).toEqual(["main", "1", "4A", "4B"]);
    expect(pieces[0]!.kind).toBe("task");
  });

  it("splits a fix task into the prompt, the ticks and the model", () => {
    const t = tasks(pieces).find((x) => x.id === "4B")!;
    expect(t.title).toBe("Task 4B · Don't stop at the example");
    expect(t.prompt.map((l) => l.split(":")[0])).toEqual(["Question", "Read", "Your task"]);
    expect(t.checkIntro).toBe("tick each line of Task 4B that you can point to in your own writing.");
    expect(t.checks).toHaveLength(4);
    expect(t.checks[0]).toBe("I kept the example, because it's a good one.");
    expect(t.model[0]).toMatch(/^Compare: A model rewrite: “Students should not use calculators/);
    expect(t.model[1]).toMatch(/^What changed: /);
    expect(t.model.slice(2).every((l) => l.startsWith("•"))).toBe(true);
    expect(t.after).toEqual([]);
  });

  it("keeps the main task's model behind the checklist and the After ticking line under it", () => {
    const t = tasks(pieces)[0]!;
    expect(t.prompt).toHaveLength(2);
    expect(t.model).toHaveLength(1);
    expect(t.model[0]).toMatch(/^Model paragraph: /);
    expect(t.checks).toHaveLength(6);
    expect(t.after[0]).toMatch(/^After ticking: /);
  });

  it("leaves the Try it line as plain text and drops no line", () => {
    expect(pieces.some((p) => p.kind === "text" && p.content[0]!.startsWith("Try it:"))).toBe(true);
    const fromFix = (l: string) => l.replace(/^Fix this paragraph:\s*/, "");
    const checkless = s.content.filter((l) => !/^(Checklist|Check your version):/.test(l)).map((l) => fromFix(l.replace(/^☐\s*/, "")));
    expect(flat(pieces).sort()).toEqual(checkless.sort());
  });
});

describe("Essay Writing task parser, chapter 8", () => {
  const s = own(8);
  const pieces = parseEssayTasks(s.content, s.section_type);
  const comps = pieces.find((p) => p.kind === "compositions");

  it("reads the three compositions with their minutes and choices", () => {
    if (comps?.kind !== "compositions") throw new Error("no compositions");
    const c = comps.set.comps;
    expect(c.map((x) => [x.id, x.minutes])).toEqual([["comp-1", 45], ["comp-2", 35], ["comp-3", 30]]);
    expect(c[0]!.heading).toBe("Composition 1, supported, 45 minutes.");
    expect(c[0]!.choices.map((x) => x.type)).toEqual(["narrative", "discursive"]);
    expect(c[0]!.choices[1]!.text).toBe("Discuss the advantages and disadvantages of school trips (you can use your plan from Chapter 6).");
    expect(c[0]!.plan).toBe("Plan for 10 minutes, write about 300 words for 30 minutes and check for 5.");
    expect(c[2]!.plan).toBe("Choose and plan for 5 minutes, write for 22 and check for 3.");
    expect(c[1]!.choices.map((x) => x.type)).toEqual(["descriptive", "expository"]);
  });

  it("reads the self-review: general lines, one block per type, the word-count tip", () => {
    if (comps?.kind !== "compositions") throw new Error("no compositions");
    const r = comps.set.review!;
    expect(r.intro).toBe("tick each line honestly, write your four review notes and revise one paragraph.");
    expect(r.general).toHaveLength(5);
    expect(r.general[0]).toBe("I answered the exact question, including the boundary words.");
    expect(reviewBlockFor(r, "expository")!.lines).toHaveLength(5);
    expect(reviewBlockFor(r, "expository")!.lines[0]).toBe("My opening fits the question type");
    expect(reviewBlockFor(r, "descriptive")!.label).toBe("If you chose narrative or descriptive");
    expect(r.tip).toMatch(/^count the words in three full lines/);
  });

  it("keeps the main task, and the lines around the compositions as text", () => {
    expect(tasks(pieces).map((t) => t.id)).toEqual(["main"]);
    const text = pieces.filter((p) => p.kind === "text").flatMap((p) => (p.kind === "text" ? p.content : []));
    expect(text.some((l) => l.startsWith("After this lesson:"))).toBe(true);
    expect(text.some((l) => l.startsWith("You’re ready for the exam"))).toBe(true);
    expect(text.some((l) => l.startsWith("Composition") || l.startsWith("Self-review"))).toBe(false);
  });

  it("rejects a composition line without two choices", () => {
    expect(parseComposition("Composition 4, 20 minutes. Write anything.")).toBeNull();
  });
});

describe("Essay Writing task parser, other text", () => {
  it("leaves every e6 section without a task, and other lessons' shapes, as one text piece", () => {
    for (let n = 1; n <= 8; n++) for (const s of sections(n)) {
      const p = parseEssayTasks(s.content, s.section_type);
      if (s.section_type !== "independent_application") expect(p).toEqual([{ kind: "text", content: s.content }]);
      else expect(hasEssayTasks(p)).toBe(true);
    }
    const plain = ["Task: read the passage.", "Question: what is the tone?", "Your task: underline two words."];
    expect(parseEssayTasks(plain, "independent_application")).toEqual([{ kind: "text", content: plain }]);
    expect(parseEssayTasks(plain, "guided_practice")).toEqual([{ kind: "text", content: plain }]);
  });

  it("gives every task in a lesson its own id", () => {
    for (let n = 1; n <= 8; n++) {
      const ids = sections(n).flatMap((s) => tasks(parseEssayTasks(s.content, s.section_type)).map((t) => t.id));
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids[0]).toBe("main");
    }
  });
});
