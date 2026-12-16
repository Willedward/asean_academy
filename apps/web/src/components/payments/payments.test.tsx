import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminPaymentsPanel } from "@/components/admin-payments-panel";
import { amountDigits, lastAccessDay, rupiah, whatsappLink, whatsappMessage } from "@/lib/api/payments";

import { OverseasDetails, PayForm } from "./pay-form";
import { isRenewalDue, PayStatus } from "./pay-status";
import { RenewalReminder } from "./renewal-reminder";

function respond(routes: Record<string, unknown>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    void init;
    const path = String(input).replace(/^\/api\/v1\//, "");
    const body = routes[path];
    return new Response(JSON.stringify(body ?? { error: { message: "missing" } }), {
      status: body === undefined ? 404 : 200,
      headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const plan = { plan_id: "p1", kind: "monthly", label: "Monthly", price_idr: 299000, test_date: null };
const approved = {
  reference: "NSP-ABC234", status: "approved", plan_kind: "monthly", plan_label: "Monthly", test_date: null,
  amount_idr: 299000, child_email: "kid@example.com", parent_name: "Ibu Rahma", created_at: "2026-12-10T01:00:00Z",
  submitted_at: "2026-12-10T01:00:00Z", decided_at: "2026-12-10T05:00:00Z", rejection_reason: null,
  access_starts_at: "2026-12-10T05:00:00Z", access_ends_at: "2027-01-10T05:00:00Z", onboarding_code: "abc123",
};

afterEach(() => {
  vi.unstubAllGlobals();
  window.location.hash = "";
});

describe("money", () => {
  it("shows rupiah with dots and gives plain digits to type", () => {
    expect(rupiah(299000)).toBe("Rp 299.000");
    expect(amountDigits(299000)).toBe("299000");
  });
});

describe("PayForm", () => {
  it("says payments are not open without a QRIS image", async () => {
    respond({ "payments/options": { payments_open: false, qris_version: null, plans: [], notice_version: "x" } });
    render(<PayForm />);
    expect(await screen.findByText("Payments aren't open yet")).toBeInTheDocument();
  });

  it("shows the QRIS code and the exact amount for the chosen plan", async () => {
    respond({ "payments/options": { payments_open: true, qris_version: "abc", plans: [plan], notice_version: "x" } });
    render(<PayForm />);
    expect(await screen.findByTestId("pay-amount")).toHaveTextContent("Rp 299.000");
    expect(screen.getByAltText("NextScholar QRIS code")).toHaveAttribute("src", "/api/v1/payments/qris-image?v=abc");
    expect(screen.getByRole("button", { name: "I've paid" })).toBeInTheDocument();
  });

  it("refuses two different child emails before sending anything", async () => {
    const fetchMock = respond({ "payments/options": { payments_open: true, qris_version: "a", plans: [plan], notice_version: "x" } });
    const { container } = render(<PayForm />);
    await screen.findByTestId("pay-amount");
    fireEvent.change(screen.getByLabelText(/Your child's email/), { target: { value: "kid@example.com" } });
    fireEvent.change(screen.getByLabelText(/Type your child's email again/), { target: { value: "kld@example.com" } });
    fireEvent.submit(container.querySelector("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent("do not match");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("Paying from outside Indonesia", () => {
  it("is hidden unless staff switched it on", async () => {
    respond({ "payments/options": { payments_open: true, qris_version: "a", plans: [plan], notice_version: "x", overseas_details: null } });
    render(<PayForm />);
    await screen.findByTestId("pay-amount");
    expect(screen.queryByText("Paying from outside Indonesia?")).toBeNull();
  });

  it("shows staff text as plain text with line breaks, never as HTML", () => {
    const details = "Wise: NextScholar\nAccount 12345678\n<img src=x onerror=alert(1)><b>bold</b>";
    const { container } = render(<OverseasDetails details={details} method="qris" onMethod={() => {}} price={299000} />);
    const box = screen.getByTestId("overseas-details");
    expect(box.textContent).toBe(details);
    expect(box.className).toContain("whitespace-pre-line");
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
    expect(screen.getByText(/Thai and other bank apps/)).toBeInTheDocument();
    expect(screen.getByText(/Prices are in Indonesian rupiah \(IDR\)/)).toHaveTextContent("Rp 299.000");
  });

  it("sends the overseas method when the parent ticks it, and QRIS otherwise", async () => {
    const fetchMock = respond({
      "payments/options": { payments_open: true, qris_version: "a", plans: [plan], notice_version: "x", overseas_details: "Wise 123" },
      payments: { status_token: "t", reference: "NSP-ABC234" },
    });
    const onSubmitted = vi.fn();
    const { container } = render(<PayForm onSubmitted={onSubmitted} />);
    await screen.findByTestId("pay-amount");
    fireEvent.click(screen.getByLabelText(/I paid with these details/));
    for (const [label, value] of [[/Your child's email/, "kid@example.com"], [/Type your child's email again/, "kid@example.com"],
      [/Your name/, "Ibu"], [/WhatsApp/, "+6281234567890"], [/Your email \(optional/, "ibu@example.com"],
      [/born in/, "2012-05"]] as const) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    fireEvent.click(screen.getByLabelText(/I have read the privacy notice/));
    fireEvent.click(screen.getByLabelText(/AI tutor/));
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    // jsdom's File has no arrayBuffer(); browsers do.
    const receipt = Object.assign(new File([bytes], "receipt.jpg", { type: "image/jpeg" }), { arrayBuffer: async () => bytes.buffer });
    fireEvent.change(screen.getByLabelText(/Screenshot or receipt/), { target: { files: [receipt] } });
    fireEvent.submit(container.querySelector("form")!);
    await waitFor(() => expect(onSubmitted.mock.calls.length || screen.queryByRole("alert")?.textContent).toBe(1));
    expect(onSubmitted).toHaveBeenCalledWith({ status_token: "t", reference: "NSP-ABC234" });
    const sent = JSON.parse(String(fetchMock.mock.calls.find(([url]) => String(url) === "/api/v1/payments")?.[1]?.body));
    expect(sent.payment_method).toBe("overseas_transfer");
    expect(sent.parent_email).toBe("ibu@example.com");
    expect(sent.screenshot.media_type).toBe("image/jpeg");
  });
});

describe("PayStatus", () => {
  it("shows a payment confirmation, not a tax invoice, with the child's sign-up link", async () => {
    respond({ "payments/status": approved });
    render(<PayStatus initialToken={"t".repeat(43)} />);
    expect(await screen.findByRole("heading", { name: "Payment confirmation" })).toBeInTheDocument();
    expect(screen.getByText("NSP-ABC234")).toBeInTheDocument();
    expect(screen.getByText(/not a tax invoice/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy sign-up link" })).toBeInTheDocument();
  });

  it("shows the rejection reason and lets the parent send a new screenshot", async () => {
    respond({ "payments/status": { ...approved, status: "rejected", decided_at: null, rejection_reason: "Amount is wrong.", onboarding_code: null } });
    render(<PayStatus initialToken={"t".repeat(43)} />);
    expect(await screen.findByText("Amount is wrong.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send new screenshot" })).toBeInTheDocument();
  });

  it("reads the token from the link's fragment", async () => {
    window.location.hash = "#t=fragment-token-value-123456";
    const fetchMock = respond({ "payments/status": { ...approved, status: "awaiting_approval", decided_at: null } });
    render(<PayStatus />);
    expect(await screen.findByText("We're checking your payment")).toBeInTheDocument();
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({ token: "fragment-token-value-123456" });
  });

  it("is due for renewal in the last seven days", () => {
    const ends = Date.parse(approved.access_ends_at);
    expect(isRenewalDue(approved as never, ends - 8 * 86_400_000)).toBe(false);
    expect(isRenewalDue(approved as never, ends - 6 * 86_400_000)).toBe(true);
  });
});

describe("RenewalReminder", () => {
  it("shows only when access is about to end", () => {
    const { rerender } = render(<RenewalReminder access={{ allowed: true, source: "paid", ends_at: "2027-01-10T05:00:00Z", renewal_due: false, plan: "practice" }} />);
    expect(screen.queryByTestId("renewal-reminder")).toBeNull();
    rerender(<RenewalReminder access={{ allowed: true, source: "paid", ends_at: "2027-01-10T05:00:00Z", renewal_due: true, plan: "practice" }} />);
    expect(screen.getByTestId("renewal-reminder")).toHaveTextContent("10 Jan 2027");
    rerender(<RenewalReminder access={null} />);
    expect(screen.queryByTestId("renewal-reminder")).toBeNull();
  });
});

describe("AdminPaymentsPanel", () => {
  const payment = {
    payment_id: "id1", reference: "NSP-ABC234", status: "awaiting_approval", child_email: "kid@example.com",
    parent_name: "Ibu Rahma", parent_whatsapp: "+6281234567890", plan_kind: "monthly", plan_label: "Monthly",
    test_date: null, amount_idr: 299000, payment_method: "overseas_transfer", birth_month: "2012-05", parent_agreed_on: "2026-12-10", has_account: false,
    student_name: null, invitation_status: null, onboarding_code: null, created_at: "2026-12-10T01:00:00Z",
    submitted_at: "2026-12-10T01:00:00Z", decided_at: null, decided_by_email: null, rejection_reason: null,
    admin_note: null, screenshot_count: 1, duplicate_screenshot: true, other_pending_for_email: true,
    access_starts_at: null, access_ends_at: null, access_revoked_at: null,
    parent_email: "ibu@example.com", email_status: "failed", email_kind: "rejected", email_updated_at: "2026-12-10T02:00:00Z",
  };

  it("shows the queue with flags, parent details and the staff-only screenshot, and approves", async () => {
    const fetchMock = respond({
      "admin/payments?status=awaiting_approval": { payments: [payment] },
      "admin/payment-settings": { plans: [], beta_ends_on: null, qris_set: false, qris_updated_at: null, overseas_enabled: false, overseas_details: null },
      "admin/payments/id1/approve": { ...payment, status: "approved" },
    });
    render(<AdminPaymentsPanel />);
    expect(await screen.findByText("Same screenshot as another payment")).toBeInTheDocument();
    expect(screen.getByText("Another pending payment for this child")).toBeInTheDocument();
    expect(screen.getByText("Overseas transfer")).toBeInTheDocument();
    expect(screen.getByText("+6281234567890")).toHaveAttribute("href", "https://wa.me/6281234567890");
    expect(screen.getByText(/ibu@example.com · rejected email failed to send/)).toBeInTheDocument();
    const chat = screen.getByRole("link", { name: "Message on WhatsApp" });
    expect(chat.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=Hello%20Ibu%20Rahma%2C/);
    expect(screen.getByAltText("Payment screenshot for NSP-ABC234")).toHaveAttribute("src", "/api/v1/admin/payments/id1/screenshot");
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/approve"))).toBe(true));
  });

  it("asks for a reason before rejecting", async () => {
    respond({
      "admin/payments?status=awaiting_approval": { payments: [payment] },
      "admin/payment-settings": { plans: [], beta_ends_on: null, qris_set: false, qris_updated_at: null, overseas_enabled: false, overseas_details: null },
    });
    render(<AdminPaymentsPanel />);
    fireEvent.click(await screen.findByRole("button", { name: "Reject" }));
    expect(screen.getByLabelText("Reason the parent will see")).toBeRequired();
  });
});

describe("WhatsApp messages", () => {
  const base = {
    reference: "NSP-ABC234", plan_label: "Monthly", parent_name: "Ibu Rahma", child_email: "kid+1@example.com",
    access_ends_at: "2027-01-10T05:00:00Z", rejection_reason: null, onboarding_code: null,
  } as const;

  it("encodes the whole message and keeps only the phone digits", () => {
    const link = whatsappLink("+62 812-3456 7890", "Hi & bye? #1 100%\nNext line");
    expect(link).toBe("https://wa.me/6281234567890?text=Hi%20%26%20bye%3F%20%231%20100%25%0ANext%20line");
    expect(new URL(link).searchParams.get("text")).toBe("Hi & bye? #1 100%\nNext line");
  });

  it("prefills approved, rejected and pending messages", () => {
    const approved = whatsappMessage({ ...base, status: "approved", onboarding_code: "a/b" }, "https://app.example");
    expect(approved).toContain("NSP-ABC234 (Monthly) is approved");
    expect(approved).toContain(`Access lasts until ${lastAccessDay(base.access_ends_at)}`);
    expect(approved).toContain("https://app.example/onboarding?code=a%2Fb");
    expect(approved).toContain("kid+1@example.com");
    const signIn = whatsappMessage({ ...base, status: "approved" }, "https://app.example");
    expect(signIn).toContain("signs in at https://app.example");
    const rejected = whatsappMessage({ ...base, status: "rejected", rejection_reason: "The amount is wrong" }, "https://app.example");
    expect(rejected).toContain("Reason: The amount is wrong.");
    expect(rejected).toContain("status link you saved");
    expect(whatsappMessage({ ...base, status: "awaiting_approval" }, "https://app.example")).toContain("We received your payment NSP-ABC234");
  });
});
