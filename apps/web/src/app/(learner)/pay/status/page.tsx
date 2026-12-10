import type { Metadata } from "next";

import { PayStatus } from "@/components/payments/pay-status";

export const metadata: Metadata = { title: "Your payment", robots: { index: false }, referrer: "no-referrer" };

/* Public: the private token is in the link's fragment, read in the browser. */
export default function PayStatusPage() {
  return <PayStatus />;
}
