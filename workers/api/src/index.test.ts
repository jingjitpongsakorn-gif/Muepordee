import { describe, expect, it } from "vitest";
import { parseChatPatch, type ChatReply } from "@muepordee/schema";
import worker, { handle, type Env } from "./index.ts";
import { createRateLimiter } from "./limiter.ts";

const ORIGIN = "http://localhost:5173";

const deps = (limit = 30) => ({ limiter: createRateLimiter({ limit, windowMs: 60_000 }), now: () => 0 });

const post = (body: unknown, init: { origin?: string | null; ip?: string; type?: string; raw?: string } = {}): Request => {
  const h: Record<string, string> = { "content-type": init.type ?? "application/json" };
  if (init.origin !== null) h.origin = init.origin ?? ORIGIN;
  if (init.ip) h["cf-connecting-ip"] = init.ip;
  return new Request("https://api.test/api/chat", {
    method: "POST",
    headers: h,
    body: init.raw ?? JSON.stringify(body),
  });
};

const call = (req: Request, env: Env = {}, d = deps()) => handle(req, env, d);

describe("api worker basics", () => {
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

describe("POST /api/chat", () => {
  it("turns a message into a validated patch", async () => {
    const res = await call(post({ message: "งดหมู ลดงบ 100" }));
    expect(res.status).toBe(200);
    const reply = (await res.json()) as ChatReply;
    expect(reply.understood).toBe(true);
    expect(reply.patch).toEqual({ diet: "no_pork", budget_delta_thb: -100 });
    expect(reply.source).toBe("rules");
    expect(parseChatPatch(reply.patch).ok).toBe(true);
  });

  it("answers politely when it does not understand", async () => {
    const reply = (await (await call(post({ message: "สวัสดี" }))).json()) as ChatReply;
    expect(reply.understood).toBe(false);
    expect(reply.patch).toEqual({});
    expect(reply.reply_th).toContain("ยังไม่เข้าใจ");
  });

  it("does not take allergies from chat", async () => {
    const reply = (await (await call(post({ message: "แพ้กุ้ง" }))).json()) as ChatReply;
    expect(reply.understood).toBe(false);
    expect(reply.patch).toEqual({});
  });

  it("does not store: answers are marked no-store", async () => {
    const res = await call(post({ message: "no pork" }));
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("never writes the message to the console", async () => {
    const seen: unknown[] = [];
    const originals = { log: console.log, info: console.info, warn: console.warn, error: console.error, debug: console.debug };
    for (const k of Object.keys(originals) as (keyof typeof originals)[]) console[k] = (...a: unknown[]) => void seen.push(a);
    try {
      await call(post({ message: "งดหมู SECRET-MARKER" }));
      await call(post({ message: "x".repeat(400) }));
      await call(post({ message: "x" }, { raw: "{not json" }));
    } finally {
      Object.assign(console, originals);
    }
    expect(seen).toEqual([]);
  });
});

describe("POST /api/chat: input checks", () => {
  it("rejects bad JSON", async () => {
    const res = await call(post(null, { raw: "{nope" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid_json" });
  });
  it("rejects a body that is not an object", async () => {
    expect((await call(post(["no pork"]))).status).toBe(400);
    expect((await call(post("no pork"))).status).toBe(400);
  });
  it("needs a text message", async () => {
    expect((await call(post({}))).status).toBe(400);
    expect((await call(post({ message: 5 }))).status).toBe(400);
  });
  it("rejects empty and over-long messages", async () => {
    expect((await call(post({ message: "   " }))).status).toBe(400);
    expect((await call(post({ message: "ก".repeat(301) }))).status).toBe(400);
    expect((await call(post({ message: "ก".repeat(300) }))).status).toBe(200);
  });
  it("rejects any extra field, so plans and health data cannot be sent here", async () => {
    for (const extra of [{ constraints: { allergies: ["egg"] } }, { allergies: ["egg"] }, { plan: {} }]) {
      const res = await call(post({ message: "no pork", ...extra }));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "unexpected_field" });
    }
  });
  it("rejects a body that is too large, by header and by size", async () => {
    expect((await call(post({ message: "a" }, { raw: "x".repeat(2001) }))).status).toBe(413);
    const big = new Request("https://api.test/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", "content-length": "99999", origin: ORIGIN },
      body: "{}",
    });
    expect((await call(big)).status).toBe(413);
  });
  it("needs a JSON content type", async () => {
    expect((await call(post({ message: "no pork" }, { type: "text/plain" }))).status).toBe(415);
  });
  it("allows POST and OPTIONS only", async () => {
    const res = await call(new Request("https://api.test/api/chat", { method: "GET", headers: { origin: ORIGIN } }));
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("POST, OPTIONS");
  });
});

describe("POST /api/chat: CORS", () => {
  it("answers an allowed origin and tells the browser it may read the answer", async () => {
    const res = await call(post({ message: "no pork" }));
    expect(res.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect(res.headers.get("vary")).toBe("Origin");
  });

  it("refuses an origin that is not on the list, before reading the body or counting", async () => {
    const d = deps();
    const res = await call(post({ message: "no pork" }, { origin: "https://evil.example" }), {}, d);
    expect(res.status).toBe(403);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
    expect(d.limiter.size()).toBe(0);
  });

  it("uses the origins from settings", async () => {
    const env: Env = { ALLOWED_ORIGINS: "https://muepordee.example, https://preview.muepordee.example" };
    expect((await call(post({ message: "no pork" }, { origin: "https://muepordee.example" }), env)).status).toBe(200);
    expect((await call(post({ message: "no pork" }, { origin: ORIGIN }), env)).status).toBe(403);
  });

  it("answers the preflight request", async () => {
    const res = await call(
      new Request("https://api.test/api/chat", { method: "OPTIONS", headers: { origin: ORIGIN, "access-control-request-method": "POST" } }),
    );
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect(res.headers.get("access-control-allow-methods")).toBe("POST, OPTIONS");
    expect(res.headers.get("access-control-allow-headers")).toBe("content-type");
  });

  it("refuses the preflight from an unknown origin", async () => {
    const res = await call(new Request("https://api.test/api/chat", { method: "OPTIONS", headers: { origin: "https://evil.example" } }));
    expect(res.status).toBe(403);
  });

  it("accepts a request with no Origin (not a browser), still rate limited", async () => {
    expect((await call(post({ message: "no pork" }, { origin: null }))).status).toBe(200);
  });
});

describe("POST /api/chat: rate limit", () => {
  it("stops one client after its limit and says when to retry", async () => {
    const d = deps(3);
    for (let i = 0; i < 3; i++) expect((await call(post({ message: "no pork" }, { ip: "1.1.1.1" }), {}, d)).status).toBe(200);
    const blocked = await call(post({ message: "no pork" }, { ip: "1.1.1.1" }), {}, d);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect(await blocked.json()).toEqual({ error: "rate_limited" });
  });

  it("does not block other clients", async () => {
    const d = deps(1);
    expect((await call(post({ message: "no pork" }, { ip: "1.1.1.1" }), {}, d)).status).toBe(200);
    expect((await call(post({ message: "no pork" }, { ip: "2.2.2.2" }), {}, d)).status).toBe(200);
  });

  it("counts bad requests too, so junk cannot be sent for free", async () => {
    const d = deps(2);
    await call(post(null, { raw: "{bad", ip: "3.3.3.3" }), {}, d);
    await call(post({}, { ip: "3.3.3.3" }), {}, d);
    expect((await call(post({ message: "no pork" }, { ip: "3.3.3.3" }), {}, d)).status).toBe(429);
  });

  it("uses the default of 30 per minute through the real entry point", async () => {
    let last = 0;
    for (let i = 0; i < 31; i++) {
      const res = await worker.fetch(post({ message: "no pork" }, { ip: "9.9.9.9" }), {});
      last = res.status;
    }
    expect(last).toBe(429);
  });

  it("reads the limit from settings", async () => {
    let last = 0;
    for (let i = 0; i < 3; i++) {
      last = (await worker.fetch(post({ message: "no pork" }, { ip: "8.8.8.8" }), { CHAT_RATE_LIMIT_PER_MIN: "2" })).status;
    }
    expect(last).toBe(429);
  });
});

describe("AI help in /api/chat", () => {
  const aiEnv: Env = { MUEPORDEE_GEMINI_API_KEY: "fake-test-key", MUEPORDEE_GEMINI_MODEL: "test-model-1" };
  const model = (text: string): typeof fetch =>
    (async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }))) as typeof fetch;
  const withFetch = (fetchFn: typeof fetch) => ({ ...deps(), fetchFn });

  it("does not ask the AI when the rules already understand", async () => {
    let calls = 0;
    const fetchFn = (async () => { calls++; return new Response("{}"); }) as typeof fetch;
    const res = await call(post({ message: "ไม่เอาหมู" }), aiEnv, withFetch(fetchFn));
    expect(((await res.json()) as ChatReply).source).toBe("rules");
    expect(calls).toBe(0);
  });

  it("asks the AI when the rules do not understand, and marks the answer as ai", async () => {
    const res = await call(post({ message: "make it lighter please" }), aiEnv, withFetch(model(JSON.stringify({ diet: "vegetarian" }))));
    const reply = (await res.json()) as ChatReply;
    expect(reply).toMatchObject({ understood: true, source: "ai", patch: { diet: "vegetarian" } });
  });

  it("falls back to 'not understood' when the AI answer is invalid", async () => {
    const res = await call(post({ message: "make it lighter please" }), aiEnv, withFetch(model(JSON.stringify({ allergies: ["x"] }))));
    expect(await res.json()).toMatchObject({ understood: false, patch: {}, source: "rules" });
  });

  it("does nothing with AI when no key or model is set, and never sends allergy talk", async () => {
    let calls = 0;
    const fetchFn = (async () => { calls++; return new Response("{}"); }) as typeof fetch;
    await call(post({ message: "make it lighter please" }), {}, withFetch(fetchFn));
    await call(post({ message: "make it lighter please" }), { MUEPORDEE_GEMINI_API_KEY: "fake-test-key" }, withFetch(fetchFn));
    await call(post({ message: "I am allergic to shrimp" }), aiEnv, withFetch(fetchFn));
    expect(calls).toBe(0);
  });
});
