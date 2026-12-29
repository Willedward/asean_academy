import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { ContentPublicationPanel } from "./content-publication-panel";

afterEach(cleanup);

it("shows the total first and records only that total", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce({ recorded: false, total: 3, counts: { question: 2, gat_set: 1 } })
    .mockResolvedValueOnce({ recorded: true, total: 3, counts: { question: 2, gat_set: 1 } });
  const onChanged = vi.fn();
  render(<ContentPublicationPanel onChanged={onChanged} request={request} />);

  const check = screen.getByRole("button", { name: "Check what is ready" });
  expect(check).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Reason for this release"), {
    target: { value: "First beta release" },
  });
  fireEvent.click(check);
  expect(await screen.findByText("2 maths questions")).toBeInTheDocument();
  expect(onChanged).not.toHaveBeenCalled();

  fireEvent.click(
    screen.getByRole("button", { name: "Request publication of 3 items" }),
  );
  expect(await screen.findByRole("status")).toHaveTextContent("3 publication requests");
  expect(request).toHaveBeenLastCalledWith({
    reason: "First beta release",
    expected_count: 3,
  });
  expect(onChanged).toHaveBeenCalledOnce();
});

it("shows why a request was refused", async () => {
  render(
    <ContentPublicationPanel
      onChanged={() => {}}
      request={() => Promise.reject(new Error("The approved content changed."))}
    />,
  );
  fireEvent.change(screen.getByLabelText("Reason for this release"), {
    target: { value: "First beta release" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Check what is ready" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("The approved content changed.");
});
