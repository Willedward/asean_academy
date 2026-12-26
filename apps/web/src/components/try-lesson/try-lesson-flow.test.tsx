import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cleanClaimCode } from "@/lib/api/try-lesson";

import { withLang } from "./copy";
import fixture from "./try-lesson.fixture.json";
import { TryLessonFlow } from "./try-lesson-flow";

/* The fixture is a real API response for the Sec 1 free lesson (n1-lesson-01), made by the learning API's own
 * TryLessonService from the repo's lesson content, with the token replaced. */

type Call = { url: string; init: RequestInit };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

const finished = {
  ...fixture.start,
  status: "finished",
  claim_code: "NS-ABCD-EFGH",
  claim_expires_at: "2027-01-01T00:00:00Z",
  questions_total: 3,
  questions_correct: 2,
  first_try_correct: 1,
  sections_total: 2,
  lesson_sections_total: 6,
  lesson_practice_total: 24,
};

describe("TryLessonFlow", () => {
  let calls: Call[];
  beforeEach(() => {
    window.localStorage.clear();
    window.scrollTo = vi.fn() as never;
    calls = [];
    const counted = new Map<string, number>();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit = {}) => {
        calls.push({ url, init });
        if (url.endsWith("/try-lesson/start")) return json(fixture.start, 201);
        if (url.endsWith("/try-lesson/answer")) {
          const body = JSON.parse(String(init.body)) as { question_key: string; answers: Record<string, string> };
          if (body.answers["1"] === "oops") {
            return json({ ...fixture.wrong, correct: false, format_error: true, attempts: 0, hints: [], parts: [{ position: 1, correct: false, error: "Use numbers and ^." }] });
          }
          if (body.answers["1"] === "2^2×3^3×7") {
            counted.set(body.question_key, 2);
            return json({ ...fixture.wrong, question_key: body.question_key, correct: true, attempts: 2, question_finished: true, hints: [], solution: { parts: [{ position: 1, canonical_latex: "2^2\\times3^3\\times7", steps: [{ position: 1, content: [{ type: "text", text: "Divide by 2 twice." }] }] }] } });
          }
          const tries = (counted.get(body.question_key) ?? 0) + 1;
          counted.set(body.question_key, tries);
          if (tries >= 2) {
            return json({ ...fixture.wrong, question_key: body.question_key, attempts: 2, question_finished: true, hints: [], solution: { parts: [{ position: 1, canonical_latex: "42", steps: [{ position: 1, content: [{ type: "text", text: "Working." }] }] }] } });
          }
          return json({ ...fixture.wrong, question_key: body.question_key });
        }
        if (url.endsWith("/try-lesson/finish")) return json(finished);
        return json({ error: { code: "not_found" } }, 404);
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("asks for the level first and starts the lesson only after one is picked", async () => {
    render(<TryLessonFlow lang="en" origin="https://example.test" />);
    const start = screen.getByRole("button", { name: "Start the lesson" });
    expect(start).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: /Sec 1 entry/ }));
    expect(screen.getByRole("radio", { name: /Sec 1 entry/ })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(start);
    expect(await screen.findByRole("heading", { name: "Prime factorisation and index notation" })).toBeInTheDocument();
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ level: "sec1", lang: "en" });
    expect(JSON.parse(window.localStorage.getItem("ns-try-lesson")!).token).toBe("test-token");
  });

  it("shows Sec 1 as coming later when only Sec 3 is open, and keeps Sec 3 picked", () => {
    render(<TryLessonFlow lang="en" initialLevel="sec3" openLevels={["sec3"]} origin="https://example.test" />);
    const sec1 = screen.getByRole("radio", { name: /Sec 1 entry/ });
    expect(sec1).toHaveAttribute("aria-disabled", "true");
    expect(sec1).toHaveTextContent("Coming later");
    fireEvent.click(sec1);
    expect(screen.getByRole("radio", { name: /Sec 3 entry/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: "Start the lesson" })).toBeEnabled();
  });

  it("walks through the lesson, marks on the server, and ends with a save code and a WhatsApp link", async () => {
    render(<TryLessonFlow lang="en" initialLevel="sec1" origin="https://example.test" />);
    fireEvent.click(screen.getByRole("button", { name: "Start the lesson" }));
    await screen.findByRole("heading", { name: "Prime factorisation and index notation" });
    fireEvent.click(screen.getByRole("button", { name: "Got it, next" }));
    expect(screen.getByRole("heading", { name: /Worked example/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Got it, next" }));
    expect(screen.getByRole("heading", { name: "Now three questions from this lesson" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start the questions" }));

    const input = screen.getByLabelText("Your answer");
    /* An unreadable answer is not counted and says nothing about right or wrong. */
    fireEvent.change(input, { target: { value: "oops" } });
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText(/couldn't read that answer/)).toBeInTheDocument();
    expect(screen.queryByText("Not quite")).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: "2^3" } });
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText("Not quite")).toBeInTheDocument();
    expect(screen.getByText(/Repeatedly divide by 2, then by 3/)).toBeInTheDocument();
    const answerCall = calls.find((call) => call.url.endsWith("/try-lesson/answer"))!;
    expect((answerCall.init.headers as Record<string, string>)["X-Try-Lesson-Token"]).toBe("test-token");

    fireEvent.change(input, { target: { value: "2^2×3^3×7" } });
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect((await screen.findAllByText("Right")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "See the working" }));
    expect(screen.getByText("Divide by 2 twice.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText("Question 2 of 3")).toBeInTheDocument();

    /* Jump to the end: the result shows straight away, even with questions left. */
    for (const n of [2, 3]) {
      fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: "1" } });
      fireEvent.click(screen.getByRole("button", { name: "Check" }));
      await screen.findByText("Not quite");
      fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: "2" } });
      fireEvent.click(screen.getByRole("button", { name: "Check" }));
      await waitFor(() => expect(screen.getByRole("button", { name: n === 3 ? "See my result" : "Continue" })).toBeInTheDocument());
      fireEvent.click(screen.getByRole("button", { name: n === 3 ? "See my result" : "Continue" }));
    }
    expect(await screen.findByRole("heading", { name: "You finished a real lesson" })).toBeInTheDocument();
    expect(screen.getByText("2 of 3")).toBeInTheDocument();
    const finish = calls.find((call) => call.url.endsWith("/try-lesson/finish"))!;
    expect(JSON.parse(String(finish.init.body))).toEqual({ sections_read: ["prime-factorisation", "factorise-360"] });

    const share = screen.getByRole("link", { name: /Show my parent/ });
    const href = decodeURIComponent(share.getAttribute("href")!);
    expect(href.startsWith("https://wa.me/?text=")).toBe(true);
    /* Only the save code travels in the link: no score, no name, no token. */
    expect(href).toContain("/try/saved?code=NS-ABCD-EFGH");
    expect(href).not.toContain("test-token");
    expect(href).not.toMatch(/2 of 3|score/);
    expect(window.localStorage.getItem("ns-try-claim")).toBe("NS-ABCD-EFGH");

    fireEvent.click(screen.getByRole("button", { name: "Save my progress" }));
    expect(screen.getByRole("heading", { name: "Save your progress" })).toBeInTheDocument();
    expect(screen.getByText("NS-ABCD-EFGH")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sign in to save it/ })).toHaveAttribute(
      "href",
      `/login?next=${encodeURIComponent("/try/claim?code=NS-ABCD-EFGH")}`,
    );
  });

  it("keeps Bahasa through the flow", async () => {
    render(<TryLessonFlow lang="id" origin="" />);
    expect(screen.getByRole("heading", { name: "Coba 1 pelajaran sungguhan" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "NextScholar" })).toHaveAttribute("href", "/?lang=id");
  });

  it("explains a lesson that has ended", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ error: { code: "too_many_requests", message: "x" } }, 429)));
    render(<TryLessonFlow lang="en" initialLevel="sec3" origin="" />);
    fireEvent.click(screen.getByRole("button", { name: "Start the lesson" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/a lot of tries/);
  });
});

describe("links", () => {
  it("adds ?lang=id only in Bahasa and keeps the hash last", () => {
    expect(withLang("/join#nx-join", "en")).toBe("/join#nx-join");
    expect(withLang("/join?source=try-lesson#nx-join", "id")).toBe("/join?source=try-lesson&lang=id#nx-join");
  });

  it("reads a save code the way the API writes it", () => {
    expect(cleanClaimCode("ns-abcd-efgh")).toBe("NS-ABCD-EFGH");
    expect(cleanClaimCode(" abcd efgh ")).toBe("NS-ABCD-EFGH");
    expect(cleanClaimCode("NS-ABCD-EFG0")).toBeNull();
    expect(cleanClaimCode("<script>")).toBeNull();
  });
});
