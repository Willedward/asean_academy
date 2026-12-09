import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LiveDataContext, type LiveData } from "../api/live-data";
import { buildMap } from "../map-builder";
import { samplePlayer } from "../sample-player";
import type { MapProgress } from "../types";
import { MixedIslandsLayer, mixedIslandBody, useMixedMarks, type MixedMark } from "./mixed-island";

afterEach(cleanup);

const progress = (island: number, done?: number[]): MapProgress => ({
  maths: { island, lessonsDone: 0, done },
  english: { module: 0, lesson: 1, done: [], wordsMet: 0, wordsDue: 0, board: [] },
  gat: { practised: [], dailyDone: false },
});

function Marks({ island, done }: { island: number; done?: number[] }) {
  const marks = useMixedMarks(buildMap(samplePlayer, progress(island, done)));
  return <MixedIslandsLayer marks={marks} />;
}

const entry = (year: number, over: Partial<NonNullable<LiveData["mixedIslands"]>[number]> = {}) => ({
  year, state: "locked", lessonKey: `mixed${year}-lesson-01`, unlocked: true, lessonState: "not_started", ...over,
});

function draw(mixed: NonNullable<LiveData["mixedIslands"]>, island = 0, done?: number[]) {
  render(
    <LiveDataContext.Provider value={{ mixedIslands: mixed } as LiveData}>
      <Marks island={island} done={done} />
    </LiveDataContext.Provider>,
  );
}

describe("Mixed problems islands on the map", () => {
  it("are absent until the server has the unit", () => {
    render(<Marks island={0} />);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("draw a real island with a numbered badge and link for each year", () => {
    draw([entry(1), entry(2)]);
    expect(screen.getByRole("link", { name: /Secondary 1 final island M1/ })).toHaveAttribute("href", "/islands/mixed/1");
    expect(screen.getByRole("link", { name: /Secondary 2 final island M2/ })).toHaveAttribute("href", "/islands/mixed/2");
    expect(document.querySelectorAll("[data-mixed-island] .li-top")).toHaveLength(2);
    expect(document.querySelector("[data-mixed-island='1'] .li-badge")).not.toBeNull();
    expect(screen.getAllByText("Mixed problems")).toHaveLength(2);
    expect(screen.getByText("M1")).toBeInTheDocument();
  });

  it.each<[string, Partial<NonNullable<LiveData["mixedIslands"]>[number]>, MixedMark["state"], string]>([
    ["passed checkpoint", { state: "passed", lessonState: "mastered" }, "done", "Mastered"],
    ["lesson not unlocked", { unlocked: false }, "lock", "Locked"],
    ["lesson started", { lessonState: "in_progress" }, "cur", "Up next"],
    ["unlocked, not started", {}, "open", "Open"],
  ])("shows its progress: %s", (_, over, state, word) => {
    draw([entry(1, over)]);
    const link = screen.getByRole("link");
    expect(link.getAttribute("aria-label")).toContain(word);
    expect(document.querySelector(`[data-mixed-island='1']`)?.getAttribute("class")).toContain(`is-${state === "open" ? "cur" : state}`);
    if (state === "lock") expect(document.querySelector("[data-mixed-island='1'] .li-mist")).not.toBeNull();
    if (state === "done") expect(document.querySelector("[data-mixed-island='1'] .li-flag-done")).not.toBeNull();
  });

  it("becomes the place to go once every topic island of the level is done", () => {
    draw([entry(1)], 10, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(screen.getByRole("link").getAttribute("aria-label")).toContain("Up next");
  });

  it("is drawn in the world look's island layers", () => {
    const body = mixedIslandBody(2);
    for (const layer of ["li-shallow", "li-side", "li-top", "li-grass", "li-prop-main"]) expect(body).toContain(layer);
    expect(body).not.toContain("NaN");
  });
});
