import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OFFLINE_MESSAGE } from "@/lib/api/errors";

import { GatPreview } from "./gat-preview";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const initial = {
  session_id: "session",
  subject: "GAT",
  development_preview: true,
  form_key: "gat-form-baseline",
  form_revision: 1,
  purpose: "baseline",
  title: "Synthetic baseline",
  instructions: "Choose one.",
  status: "in_progress",
  started_at: "2026-11-28T00:00:00Z",
  server_time: "2026-11-28T00:00:00Z",
  deadline_at: "2026-11-28T00:10:00Z",
  expired: false,
  response_revision: 0,
  result: null,
  items: [
    {
      position: 1,
      question_key: "gat-test-baseline-1",
      question_revision: 1,
      family: "gat-family-1",
      prompt: "Synthetic item",
      marks: 1,
      choices: [
        { key: "A", text: "First" },
        { key: "B", text: "Second" },
      ],
      saved_choice: null,
      saved_at: null,
    },
  ],
};
const response = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status });
const result = {
  session_id: "session",
  purpose: "baseline",
  form_key: "gat-form-baseline",
  form_revision: 1,
  submitted_at: "2026-11-28T00:01:00Z",
  timed_out: false,
  development_preview: true,
  score: 1,
  max_score: 1,
  percentage: 100,
  answered: 1,
  unanswered: 0,
  families: [{ family: "gat-family-1", score: 1, max_score: 1 }],
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("retries an ambiguous save with exactly the same key/body and blocks submission until resolved", async () => {
  let gets = 0,
    saves = 0;
  const fetcher = vi.fn(async (_url: string, init: RequestInit) => {
    if (init.method === "PUT") {
      if (++saves === 1) throw new TypeError("Offline");
      return response({ saved: true, response_revision: 1 });
    }
    gets++;
    return response(
      gets === 1
        ? initial
        : {
            ...initial,
            response_revision: 1,
            items: [{ ...initial.items[0], saved_choice: "B" }],
          },
    );
  });
  vi.stubGlobal("fetch", fetcher);
  render(<GatPreview sessionId="session" />);
  fireEvent.click(await screen.findByRole("radio", { name: "B: Second" }));
  // A dropped connection shows the plain offline message, not the browser's own text.
  expect(await screen.findByText(OFFLINE_MESSAGE)).toBeVisible();
  expect(screen.getByRole("button", { name: "Finish test" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Retry same save" }));
  await screen.findByText("Saved answers refreshed from the server.");
  const writes = fetcher.mock.calls.filter((call) => call[1].method === "PUT");
  expect(writes).toHaveLength(2);
  expect(writes[0]![1].body).toBe(writes[1]![1].body);
  expect(
    (writes[0]![1].headers as Record<string, string>)["Idempotency-Key"],
  ).toBe((writes[1]![1].headers as Record<string, string>)["Idempotency-Key"]);
  expect(screen.getByRole("radio", { name: "B: Second" })).toBeChecked();
  expect(screen.getByRole("button", { name: "Finish test" })).toBeEnabled();
});

it("requires explicit reload after another-device conflict and never silently resaves", async () => {
  let reads = 0;
  const fetcher = vi.fn(async (_url: string, init: RequestInit) =>
    init.method === "PUT"
      ? response(
          {
            error: {
              code: "gat_response_conflict",
              message: "Answers changed on another device.",
            },
          },
          409,
        )
      : response(
          ++reads === 1
            ? initial
            : {
                ...initial,
                response_revision: 1,
                items: [{ ...initial.items[0], saved_choice: "A" }],
              },
        ),
  );
  vi.stubGlobal("fetch", fetcher);
  render(<GatPreview sessionId="session" />);
  fireEvent.click(await screen.findByRole("radio", { name: "B: Second" }));
  await screen.findByText("Answers changed on another device.");
  expect(
    screen.queryByRole("button", { name: "Retry same save" }),
  ).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Discard unconfirmed selection and load saved answers",
    }),
  );
  await waitFor(() =>
    expect(screen.getByRole("radio", { name: "A: First" })).toBeChecked(),
  );
  expect(
    fetcher.mock.calls.filter((call) => call[1].method === "PUT"),
  ).toHaveLength(1);
});

it("expired sessions disable edits but allow explicit submission and result recovery", async () => {
  let submissions = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      if (init.method === "POST") {
        if (++submissions === 1) throw new TypeError("Connection lost");
        return response({
          ...result,
          timed_out: true,
          score: 0,
          answered: 0,
          unanswered: 1,
        });
      }
      return response({
        ...initial,
        expired: true,
        server_time: initial.deadline_at,
      });
    }),
  );
  render(<GatPreview sessionId="session" />);
  expect(
    await screen.findByRole("radio", { name: "B: Second" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Finish test" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm submission" }));
  await screen.findByText(OFFLINE_MESSAGE);
  fireEvent.click(screen.getByRole("button", { name: "Retry submission" }));
  expect(
    await screen.findByRole("heading", { name: "Synthetic test result" }),
  ).toBeVisible();
  expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  expect(screen.getByText(/Submitted after the deadline/)).toBeVisible();
});

it("refreshing a submitted session shows its frozen result without resubmission", async () => {
  const fetcher = vi.fn(async () =>
    response({ ...initial, status: "submitted", result }),
  );
  vi.stubGlobal("fetch", fetcher);
  render(<GatPreview sessionId="session" />);
  expect(await screen.findByText("Score: 1 / 1 (100%)")).toBeVisible();
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(
    screen.queryByRole("button", { name: "Finish test" }),
  ).not.toBeInTheDocument();
});

it("handles unavailable fixtures with retry instead of displaying an empty released catalogue", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      response(
        {
          error: {
            code: "gat_fixture_mismatch",
            message: "Synthetic fixture unavailable.",
          },
        },
        503,
      ),
    ),
  );
  render(<GatPreview />);
  expect(
    await screen.findByText("Synthetic fixture unavailable."),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Retry loading" })).toBeVisible();
  expect(screen.queryByText("No sessions yet.")).not.toBeInTheDocument();
});
