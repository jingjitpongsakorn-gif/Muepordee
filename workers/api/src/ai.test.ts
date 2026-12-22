import { describe, expect, it, vi } from "vitest";
import { aiInterpret } from "./ai.ts";

const KEY = "fake-test-key";
const MODEL = "test-model-1";

const answer = (text: unknown, status = 200): typeof fetch =>
  vi.fn(async () =>
    new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status }),
  ) as unknown as typeof fetch;

const run = (message: string, fetchFn: typeof fetch, model = MODEL) =>
  aiInterpret(message, { apiKey: KEY, model, fetchFn });

describe("aiInterpret", () => {
  it("turns a valid model answer into a reply written by us, not by the model", async () => {
    const r = await run("ขอเบา ๆ ไม่เอาผักชี", answer(JSON.stringify({ add_dislikes: ["ผักชี"] })));
    expect(r).toMatchObject({ understood: true, source: "ai", patch: { add_dislikes: ["ผักชี"] } });
    expect(r?.reply_th).toBe("รับทราบ: ไม่เอา ผักชี");
  });

  it("sends the key in a header, the message as data, and a JSON-only request", async () => {
    const fetchFn = answer("{}");
    await run("hello there", fetchFn);
    const [url, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`);
    expect(url).not.toContain(KEY);
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(KEY);
    const body = JSON.parse(String(init.body));
    expect(body.contents[0].parts[0].text).toBe("hello there");
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.temperature).toBe(0);
    expect(JSON.stringify(body.generationConfig.responseSchema)).not.toMatch(/allerg/i);
  });

  it("rejects a model answer that adds an allergy field (prompt injection)", async () => {
    expect(await run("x", answer(JSON.stringify({ add_dislikes: ["a"], allergies: [] })))).toBeNull();
  });

  it("rejects bad JSON, non-text, empty and out-of-range answers", async () => {
    expect(await run("x", answer("not json"))).toBeNull();
    expect(await run("x", answer(42))).toBeNull();
    expect(await run("x", answer("{}"))).toBeNull();
    expect(await run("x", answer(JSON.stringify({ budget_delta_thb: 99999999 })))).toBeNull();
    expect(await run("x", answer(JSON.stringify({ diet: "keto" })))).toBeNull();
    expect(await run("x", answer("x".repeat(2001)))).toBeNull();
  });

  it("returns null on a server error, a network error, a timeout, or a odd response shape", async () => {
    expect(await run("x", answer("{}", 500))).toBeNull();
    const boom = vi.fn(async () => { throw new TypeError("down"); }) as unknown as typeof fetch;
    expect(await run("x", boom)).toBeNull();
    const odd = vi.fn(async () => new Response(JSON.stringify({ candidates: [] }))) as unknown as typeof fetch;
    expect(await run("x", odd)).toBeNull();
    const hang = vi.fn((_u: unknown, init?: RequestInit) => new Promise((_r, rej) => init?.signal?.addEventListener("abort", () => rej(new Error("abort"))))) as unknown as typeof fetch;
    expect(await aiInterpret("x", { apiKey: KEY, model: MODEL, fetchFn: hang, timeoutMs: 20 })).toBeNull();
  });

  it("never calls the model for allergy talk, too-long text, or a missing or odd key or model", async () => {
    const fetchFn = answer("{}");
    expect(await run("ฉันแพ้กุ้ง", fetchFn)).toBeNull();
    expect(await run("I am allergic to nuts", fetchFn)).toBeNull();
    expect(await run("x".repeat(301), fetchFn)).toBeNull();
    expect(await run("x", fetchFn, "")).toBeNull();
    expect(await run("x", fetchFn, "../evil?key=1")).toBeNull();
    expect(await aiInterpret("x", { apiKey: "", model: MODEL, fetchFn })).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
