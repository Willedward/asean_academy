import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ui: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("not found");
  }),
}));
vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("@/lib/features/living-islands-ui", () => ({
  livingIslandsUiEnabled: mocks.ui,
}));

import GatLayout from "./layout";

beforeEach(() => {
  mocks.ui.mockReturnValue(true);
});
afterEach(() => vi.clearAllMocks());

it("is a 404 unless the new UI is on", () => {
  mocks.ui.mockReturnValue(false);
  expect(() => GatLayout({ children: "x" })).toThrow("not found");
  mocks.ui.mockReturnValue(true);
  expect(GatLayout({ children: "x" })).toBe("x");
});
