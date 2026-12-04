import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach } from "vitest";

/* Taken before any test installs fake timers. */
const nextTick = globalThis.setImmediate;

afterEach(() => cleanup());

/* React finishes some work on the next tick. Without this wait, a file whose
   last test ends first has its DOM removed underneath React, which fails the
   whole run with "window is not defined" although every test passed. */
afterAll(() => new Promise<void>((resolve) => nextTick(() => resolve())));
