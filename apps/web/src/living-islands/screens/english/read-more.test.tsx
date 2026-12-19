import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EnglishPaperLive, ReadMore, type EnglishPaperLiveProps, type FurtherReading, type PaperVerdict } from "./english-live";

const READING: FurtherReading = {
  title: "The Gift of the Magi",
  source: "Project Gutenberg",
  url: "https://www.gutenberg.org/ebooks/7256",
  note: "A short, famous story about two people and a surprise.",
};

const VERDICT: PaperVerdict = { right: true, got: 1, total: 1, classify: false, comesBack: false, parts: [{ position: 1, right: true, text: "Yes." }] };

function props(over: Partial<EnglishPaperLiveProps<string>> = {}, reading: FurtherReading | null = READING): EnglishPaperLiveProps<string> {
  return {
    question: {
      stable_key: "q1", title: "A winter evening", question_type: "comprehension", instructions: "Read and answer.",
      passage: { title: "A winter evening", paragraphs: ["It was cold."], attribution: "NextScholar", further_reading: reading },
      parts: [{ position: 1, prompt: "Was it cold?", response_type: "single_choice", options: [{ key: "a", text: "Yes" }, { key: "b", text: "No" }] }],
    },
    place: "1 of 3", answers: { 1: "a" }, verdict: null, hints: null, mistakes: [], classified: false,
    ready: true, canContinue: true, busy: false, error: null,
    onAnswer: () => {}, onCheck: () => {}, onHint: () => {}, onClassify: () => {}, onNext: () => {}, onBack: () => {},
    ...over,
  };
}

describe("Read more after a passage", () => {
  it("stays hidden while the passage's questions are still open", () => {
    render(<EnglishPaperLive {...props()} />);
    expect(screen.queryByText(/Liked this\?/)).toBeNull();
  });

  it("shows a quiet line once the questions are checked, opening safely in a new tab", () => {
    render(<EnglishPaperLive {...props({ verdict: VERDICT })} />);
    expect(screen.getByText(/Liked this\? Read more:/)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /The Gift of the Magi \(Project Gutenberg\)/ });
    expect(link).toHaveAttribute("href", READING.url);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText(READING.note)).toBeInTheDocument();
  });

  it("shows nothing for a passage without a suggestion", () => {
    const { container } = render(<EnglishPaperLive {...props({ verdict: VERDICT }, null)} />);
    expect(screen.queryByText(/Liked this\?/)).toBeNull();
    expect(container.querySelector("[data-read-more]")).toBeNull();
  });

  it("never shows in a test, where nothing is marked until the end", () => {
    render(<EnglishPaperLive {...props({ verdict: VERDICT, test: { name: "Checkpoint", leave: "Leave" } })} />);
    expect(screen.queryByText(/Liked this\?/)).toBeNull();
  });

  it("speaks Bahasa Indonesia and shows a suggestion without a link as plain text", () => {
    render(<ReadMore lang="id" reading={{ ...READING, url: null }} />);
    expect(screen.getByText(/Suka teks ini\? Baca lebih lanjut:/)).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("The Gift of the Magi (Project Gutenberg)")).toBeInTheDocument();
  });

  it("does not turn a non-https address into a link", () => {
    render(<ReadMore reading={{ ...READING, url: "javascript:alert(1)" }} />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
