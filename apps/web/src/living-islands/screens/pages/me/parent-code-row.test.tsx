import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ParentCodeRow } from "./settings-tab";

const ENDS = "2026-12-26T09:00:00Z";

function serve(status: unknown, made = { code: "NS-ABCD-EFGH", expires_at: ENDS }) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const body = String(input).endsWith("parent-link-code") ? made : status;
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("ParentCodeRow", () => {
  it("shows the code made earlier on this device again while it is still the live one", async () => {
    window.localStorage.setItem("ns-parent-code", JSON.stringify({ code: "NS-KEPT-CODE", expires_at: ENDS }));
    serve({ code_expires_at: "2026-12-26T16:00:00+07:00", parents: [] });
    render(<ParentCodeRow />);
    expect(await screen.findByText("NS-KEPT-CODE")).toBeInTheDocument();
    expect(screen.getByText(/A new code ends the one you have now/)).toBeInTheDocument();
    expect(screen.getByText(/\/parent$/)).toHaveTextContent(`${window.location.origin}/parent`);
    expect(screen.getByRole("button", { name: "New code" })).toBeInTheDocument();
  });

  it("forgets a kept code that is no longer live, and says which parent is linked", async () => {
    window.localStorage.setItem("ns-parent-code", JSON.stringify({ code: "NS-USED-CODE", expires_at: ENDS }));
    serve({ code_expires_at: null, parents: [{ display_name: "Ibu Rahma", linked_at: "2026-12-25T01:00:00Z" }] });
    render(<ParentCodeRow />);
    expect(await screen.findByText(/Linked to Ibu Rahma/)).toBeInTheDocument();
    expect(screen.queryByText("NS-USED-CODE")).toBeNull();
    expect(window.localStorage.getItem("ns-parent-code")).toBeNull();
    expect(screen.getByRole("button", { name: "Share a code" })).toBeInTheDocument();
  });

  it("makes one code on a double tap", async () => {
    const fetchMock = serve({ code_expires_at: null, parents: [] });
    render(<ParentCodeRow />);
    const button = await screen.findByRole("button", { name: "Share a code" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(await screen.findByText("NS-ABCD-EFGH")).toBeInTheDocument();
    await waitFor(() => expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith("parent-link-code"))).toHaveLength(1));
    expect(JSON.parse(window.localStorage.getItem("ns-parent-code")!).code).toBe("NS-ABCD-EFGH");
  });
});
