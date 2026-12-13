import type { Metadata } from "next";

import { PayForm } from "@/components/payments/pay-form";

export const metadata: Metadata = { title: "Subscribe", robots: { index: false } };

/* Public: parents pay without an account. */
export default function PayPage() {
  return <PayForm />;
}
