import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { QuestionBankFilters, QuestionBankItem, QuestionBankResponse } from "@/lib/api/question-bank";

import { useQuestionBank, type QuestionBankApi } from "../../api/use-question-bank";
import { DeviceContext } from "../../lib/viewport";
import { QuestionBankPage } from "./question-bank-page";

afterEach(cleanup);

const item = (n: number, extra: Partial<QuestionBankItem> = {}): QuestionBankItem => ({
  question_key: `n1-l1-${String(n).padStart(2, "0")}`,
  revision: 1,
  title: `Question ${n}`,
  difficulty: 2,
  difficulty_band: "easy",
  calculator_allowed: false,
  total_marks: 2,
  course_key: "g3-sec1-math",
  level: 1,
  unit_key: "g3-sec1-n1",
  topic_title: "Numbers and their operations",
  lesson_key: "n1-lesson-01",
  lesson_title: "Primes and prime factorisation",
  progress: "not_tried",
  saved: false,
  locked: false,
  ...extra,
});

function response(items: QuestionBankItem[], extra: Partial<QuestionBankResponse> = {}): QuestionBankResponse {
  return {
    subjects: [
      { key: "maths", title: "Maths", available: true },
      { key: "english", title: "English", available: false },
      { key: "gat", title: "GAT", available: false },
    ],
    levels: [{ course_key: "g3-sec1-math", level: 1, title: "Level 1", question_count: items.length }],
    topics: [{ unit_key: "g3-sec1-n1", title: "Numbers and their operations", course_key: "g3-sec1-math", level: 1, question_count: items.length, tried_count: 0, lessons: [{ lesson_key: "n1-lesson-01", title: "Primes and prime factorisation", question_count: items.length }] }],
    counts: { all: items.length, not_tried: items.length, missed: 0, saved: items.filter((i) => i.saved).length },
    total: items.length,
    items,
    next_cursor: null,
    practice_set_limit: 10,
    locked_count: items.filter((i) => i.locked).length,
    ...extra,
  };
}

function Harness({ api, onPractise = () => {}, onLocked = () => {}, device = "desktop" as const }: { api: QuestionBankApi; onPractise?: (k: string[]) => void; onLocked?: () => void; device?: "desktop" | "phone" }) {
  const bank = useQuestionBank(undefined, api);
  return (
    <DeviceContext.Provider value={device}>
      <QuestionBankPage bank={bank} backHref="/home" onPractise={onPractise} onLocked={onLocked} />
    </DeviceContext.Provider>
  );
}

function fakeApi(all: QuestionBankItem[]) {
  const browse = vi.fn(async (f: QuestionBankFilters = {}) => {
    const items = f.tab === "saved" ? all.filter((i) => i.saved) : all;
    return response(items);
  });
  const setSaved = vi.fn(async (key: string, saved: boolean) => { const i = all.find((x) => x.question_key === key); if (i) i.saved = saved; return saved; });
  const start = vi.fn(async () => ({ session_id: "s1", status: "active" as const, question_count: 1, mode: "question_bank" as const, development_drafts: false }));
  return { api: { browse, setSaved, start } as unknown as QuestionBankApi, browse, setSaved, start };
}

describe("QuestionBankPage", () => {
  it("lists questions with their labels and never more than titles", async () => {
    const { api } = fakeApi([item(1), item(2, { difficulty: 4, difficulty_band: "hard", calculator_allowed: true, progress: "missed" })]);
    render(<Harness api={api} />);
    expect(await screen.findByRole("button", { name: /^Question 1\./ })).toBeTruthy();
    expect(screen.getAllByText("Hard").length).toBe(2);
    expect(screen.getAllByText("Calculator").length).toBeGreaterThan(0);
    expect(screen.getByText("English").parentElement?.textContent).toContain("coming soon");
    expect(screen.getByRole("heading", { name: "Question bank" })).toBeTruthy();
  });

  it("stars a question and shows it on the Saved tab", async () => {
    const data = [item(1), item(2)];
    const { api, setSaved, browse } = fakeApi(data);
    render(<Harness api={api} />);
    fireEvent.click(await screen.findByRole("button", { name: "Save “Question 2”" }));
    expect(setSaved).toHaveBeenCalledWith("n1-l1-02", true);
    expect(screen.getByRole("button", { name: "Remove “Question 2” from saved" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: /Saved/ }));
    await waitFor(() => expect(browse).toHaveBeenLastCalledWith(expect.objectContaining({ tab: "saved" })));
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Question 1\./ })).toBeNull());
    expect(screen.getByRole("button", { name: /^Question 2\./ })).toBeTruthy();
  });

  it("moves between tabs with the arrow keys", async () => {
    const { api, browse } = fakeApi([item(1)]);
    render(<Harness api={api} />);
    await screen.findByRole("button", { name: /^Question 1\./ });
    const all = screen.getByRole("tab", { name: /^All/ });
    expect(all.getAttribute("tabindex")).toBe("0");
    fireEvent.keyDown(all, { key: "ArrowLeft" });
    const saved = screen.getByRole("tab", { name: /Saved/ });
    expect(saved.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(saved);
    expect(saved.getAttribute("aria-controls")).toBe(screen.getByRole("tabpanel").id);
    await waitFor(() => expect(browse).toHaveBeenLastCalledWith(expect.objectContaining({ tab: "saved" })));
  });

  it("shows the empty state for Saved", async () => {
    const { api } = fakeApi([item(1)]);
    render(<Harness api={api} />);
    await screen.findByRole("button", { name: /^Question 1\./ });
    fireEvent.click(screen.getByRole("tab", { name: /Saved/ }));
    expect(await screen.findByText("No saved questions yet")).toBeTruthy();
  });

  it("practise these takes the first 10 open questions; a row opens one; a locked row opens the plan sheet", async () => {
    const data = [item(1, { locked: true }), ...Array.from({ length: 12 }, (_, i) => item(i + 2))];
    const { api } = fakeApi(data);
    const onPractise = vi.fn();
    const onLocked = vi.fn();
    render(<Harness api={api} onPractise={onPractise} onLocked={onLocked} />);
    const go = await screen.findByRole("button", { name: "Practise these 10" });
    fireEvent.click(go);
    expect(onPractise.mock.calls[0]![0]).toHaveLength(10);
    expect(onPractise.mock.calls[0]![0]).not.toContain("n1-l1-01");
    fireEvent.click(screen.getByRole("button", { name: /^Question 3\./ }));
    expect(onPractise).toHaveBeenLastCalledWith(["n1-l1-03"]);
    fireEvent.click(screen.getByRole("button", { name: /^Question 1\./ }));
    expect(onLocked).toHaveBeenCalled();
  });

  it("search waits for a pause, then asks the server", async () => {
    vi.useFakeTimers();
    try {
      const { api, browse } = fakeApi([item(1)]);
      render(<Harness api={api} />);
      await act(async () => { await Promise.resolve(); });
      const box = screen.getByRole("searchbox", { name: "Search questions and topics" });
      fireEvent.change(box, { target: { value: "ratio" } });
      expect(browse).not.toHaveBeenLastCalledWith(expect.objectContaining({ q: "ratio" }));
      await act(async () => { vi.advanceTimersByTime(350); });
      expect(browse).toHaveBeenLastCalledWith(expect.objectContaining({ q: "ratio" }));
    } finally {
      vi.useRealTimers();
    }
  });

  // Generous waits: the phone sheet renders slowly when the full suite runs ~200 files at once on CI.
  it("phone: topics open in a sheet", { timeout: 40000 }, async () => {
    const { api, browse } = fakeApi([item(1)]);
    render(<Harness api={api} device="phone" />);
    fireEvent.click(await screen.findByRole("button", { name: /Topic: All topics/ }, { timeout: 15000 }));
    fireEvent.click(await screen.findByRole("button", { name: /Numbers and their operations/ }, { timeout: 15000 }));
    await waitFor(
      () => expect(browse).toHaveBeenLastCalledWith(expect.objectContaining({ unitKey: "g3-sec1-n1" })),
      { timeout: 15000 },
    );
  });

  it("says so when loading fails, and tries again", async () => {
    const { api, browse } = fakeApi([item(1)]);
    browse.mockRejectedValueOnce(new Error("offline"));
    render(<Harness api={api} />);
    expect((await screen.findByRole("alert")).textContent).toContain("could not load the question bank");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: /^Question 1\./ })).toBeTruthy();
  });
});
