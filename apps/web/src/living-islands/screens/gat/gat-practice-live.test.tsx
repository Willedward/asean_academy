import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiRequestError } from "@/lib/api/errors";
import type { gatLiveRequest, GatPracticeSession } from "@/lib/api/gat-preview";
import { useGatPractice } from "../../api/use-gat-practice";
import { GatPracticeLive } from "./gat-practice-live";

afterEach(cleanup);

const feedback = { choice: "A", correct: false, correct_choice: "B", explanation: "Each row adds one dot." };
const item = (position: number, done = false) => ({
  position, prompt: `Question ${position}?`, marks: 1, picture: { url: `/p/${position}`, alt_text: "Nine shapes." },
  choices: [{ key: "A", text: "One dot", picture_url: "/p/a" }, { key: "B", text: "Two dots", picture_url: "/p/b" }], feedback: done ? feedback : null,
});
const session = (...done: boolean[]): GatPracticeSession => ({
  session_id: "p1", type_key: "gat-type-a", type_name: "Shapes", status: "in_progress", started_at: "2026-12-04T00:00:00Z", completed_at: null, correct_count: 0,
  items: done.map((d, n) => item(n + 1, d)),
});

function Practice({ request, onLeave }: { request: unknown; onLeave: () => void }) {
  return <GatPracticeLive s={useGatPractice("p1", request as typeof gatLiveRequest)} onLeave={onLeave} />;
}

describe("GAT practice", () => {
  it("carries on at the first open question, marks on the server, then moves the keyboard to the next one", async () => {
    const request = vi.fn(async (_path: string, method = "GET") => (method === "PUT" ? { session_id: "p1", position: 2, status: "in_progress", feedback } : session(true, false, false)));
    render(<Practice request={request} onLeave={vi.fn()} />);
    await screen.findByRole("heading", { name: "Question 2 of 3" });
    expect(screen.getByRole("img", { name: "Nine shapes." })).toHaveAttribute("src", "/p/2");
    expect(screen.queryByText("Each row adds one dot.")).toBeNull();
    const check = screen.getByRole("button", { name: "Check" });
    expect(check).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: "A One dot" }));
    check.focus();
    fireEvent.click(check);
    await screen.findByText("Not this time. The right answer is B.");
    expect(request).toHaveBeenLastCalledWith("practice-sessions/p1/answers/2", "PUT", { choice: "A" });
    expect(screen.getByRole("radio", { name: "B Two dots Right answer" })).toBeInTheDocument();
    const next = screen.getByRole("button", { name: "Next question" });
    expect(next).toHaveFocus();
    fireEvent.click(next);
    expect(screen.getByRole("heading", { name: "Question 3 of 3" })).toHaveFocus();
  });

  it("shows what the server marked when the answer was already given, and the score at the end", async () => {
    let loads = 0;
    const request = vi.fn(async (_path: string, method = "GET") => {
      if (method === "PUT") throw new ApiRequestError("Already answered.", 409, "gat_answer_final");
      return session(loads++ > 0);
    });
    const onLeave = vi.fn();
    render(<Practice request={request} onLeave={onLeave} />);
    fireEvent.click(await screen.findByRole("radio", { name: "B Two dots" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Check" })); });
    fireEvent.click(await screen.findByRole("button", { name: "See how I did" }));
    expect(screen.getByRole("heading", { name: "0 of 1 right" })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Back to GAT" }).at(-1)!);
    await waitFor(() => expect(onLeave).toHaveBeenCalled());
  });
});
