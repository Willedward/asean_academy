import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PaymentOptions } from "@/lib/api/payments";

import { PayInstructions, sayer } from "./pay-form";
import { qrisDrawing } from "./qris-code";

const STATIC =
  "00020101021126690017ID.CO.EXAMPLE.WWW011893600000000000000102150000000000000010303UMI" +
  "51660014ID.CO.QRIS.WWW01189360000000000000010215ID10200000000010303UMI" +
  "520482995303360550202560410005802ID5916NEXTSCHOLAR TEST6007JAKARTA61051011062070703A016304307B";

const options = {
  payments_open: true, payment_method: "qris", bank: null, qris_version: "abc123def456", plans: [], notice_version: "x",
} as unknown as PaymentOptions;

function switchOn(payload = STATIC, version = "abc123def456") {
  vi.stubEnv("NEXT_PUBLIC_QRIS_AMOUNT_IN_CODE", "true");
  vi.stubEnv("NEXT_PUBLIC_QRIS_STATIC_PAYLOAD", payload);
  vi.stubEnv("NEXT_PUBLIC_QRIS_PAYLOAD_VERSION", version);
}

afterEach(() => vi.unstubAllEnvs());

describe("QRIS with the amount inside", () => {
  it("shows the static image when the switch is off", () => {
    render(<PayInstructions amount={299047} options={options} say={sayer("en")} />);
    expect(screen.getByAltText("NextScholar QRIS code")).toBeInTheDocument();
    expect(screen.queryByTestId("qris-with-amount")).toBeNull();
    expect(screen.getByText("Type exactly this amount")).toBeInTheDocument();
  });

  it("draws the code with the amount when the switch is on", () => {
    switchOn();
    render(<PayInstructions amount={299047} options={options} say={sayer("en")} />);
    expect(screen.getByTestId("qris-with-amount")).toBeInTheDocument();
    expect(screen.queryByAltText("NextScholar QRIS code")).toBeNull();
    expect(screen.getByTestId("pay-amount")).toHaveTextContent("299.047");
    expect(screen.getByText(/Check that your app shows the amount above/)).toBeInTheDocument();
  });

  it("falls back to the static image when the stored string's checksum is wrong", () => {
    switchOn(STATIC.replace(/307B$/, "0000"));
    render(<PayInstructions amount={299047} options={options} say={sayer("en")} />);
    expect(screen.getByAltText("NextScholar QRIS code")).toBeInTheDocument();
  });

  it("falls back when staff uploaded a different QRIS image", () => {
    switchOn(STATIC, "oldimage0000");
    render(<PayInstructions amount={299047} options={options} say={sayer("en")} />);
    expect(screen.getByAltText("NextScholar QRIS code")).toBeInTheDocument();
  });

  it("puts the server's exact amount, code digits included, in the string", () => {
    switchOn();
    expect(qrisDrawing("abc123def456", 299047)?.payload).toContain("5406299047");
    expect(qrisDrawing("abc123def456", 0)).toBeNull();
  });
});
