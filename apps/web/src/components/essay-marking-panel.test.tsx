import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  EssayMarkComparison,
  EssayMarkingSample,
  EssayMarkingSampleList,
} from "@/lib/api/admin-dashboard";

import { EssayMarkingPanel, type EssayMarkingApi } from "./essay-marking-panel";

afterEach(cleanup);

const SAMPLE_ID = "10000000-0000-4000-8000-000000000001";
const keys = ["task_fulfilment", "language_control", "development_evidence"];
const bands = [1, 2, 3, 4, 5].map((level) => ({
  level,
  label: `Label ${level}`,
  descriptor: `Descriptor ${level}`,
}));

const list: EssayMarkingSampleList = {
  required_markers: 2,
  samples: [
    {
      sample_id: SAMPLE_ID,
      sample_key: "fx-01",
      prompt_key: "english-essay-prompt-phones-at-school-v1",
      prompt_title: "Phones at school",
      word_count: 4,
      marked_by_me: false,
      marker_count: 1,
      marking_complete: false,
      resolved: false,
    },
  ],
};

const sample: EssayMarkingSample = {
  sample_id: SAMPLE_ID,
  sample_key: "fx-01",
  prompt_key: "english-essay-prompt-phones-at-school-v1",
  prompt_revision: 1,
  prompt_title: "Phones at school",
  prompt_text: "Do you agree?",
  prompt_instructions: ["State your view."],
  word_count_guidance: 300,
  rubric_key: "english-essay-rubric-instructional-v1",
  rubric_revision: 2,
  rubric_criteria: keys.map((key) => ({
    criterion_key: key,
    title: `Title ${key}`,
    description: "",
    bands,
  })),
  essay_text: "Dummy essay text here.",
  word_count: 4,
  marker_count: 1,
  required_markers: 2,
  marking_complete: false,
  my_mark: null,
};

const row = (key: string, values: number[]) => ({
  key,
  title: key,
  bands: values,
  spread: Math.max(...values) - Math.min(...values),
  flagged: Math.max(...values) - Math.min(...values) > 1,
  rounded_mean: Math.round(values.reduce((a, b) => a + b) / values.length),
});

const comparison: EssayMarkComparison = {
  sample_id: SAMPLE_ID,
  sample_key: "fx-01",
  intended_level: "weak",
  case_tags: ["off_topic"],
  required_markers: 2,
  marking_complete: true,
  disagreement_threshold: 1,
  markers: [
    { marker_user_id: "a", marker_label: "Alvaro", is_me: false, criterion_bands: {}, overall_band: 2, notes: "", updated_at: "2026-12-09T00:00:00Z" },
    { marker_user_id: "b", marker_label: "Me", is_me: true, criterion_bands: {}, overall_band: 4, notes: "", updated_at: "2026-12-09T00:00:00Z" },
  ],
  criteria: [row("task_fulfilment", [1, 4]), row("language_control", [3, 3]), row("development_evidence", [2, 3])],
  overall: row("overall", [2, 4]),
  flagged_count: 2,
  suggested_bands: { task_fulfilment: 3, language_control: 3, development_evidence: 3 },
  suggested_overall_band: 3,
  resolution: null,
};

function api(overrides: Partial<EssayMarkingApi> = {}): EssayMarkingApi {
  return {
    list: vi.fn().mockResolvedValue(list),
    sample: vi.fn().mockResolvedValue(sample),
    save: vi.fn().mockResolvedValue({ criterion_bands: {}, overall_band: 3, notes: "", updated_at: "x" }),
    comparison: vi.fn().mockResolvedValue(comparison),
    resolve: vi.fn().mockResolvedValue(comparison),
    ...overrides,
  };
}

describe("EssayMarkingPanel", () => {
  it("lists essays without revealing the intended level or case tags", async () => {
    render(<EssayMarkingPanel api={api()} />);
    expect(await screen.findByText("Phones at school")).toBeTruthy();
    expect(screen.getByText("Not marked by you")).toBeTruthy();
    expect(screen.getByText("1/2 markers")).toBeTruthy();
    expect(screen.queryByText(/weak/i)).toBeNull();
    expect(screen.queryByText(/off topic/i)).toBeNull();
  });

  it("requires every band, saves the mark, then shows the comparison", async () => {
    const client = api();
    render(<EssayMarkingPanel api={client} />);
    fireEvent.click(await screen.findByRole("button", { name: "Open fx-01" }));
    expect(await screen.findByText("Dummy essay text here.")).toBeTruthy();
    expect(screen.getAllByText("Descriptor 3").length).toBeGreaterThan(0);
    expect(client.comparison).not.toHaveBeenCalled();
    const save = screen.getByRole("button", { name: "Save my mark" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    const pick = (name: string, level: number) =>
      fireEvent.click(
        document.querySelector(`input[name="${name}"][value="${level}"]`) as HTMLInputElement,
      );
    for (const key of keys) pick(`mark-${key}`, key === "task_fulfilment" ? 2 : 3);
    pick("mark-overall", 3);
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "  Drifts.  " } });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);

    await waitFor(() =>
      expect(client.save).toHaveBeenCalledWith(SAMPLE_ID, {
        criterion_bands: { task_fulfilment: 2, language_control: 3, development_evidence: 3 },
        overall_band: 3,
        notes: "Drifts.",
      }),
    );
    expect(await screen.findByText("Comparison")).toBeTruthy();
    expect(screen.getByText("Intended level: weak")).toBeTruthy();
    expect(screen.getByText("off topic")).toBeTruthy();
    expect(screen.getByText("Differs by 3")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save agreed mark" })).toBeTruthy();
  });
});
