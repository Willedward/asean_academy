/// <reference types="node" />
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { initialTutorState, type TutorState } from "@/beta-kit/tutor/use-tutor";
import { TutorContent } from "@/components/tutor-content";

import { LiveReportSheet } from "../screens/misc/report-live";
import { LiveTutorPanel } from "../screens/tutor-panel-live";
import type { LiveTutorView } from "./tutor-live";
import { tutorNoticeText, tutorView } from "./use-live-tutor";

afterEach(cleanup);

const state = (over: Partial<TutorState>): TutorState => ({ ...initialTutorState, ...over });
const view = (over: Partial<LiveTutorView> = {}): LiveTutorView => ({ messages: [], busy: false, suggestions: [], nextStep: null, notice: null, maxLength: 1200, send: vi.fn(), retry: vi.fn(), ...over });
const panel = (tutor: LiveTutorView, onClose = vi.fn()) => render(<LiveTutorPanel tutor={tutor} content={(b) => <TutorContent blocks={b} />} onClose={onClose} />);

describe("tutorView", () => {
  it("stops sending when the day's allowance is used, the question has no grounding, or the tutor is off", () => {
    expect(tutorNoticeText({ kind: "out_for_today", resetsAt: null })).toMatchObject({ blocksSending: true, retry: false });
    expect(tutorNoticeText({ kind: "unavailable_question" }).blocksSending).toBe(true);
    expect(tutorView(state({ availability: "disabled" })).notice).toMatchObject({ title: "The tutor is switched off right now", blocksSending: true });
  });
  it("offers a retry when the provider is down, and points to the authored help", () => {
    const n = tutorNoticeText({ kind: "offline" });
    expect(n.retry).toBe(true);
    expect(n.body).toContain("Hints and Show me how still work.");
  });
  it("marks a message that was not sent", () => {
    const v = tutorView(state({ send: "failed", messages: [{ id: "1", role: "student", blocks: [{ type: "text", content: "help" }], delivery: "failed" }] }));
    expect(v.messages[0]).toMatchObject({ from: "student", failed: true });
    expect(v.busy).toBe(false);
  });
});

describe("LiveTutorPanel", () => {
  it("sends what the learner types and closes on Escape without leaving the paper", () => {
    const tutor = view(), onClose = vi.fn(), leave = vi.fn();
    window.addEventListener("keydown", leave);
    panel(tutor, onClose);
    const box = screen.getByLabelText("Message the tutor");
    fireEvent.change(box, { target: { value: "Where do I start?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(tutor.send).toHaveBeenCalledWith("Where do I start?");
    fireEvent.keyDown(box, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
    expect(leave).not.toHaveBeenCalled();
    window.removeEventListener("keydown", leave);
  });
  it("shows a reply as text, never as HTML", () => {
    const { container } = panel(view({ messages: [{ id: "1", from: "tutor", failed: false, blocks: [{ type: "text", content: "<img src=x onerror=alert(1)>" }] }] }));
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeTruthy();
  });
  it("can't send while blocked", () => {
    const tutor = view({ notice: { title: "Out", body: "", retry: false, blocksSending: true } });
    panel(tutor);
    expect((screen.getByLabelText("Message the tutor") as HTMLTextAreaElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Give me a hint" })).toBeNull();
  });
});

describe("Ask about this lesson", () => {
  it("offers lesson starters and lesson wording", () => {
    const tutor = view();
    render(<LiveTutorPanel place="lesson" tutor={tutor} content={(b) => <TutorContent blocks={b} />} onClose={vi.fn()} />);
    expect(screen.getByText(/Ask me about this lesson/)).toBeTruthy();
    expect((screen.getByLabelText("Message the tutor") as HTMLTextAreaElement).placeholder).toBe("Ask about this lesson");
    fireEvent.click(screen.getByRole("button", { name: "Give me another example" }));
    expect(tutor.send).toHaveBeenCalledWith("Give me another example");
  });
  it("stops sending when strikes close the chat or pause the tutor", () => {
    const closed = tutorNoticeText({ kind: "chat_closed_off_topic", resetsAt: null }, new Date(), "lesson");
    expect(closed).toMatchObject({ title: "Let's get back to the lesson", blocksSending: true });
    expect(closed.body).toContain("tomorrow");
    expect(tutorNoticeText({ kind: "paused_off_topic", resetsAt: null })).toMatchObject({ blocksSending: true });
    expect(tutorView(state({ notice: { kind: "closed" } }), undefined, "lesson").notice?.body).toContain("this lesson");
  });
});

describe("LiveReportSheet", () => {
  const question = { key: "n1-l1-001", title: "Primes", revision: 2 };
  it("needs a category and a comment, and says sent only once it is saved", async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error("Service is busy.")).mockResolvedValueOnce(undefined);
    render(<LiveReportSheet question={question} onClose={vi.fn()} send={send} />);
    const go = () => fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    go();
    expect(screen.getByRole("alert").textContent).toContain("Pick what's wrong");
    fireEvent.click(screen.getByLabelText("The answer or marking seems wrong"));
    go();
    expect(screen.getByRole("alert").textContent).toContain("Write a sentence");
    expect(send).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("What did you notice?"), { target: { value: "  2 is prime  " } });
    go();
    expect((await screen.findByRole("alert")).textContent).toBe("Service is busy.");
    go();
    await waitFor(() => expect(screen.getByText("Thanks! Report sent")).toBeTruthy());
    expect(send).toHaveBeenLastCalledWith({ category: "possible_error", comment: "2 is prime" });
  });
});

describe("live help stays away from protected papers and bundled answers", () => {
  const src = resolve(__dirname, "../..");
  const read = (p: string) => readFileSync(resolve(src, p), "utf8");
  it("the checkpoint never loads a tutor", () => {
    for (const f of ["living-islands/screens/checkpoint-live.tsx", "app/(learner)/islands/checkpoints/[sessionId]/checkpoint-app.tsx"]) expect(read(f), f).not.toMatch(/from ".*tutor/);
  });
  it("live report and tutor files import no bank, scripted tutor or preview report sheet", () => {
    for (const f of ["living-islands/screens/misc/report-live.tsx", "living-islands/screens/misc/report-shared.ts", "living-islands/screens/tutor-panel-live.tsx", "living-islands/api/use-live-tutor.ts", "app/(learner)/islands/practice/[sessionId]/practice-app.tsx", "app/(learner)/islands/reports/reports-app.tsx"])
      expect(read(f), f).not.toMatch(/from ".*(maths-bank|sample-course|tutor-source|misc\/report|\.\/report)"/);
  });
});
