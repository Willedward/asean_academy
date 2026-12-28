import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ApiRequestError } from "@/lib/api/errors";
import { LiveDataContext, type LiveData } from "../../../api/live-data";
import { samplePlayer } from "../../../sample-player";
import { SettingsTab } from "./settings-tab";

function draw(savePreferences: LiveData["savePreferences"]) {
  render(
    <LiveDataContext.Provider value={{ email: "kid@example.com", savePreferences } as LiveData}>
      <SettingsTab player={samplePlayer} act={() => undefined} />
    </LiveDataContext.Provider>,
  );
  fireEvent.change(screen.getByLabelText("Hornbill's name"), { target: { value: "Kiki 😀" } });
  fireEvent.click(screen.getByRole("button", { name: "Save name" }));
}

describe("the hornbill's name", () => {
  it("says why the server refused a name, instead of asking to try again", async () => {
    draw(vi.fn().mockRejectedValue(new ApiRequestError("Use 1 to 24 letters and spaces only.", 422, "hornbill_name_invalid")));
    await waitFor(() => expect(screen.getByText("Use 1 to 24 letters and spaces only.")).toBeTruthy());
    expect(screen.queryByText("Could not save. Try again.")).toBeNull();
  });

  it("still asks to try again when the save itself failed", async () => {
    draw(vi.fn().mockRejectedValue(new Error("Failed to fetch")));
    await waitFor(() => expect(screen.getByText("Could not save. Try again.")).toBeTruthy());
  });
});
