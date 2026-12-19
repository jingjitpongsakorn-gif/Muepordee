import { describe, expect, it } from "vitest";
import worker from "./index.ts";

describe("api worker skeleton", () => {
  it("answers /health", async () => {
    const res = await worker.fetch(new Request("https://x.test/health"), {});
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
  it("returns 404 for unknown routes", async () => {
    const res = await worker.fetch(new Request("https://x.test/nope"), {});
    expect(res.status).toBe(404);
  });
});
