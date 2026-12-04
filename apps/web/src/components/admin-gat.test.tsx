import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { GatInventoryPanel, GatProgressPanel } from "./admin-dashboard";

const inventory = {
  available: true, draft_only: true, release_authorized: false,
  inventory_fingerprint: "a".repeat(64),
  purposes: [{ purpose: "baseline", current_questions: 2, question_revisions: 3,
    current_forms: 1, form_revisions: 2, current_form_items: 2 }],
};
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("shows draft inventory counts, fingerprint and refresh without publication actions", async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify(inventory)));
  vi.stubGlobal("fetch", fetcher);
  render(<GatInventoryPanel />);
  expect(await screen.findByRole("region", { name: "GAT inventory table" })).toHaveAttribute("tabindex", "0");
  expect(screen.getByText(/Draft inventory only/)).toBeInTheDocument();
  expect(screen.getByText("a".repeat(64))).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Refresh GAT inventory" }));
  await screen.findByRole("region", { name: "GAT inventory table" });
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(fetcher).toHaveBeenCalledWith("/api/v1/admin/gat/inventory", expect.objectContaining({ method: "GET", cache: "no-store" }));
  expect(screen.queryByRole("button", { name: /publish|approve/i })).not.toBeInTheDocument();
});

it("distinguishes unavailable inventory from an empty imported catalogue", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ...inventory, available: false, purposes: [] }))));
  render(<GatInventoryPanel />);
  expect(await screen.findByText("GAT inventory is unavailable on this database.")).toBeInTheDocument();
  expect(screen.queryByText("No current GAT content has been imported.")).not.toBeInTheDocument();
});

it("shows an empty imported catalogue honestly", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ...inventory, purposes: [] }))));
  render(<GatInventoryPanel />);
  expect(await screen.findByText("No current GAT content has been imported.")).toBeInTheDocument();
});

it("shows only assessment activity, including expired unsubmitted work", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
    learner_id: "learner-id", available: true, draft_preview_only: true,
    purposes: [{ purpose: "baseline", sessions_started: 2, sessions_submitted: 1,
      sessions_in_progress: 1, expired_unsubmitted: 1, saved_responses: 3,
      last_started_at: "2026-11-27T00:00:00Z", last_submitted_at: null }],
  }))));
  render(<GatProgressPanel learnerId="learner-id" />);
  expect(await screen.findByRole("region", { name: "GAT assessment activity table" })).toHaveAttribute("tabindex", "0");
  expect(screen.getByText("Expired, unsubmitted")).toBeInTheDocument();
  expect(screen.getByText(/Draft preview activity only/)).toBeInTheDocument();
});

it("offers retry when access is denied instead of rendering zero activity", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: "administrator_required", message: "Administrator access required." } }), { status: 403 }))
    .mockResolvedValue(new Response(JSON.stringify(inventory)));
  vi.stubGlobal("fetch", fetcher);
  render(<GatInventoryPanel />);
  expect(await screen.findByText(/Administrator access required/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /retry/i }));
  expect(await screen.findByRole("region", { name: "GAT inventory table" })).toBeInTheDocument();
});
