import { CHAT_MAX_MESSAGE_CHARS, isEmptyPatch, parseChatPatch, VISION_MAX_IMAGE_CHARS, type ChatReply } from "@muepordee/schema";
import { createRateLimiter, type RateLimiter } from "./limiter.ts";
import { interpretMessage } from "@muepordee/engine";
import { aiInterpret } from "./ai.ts";
import { aiSee, checkJpeg } from "./vision.ts";

export interface Env {
  MUEPORDEE_GEMINI_API_KEY?: string;
  MUEPORDEE_GEMINI_MODEL?: string;
  /** Comma-separated list of web origins allowed to call the API. Defaults to local dev only. */
  ALLOWED_ORIGINS?: string;
  /** Chat requests per minute per client. Defaults to 30. */
  CHAT_RATE_LIMIT_PER_MIN?: string;
  /** Photos per minute per client. Defaults to 6, because each one costs much more than a chat message. */
  VISION_RATE_LIMIT_PER_MIN?: string;
}

const DEFAULT_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"];
/** Largest request body we read, in characters. A real message is at most 300 characters. */
const MAX_BODY_CHARS = 2_000;
const DEFAULT_RATE_PER_MIN = 30;
const DEFAULT_PHOTOS_PER_MIN = 6;

export interface Deps {
  limiter: RateLimiter;
  /** A separate count for photos. Without it, photos share the chat count. */
  visionLimiter?: RateLimiter;
  now: () => number;
  /** For tests: replaces the network when the AI is asked. */
  fetchFn?: typeof fetch;
}

const allowedOrigins = (env: Env): string[] =>
  env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean) : DEFAULT_ORIGINS;

function perMinute(setting: string | undefined, fallback: number): number {
  const n = Number(setting);
  return Number.isInteger(n) && n > 0 && n <= 10_000 ? n : fallback;
}

/** Headers for every answer. The browser may only read answers when the origin is on the list. */
function headers(origin: string | null, extra: Record<string, string> = {}): Headers {
  const h = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    vary: "Origin",
    ...extra,
  });
  if (origin) {
    h.set("access-control-allow-origin", origin);
    h.set("access-control-allow-methods", "POST, OPTIONS");
    h.set("access-control-allow-headers", "content-type");
    h.set("access-control-max-age", "600");
  }
  return h;
}

const fail = (status: number, error: string, origin: string | null, extra: Record<string, string> = {}): Response =>
  new Response(JSON.stringify({ error }), { status, headers: headers(origin, extra) });

/** Reads the one text field a request may have. Anything else in the body is refused, so nobody can send more by mistake. */
async function readField(
  request: Request,
  origin: string | null,
  limiter: RateLimiter,
  now: number,
  field: "message" | "image",
  maxChars: number,
): Promise<{ value: string } | { refused: Response }> {
  const no = (status: number, error: string, extra: Record<string, string> = {}) => ({ refused: fail(status, error, origin, extra) });
  if (request.method !== "POST") return no(405, "method_not_allowed", { allow: "POST, OPTIONS" });

  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const decision = limiter.check(ip, now);
  if (!decision.allowed) return no(429, "rate_limited", { "retry-after": String(decision.retryAfterSec) });

  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return no(415, "json_required");
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > maxChars * 4) return no(413, "too_large");

  const text = await request.text();
  if (text.length > maxChars) return no(413, "too_large");

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return no(400, "invalid_json");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return no(400, "invalid_body");
  if (Object.keys(body).some((k) => k !== field)) return no(400, "unexpected_field");
  const value = (body as Record<string, unknown>)[field];
  return typeof value === "string" ? { value } : no(400, `${field}_required`);
}

/**
 * POST /api/chat  { "message": "งดหมู ลดงบ 100" }  ->  ChatReply
 *
 * Privacy: only the message text is accepted. Plans, allergies and other settings are rejected if sent,
 * and nothing about the message is logged or stored.
 */
async function handleChat(request: Request, env: Env, deps: Deps, origin: string | null): Promise<Response> {
  const read = await readField(request, origin, deps.limiter, deps.now(), "message", MAX_BODY_CHARS);
  if ("refused" in read) return read.refused;
  const message = read.value;
  const trimmed = message.trim();
  if (trimmed === "" || trimmed.length > CHAT_MAX_MESSAGE_CHARS) return fail(400, "message_length", origin);

  const reply = await interpret(trimmed, env, deps);
  return new Response(JSON.stringify(reply), { status: 200, headers: headers(origin) });
}

/**
 * POST /api/vision  { "image": "<base64 JPEG>" }  ->  { "items": [{ "item_id": "egg", "sure": true }] }
 *
 * Privacy: only the photo is accepted, with no location data in it. It goes to the AI model once and is never
 * stored or logged. The answer is a suggestion: the app shows it to the user before anything is planned.
 */
async function handleVision(request: Request, env: Env, deps: Deps, origin: string | null): Promise<Response> {
  const read = await readField(request, origin, deps.visionLimiter ?? deps.limiter, deps.now(), "image", VISION_MAX_IMAGE_CHARS + 100);
  if ("refused" in read) return read.refused;
  const photo = checkJpeg(read.value);
  if (photo !== "ok") return fail(400, photo === "metadata" ? "image_has_metadata" : "image_not_jpeg", origin);
  if (!env.MUEPORDEE_GEMINI_API_KEY || !env.MUEPORDEE_GEMINI_MODEL) return fail(503, "vision_off", origin);
  const items = await aiSee(read.value, {
    apiKey: env.MUEPORDEE_GEMINI_API_KEY,
    model: env.MUEPORDEE_GEMINI_MODEL,
    ...(deps.fetchFn ? { fetchFn: deps.fetchFn } : {}),
  });
  if (!items) return fail(503, "vision_failed", origin);
  return new Response(JSON.stringify({ items }), { status: 200, headers: headers(origin) });
}

/**
 * Chat reading. The rule-based reader goes first: it is instant, free and private. Only when it does not
 * understand the message, and an AI key and model are set, the model gets one try. If the AI is off, slow,
 * or its answer fails the validator, the rule-based answer ("not understood") is returned.
 */
async function interpret(message: string, env: Env, deps: Deps): Promise<ChatReply> {
  const reply = interpretMessage(message);
  const checked = parseChatPatch(reply.patch);
  if (!checked.ok || (reply.understood && isEmptyPatch(checked.patch))) {
    return withAi({ ...reply, understood: false, patch: {} }, message, env, deps);
  }
  if (!reply.understood) return withAi({ ...reply, patch: checked.patch }, message, env, deps);
  return { ...reply, patch: checked.patch };
}

async function withAi(rules: ChatReply, message: string, env: Env, deps: Deps): Promise<ChatReply> {
  if (!env.MUEPORDEE_GEMINI_API_KEY || !env.MUEPORDEE_GEMINI_MODEL) return rules;
  const ai = await aiInterpret(message, {
    apiKey: env.MUEPORDEE_GEMINI_API_KEY,
    model: env.MUEPORDEE_GEMINI_MODEL,
    ...(deps.fetchFn ? { fetchFn: deps.fetchFn } : {}),
  });
  return ai ?? rules;
}

export async function handle(request: Request, env: Env, deps: Deps): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === "/health") return Response.json({ ok: true });

  if (pathname === "/api/chat" || pathname === "/api/vision") {
    const origin = request.headers.get("origin");
    if (origin !== null && !allowedOrigins(env).includes(origin)) return fail(403, "origin_not_allowed", null);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: headers(origin) });
    return (pathname === "/api/chat" ? handleChat : handleVision)(request, env, deps, origin);
  }
  return Response.json({ error: "not_found" }, { status: 404 });
}

/** One limiter per job and Worker instance, rebuilt only if the setting changes. */
const shared = new Map<string, { max: number; limiter: RateLimiter }>();
function limiterFor(job: "chat" | "vision", max: number): RateLimiter {
  let entry = shared.get(job);
  if (!entry || entry.max !== max) shared.set(job, (entry = { max, limiter: createRateLimiter({ limit: max, windowMs: 60_000 }) }));
  return entry.limiter;
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env, {
      limiter: limiterFor("chat", perMinute(env.CHAT_RATE_LIMIT_PER_MIN, DEFAULT_RATE_PER_MIN)),
      visionLimiter: limiterFor("vision", perMinute(env.VISION_RATE_LIMIT_PER_MIN, DEFAULT_PHOTOS_PER_MIN)),
      now: Date.now,
    });
  },
};
