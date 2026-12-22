import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { InterestPage } from "../interest-page";
import { FoundersSection } from "./founders";
import { FOUNDERS, readyJournal, ready, shown, type FoundersContent, type JournalEntry } from "./founders-content";

/* The founders block (16 Dec 2026): placeholder text in [brackets] and journal entries without a photo never reach
 * visitors, and the letter opens with a real toggle. */

const entry = (over: Partial<JournalEntry>): JournalEntry => ({
  photo: "/founders/x.jpg", shape: "tall", alt: { en: "A photo", id: "Sebuah foto" },
  when: { en: "2022 · William", id: "2022 · William" }, caption: { en: "The first week.", id: "Minggu pertama." }, ...over,
});

describe("the hiding rules", () => {
  it("a text is ready only when it is written and has no bracket", () => {
    expect(ready("Hello")).toBe(true);
    expect(ready("")).toBe(false);
    expect(ready("   ")).toBe(false);
    expect(ready(undefined)).toBe(false);
    expect(ready("[Year] · William")).toBe(false);
    expect(ready("Rp [X]")).toBe(false);
  });
  it("shows a text only when both languages are ready", () => {
    expect(shown({ en: "Now", id: "Sekarang" }, "id")).toBe("Sekarang");
    expect(shown({ en: "Now", id: "[Sekarang]" }, "en")).toBeNull();
    expect(shown(undefined, "en")).toBeNull();
  });
  it("keeps only journal entries with a photo and no bracket text", () => {
    const ok = entry({});
    const list = [ok, entry({ photo: "" }), entry({ caption: { en: "[What surprised you most.]", id: "[Apa?]" } }), entry({ when: { en: "[Year] · Alvaro", id: "[Tahun] · Alvaro" } })];
    expect(readyJournal(list)).toEqual([ok]);
  });
  it("the shipped journal has no photos yet, so it is hidden", () => {
    expect(readyJournal(FOUNDERS.journal.entries)).toEqual([]);
  });
});

describe("the founders block", () => {
  for (const lang of ["en", "id"] as const) {
    it(`renders no bracket text and no empty journal (${lang})`, () => {
      const { container } = render(<FoundersSection lang={lang} onCheck={() => {}} />);
      fireEvent.click(screen.getByRole("button", { name: lang === "id" ? "Baca surat lengkapnya" : "Read the full letter" }));
      expect(container.textContent).not.toMatch(/[[\]]/);
      expect(container.querySelector("#nx-journal")).toBeNull();
      expect(container.querySelectorAll("figure")).toHaveLength(0);
    });
  }

  it("shows William's portrait and quote, Alvaro's initial and no quote for him", () => {
    const { container } = render(<FoundersSection lang="en" onCheck={() => {}} />);
    expect(screen.getByRole("img", { name: "William Sugiharto" })).toHaveAttribute("src", "/founders/william.webp");
    expect(container.querySelector(".fd-initial")?.textContent).toBe("A");
    const quotes = container.querySelectorAll("blockquote");
    expect(quotes).toHaveLength(1);
    expect(quotes[0]!.textContent).toContain("my parents insisted");
    expect(screen.getByRole("link", { name: "Alvaro Wijaya, LinkedIn" })).toHaveAttribute("href", "https://www.linkedin.com/in/alvarovw/");
  });

  it("the letter shows two sentences, then the toggle opens the rest, the sign-off and the signatures", () => {
    render(<FoundersSection lang="en" onCheck={() => {}} />);
    expect(screen.getByText("Dear parents,")).toBeVisible();
    expect(screen.getByText(/A few years ago we were the children/)).toBeVisible();
    expect(screen.getByText("We were lucky to have people who showed us the way.")).toBeVisible();
    const btn = screen.getByRole("button", { name: "Read the full letter" });
    expect(btn).toHaveAttribute("aria-expanded", "false");
    const rest = document.getElementById(btn.getAttribute("aria-controls")!)!;
    expect(rest).not.toBeVisible();
    expect(rest).toHaveTextContent("With warm regards,");
    expect(rest).toHaveTextContent("William Sugiharto, co-founder");
    expect(rest).toHaveTextContent(/We can't promise a scholarship/);

    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "true");
    expect(btn).toHaveTextContent("Show less");
    expect(rest).toBeVisible();

    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "false");
    expect(btn).toHaveTextContent("Read the full letter");
    expect(rest).not.toBeVisible();
  });

  it("the toggle speaks Bahasa", () => {
    render(<FoundersSection lang="id" onCheck={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Baca surat lengkapnya" }));
    expect(screen.getByRole("button", { name: "Tutup" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Salam hangat,")).toBeVisible();
  });

  it("shows a journal entry once it has a photo", () => {
    const content: FoundersContent = {
      ...FOUNDERS,
      journal: { ...FOUNDERS.journal, entries: [entry({ caption: { en: "Our first week.", id: "Minggu pertama kami." } }), ...FOUNDERS.journal.entries] },
    };
    const { container } = render(<FoundersSection lang="en" onCheck={() => {}} content={content} />);
    expect(container.querySelector("#nx-journal")).not.toBeNull();
    expect(container.querySelectorAll("figure")).toHaveLength(1);
    expect(screen.getByText("Our first week.")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/[[\]]/);
  });

  it("the free maths check button runs the page's check action", () => {
    const onCheck = vi.fn();
    render(<FoundersSection lang="en" onCheck={onCheck} />);
    fireEvent.click(screen.getByRole("button", { name: "Try the free maths check" }));
    expect(onCheck).toHaveBeenCalledOnce();
  });
});

describe("the landing page", () => {
  it("remembers the landing theme without changing the learner theme", () => {
    const previous = document.documentElement.dataset.theme;
    const page = render(<InterestPage />);
    fireEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(page.container.querySelector(".ns-land")).toHaveAttribute("data-theme", "dark");
    expect(document.documentElement.dataset.theme).toBe(previous);
    page.unmount();
    render(<InterestPage lang="id" />);
    expect(screen.getByRole("button", { name: "Gelap" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Otomatis" }));
    expect(screen.getByRole("button", { name: "Otomatis" })).toHaveAttribute("aria-pressed", "true");
    localStorage.removeItem("ns-theme");
  });

  for (const lang of ["en", "id"] as const) {
    it(`puts the founders right after the dates, leads with Secondary 3, and shows no bracket text in the founders block (${lang})`, () => {
      const onAction = vi.fn();
      const { container } = render(<InterestPage lang={lang} onAction={onAction} />);
      const ids = [...container.querySelectorAll("section[aria-labelledby]")].map((s) => s.getAttribute("aria-labelledby"));
      expect(ids.indexOf("nx-team")).toBe(ids.indexOf("nx-dates") + 1);
      expect(container.querySelectorAll(".fcard")).toHaveLength(2);
      expect(container.querySelector(".fcard img")).toHaveAttribute("src", "/founders/william.webp");
      expect(container.textContent).toContain(lang === "en" ? "January 2027" : "Januari 2027");
      expect(container.textContent).not.toMatch(/BETA MONTH|BULAN BETA/);
      expect(container.textContent).not.toMatch(/SD kelas 5 (to|sampai) SMP kelas 8/);
      expect(container.textContent).not.toMatch(/marked by former scholars|dinilai oleh alumni/);
      const tabs = screen.getAllByRole("tab").map((x) => x.textContent);
      expect(tabs[0]).toBe("Secondary 3");
      expect(tabs[1]).toMatch(lang === "id" ? /menyusul/ : /coming later/);
      fireEvent.click(screen.getByRole("button", { name: /or try the free|atau coba cek/i }));
      expect(onAction).toHaveBeenCalledWith("short-check");
    });
  }
});
