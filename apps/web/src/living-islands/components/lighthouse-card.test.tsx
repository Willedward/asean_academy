import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LiveDataContext, type LiveData } from "../api/live-data";
import { sampleMap } from "../sample-data";
import { PopupBody } from "./map-places";

const lighthouse = sampleMap.regions.patterns.places.find((p) => p.kind === "lighthouse")!;

describe("the GAT Lighthouse card", () => {
  it("in the app, does not promise a 60-minute, 100-question mock it cannot open", () => {
    render(
      <LiveDataContext.Provider value={{ gat: "preview" } as LiveData}>
        <PopupBody p={lighthouse} act={() => undefined} />
      </LiveDataContext.Provider>,
    );
    expect(screen.getByRole("button", { name: "Open the timed tests" })).toBeTruthy();
    expect(screen.queryByText(/Start a mock · 60 min/)).toBeNull();
    expect(screen.queryByText(/^Like the real paper/)).toBeNull();
  });

  it("keeps the design preview's wording", () => {
    render(<PopupBody p={lighthouse} act={() => undefined} />);
    expect(screen.getByRole("button", { name: "Start a mock · 60 min" })).toBeTruthy();
  });
});
