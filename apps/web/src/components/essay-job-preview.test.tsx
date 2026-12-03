import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { EssayJobPreview } from "./essay-job-preview";

const client = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ createApiClient: () => client }));

it("reads the durable state after a lost start response", async () => {
  client.GET.mockResolvedValueOnce({
    data: { status: "ready", job_id: null },
  }).mockResolvedValueOnce({ data: { status: "queued", job_id: "test-job" } });
  client.POST.mockRejectedValueOnce(new Error("Connection interrupted"));
  render(<EssayJobPreview submissionId="test-submission" />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Start simulation" }),
  );
  expect(await screen.findByText("Connection interrupted")).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh simulation status" }),
  );
  expect(await screen.findByText("Waiting for the test worker.")).toBeVisible();
  expect(client.POST).toHaveBeenCalledTimes(1);
  expect(client.GET).toHaveBeenCalledTimes(2);
});
