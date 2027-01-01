import type { Metadata } from "next";

import { requireVerifiedSession } from "@/lib/auth/session";
import { mentoringEnabled } from "@/lib/features/mentoring";

import { ParentApp } from "./parent-app";

export const metadata: Metadata = { title: "Parent" };

/* The parent's own page: link to a child with the child's code, then see progress and consent. */
export default async function ParentPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  // Keep the language through sign-in.
  await requireVerifiedSession(lang === "id" ? "/parent?lang=id" : "/parent");
  return <ParentApp lang={lang === "id" ? "id" : "en"} mentoring={mentoringEnabled()} />;
}
