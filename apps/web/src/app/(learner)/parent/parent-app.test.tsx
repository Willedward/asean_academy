import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { words } from "@/living-islands/screens/parent/parent-data";

import { ChildAccessSummary, ParentApp, ReadingAtHomeCard } from "./parent-app";

const none = {
  active: false, source: "none", plan_label: null, ends_at: null, renewal_due: false,
  latest_payment_status: null, latest_payment_reference: null, latest_payment_at: null,
} as const;

describe("ChildAccessSummary", () => {
  it("shows the plan, last day, renewal reminder and latest payment", () => {
    render(<ChildAccessSummary lang="en" w={words("en")} access={{
      ...none, active: true, source: "paid", plan_label: "Monthly", ends_at: "2027-01-15T00:00:00+07:00",
      renewal_due: true, latest_payment_status: "awaiting_approval", latest_payment_reference: "NSP-ABC234",
      latest_payment_at: "2027-01-10T00:00:00Z",
    }} />);
    const access = screen.getByTestId("child-access");
    expect(access).toHaveTextContent("Monthly");
    expect(access).toHaveTextContent("14 Jan 2027");
    expect(access).toHaveTextContent("NSP-ABC234 · Waiting for us to check it");
    expect(screen.getByRole("status")).toHaveTextContent("Access ends soon");
    expect(screen.getByRole("link", { name: "Subscribe or renew" })).toHaveAttribute("href", "/pay");
  });

  it("says when there is no active plan and still offers the payment page", () => {
    render(<ChildAccessSummary lang="id" w={words("id")} access={none} />);
    expect(screen.getByTestId("child-access")).toHaveTextContent("Tidak ada paket aktif");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("link", { name: "Berlangganan atau perpanjang" })).toHaveAttribute("href", "/pay");
  });
});

describe("ReadingAtHomeCard", () => {
  it("points to the reading guide in the parent's language", () => {
    const { unmount } = render(<ReadingAtHomeCard lang="en" w={words("en")} />);
    expect(screen.getByRole("link", { name: "Read the guide" })).toHaveAttribute("href", "/reading-at-home");
    unmount();
    render(<ReadingAtHomeCard lang="id" w={words("id")} />);
    expect(screen.getByRole("link", { name: "Baca panduannya" })).toHaveAttribute("href", "/reading-at-home?lang=id");
  });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("ParentApp", () => {
  it("says a child's account is signed in, offers sign out, and hides the code form", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ children: [], signed_in_email: "kid@example.com", can_link: false })));
    const { container } = render(<ParentApp lang="en" />);
    expect(await screen.findByTestId("wrong-account")).toHaveTextContent("You're signed in as kid@example.com");
    expect(screen.getByRole("button", { name: "Sign out and continue as parent" }).closest("form")).toHaveAttribute("action", "/auth/signout");
    expect(container.querySelector('input[name="next"]')).toHaveValue("/parent");
    expect(screen.queryByLabelText(/Your child's code/)).toBeNull();
  });

  it("always has a Sign out that keeps the language", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ children: [], signed_in_email: "ibu@example.com", can_link: true })));
    const { container } = render(<ParentApp lang="id" />);
    expect(await screen.findByLabelText(/Kode anak Anda/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Keluar" })).toBeInTheDocument();
    expect(container.querySelector('input[name="next"]')).toHaveValue("/parent?lang=id");
    expect(screen.queryByTestId("wrong-account")).toBeNull();
  });
});
