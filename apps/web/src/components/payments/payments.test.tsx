import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminPaymentsPanel } from "@/components/admin-payments-panel";
import {
  amountDigits, lastAccessDay, normalizeWhatsapp, paymentCall, rupiah, whatsappLink, whatsappMessage,
} from "@/lib/api/payments";

import { OverseasDetails, PayForm } from "./pay-form";
import { isRenewalDue, PayStatus } from "./pay-status";
import { RenewalReminder } from "./renewal-reminder";

function respond(routes: Record<string, unknown>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input).replace(/^\/api\/v1\//, "");
    const route = routes[path];
    const body = typeof route === "function" ? route(JSON.parse(String(init?.body ?? "null"))) : route;
    return new Response(JSON.stringify(body ?? { error: { message: "missing" } }), {
      status: body === undefined ? 404 : 200,
      headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const plan = { plan_id: "p1", kind: "monthly", tier: "practice_tutor", label: "Monthly", price_idr: 299000, test_date: null };
/** The server's unique amount: the code 47 on top of the price. */
const hold = (body: { plan_id: string }) => ({
  hold_token: `hold-${body.plan_id}-0123456789abcdef`, amount_code: 47, base_amount_idr: 299000, amount_idr: 299047,
  expires_at: "2026-12-22T00:00:00Z",
});
const qris = { payments_open: true, payment_method: "qris", bank: null, qris_version: "abc", plans: [plan], notice_version: "x" };
const bank = {
  bank_name: "BCA", account_number: "1234567890", account_holder: "William Sugiharto",
  note: "Account in the name of William, NextScholar co-founder <b>x</b>",
};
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
    respond({ "payments/options": { ...qris, payments_open: false, qris_version: null, plans: [] } });
    render(<PayForm />);
    expect(await screen.findByText("Payments aren't open yet")).toBeInTheDocument();
  });

  it("shows the QRIS code and the exact amount, with its unique code, for the chosen plan", async () => {
    respond({ "payments/options": qris, "payments/amount": hold });
    render(<PayForm />);
    expect(await screen.findByTestId("pay-amount")).toHaveTextContent("Rp 299.047");
    expect(screen.getByTestId("exact-amount-note")).toHaveTextContent("including the last 3 digits");
    expect(window.sessionStorage.getItem("ns-pay-hold:p1")).toBe("hold-p1-0123456789abcdef");
    expect(screen.getByAltText("NextScholar QRIS code")).toHaveAttribute("src", "/api/v1/payments/qris-image?v=abc");
    expect(screen.getByRole("button", { name: "I've paid" })).toBeInTheDocument();
  });

  it("refuses two different child emails before sending anything", async () => {
    const fetchMock = respond({ "payments/options": qris, "payments/amount": hold });
    const { container } = render(<PayForm />);
    await screen.findByTestId("pay-amount");
    fireEvent.change(screen.getByLabelText(/Your child's email/), { target: { value: "kid@example.com" } });
    fireEvent.change(screen.getByLabelText(/Type your child's email again/), { target: { value: "kld@example.com" } });
    fireEvent.submit(container.querySelector("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent("do not match");
    expect(fetchMock).toHaveBeenCalledTimes(2); // The options and the amount; nothing was sent.
  });

  it("asks about the AI tutor only for plans that include it", async () => {
    respond({ "payments/options": { ...qris, plans: [{ ...plan, tier: "practice" }] }, "payments/amount": hold });
    render(<PayForm />);
    await screen.findByTestId("pay-amount");
    expect(screen.queryByLabelText(/AI tutor/)).toBeNull();
    expect(screen.getByLabelText(/I have read the privacy notice/)).toBeRequired();
  });

  it("refuses a name of only spaces before sending anything", async () => {
    const fetchMock = respond({ "payments/options": qris, "payments/amount": hold });
    const { container } = render(<PayForm />);
    await screen.findByTestId("pay-amount");
    fireEvent.change(screen.getByLabelText(/Your child's email/), { target: { value: "kid@example.com" } });
    fireEvent.change(screen.getByLabelText(/Type your child's email again/), { target: { value: "kid@example.com" } });
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: "    " } });
    fireEvent.submit(container.querySelector("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent("Type your name.");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reuses the hold it kept, so a reload shows the same amount", async () => {
    window.sessionStorage.setItem("ns-pay-hold:p1", "kept-hold-token-0123456789");
    const fetchMock = respond({ "payments/options": qris, "payments/amount": hold });
    render(<PayForm />);
    await screen.findByTestId("pay-amount");
    const asked = fetchMock.mock.calls.find(([url]) => String(url).endsWith("payments/amount"))!;
    expect(JSON.parse(String(asked[1]?.body))).toEqual({ plan_id: "p1", upgrade_token: null, hold_token: "kept-hold-token-0123456789" });
  });
});

describe("Paying by bank transfer", () => {
  it("shows the bank account and the exact amount with Copy buttons, as plain text", async () => {
    respond({ "payments/options": { ...qris, payment_method: "bank_transfer", qris_version: null, bank }, "payments/amount": hold });
    const { container } = render(<PayForm />);
    expect(await screen.findByRole("heading", { name: "2. Pay by bank transfer" })).toBeInTheDocument();
    expect(await screen.findByTestId("bank-details")).toHaveTextContent("BCA");
    expect(screen.getByTestId("bank-account-number")).toHaveTextContent("1234567890");
    expect(screen.getByText("William Sugiharto")).toBeInTheDocument();
    expect(screen.getByText(bank.note)).toBeInTheDocument();
    expect(container.querySelector("[data-testid=bank-details] b")).toBeNull();
    expect(screen.getByTestId("pay-amount")).toHaveTextContent("Rp 299.047");
    expect(screen.getByRole("button", { name: "Copy account number" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy amount" })).toBeInTheDocument();
    expect(screen.getByText(/Please transfer this exact amount, including the last 3 digits, so we can match your payment/)).toBeInTheDocument();
    expect(screen.getByText("We check it and open the plan within 1–2 days.")).toBeInTheDocument();
    expect(screen.queryByAltText("NextScholar QRIS code")).toBeNull();

    const writeText = vi.fn(async () => {});
    Object.assign(navigator, { clipboard: { writeText } });
    fireEvent.click(screen.getByRole("button", { name: "Copy amount" }));
    fireEvent.click(screen.getByRole("button", { name: "Copy account number" }));
    expect(writeText).toHaveBeenCalledWith("299047");
    expect(writeText).toHaveBeenCalledWith("1234567890");
  });

  it("speaks Bahasa Indonesia", async () => {
    respond({ "payments/options": { ...qris, payment_method: "bank_transfer", qris_version: null, bank }, "payments/amount": hold });
    render(<PayForm lang="id" />);
    expect(await screen.findByRole("heading", { name: "2. Bayar dengan transfer bank" })).toBeInTheDocument();
    await screen.findByTestId("pay-amount");
    expect(screen.getByText(/Mohon transfer tepat sejumlah ini, termasuk 3 angka terakhir, agar pembayaran Anda mudah kami cocokkan/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salin nomor rekening" })).toBeInTheDocument();
    expect(screen.getByText("Kami memeriksanya dan membuka paket Anda dalam 1–2 hari.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "EN" }));
    expect(screen.getByRole("heading", { name: "2. Pay by bank transfer" })).toBeInTheDocument();
  });

  it("says so when the amount can't be fetched, and doesn't let the parent submit", async () => {
    respond({ "payments/options": { ...qris, payment_method: "bank_transfer", qris_version: null, bank } });
    render(<PayForm />);
    expect(await screen.findByRole("alert")).toHaveTextContent("missing");
    expect(screen.getByRole("button", { name: "I've paid" })).toBeDisabled();
  });
});

describe("Paying from outside Indonesia", () => {
  it("is hidden unless staff switched it on", async () => {
    respond({ "payments/options": { ...qris, overseas_details: null }, "payments/amount": hold });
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
      "payments/options": { ...qris, overseas_details: "Wise 123" },
      "payments/amount": hold,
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
    expect(sent.amount_hold_token).toBe("hold-p1-0123456789abcdef");
    expect(sent.parent_email).toBe("ibu@example.com");
    expect(sent.screenshot.media_type).toBe("image/jpeg");
  });
});

/** Fills in step 3 and sends it, the way a parent would. */
async function fillAndSend(container: HTMLElement, whatsapp: string) {
  for (const [label, value] of [[/Your child's email/, "kid@example.com"], [/Type your child's email again/, "kid@example.com"],
    [/Your name/, "Ibu"], [/WhatsApp/, whatsapp], [/born in/, "2012-05"]] as const) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByLabelText(/I have read the privacy notice/));
  fireEvent.click(screen.getByLabelText(/AI tutor/));
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  const receipt = Object.assign(new File([bytes], "receipt.jpg", { type: "image/jpeg" }), { arrayBuffer: async () => bytes.buffer });
  fireEvent.change(screen.getByLabelText(/Screenshot or receipt/), { target: { files: [receipt] } });
  fireEvent.submit(container.querySelector("form")!);
}

describe("WhatsApp numbers and form errors", () => {
  it("turns an Indonesian 08... number into +628...", () => {
    expect(normalizeWhatsapp("0812 3456 7890")).toBe("+6281234567890");
    expect(normalizeWhatsapp("0812-3456-7890")).toBe("+6281234567890");
    expect(normalizeWhatsapp("+62 812 3456 7890")).toBe("+6281234567890");
    expect(normalizeWhatsapp("+65 9123 4567")).toBe("+6591234567");
    expect(normalizeWhatsapp("81234567890")).toBeNull();
    expect(normalizeWhatsapp("0812")).toBeNull();
  });

  it("sends a number typed as 0812... as +62812...", async () => {
    const fetchMock = respond({
      "payments/options": qris, "payments/amount": hold, payments: { status_token: "t", reference: "NSP-ABC234" },
    });
    const onSubmitted = vi.fn();
    const { container } = render(<PayForm onSubmitted={onSubmitted} />);
    await screen.findByTestId("pay-amount");
    await fillAndSend(container, "0812 3456 7890");
    await waitFor(() => expect(onSubmitted).toHaveBeenCalled());
    const sent = JSON.parse(String(fetchMock.mock.calls.find(([url]) => String(url) === "/api/v1/payments")?.[1]?.body));
    expect(sent.parent_whatsapp).toBe("+6281234567890");
  });

  it("refuses a number that is not a phone number before sending anything", async () => {
    const fetchMock = respond({ "payments/options": qris, "payments/amount": hold });
    const { container } = render(<PayForm />);
    await screen.findByTestId("pay-amount");
    await fillAndSend(container, "12345");
    expect(await screen.findByRole("alert")).toHaveTextContent("Check your WhatsApp number");
    expect(fetchMock).toHaveBeenCalledTimes(2); // The options and the amount; nothing was sent.
  });

  it("names the refused field from the API's details.fields, not the API contract message", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      error: {
        code: "validation_error", message: "The request did not match the API contract.",
        details: { fields: [{ loc: ["body", "parent_agreement", "birth_month"], msg: "Value error, Students must be at least 12 years old.", type: "value_error" }] },
      },
    }), { status: 422, headers: { "content-type": "application/json" } })));
    const caught: Error = await paymentCall("payments", {}).then(() => new Error("no error"), (error: Error) => error);
    expect(caught.message).toContain("Birth month: Students must be at least 12 years old.");
    expect(caught.message).not.toContain("API contract");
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

  it("shows the reference, plan, amount and child while the payment is checked", async () => {
    respond({ "payments/status": { ...approved, status: "awaiting_approval", decided_at: null } });
    render(<PayStatus initialToken={"t".repeat(43)} />);
    const summary = await screen.findByTestId("payment-summary");
    expect(summary).toHaveTextContent("NSP-ABC234");
    expect(summary).toHaveTextContent("Monthly");
    expect(summary).toHaveTextContent("Rp 299.000");
    expect(summary).toHaveTextContent("kid@example.com");
  });

  it("picks up a status link pasted into the same tab", async () => {
    respond({ "payments/status": { ...approved, status: "awaiting_approval", decided_at: null } });
    render(<PayStatus />);
    expect(screen.getByRole("alert")).toHaveTextContent("incomplete");
    window.location.hash = "#t=fragment-token-value-123456";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(await screen.findByText("We're checking your payment")).toBeInTheDocument();
  });

  it("sends a new screenshot once, even on a double tap", async () => {
    const fetchMock = respond({
      "payments/status": { ...approved, status: "rejected", decided_at: null, rejection_reason: "Amount is wrong.", onboarding_code: null },
      "payments/status/screenshot": { ...approved, status: "awaiting_approval", decided_at: null },
    });
    const { container } = render(<PayStatus initialToken={"t".repeat(43)} />);
    await screen.findByText("Amount is wrong.");
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    const file = Object.assign(new File([bytes], "new.png", { type: "image/png" }), { arrayBuffer: async () => bytes.buffer });
    // jsdom's FormData doesn't see files set on an input; browsers do.
    const get = vi.spyOn(FormData.prototype, "get").mockImplementation(() => file);
    const form = container.querySelector("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(await screen.findByText("We're checking your payment")).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith("payments/status/screenshot"))).toHaveLength(1);
    get.mockRestore();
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
    test_date: null, amount_idr: 299047, amount_code: 47, duplicate_amount: true, payment_method: "overseas_transfer", birth_month: "2012-05", parent_agreed_on: "2026-12-10", has_account: false,
    student_name: null, invitation_status: null, onboarding_code: null, created_at: "2026-12-10T01:00:00Z",
    submitted_at: "2026-12-10T01:00:00Z", decided_at: null, decided_by_email: null, rejection_reason: null,
    admin_note: null, screenshot_count: 1, duplicate_screenshot: true, other_pending_for_email: true,
    access_starts_at: null, access_ends_at: null, access_revoked_at: null,
    parent_email: "ibu@example.com", email_status: "failed", email_kind: "rejected", email_updated_at: "2026-12-10T02:00:00Z",
  };

  const settingsView = {
    plans: [], beta_ends_on: null, qris_set: false, qris_updated_at: null, overseas_enabled: false, overseas_details: null,
    payment_method: "qris", bank_name: null, bank_account_number: null, bank_account_holder: null, bank_note: null,
    payments_open: false,
  };

  it("shows the queue with flags, parent details and the staff-only screenshot, and approves", async () => {
    const fetchMock = respond({
      "admin/payments?status=awaiting_approval": { payments: [payment] },
      "admin/payment-settings": settingsView,
      "admin/payments/id1/approve": { ...payment, status: "approved" },
    });
    render(<AdminPaymentsPanel />);
    expect(await screen.findByText("Same screenshot as another payment")).toBeInTheDocument();
    expect(screen.getByText("Another pending payment for this child")).toBeInTheDocument();
    expect(screen.getByText("Overseas transfer")).toBeInTheDocument();
    expect(screen.getByTestId("payment-amount")).toHaveTextContent("Rp 299.047");
    expect(screen.getByTestId("payment-code")).toHaveTextContent("047");
    expect(screen.getByText(/Same amount as another pending payment/)).toBeInTheDocument();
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
      "admin/payment-settings": settingsView,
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

describe("Admin payment method", () => {
  it("switches to bank transfer with the bank details", async () => {
    const view = {
      plans: [], beta_ends_on: null, qris_set: true, qris_updated_at: null, overseas_enabled: false, overseas_details: null,
      payment_method: "qris", bank_name: null, bank_account_number: null, bank_account_holder: null, bank_note: null,
      payments_open: false,
    };
    const fetchMock = respond({ "admin/payments?status=awaiting_approval": { payments: [] }, "admin/payment-settings": view });
    render(<AdminPaymentsPanel />);
    fireEvent.click(await screen.findByLabelText("Bank transfer"));
    fireEvent.change(screen.getByLabelText("Bank name"), { target: { value: "BCA" } });
    fireEvent.change(screen.getByLabelText("Account number"), { target: { value: "123 456 7890" } });
    fireEvent.change(screen.getByLabelText("Account holder name"), { target: { value: "William Sugiharto" } });
    fireEvent.click(screen.getByRole("button", { name: "Save payment method" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === "PUT")).toBe(true));
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT")!;
    expect(JSON.parse(String(put[1]?.body))).toEqual({
      payment_method: "bank_transfer", bank_name: "BCA", bank_account_number: "123 456 7890",
      bank_account_holder: "William Sugiharto", bank_note: "",
    });
    expect(screen.getByText(/Payments are closed/)).toBeInTheDocument();
  });
});
