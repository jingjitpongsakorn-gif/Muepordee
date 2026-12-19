import { expect, it } from "vitest";
import { SCHEMA_VERSION } from "./index.ts";

it("exposes a positive integer schema version", () => {
  expect(Number.isInteger(SCHEMA_VERSION)).toBe(true);
  expect(SCHEMA_VERSION).toBeGreaterThan(0);
});
