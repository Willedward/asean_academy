import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LiveDataContext, type LiveData } from "../api/live-data";
import { MixedIslandLink } from "./mixed-island-link";

afterEach(cleanup);
describe("mixed islands", () => {
  it("keeps unavailable islands out of the map", () => {
    render(<MixedIslandLink year={1} />);
    expect(screen.queryByRole("link")).toBeNull();
  });
  it.each([1, 2])(
    "opens year %i and shows its own checkpoint progress",
    (year) => {
      const data = {
        mixedIslands: [
          { year: 1, state: "passed", lessonKey: "mixed1-lesson-01" },
          { year: 2, state: "in_progress", lessonKey: "mixed2-lesson-01" },
        ],
      } as LiveData;
      render(
        <LiveDataContext.Provider value={data}>
          <MixedIslandLink year={year} />
        </LiveDataContext.Provider>,
      );
      expect(screen.getByRole("link")).toHaveAttribute(
        "href",
        `/islands/mixed/${year}`,
      );
      expect(
        screen.getByText(year === 1 ? /Mastered/ : /Resume checkpoint/),
      ).toBeVisible();
    },
  );
});
