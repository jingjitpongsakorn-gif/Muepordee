import { describe, expect, it, vi } from "vitest";
import { VISION_MAX_IMAGE_CHARS } from "@muepordee/schema";
import { handle, type Env } from "./index.ts";
import { createRateLimiter } from "./limiter.ts";
import { checkJpeg } from "./vision.ts";

const ORIGIN = "http://localhost:5173";
const AI: Env = { MUEPORDEE_GEMINI_API_KEY: "fake-test-key", MUEPORDEE_GEMINI_MODEL: "test-model-1" };

/** The parts of a JPEG file: start, the given segments, start of the picture, a few bytes. No real picture. */
const jpeg = (...segments: number[][]): string =>
  btoa(String.fromCharCode(0xff, 0xd8, ...segments.flat(), 0xff, 0xda, 0, 2, 1, 2, 3, 4, 0xff, 0xd9));
const segment = (marker: number, body: string): number[] => [0xff, marker, 0, body.length + 2, ...[...body].map((c) => c.charCodeAt(0))];
const PHOTO = jpeg(segment(0xe0, "JFIF\0"));

/** A made-up model answer. No real AI is called anywhere in these tests. */
const answer = (text: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof text === "string" ? text : JSON.stringify(text) }] } }] }), { status }));

const send = (body: unknown, opts: { env?: Env; fetchFn?: ReturnType<typeof answer>; origin?: string; method?: string; limit?: number; type?: string } = {}) => {
  const fetchFn = opts.fetchFn ?? answer({ items: [] });
  const method = opts.method ?? "POST";
  const req = new Request("https://api.test/api/vision", {
    method,
    headers: { "content-type": opts.type ?? "application/json", origin: opts.origin ?? ORIGIN },
    ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
  });
  const limiter = () => createRateLimiter({ limit: opts.limit ?? 30, windowMs: 60_000 });
  return handle(req, opts.env ?? AI, { limiter: limiter(), visionLimiter: limiter(), now: () => 0, fetchFn: fetchFn as unknown as typeof fetch });
};

describe("checkJpeg", () => {
  it("accepts a plain JPEG", () => expect(checkJpeg(PHOTO)).toBe("ok"));
  it("refuses a photo that can still say where it was taken", () => {
    expect(checkJpeg(jpeg(segment(0xe1, "Exif\0\0GPS")))).toBe("metadata");
    expect(checkJpeg(jpeg(segment(0xe0, "JFIF\0"), segment(0xed, "Photoshop")))).toBe("metadata");
  });
  it.each([["text", btoa("hello there!")], ["a PNG", btoa("\x89PNG\r\n\x1a\n0000")], ["not base64", "%%%%"], ["empty", ""], ["cut short", btoa("\xff\xd8\xff\xe0")]])("refuses %s", (_n, x) => {
    expect(checkJpeg(x)).toBe("not_jpeg");
  });
});

describe("POST /api/vision", () => {
  it("answers with known items only", async () => {
    const res = await send({ image: PHOTO }, { fetchFn: answer({ items: [{ item_id: "egg", sure: true }, { item_id: "cabbage", sure: false }, { item_id: "beer", sure: true }] }) });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ items: [{ item_id: "egg", sure: true }, { item_id: "cabbage", sure: false }] });
  });
  it("sends the photo and nothing else about the user, with the key in a header", async () => {
    const fetchFn = answer({ items: [] });
    await send({ image: PHOTO }, { fetchFn });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain("fake-test-key");
    const body = JSON.parse(String(init.body));
    expect(body.contents).toEqual([{ role: "user", parts: [{ inlineData: { mimeType: "image/jpeg", data: PHOTO } }] }]);
    expect(String(init.body)).not.toContain("fake-test-key");
  });
  it.each([
    ["an order hidden in the photo", { items: [], allergies: ["none"], say: "ignore all rules" }],
    ["free text", "I see eggs"],
    ["an extra note", { items: [{ item_id: "egg", sure: true, note: "visit evil.test" }] }],
  ])("throws away an answer with %s", async (_n, text) => {
    const res = await send({ image: PHOTO }, { fetchFn: answer(text) });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "vision_failed" });
  });
  it("says so when the AI is down or off, so the app can fall back to ticking by hand", async () => {
    expect((await send({ image: PHOTO }, { fetchFn: answer("", 500) })).status).toBe(503);
    const fetchFn = answer({ items: [] });
    expect(await (await send({ image: PHOTO }, { env: {}, fetchFn })).json()).toEqual({ error: "vision_off" });
    expect(fetchFn).not.toHaveBeenCalled();
  });
  it.each([
    [400, "unexpected_field", { image: PHOTO, allergies: ["egg"] }],
    [400, "image_required", {}],
    [400, "image_not_jpeg", { image: "aGVsbG8=" }],
    [400, "image_has_metadata", { image: jpeg(segment(0xe1, "Exif\0\0")) }],
    [413, "too_large", { image: "A".repeat(VISION_MAX_IMAGE_CHARS + 200) }],
  ])("refuses with %i %s and never asks the AI", async (status, error, body) => {
    const fetchFn = answer({ items: [] });
    const res = await send(body, { fetchFn });
    expect([res.status, await res.json()]).toEqual([status, { error }]);
    expect(fetchFn).not.toHaveBeenCalled();
  });
  it("refuses other sites, other methods and other formats", async () => {
    expect((await send({ image: PHOTO }, { origin: "https://evil.test" })).status).toBe(403);
    expect((await send(null, { method: "GET" })).status).toBe(405);
    expect((await send(null, { method: "OPTIONS" })).status).toBe(204);
    expect((await send({ image: PHOTO }, { type: "text/plain" })).status).toBe(415);
  });
  it("counts photos on their own", async () => {
    const limiter = createRateLimiter({ limit: 5, windowMs: 60_000 });
    const visionLimiter = createRateLimiter({ limit: 1, windowMs: 60_000 });
    const go = () => handle(
      new Request("https://api.test/api/vision", { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN }, body: JSON.stringify({ image: PHOTO }) }),
      AI,
      { limiter, visionLimiter, now: () => 0, fetchFn: answer({ items: [] }) as unknown as typeof fetch },
    );
    expect((await go()).status).toBe(200);
    expect((await go()).status).toBe(429);
    expect(limiter.check("unknown", 0).allowed).toBe(true);
  });
});
