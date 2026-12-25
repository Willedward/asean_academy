import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { choiceFrom } from "@/lib/api/payments";

import { PayForm, pickPlan } from "./pay-form";
import { UpgradePlan } from "./upgrade-plan";

function respond(routes: Record<string, unknown>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const route = routes[String(input).replace(/^\/api\/v1\//, "")];
    const body = typeof route === "function" ? route(JSON.parse(String(init?.body ?? "null"))) : route;
    return new Response(JSON.stringify(body ?? { error: { message: "missing" } }), {
      status: body === undefined ? 404 : 200, headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const plans = [
  { plan_id: "pm", kind: "monthly", tier: "practice", label: "Practice, one month", price_idr: 250000, test_date: null },
  { plan_id: "tm", kind: "monthly", tier: "practice_tutor", label: "Tutor, one month", price_idr: 500000, test_date: null },
  { plan_id: "tb", kind: "until_test", tier: "practice_tutor", label: "Tutor, until the test", price_idr: 1700000, test_date: "2027-04-04" },
] as const;
const options = { payments_open: true, payment_method: "qris", bank: null, qris_version: "abc", plans, notice_version: "x", overseas_details: null };
/** The server's unique amount: the code 47 on top of the price, or of the difference for an upgrade. */
const hold = (body: { plan_id: string; upgrade_token: string | null }) => {
  const base = body.upgrade_token ? 250000 : (plans.find((item) => item.plan_id === body.plan_id)?.price_idr ?? 0);
  return { hold_token: `hold-${body.plan_id}-0123456789abcdef`, amount_code: 47, base_amount_idr: base, amount_idr: base + 47, expires_at: "2026-12-22T00:00:00Z" };
};

afterEach(() => vi.unstubAllGlobals());

describe("plan choice from the plans page", () => {
  it("reads only the known plan and length", () => {
    expect(choiceFrom("practice_tutor", "until_test")).toEqual({ tier: "practice_tutor", kind: "until_test" });
    expect(choiceFrom("beta", "monthly")).toBeUndefined();
    expect(choiceFrom("practice", undefined)).toBeUndefined();
  });

  it("picks the matching plan, or nothing", () => {
    expect(pickPlan([...plans], { tier: "practice_tutor", kind: "monthly" })).toBe("tm");
    expect(pickPlan([...plans], { tier: "practice", kind: "until_test" })).toBeNull();
    expect(pickPlan([...plans])).toBeNull();
  });

  it("opens /pay with that plan picked and its amount shown", async () => {
    respond({ "payments/options": options, "payments/amount": hold });
    render(<PayForm choice={{ tier: "practice_tutor", kind: "until_test" }} />);
    expect(await screen.findByTestId("pay-amount")).toHaveTextContent("Rp 1.700.047");
    expect(screen.getByRole("radio", { name: /Tutor, until the test/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("link", { name: "Compare the plans" })).toHaveAttribute("href", "/plans");
  });
});

describe("UpgradePlan", () => {
  const upgrade = {
    current_tier: "practice", current_kind: "monthly", access_ends_at: "2027-01-10T05:00:00Z", pending_reference: null, reason: null,
    offers: [{ plan_id: "tm", label: "Tutor, one month", kind: "monthly", tier: "practice_tutor", price_idr: 500000,
      amount_idr: 250000, months_left: null, access_ends_at: "2027-01-10T05:00:00Z" }],
  };

  it("shows only the difference and sends the upgrade with the status token", async () => {
    const fetchMock = respond({ "payments/upgrade-options": upgrade, "payments/options": options, "payments/amount": hold,
      "payments/upgrade": { status_token: "new-token", reference: "NSP-UPG234" } });
    const onSubmitted = vi.fn();
    const { container } = render(<UpgradePlan onSubmitted={onSubmitted} token="old-token-123456789012" />);
    fireEvent.click(await screen.findByRole("radio", { name: /Practice \+ AI Tutor, this month · pay Rp 250.000/ }));
    expect(await screen.findByTestId("upgrade-amount")).toHaveTextContent("Rp 250.047");
    fireEvent.click(screen.getByRole("checkbox"));
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    // jsdom's File has no arrayBuffer(); browsers do.
    const file = Object.assign(new File([bytes], "paid.png", { type: "image/png" }), { arrayBuffer: async () => bytes.buffer });
    fireEvent.change(screen.getByLabelText(/Screenshot or receipt/), { target: { files: [file] } });
    fireEvent.submit(container.querySelector("form")!);
    await waitFor(() => expect(onSubmitted.mock.calls.length || screen.queryByRole("alert")?.textContent).toBe(1));
    expect(onSubmitted).toHaveBeenCalledWith({ status_token: "new-token", reference: "NSP-UPG234" });
    const sent = fetchMock.mock.calls.find(([url]) => String(url).endsWith("payments/upgrade"))!;
    expect(JSON.parse(String((sent[1] as RequestInit).body))).toMatchObject({
      token: "old-token-123456789012", plan_id: "tm", agreed_tutor: true, payment_method: "qris",
      amount_hold_token: "hold-tm-0123456789abcdef",
    });
    const asked = fetchMock.mock.calls.find(([url]) => String(url).endsWith("payments/amount"))!;
    expect(JSON.parse(String((asked[1] as RequestInit).body))).toMatchObject({ plan_id: "tm", upgrade_token: "old-token-123456789012" });
  });

  it("shows the bank account when parents pay by bank transfer", async () => {
    const bank = { bank_name: "BCA", account_number: "1234567890", account_holder: "William Sugiharto", note: null };
    respond({ "payments/upgrade-options": upgrade, "payments/amount": hold,
      "payments/options": { ...options, payment_method: "bank_transfer", qris_version: null, bank } });
    render(<UpgradePlan token="old-token-123456789012" />);
    fireEvent.click(await screen.findByRole("radio", { name: /Practice \+ AI Tutor, this month/ }));
    expect(await screen.findByTestId("bank-account-number")).toHaveTextContent("1234567890");
    expect(screen.getByTestId("upgrade-amount")).toHaveTextContent("Rp 250.047");
    expect(screen.queryByAltText("NextScholar QRIS code")).toBeNull();
  });

  it("says when an upgrade is already being checked", async () => {
    respond({ "payments/upgrade-options": { ...upgrade, offers: [], pending_reference: "NSP-UPG234" }, "payments/options": options });
    render(<UpgradePlan token="old-token-123456789012" />);
    expect(await screen.findByText(/NSP-UPG234/)).toBeInTheDocument();
  });

  it("shows nothing when there is nothing to upgrade", async () => {
    const fetchMock = respond({ "payments/upgrade-options": { ...upgrade, offers: [], reason: "x" }, "payments/options": options });
    const { container } = render(<UpgradePlan token="old-token-123456789012" />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(container).toBeEmptyDOMElement();
  });
});
