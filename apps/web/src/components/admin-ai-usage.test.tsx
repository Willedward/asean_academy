import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AiUsageReport } from "@/lib/api/admin";

import { AdminAiUsage } from "./admin-ai-usage";

const zero = { calls: 0, failed_calls: 0, unrecorded_calls: 0, input_tokens: 0, output_tokens: 0, cost_micros_sgd: 0 };
const report: AiUsageReport = {
  grain: "day", start: "2026-12-05", end: "2026-12-06", timezone: "Asia/Jakarta", feature: null, student_id: null,
  totals: { calls: 3, failed_calls: 1, unrecorded_calls: 0, input_tokens: 1200, output_tokens: 300, cost_micros_sgd: 1800, students: 1 },
  series: [{ period_start: "2026-12-05", ...zero }, { period_start: "2026-12-06", calls: 3, failed_calls: 1, unrecorded_calls: 0, input_tokens: 1200, output_tokens: 300, cost_micros_sgd: 1800 }],
  students: [{ student_id: "11111111-1111-1111-1111-111111111111", display_name: "Ana", role: "student", last_used_at: "2026-12-06T03:00:00Z", calls: 3, failed_calls: 1, unrecorded_calls: 0, input_tokens: 1200, output_tokens: 300, cost_micros_sgd: 1800 }],
  students_truncated: false,
};

describe("AdminAiUsage", () => {
  it("shows totals and people, and reloads when the period changes", async () => {
    const get = vi.fn().mockResolvedValue(report);
    render(<AdminAiUsage api={{ get, csv: vi.fn() }} />);
    expect(await screen.findByTestId("usage-Tokens used")).toHaveTextContent("1,500");
    expect(screen.getByTestId("usage-Estimated cost")).toHaveTextContent("S$0.0018");
    expect(screen.getByRole("link", { name: "Ana" })).toHaveAttribute("href", "/admin/students/11111111-1111-1111-1111-111111111111");
    expect(get).toHaveBeenLastCalledWith(expect.objectContaining({ grain: "day" }));
    fireEvent.change(screen.getByLabelText("Period"), { target: { value: "month" } });
    await waitFor(() => expect(get).toHaveBeenLastCalledWith(expect.objectContaining({ grain: "month" })));
  });

  it("asks only for one student's usage on their page and hides the people table", async () => {
    const get = vi.fn().mockResolvedValue({ ...report, student_id: "abc" });
    render(<AdminAiUsage api={{ get, csv: vi.fn() }} studentId="abc" />);
    await screen.findByTestId("usage-Tokens used");
    expect(get).toHaveBeenCalledWith(expect.objectContaining({ student_id: "abc" }));
    expect(screen.queryByText("By person, heaviest first")).toBeNull();
  });

  it("says so when usage cannot be loaded", async () => {
    render(<AdminAiUsage api={{ get: vi.fn().mockRejectedValue(new Error("x")), csv: vi.fn() }} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load usage");
  });
});
