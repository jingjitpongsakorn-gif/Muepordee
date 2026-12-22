import { parseChatResponse } from "@muepordee/schema";
import { parseChatMessage } from "./chat.ts";
import { createRateLimiter } from "./rate-limit.ts";

export interface Env {
  /** Gemini API key. Never committed; set via wrangler secret / dashboard. */
  MUEPORDEE_GEMINI_API_KEY?: string;
  /** Model name, read from env so it can change without code edits. */
  GEMINI_MODEL?: string;
  /** Comma-separated allowed origins. Empty = allow any (development only). */
  ALLOWED_ORIGINS?: string;
}

/** Requests per minute per IP. Cheap ceiling to stop free-tier abuse. */
const RATE_LIMIT_MAX = 30;
const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_MESSAGE_LENGTH = 500;

const limiter = createRateLimiter(RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...extra } });

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get("Origin") ?? "";
  const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const allow = allowed.length === 0 ? "*" : allowed.includes(origin) ? origin : "";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

async function handleChat(request: Request, env: Env): Promise<Response> {
  const headers = corsHeaders(request, env);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, headers);
  if (headers["Access-Control-Allow-Origin"] === "") return json({ error: "forbidden_origin" }, 403, headers);

  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  if (!limiter.allow(ip)) return json({ error: "rate_limited" }, 429, headers);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_json" }, 400, headers);
  }
  const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  const message = typeof record["message"] === "string" ? record["message"] : "";
  if (message.trim().length === 0) return json({ error: "missing_message" }, 400, headers);
  if (message.length > MAX_MESSAGE_LENGTH) return json({ error: "message_too_long" }, 400, headers);
  const lang = record["lang"] === "en" ? "en" : "th";

  // AI is optional. When MUEPORDEE_GEMINI_API_KEY is present (wired 30 Dec) we
  // call Gemini here and validate its JSON with parseChatResponse. Until then,
  // and whenever AI is down or over quota, the deterministic parser is the
  // always-on fallback. Message content is never logged.
  const result = parseChatMessage(message, lang);
  return json(parseChatResponse(result), 200, headers);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/health") return json({ ok: true });
    if (pathname === "/api/chat") return handleChat(request, env);
    return json({ error: "not_found" }, 404);
  },
};
