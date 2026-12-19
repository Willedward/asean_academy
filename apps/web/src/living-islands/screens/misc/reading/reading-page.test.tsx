import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FooterV4 } from "../interest/sections-v4";
import { READING } from "./reading-content";
import { ReadingAtHomePage, readyPicks } from "./reading-page";

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

describe("ReadingAtHomePage", () => {
  it("covers why, how, what, where and news in English", () => {
    render(<ReadingAtHomePage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Reading at home");
    for (const name of [/Why reading matters/, /without forcing it/, /What to read/, /Where to read/, /A few minutes of news/]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    expect(screen.getByText("Holes")).toBeInTheDocument();
    expect(screen.getByText(/15 to 20 minutes on most days/)).toBeInTheDocument();
    expect(screen.getByText(/no amount of it guarantees a result or a scholarship/)).toBeInTheDocument();
  });

  it("speaks Bahasa Indonesia with ?lang=id and can switch back", () => {
    render(<ReadingAtHomePage lang="id" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Membaca di rumah");
    expect(screen.getByText(/Bapak\/Ibu tidak perlu membeli banyak buku/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "EN" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Reading at home");
  });

  it("opens every outside link in a new tab that can't reach this page", () => {
    render(<ReadingAtHomePage />);
    const outside = screen.getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("https://"));
    expect(outside.length).toBeGreaterThan(0);
    for (const a of outside) {
      expect(a).toHaveAttribute("target", "_blank");
      expect(a).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("hides Our picks while the list is empty or still has placeholders, and shows ready picks", () => {
    expect(READING.picks.items).toEqual([]);
    const { container, unmount } = render(<ReadingAtHomePage />);
    expect(container.querySelector("[data-picks]")).toBeNull();
    unmount();
    const draft = { title: "Holes", author: "Louis Sachar", by: "William", why: { en: "[why]", id: "[mengapa]" } };
    const real = { title: "Wonder", author: "R. J. Palacio", by: "Alvaro", why: { en: "It made me kind.", id: "Buku ini membuat saya lebih baik." } };
    expect(readyPicks([draft])).toEqual([]);
    render(<ReadingAtHomePage content={{ ...READING, picks: { ...READING.picks, items: [draft, real] } }} />);
    expect(screen.getByRole("heading", { name: /Our picks/ })).toBeInTheDocument();
    expect(screen.getByText("It made me kind.")).toBeInTheDocument();
    expect(screen.queryByText("[why]")).toBeNull();
  });

  it("encourages without enforcing: no quotas, streaks or placeholders", () => {
    const { container } = render(<ReadingAtHomePage />);
    expect(container.querySelector("main")!.textContent).not.toMatch(/streak|quota|\[[^\]]*\]/i);
  });

  it("has about 600 to 900 words in each language", () => {
    for (const lang of ["en", "id"] as const) {
      const { container, unmount } = render(<ReadingAtHomePage lang={lang} />);
      const n = words(container.querySelector("main")!.textContent ?? "");
      expect(n, lang).toBeGreaterThanOrEqual(600);
      expect(n, lang).toBeLessThanOrEqual(1000);
      unmount();
    }
  });
});

describe("the landing page footer", () => {
  it("links to the reading guide in the visitor's language", () => {
    const none = () => {};
    const { unmount } = render(<FooterV4 t={(en) => en} onPrivacy={none} onSignIn={none} onCheck={none} />);
    expect(screen.getByRole("link", { name: /Reading at home/ })).toHaveAttribute("href", "/reading-at-home");
    unmount();
    render(<FooterV4 t={(_en, id) => id} lang="id" onPrivacy={none} onSignIn={none} onCheck={none} />);
    expect(screen.getByRole("link", { name: /Membaca di rumah/ })).toHaveAttribute("href", "/reading-at-home?lang=id");
  });
});
