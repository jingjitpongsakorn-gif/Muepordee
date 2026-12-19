import { expect, it } from "vitest";
import { SCHEMA_VERSION } from "@muepordee/schema";
import { ENGINE_SCHEMA_VERSION } from "./index.ts";

it("engine targets the shared schema version", () => {
  expect(ENGINE_SCHEMA_VERSION).toBe(SCHEMA_VERSION);
});
