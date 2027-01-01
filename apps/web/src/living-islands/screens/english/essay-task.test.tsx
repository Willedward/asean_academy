import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CompositionCards, EssaySection, WriteTaskBox, essayTaskStorageKey, minuteNote } from "./essay-task";
import type { CompositionSet, WriteTask } from "./essay-task-text";

const TASK: WriteTask = {
  id: "4B",
  title: "Task 4B · Don't stop at the example",
  prompt: ["Question: Should students be allowed to use calculators in all mathematics lessons?", "Your task: add the So what."],
  checkIntro: "tick each line of Task 4B that you can point to in your own writing.",
  checks: ["I kept the example, because it's a good one.", "My last sentence could only belong to this paragraph."],
  after: [],
  model: ["Compare: A model rewrite: “Calculators are useful for long sums.”", "What changed: The weak paragraph ends on the story."],
};
const text = (c: string[]) => <>{c.map((l) => <p key={l}>{l}</p>)}</>;
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");

beforeEach(() => window.localStorage.clear());
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("WriteTaskBox", () => {
  it("keeps the model hidden until the student has written 20 words", () => {
    render(<WriteTaskBox lessonKey="e6-lesson-04" task={TASK} renderText={text} />);
    const show = screen.getByRole("button", { name: "Show the model" });
    expect(show).toBeDisabled();
    expect(screen.getByText(/Write at least 20 words first \(0 so far\)/)).toBeInTheDocument();
    expect(screen.queryByText(/Calculators are useful/)).toBeNull();

    const box = screen.getByLabelText("Your version");
    fireEvent.change(box, { target: { value: words(19) } });
    expect(show).toBeDisabled();
    expect(screen.getByText("19 so far", { exact: false })).toBeInTheDocument();
    fireEvent.change(box, { target: { value: words(20) } });
    expect(show).toBeEnabled();
    fireEvent.click(show);
    expect(screen.getByText(/Calculators are useful/)).toBeInTheDocument();
    expect(screen.getByText(/What changed/)).toBeInTheDocument();
    expect(screen.getAllByText("Saved on this device.").length).toBeGreaterThan(0);
  });

  it("keeps the text and ticks in localStorage under the lesson key and task id", () => {
    const { unmount } = render(<WriteTaskBox lessonKey="e6-lesson-04" task={TASK} renderText={text} />);
    fireEvent.change(screen.getByLabelText("Your version"), { target: { value: "My new paragraph." } });
    fireEvent.click(screen.getByRole("checkbox", { name: TASK.checks[1] }));
    expect(screen.getByText("1 of 2 ticked")).toBeInTheDocument();
    unmount();

    const saved = JSON.parse(window.localStorage.getItem(essayTaskStorageKey("e6-lesson-04", "4B"))!);
    expect(saved).toMatchObject({ text: "My new paragraph.", ticks: [null, true] });

    render(<WriteTaskBox lessonKey="e6-lesson-04" task={TASK} renderText={text} />);
    expect(screen.getByLabelText("Your version")).toHaveValue("My new paragraph.");
    expect(screen.getByRole("checkbox", { name: TASK.checks[1] })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: TASK.checks[0] })).not.toBeChecked();
  });
});

const SET: CompositionSet = {
  comps: [{
    n: 3, id: "comp-3", heading: "Composition 3, final, 30 minutes, about 300 words, as in the exam.", minutes: 30, plan: "Choose and plan for 5 minutes, write for 22 and check for 3.",
    choices: [{ key: "A", type: "narrative", text: "Write about a time you had to choose." }, { key: "B", type: "discursive", text: "Discuss cleaning classrooms." }],
  }],
  review: {
    intro: "tick each line honestly.",
    general: ["I answered the exact question."],
    blocks: [
      { label: "If you chose argumentative, discursive or expository", types: ["argumentative", "discursive", "expository"], lines: ["My ending adds no new point"] },
      { label: "If you chose narrative or descriptive", types: ["narrative", "descriptive"], lines: ["I kept to one viewpoint"] },
    ],
    tip: "count the words in three full lines.",
  },
};

describe("CompositionCards", () => {
  it("counts down from the composition's minutes, stops at time up and keeps the text editable", () => {
    vi.useFakeTimers();
    render(<CompositionCards lessonKey="e6-lesson-08" set={SET} />);
    const start = screen.getByRole("button", { name: "Start the 30-minute clock" });
    expect(start).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /discursive/ }));
    fireEvent.click(start);

    const timer = screen.getByRole("timer");
    expect(timer).toHaveTextContent("30:00");
    expect(screen.getByText("30 minutes left.")).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(61_000); });
    expect(timer).toHaveTextContent("28:59");
    expect(screen.getByText("29 minutes left.")).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(29 * 60_000); });
    expect(timer).toHaveTextContent("0:00");
    expect(screen.getByText(/Time is up. Finish your sentence/)).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(5_000); });
    expect(timer).toHaveTextContent("0:00");

    const box = screen.getByLabelText("Your composition");
    expect(box).toBeEnabled();
    fireEvent.change(box, { target: { value: "The last sentence." } });
    fireEvent.click(screen.getByRole("button", { name: "I’ve finished" }));
    /* the self-review: the general lines and the discursive block, not the narrative one */
    expect(screen.getByRole("checkbox", { name: "I answered the exact question." })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "My ending adds no new point" })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "I kept to one viewpoint" })).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(essayTaskStorageKey("e6-lesson-08", "comp-3"))!)).toMatchObject({ choice: "B", text: "The last sentence.", done: true, left: 0 });
  });

  it("announces minutes only", () => {
    expect(minuteNote(1800)).toBe("30 minutes left.");
    expect(minuteNote(1799)).toBe("30 minutes left.");
    expect(minuteNote(60)).toBe("1 minute left.");
    expect(minuteNote(0)).toBe("Time is up.");
  });
});

describe("EssaySection", () => {
  it("renders a section with no task exactly as renderText does", () => {
    const content = ["Read: “A short example.”", "Tip: plan first."];
    const { container } = render(<EssaySection lessonKey="e5-lesson-01" content={content} section="explicit_model" renderText={text} />);
    const { container: plain } = render(text(content));
    expect(container.innerHTML).toBe(plain.innerHTML);
  });
});
