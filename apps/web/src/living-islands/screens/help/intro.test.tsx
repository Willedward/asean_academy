import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PracticeLive } from "../../api/practice-live";
import { INTROS_OFF_KEY, introSeen, markIntroSeen } from "../../lib/intro-seen";
import { PracticePaper } from "../practice-paper";
import { HowToPage, TUTOR_EXAMPLES } from "./how-to-page";
import { WELCOME_STEPS, WelcomeTour } from "./welcome-tour";

beforeEach(() => {
  window.localStorage.clear();
  Element.prototype.scrollTo ??= () => {}; /* jsdom has none */
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("introSeen", () => {
  it("remembers each introduction for one learner only", () => {
    expect(introSeen("ana", "welcome")).toBe(false);
    markIntroSeen("ana", "welcome");
    expect(introSeen("ana", "welcome")).toBe(true);
    expect(introSeen("ana", "tutor-tip")).toBe(false);
    expect(introSeen("ben", "welcome")).toBe(false);
  });
  it("counts as seen when the browser can't remember it, so it never comes back on every visit", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    expect(introSeen("ana", "welcome")).toBe(true);
  });
  it("can be switched off for the browser tests", () => {
    window.localStorage.setItem(INTROS_OFF_KEY, "1");
    expect(introSeen("ana", "welcome")).toBe(true);
  });
});

describe("WelcomeTour", () => {
  it("goes through four steps and closes on the last button", () => {
    const onClose = vi.fn();
    render(<WelcomeTour stage={0} onClose={onClose} />);
    expect(WELCOME_STEPS).toHaveLength(4);
    for (const step of WELCOME_STEPS.slice(0, 3)) {
      expect(screen.getByRole("dialog", { name: step.title })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
    }
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Start learning" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
  it("can be skipped", () => {
    const onClose = vi.fn();
    render(<WelcomeTour stage={0} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("HowToPage", () => {
  it("lists what to ask the tutor and says where it is", () => {
    render(<HowToPage />);
    for (const text of TUTOR_EXAMPLES) expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getByText(/Maths practice and Maths review only/)).toBeTruthy();
  });
});

const wrong = { parts: [{ right: false, error: null, marksAwarded: 0, marksAvailable: 1 }], right: false, finished: false, formatError: false, marksAwarded: 0, marksAvailable: 1 };
const paperLive = (over: Partial<PracticeLive>): PracticeLive => ({
  question: { key: "q1", title: "Q", difficulty: 1, calc: false, marks: 1, stem: [], parts: [{ label: "", prompt: [], marks: 1, response: { type: "numeric" } }] } as unknown as PracticeLive["question"],
  position: 1, total: 2, mode: "guided_practice", busy: false, error: null, attempt: null, attempts: 0, solutionAvailable: false, solutionShown: false, hintStage: 0, completed: false, summary: null,
  check: async () => wrong, hint: async () => {}, showSolution: async () => false, next: async () => {}, ...over,
});

describe("the AI tutor tip", () => {
  const TIP = /Stuck\? Ask the AI tutor/;
  const paper = (live: PracticeLive, tip: { due: () => boolean; seen: () => void }, tutor = true) => (
    <PracticePaper questions={[]} mode="lesson" pill="Practice" stage={0} xp={0} onClose={() => {}} onFinish={() => {}} live={live} tutorTip={tip} tutor={tutor ? () => null : undefined} />
  );
  const answerWrong = async (tip: { due: () => boolean; seen: () => void }, over: Partial<PracticeLive> = {}, tutor = true) => {
    const view = render(paper(paperLive(over), tip, tutor));
    fireEvent.change(screen.getByLabelText("Answer"), { target: { value: "9" } });
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    await screen.findByText(/Not quite/);
    view.rerender(paper(paperLive({ ...over, attempts: 1, attempt: wrong }), tip, tutor));
  };
  it("shows once after a wrong try and goes away when the tutor opens", async () => {
    const tip = { due: () => true, seen: vi.fn() };
    await answerWrong(tip);
    expect(screen.getByText(TIP)).toBeTruthy();
    expect(tip.seen).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "AI tutor" }));
    await waitFor(() => expect(screen.queryByText(TIP)).toBeNull());
  });
  it("stays away once seen, in a checkpoint, and when there is no tutor", async () => {
    await answerWrong({ due: () => false, seen: vi.fn() });
    expect(screen.queryByText(TIP)).toBeNull();
    cleanup();
    const tip = { due: () => true, seen: vi.fn() };
    await answerWrong(tip, { mode: "checkpoint" });
    cleanup();
    await answerWrong(tip, {}, false);
    expect(screen.queryByText(TIP)).toBeNull();
    expect(tip.seen).not.toHaveBeenCalled();
  });
});
