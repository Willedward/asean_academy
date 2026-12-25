import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminPaymentsPanel } from "./admin-payments-panel";

// The outcome message is scrolled into view; jsdom has no layout.
Element.prototype.scrollIntoView = vi.fn();

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const payment = {
  payment_id: "00000000-0000-4000-8000-0000000000a1",
  reference: "NSP-TEST01",
  status: "awaiting_approval",
  child_email: "child@example.test",
  parent_name: "Parent",
  parent_whatsapp: "+6281234567890",
  parent_email: null,
  email_status: null,
  email_kind: null,
  email_updated_at: null,
  plan_kind: "monthly",
  plan_tier: "practice",
  plan_label: "Monthly",
  test_date: null,
  amount_idr: 150047,
  amount_code: 47,
  duplicate_amount: false,
  upgrade_of_reference: null,
  payment_method: "qris",
  birth_month: "2013-05",
  parent_agreed_on: "2026-12-01",
  has_account: false,
  student_name: null,
  invitation_status: null,
  onboarding_code: null,
  created_at: "2026-12-25T01:00:00Z",
  submitted_at: "2026-12-25T01:00:00Z",
  decided_at: null,
  decided_by_email: null,
  approved_at: null,
  approved_by_email: null,
  rejection_reason: null,
  admin_note: null,
  screenshot_count: 0,
  duplicate_screenshot: false,
  other_pending_for_email: false,
  access_starts_at: null,
  access_ends_at: null,
  access_revoked_at: null,
};

const settings = {
  bank_account_holder: null, bank_account_number: null, bank_name: null, bank_note: null,
  beta_ends_on: null, overseas_details: null, overseas_enabled: false, payment_method: "qris",
  payments_open: false, plans: [], qris_set: false, qris_updated_at: null,
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

function stub(list: unknown[], write: (url: string, init: RequestInit) => Promise<Response>) {
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    if (init.method !== "GET") return write(url, init);
    return url.includes("payment-settings") ? json(settings) : json({ payments: list });
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

const writes = (fetcher: ReturnType<typeof stub>, path: string) =>
  fetcher.mock.calls.filter(([url, init]) => init.method !== "GET" && String(url).includes(path));

describe("AdminPaymentsPanel", () => {
  it("sends one approval for a double click and shows it is working", async () => {
    let finish: (value: Response) => void = () => {};
    const fetcher = stub([payment], () => new Promise((resolve) => { finish = resolve; }));
    render(<AdminPaymentsPanel />);
    const approve = await screen.findByRole("button", { name: "Approve" });
    fireEvent.click(approve);
    fireEvent.click(approve);
    expect(await screen.findByRole("button", { name: "Approving…" })).toBeDisabled();
    finish(json({ ...payment, status: "approved" }));
    expect(await screen.findByText("NSP-TEST01 approved.")).toBeInTheDocument();
    expect(writes(fetcher, "/approve")).toHaveLength(1);
  });

  it("keeps the form and what was typed when the change fails", async () => {
    stub([payment], async () => json({ error: { code: "x", message: "The two email addresses do not match.", request_id: "r1" } }, 422));
    render(<AdminPaymentsPanel />);
    fireEvent.click(await screen.findByRole("button", { name: "Correct child email" }));
    const first = screen.getByLabelText("Correct child email") as HTMLInputElement;
    fireEvent.change(first, { target: { value: "new@example.test" } });
    fireEvent.change(screen.getByLabelText("Type it again"), { target: { value: "other@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByLabelText("Correct child email")).toHaveValue("new@example.test");
  });

  it("keeps who approved a payment after it is refunded", async () => {
    stub([{
      ...payment, status: "refunded",
      approved_at: "2026-12-25T06:08:50Z", approved_by_email: "approver@example.test",
      decided_at: "2026-12-25T06:09:02Z", decided_by_email: "refunder@example.test",
    }], async () => json({}));
    render(<AdminPaymentsPanel />);
    expect(await screen.findByText(/by approver@example\.test/)).toBeInTheDocument();
    expect(screen.getByText("Approved", { selector: "dt" })).toBeInTheDocument();
    expect(screen.getByText("Refunded", { selector: "dt" })).toBeInTheDocument();
    expect(screen.getByText(/by refunder@example\.test/)).toBeInTheDocument();
  });
});
