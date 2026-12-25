import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { InterestPage } from "../interest-page";
import { FreeLessonContext } from "./free-lesson";

/* With the free lesson switched on, the landing's maths-check buttons say what they open; off, nothing changes. */
describe("the free lesson labels", () => {
  for (const [lang, label, old] of [
    ["en", "Try a free lesson", "Try the free maths check"],
    ["id", "Coba 1 pelajaran gratis", "Coba cek matematika gratis"],
  ] as const) {
    it(`switch the buttons in ${lang}`, () => {
      const { unmount } = render(
        <FreeLessonContext.Provider value>
          <InterestPage lang={lang} onAction={vi.fn()} />
        </FreeLessonContext.Provider>,
      );
      expect(screen.getAllByRole("button", { name: new RegExp(label) }).length).toBeGreaterThan(0);
      expect(screen.queryByRole("button", { name: new RegExp(old) })).not.toBeInTheDocument();
      expect(document.body.textContent).not.toMatch(/12 (questions|soal)/);
      unmount();
      render(<InterestPage lang={lang} onAction={vi.fn()} />);
      expect(screen.getAllByRole("button", { name: new RegExp(old) }).length).toBeGreaterThan(0);
    });
  }
});
