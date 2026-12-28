import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ApiRequestError } from "@/lib/api/errors";
import type { WordAnswer, WordCard, WordsToday } from "@/lib/api/words";

import { liveRoute } from "../../api/live-routes";
import { doneLine, WordsLive, type WordsApi } from "./words-live";

const card = (id: string, word: string): WordCard => ({
  word_id: id, word, part_of_speech: "noun", meaning: `meaning of ${word}`, example: `An example with ${word}.`,
  collocation: `feel ${word}`, word_family: [`${word}ly`], note_for_indonesian_speakers: id === "wl-feel-001" ? "Not the same as cemas." : null,
  theme_key: "feelings_and_character", theme_title: "Feelings and character", tier: 1,
});
const summary = (learned: number, due: number) => ({
  learned_today: learned, learned_total: learned, due_today: 0, due_tomorrow: due, finished_total: 0, words_in_list: 480,
});
const today = (): WordsToday => ({
  list_key: "sec3-entry-words-v1", list_revision: 1, title: "Sec 3-entry daily word list", local_date: "2026-12-21",
  words_per_day: 5, review_intervals_days: [1, 3, 7, 21],
  new_words: [{
    card: card("wl-feel-001", "anxiety"),
    check: { kind: "meaning", word: "anxiety", text: null, form_may_change: false, options: ["meaning of anxiety", "meaning of pride", "meaning of envy", "meaning of awe"] },
  }],
  reviews: [{
    word_id: "wl-feel-002",
    question: { kind: "gap", word: null, text: "She was full of ____ before the test.", form_may_change: true, options: ["dread", "pride", "envy", "awe"] },
  }],
  summary: summary(0, 0),
});
const marked = (id: string, word: string, correct: boolean, answer: string, s = summary(1, 2)): WordAnswer => ({
  word_id: id, purpose: id === "wl-feel-001" ? "new" : "review", correct, correct_answer: answer, already_recorded: false,
  card: card(id, word), step: 0, due_on: "2026-12-22", finished: false, summary: s,
});

function fakeApi(over: Partial<WordsApi> = {}): WordsApi {
  return {
    today: vi.fn(async () => today()),
    answer: vi.fn(async (id: string) => (id === "wl-feel-001"
      ? marked("wl-feel-001", "anxiety", true, "meaning of anxiety", summary(1, 1))
      : marked("wl-feel-002", "dread", false, "dread", summary(1, 2)))),
    ...over,
  };
}

describe("WordsLive", () => {
  it("shows a new word's card, then its check, then the reviews, then the done line", async () => {
    const api = fakeApi();
    render(<WordsLive api={api} />);
    expect(await screen.findByRole("heading", { name: "anxiety" })).toBeTruthy();
    expect(screen.getByText("New word 1 of 1")).toBeTruthy();
    expect(screen.getByText("meaning of anxiety")).toBeTruthy();
    expect(screen.getByText("feel anxiety")).toBeTruthy();
    expect(screen.getByText("anxietyly")).toBeTruthy();
    expect(screen.getByText("Not the same as cemas.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Got it, check me" }));
    expect(screen.getByText("What does “anxiety” mean?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "meaning of anxiety" }));
    expect(await screen.findByText("Right!")).toBeTruthy();
    expect(api.answer).toHaveBeenCalledWith("wl-feel-001", "new", "meaning of anxiety");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Review 1 of 1")).toBeTruthy();
    expect(screen.getByText("She was full of ____ before the test.")).toBeTruthy();
    expect(screen.getByText("The word may change form in the sentence.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "pride" }));
    expect(await screen.findByText("Not quite. The answer is “dread”.")).toBeTruthy();
    expect(api.answer).toHaveBeenCalledWith("wl-feel-002", "review", "pride");
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));

    expect(screen.getByRole("heading", { name: "Done for today" })).toBeTruthy();
    expect(screen.getByText("1 new word today · 2 due tomorrow")).toBeTruthy();
  });

  it("speaks Bahasa Indonesia and switches language", async () => {
    render(<WordsLive api={fakeApi()} lang="id" />);
    expect(await screen.findByText("Kata baru 1 dari 1")).toBeTruthy();
    expect(screen.getByText("kata benda")).toBeTruthy();
    expect(screen.getByText("Catatan untuk penutur bahasa Indonesia")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "EN" }));
    expect(screen.getByText("New word 1 of 1")).toBeTruthy();
  });

  it("shows the done state straight away when there is nothing to do", async () => {
    const api = fakeApi({ today: vi.fn(async () => ({ ...today(), new_words: [], reviews: [], summary: summary(5, 5) })) });
    render(<WordsLive api={api} />);
    expect(await screen.findByRole("heading", { name: "Nothing to do right now" })).toBeTruthy();
    expect(screen.getByText("5 new words today · 5 due tomorrow")).toBeTruthy();
  });

  it("explains the plan lock and reloads", async () => {
    const locked = new ApiRequestError("x", 403, "plan_upgrade_required");
    const api = fakeApi({ today: vi.fn().mockRejectedValueOnce(locked).mockResolvedValue(today()) });
    render(<WordsLive api={api} />);
    expect((await screen.findByRole("alert")).textContent).toContain("part of the full course");
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "anxiety" })).toBeTruthy());

  });

  it("asks for a reload when the day's questions have changed", async () => {
    const changed = new ApiRequestError("x", 409, "word_question_changed");
    const api = fakeApi({ answer: vi.fn().mockRejectedValue(changed) });
    render(<WordsLive api={api} />);
    fireEvent.click(await screen.findByRole("button", { name: "Got it, check me" }));
    fireEvent.click(screen.getByRole("button", { name: "meaning of anxiety" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Today's words have changed");
  });

  it("writes the done line in both languages", () => {
    const en = (a: string) => a, id = (_: string, b: string) => b;
    expect(doneLine(en, 5, 3)).toBe("5 new words today · 3 due tomorrow");
    expect(doneLine(id, 5, 3)).toBe("5 kata baru hari ini · 3 diulang besok");
  });

  it("keeps counting today's new words after a refresh", async () => {
    /* 3 of 5 were answered before the refresh: the server now sends the last 2 */
    const two = { ...today(), new_words: [today().new_words[0]!, { ...today().new_words[0]!, card: card("wl-feel-003", "pride") }], summary: summary(3, 3) };
    render(<WordsLive api={fakeApi({ today: vi.fn(async () => two) })} />);
    expect(await screen.findByText("New word 4 of 5")).toBeTruthy();
  });

  it("remembers the language chosen on this device", async () => {
    window.localStorage.removeItem("nextscholar:words-lang");
    const first = render(<WordsLive api={fakeApi()} />);
    await screen.findByRole("heading", { name: "anxiety" });
    fireEvent.click(screen.getByRole("button", { name: "ID" }));
    first.unmount();
    render(<WordsLive api={fakeApi()} />);
    expect(await screen.findByText("kata benda")).toBeTruthy();
    window.localStorage.removeItem("nextscholar:words-lang");
  });

  it("is reached from the English area", () => {
    expect(liveRoute("english-words", [], null)).toEqual({ href: "/home/english/words" });
  });
});
