import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ErrorPage from "./error";

// next/font only runs inside Next; the test needs the class name only.
vi.mock("./join/fonts-no-preload", () => ({ frauncesNoPreload: { variable: "" } }));

afterEach(cleanup);

it("offers manual retry and a route back without guessing the cause", () => {
  const retry = vi.fn();
  render(
    <ErrorPage
      error={Object.assign(new Error("private detail"), { digest: "ref-1" })}
      retry={retry}
    />,
  );
  expect(
    screen.getByRole("link", { name: "Back to learning" }),
  ).toHaveAttribute("href", "/learn");
  expect(screen.getByText("Diagnostic reference: ref-1")).toBeInTheDocument();
  expect(
    screen.queryByText(/private detail|staging API|automatically/i),
  ).not.toBeInTheDocument();
  expect(retry).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledOnce();
});
