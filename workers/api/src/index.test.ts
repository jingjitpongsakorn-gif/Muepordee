import { describe, expect, it } from "vitest";
import worker, { type Env } from "./index.ts";

const env: Env = {};

describe("api worker skeleton", () => {
  it("answers /health", async () => {
    const res = await worker.fetch(new Request("https://x.test/health"), env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
  it("returns 404 for unknown routes", async () => {
    const res = await worker.fetch(new Request("https://x.test/nope"), env);
    expect(res.status).toBe(404);
  });
});

describe("api worker /api/chat", () => {
  it("answers OPTIONS with CORS allow-origin", async () => {
    const res = await worker.fetch(
      new Request("https://x.test/api/chat", { method: "OPTIONS", headers: { Origin: "https://app.test" } }),
      env,
    );
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
  it("parses a Thai message into a validated patch", async () => {
    const res = await worker.fetch(
      new Request("https://x.test/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "งดหมู" }),
      }),
      env,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; patch?: { excludeIngredients?: string[] } };
    expect(body.ok).toBe(true);
    expect(body.patch?.excludeIngredients).toEqual(["หมู"]);
  });
  it("rejects an empty message", async () => {
    const res = await worker.fetch(
      new Request("https://x.test/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: "" }) }),
      env,
    );
    expect(res.status).toBe(400);
  });
  it("rejects a too-long message", async () => {
    const res = await worker.fetch(
      new Request("https://x.test/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: "x".repeat(501) }) }),
      env,
    );
    expect(res.status).toBe(400);
  });
  it("rejects a disallowed origin", async () => {
    const res = await worker.fetch(
      new Request("https://x.test/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "https://evil.test" },
        body: JSON.stringify({ message: "งดหมู" }),
      }),
      { ALLOWED_ORIGINS: "https://app.test" },
    );
    expect(res.status).toBe(403);
  });
  it("returns 405 for GET", async () => {
    const res = await worker.fetch(new Request("https://x.test/api/chat"), env);
    expect(res.status).toBe(405);
  });
});
