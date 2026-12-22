import { CHAT_MAX_MESSAGE_CHARS, isEmptyPatch, parseChatPatch, type ChatReply } from "@muepordee/schema";
import { createRateLimiter, type RateLimiter } from "./limiter.ts";
import { interpretMessage } from "@muepordee/engine";
import { aiInterpret } from "./ai.ts";

export interface Env {
  MUEPORDEE_GEMINI_API_KEY?: string;
  MUEPORDEE_GEMINI_MODEL?: string;
  /** Comma-separated list of web origins allowed to call the API. Defaults to local dev only. */
  ALLOWED_ORIGINS?: string;
  /** Chat requests per minute per client. Defaults to 30. */
  CHAT_RATE_LIMIT_PER_MIN?: string;
}

const DEFAULT_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"];
/** Largest request body we read, in characters. A real message is at most 300 characters. */
const MAX_BODY_CHARS = 2_000;
const DEFAULT_RATE_PER_MIN = 30;

export interface Deps {
  limiter: RateLimiter;
  now: () => number;
  /** For tests: replaces the network when the AI is asked. */
  fetchFn?: typeof fetch;
}

const allowedOrigins = (env: Env): string[] =>
  env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean) : DEFAULT_ORIGINS;

function ratePerMinute(env: Env): number {
  const n = Number(env.CHAT_RATE_LIMIT_PER_MIN);
  return Number.isInteger(n) && n > 0 && n <= 10_000 ? n : DEFAULT_RATE_PER_MIN;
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

/**
 * POST /api/chat  { "message": "งดหมู ลดงบ 100" }  ->  ChatReply
 *
 * Privacy: only the message text is accepted. Plans, allergies and other settings are rejected if sent,
 * and nothing about the message is logged or stored.
 */
async function handleChat(request: Request, env: Env, deps: Deps, origin: string | null): Promise<Response> {
  if (request.method !== "POST") return fail(405, "method_not_allowed", origin, { allow: "POST, OPTIONS" });

  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const decision = deps.limiter.check(ip, deps.now());
  if (!decision.allowed) return fail(429, "rate_limited", origin, { "retry-after": String(decision.retryAfterSec) });

  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    return fail(415, "json_required", origin);
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_BODY_CHARS * 4) return fail(413, "too_large", origin);

  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) return fail(413, "too_large", origin);

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return fail(400, "invalid_json", origin);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return fail(400, "invalid_body", origin);
  const fields = Object.keys(body);
  if (fields.some((k) => k !== "message")) return fail(400, "unexpected_field", origin);

  const message = (body as { message?: unknown }).message;
  if (typeof message !== "string") return fail(400, "message_required", origin);
  const trimmed = message.trim();
  if (trimmed === "" || trimmed.length > CHAT_MAX_MESSAGE_CHARS) return fail(400, "message_length", origin);

  const reply = await interpret(trimmed, env, deps);
  return new Response(JSON.stringify(reply), { status: 200, headers: headers(origin) });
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

  if (pathname === "/api/chat") {
    const origin = request.headers.get("origin");
    if (origin !== null && !allowedOrigins(env).includes(origin)) return fail(403, "origin_not_allowed", null);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: headers(origin) });
    return handleChat(request, env, deps, origin);
  }
  return Response.json({ error: "not_found" }, { status: 404 });
}

/** One limiter per Worker instance, rebuilt only if the setting changes. */
let shared: { max: number; limiter: RateLimiter } | null = null;
function limiterFor(env: Env): RateLimiter {
  const max = ratePerMinute(env);
  if (!shared || shared.max !== max) shared = { max, limiter: createRateLimiter({ limit: max, windowMs: 60_000 }) };
  return shared.limiter;
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env, { limiter: limiterFor(env), now: Date.now });
  },
};
