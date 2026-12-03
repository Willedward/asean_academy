import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ui: vi.fn(),
  gat: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("not found");
  }),
}));
vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("@/lib/features/living-islands-ui", () => ({
  livingIslandsUiEnabled: mocks.ui,
}));
vi.mock("@/lib/server/gat-preview", () => ({ gatPreviewAvailable: mocks.gat }));

import GatLayout from "./layout";

beforeEach(() => {
  mocks.ui.mockReturnValue(true);
  mocks.gat.mockReturnValue(true);
});
afterEach(() => vi.clearAllMocks());

it("is a 404 for real learners, and opens only with the GAT gate and the new UI on", () => {
  mocks.gat.mockReturnValue(false);
  expect(() => GatLayout({ children: "x" })).toThrow("not found");
  mocks.gat.mockReturnValue(true);
  mocks.ui.mockReturnValue(false);
  expect(() => GatLayout({ children: "x" })).toThrow("not found");
  mocks.ui.mockReturnValue(true);
  expect(GatLayout({ children: "x" })).toBe("x");
});
