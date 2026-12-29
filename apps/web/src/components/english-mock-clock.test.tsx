import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  getEnglishDiagnosticResult,
  saveEnglishMockComposition,
  type EnglishDiagnosticSessionResponse as Session,
} from "@/lib/api/english";
import { CompositionPaper, useMockClock } from "./english-mock-clock";

vi.mock("@/lib/api/english", () => ({
  getEnglishDiagnosticResult: vi.fn(),
  saveEnglishMockComposition: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});
const at = (s: number) => new Date(1700000000000 + s * 1000).toISOString();
const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const session = {
  session_id: "mock",
  status: "completed",
  server_now: at(0),
  composition: { starts_at: at(600), ends_at: at(2400), version: 0, text: "" },
} as Session;
const open = {
  ...session,
  server_now: at(600),
  composition: {
    ...session.composition!,
    narrative: "A surprise",
    discursive: "A debate",
  },
};

it("uses the original deadline on resume and reloads only once at zero", async () => {
  vi.useFakeTimers();
  const reload = vi.fn();
  const { result } = renderHook(() =>
    useMockClock(
      {
        ...session,
        status: "active",
        server_now: at(5398),
        deadline_at: at(5400),
      },
      false,
      reload,
    ),
  );
  expect(result.current.label).toBe("00:02 left");
  await advance(3000);
  expect(result.current.expired).toBe(true);
  expect(reload).toHaveBeenCalledTimes(1);
});

it("waits through the break, saves typing and locks the draft at timeout", async () => {
  vi.useFakeTimers();
  vi.mocked(getEnglishDiagnosticResult).mockResolvedValue(open);
  vi.mocked(saveEnglishMockComposition).mockResolvedValue({
    ...open,
    composition: {
      ...open.composition,
      topic: "discursive",
      text: "My view",
      version: 1,
    },
  });
  render(<CompositionPaper session={session} />);
  await advance(599000);
  expect(getEnglishDiagnosticResult).not.toHaveBeenCalled();
  await advance(1000);
  expect(screen.getAllByRole("radio")).toHaveLength(2);
  fireEvent.click(screen.getByText("A debate"));
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "My view" },
  });
  await advance(1000);
  expect(saveEnglishMockComposition).toHaveBeenCalledWith("mock", {
    topic: "discursive",
    text: "My view",
    version: 0,
    submit: false,
  });
  await advance(1799000);
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.getByText("Composition submitted.")).toBeTruthy();
});

it("resumes a draft and requires confirmation to submit early", async () => {
  vi.useFakeTimers();
  const draft = {
    ...open,
    composition: {
      ...open.composition,
      topic: "narrative" as const,
      text: "The trip",
      version: 3,
    },
  };
  vi.mocked(saveEnglishMockComposition).mockResolvedValue({
    ...draft,
    composition: { ...draft.composition, submitted_at: at(650) },
  });
  render(<CompositionPaper session={draft} />);
  expect(screen.getByDisplayValue("The trip")).toBeTruthy();
  fireEvent.click(screen.getByText("Submit composition"));
  expect(saveEnglishMockComposition).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Confirm submission"));
  await advance(0);
  expect(saveEnglishMockComposition).toHaveBeenCalledWith("mock", {
    topic: "narrative",
    text: "The trip",
    version: 3,
    submit: true,
  });
  expect(screen.queryByRole("textbox")).toBeNull();
});
