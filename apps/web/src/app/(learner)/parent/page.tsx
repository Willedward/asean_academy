import type { Metadata } from "next";

import { requireVerifiedSession } from "@/lib/auth/session";

import { ParentApp } from "./parent-app";

export const metadata: Metadata = { title: "Parent" };

/* The parent's own page: link to a child with the child's code, then see progress and consent. */
export default async function ParentPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  await requireVerifiedSession("/parent");
  const { lang } = await searchParams;
  return <ParentApp lang={lang === "id" ? "id" : "en"} />;
}
