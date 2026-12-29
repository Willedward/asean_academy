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
  academy_caps: [],
  off_topic: [],
};
const cap = (feature: "tutor" | "essay_feedback", spent: number, limit: number, status: "ok" | "warning" | "capped") => ({
  feature, usage_month: "2026-12-01", spent_micros_sgd: spent, limit_micros_sgd: limit, alert_percent: 80,
  percent_used: Math.floor((spent * 100) / limit), status,
});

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

  it("warns at the alert percent and more strongly at the academy cap", async () => {
    const get = vi.fn().mockResolvedValue({
      ...report,
      academy_caps: [cap("tutor", 492_000_000, 600_000_000, "warning"), cap("essay_feedback", 500_000_000, 500_000_000, "capped")],
    });
    render(<AdminAiUsage api={{ get, csv: vi.fn() }} />);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "AI tutor: S$492.00 of S$600.00 this month (82%). It pauses for all students at S$600.00.",
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Essay feedback: S$500.00 of S$500.00 this month (100%). The cap is reached");
  });

  it("shows no cap warning below the alert percent or on a student's page", async () => {
    const caps = { ...report, academy_caps: [cap("tutor", 100_000_000, 600_000_000, "ok")] };
    const { unmount } = render(<AdminAiUsage api={{ get: vi.fn().mockResolvedValue(caps), csv: vi.fn() }} />);
    await screen.findByTestId("usage-Tokens used");
    expect(screen.queryByTestId("cap-tutor")).toBeNull();
    unmount();
    const warning = { ...report, academy_caps: [cap("tutor", 500_000_000, 600_000_000, "warning")] };
    render(<AdminAiUsage api={{ get: vi.fn().mockResolvedValue(warning), csv: vi.fn() }} studentId="abc" />);
    await screen.findByTestId("usage-Tokens used");
    expect(screen.queryByTestId("cap-tutor")).toBeNull();
  });

  it("says so when usage cannot be loaded", async () => {
    render(<AdminAiUsage api={{ get: vi.fn().mockRejectedValue(new Error("x")), csv: vi.fn() }} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load usage");
  });

  it("shows off-topic tutor counts per student per week, never the messages", async () => {
    const id = "11111111-1111-1111-1111-111111111111";
    const get = vi.fn().mockResolvedValue({ ...report, off_topic: [{ student_id: id, display_name: "Ana", week_start: "2026-11-30", off_topic_messages: 4 }] });
    render(<AdminAiUsage api={{ get, csv: vi.fn() }} />);
    expect(await screen.findByTestId(`off-topic-${id}-2026-11-30`)).toHaveTextContent("4");
    expect(screen.getByText("Off-topic tutor messages, by week")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Ana" })).toHaveLength(2);
  });
});
