import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminPlansEndingPanel } from "./admin-plans-ending-panel";

const family = {
  payment_id: "11111111-1111-4111-8111-111111111111", reference: "NSP-ABC234", child_email: "kid@example.com",
  parent_name: "Ibu Rahma", parent_whatsapp: "+6281234567890", parent_email: "parent@example.com",
  plan_label: "Monthly", plan_kind: "monthly", plan_tier: "practice_tutor", access_ends_at: "2027-02-15T17:00:00Z",
  last_access_day: "15 February 2027", days_left: 3, reminder_status: null, reminder_updated_at: null,
  can_email: false, email_blocked_reason: "Reminder emails are switched off.",
  whatsapp_message: "Halo Ibu Rahma, ini NextScholar. Hello Ibu Rahma",
};

function respond(routes: Record<string, unknown>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input).replace(/^\/api\/v1\/admin\//, "");
    const body = routes[path];
    return new Response(JSON.stringify(body ?? { error: { message: "missing" } }), {
      status: body === undefined ? 404 : 200, headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("AdminPlansEndingPanel", () => {
  it("lists families with a WhatsApp message and no email button while emails are off", async () => {
    respond({ "plans-ending?days=14": { window_days: 14, emails_on: false, families: [family] } });
    render(<AdminPlansEndingPanel />);
    expect(await screen.findByText(/3 days left/)).toBeInTheDocument();
    expect(screen.getByText(/Reminder emails are off, so use WhatsApp/)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "WhatsApp Ibu Rahma" });
    expect(link.getAttribute("href")).toBe(
      `https://wa.me/6281234567890?text=${encodeURIComponent(family.whatsapp_message)}`);
    expect(screen.queryByRole("button", { name: /Email/ })).toBeNull();
  });

  it("emails one family and shows the result", async () => {
    const due = { ...family, can_email: true, email_blocked_reason: null };
    const fetchMock = respond({
      "plans-ending?days=14": { window_days: 14, emails_on: true, families: [due] },
      [`plans-ending/${family.payment_id}/remind`]: { sent: 1, failed: 0, skipped: 0, families: [] },
    });
    render(<AdminPlansEndingPanel />);
    expect(await screen.findByRole("button", { name: "Email all due (1)" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Email reminder" }));
    expect(await screen.findByText("Reminder emails: 1 sent.")).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      `/api/v1/admin/plans-ending/${family.payment_id}/remind`, expect.objectContaining({ method: "POST" })));
  });

  it("says when nothing ends soon", async () => {
    respond({ "plans-ending?days=14": { window_days: 14, emails_on: false, families: [] } });
    render(<AdminPlansEndingPanel />);
    expect(await screen.findByText("No plans end in the next 14 days.")).toBeInTheDocument();
  });
});
