import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CoreLearningShell } from "./core-learning-shell";

afterEach(cleanup);

describe("CoreLearningShell", () => {
  it("provides mobile sign out and a keyboard-accessible content target", () => {
    render(
      <CoreLearningShell active="course" courseHref="/courses/g3-sec1-math" learner={{ displayName: "Student", email: "student@example.test", targetTrack: "Sec 1" }}>
        <h1>Course map</h1>
      </CoreLearningShell>,
    );
    const skip = screen.getByRole("link", { name: "Skip to content" });
    expect(skip).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("main")).toHaveAttribute("tabindex", "-1");
    const mobileHeader = screen.getByRole("banner");
    const signOut = within(mobileHeader).getByRole("button", { name: "Sign out" });
    expect(signOut.closest("form")).toHaveAttribute("action", "/auth/signout");
    expect(signOut.closest("form")).toHaveAttribute("method", "post");
    const links = screen.getAllByRole("link", { name: /course/i });
    expect(links.every((link) => link.getAttribute("href") === "/courses/g3-sec1-math")).toBe(true);
    expect(links.every((link) => link.getAttribute("aria-current") === "page")).toBe(true);
  });

  it("keeps the mobile sign-out action when navigation is hidden during focused work", () => {
    render(<CoreLearningShell active="learn" courseHref="/learn" focus learner={{ displayName: "Student", email: "student@example.test", targetTrack: "Sec 1" }}>Practice</CoreLearningShell>);
    expect(within(screen.getByRole("banner")).getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });
});
