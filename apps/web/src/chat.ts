import { applyChatPatch, generatePlan, interpretMessage, mentionsAllergy, unusedDislikes, type PlanResult } from "@muepordee/engine";
import {
  CHAT_MAX_MESSAGE_CHARS,
  isEmptyPatch,
  parseChatReply,
  type ChatPatch,
  type ChatReply,
  type PlanRequest,
  type PriceBook,
  type Recipe,
} from "@muepordee/schema";
import type { FormValues } from "./request.ts";

type Planned = Extract<PlanResult, { status: "ok" | "insufficient_budget" }>;

export interface ChatOptions {
  /** Base URL of the chat Worker. Empty: everything is read on this device and nothing is sent. */
  apiUrl?: string | undefined;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Read one chat message.
 * 1. The built-in rules read it first, on the device. If they understand it, that is the answer.
 * 2. Only if they do not, and a server is set up, the text goes to the server for AI help.
 * 3. A message about allergies never leaves the device. A failed or invalid server answer falls back to step 1.
 */
export async function readMessage(raw: string, opts: ChatOptions = {}): Promise<ChatReply> {
  const message = raw.trim();
  const local = interpretMessage(message.slice(0, CHAT_MAX_MESSAGE_CHARS));
  if (local.understood || !opts.apiUrl || message === "" || message.length > CHAT_MAX_MESSAGE_CHARS) return local;
  if (mentionsAllergy(message)) return local;

  const doFetch = opts.fetchFn ?? globalThis.fetch;
  if (typeof doFetch !== "function") return local;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 8000);
  try {
    const res = await doFetch(`${opts.apiUrl.replace(/\/+$/, "")}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message }),
      signal: ctl.signal,
      credentials: "omit",
    });
    if (!res.ok) return local;
    const parsed = parseChatReply(await res.json());
    return parsed.ok ? parsed.reply : local;
  } catch {
    return local;
  } finally {
    clearTimeout(timer);
  }
}

export interface ChatState {
  recipes: readonly Recipe[];
  prices: PriceBook;
  request: PlanRequest;
  plan: Planned;
  /** Kept meals, as "day/slot". */
  locks: ReadonlySet<string>;
  form: FormValues;
}

export type ChatApplied =
  | { ok: true; plan: Planned; request: PlanRequest; locks: Set<string>; form: FormValues; released: number; unknown: string[]; applied: ChatPatch }
  | { ok: false; reason: "nothing_to_change" | "cannot_plan" }
  | { ok: false; reason: "unknown_food"; unknown: string[] };

const lockKey = (day: number, slot: number): string => `${day}/${slot}`;

/** Keeps the form on screen in step with the request, so the two never disagree. Allergy text is never touched. */
export function syncForm(form: FormValues, request: PlanRequest): FormValues {
  const c = request.constraints ?? {};
  return {
    ...form,
    budget: String(request.budget_thb),
    dislikes: (c.dislikes ?? []).join(", "),
    diet: c.diet === "vegetarian" || c.diet === "no_pork" ? c.diet : "any",
  };
}

/**
 * Apply a chat change to the current plan. Kept meals stay unless they break the new limits.
 * If the new plan cannot be made, nothing changes.
 */
export function applyChat(state: ChatState, patch: ChatPatch): ChatApplied {
  if (isEmptyPatch(patch)) return { ok: false, reason: "nothing_to_change" };
  // Food that no recipe has is not saved as a wish: it would change nothing, and the user should hear that.
  const unknown = unusedDislikes(patch.add_dislikes ?? [], state.recipes);
  if (unknown.length > 0) {
    const { add_dislikes = [], ...others } = patch;
    const known = add_dislikes.filter((x) => !unknown.includes(x));
    patch = { ...others, ...(known.length > 0 ? { add_dislikes: known } : {}) };
    if (isEmptyPatch(patch)) return { ok: false, reason: "unknown_food", unknown };
  }
  const { locked: _l, exclude_recipe_ids: _e, ...base } = state.request;
  void _l;
  void _e;
  const kept = state.plan.meals
    .filter((m) => state.locks.has(lockKey(m.day, m.slot)))
    .map((m) => ({ day: m.day, slot: m.slot, recipe_id: m.recipe_id }));
  const patched = applyChatPatch({ ...base, locked: kept }, patch, state.recipes);
  const { locked, ...nextBase } = patched.request;
  const plan = generatePlan(state.recipes, state.prices, { ...nextBase, ...(locked && locked.length > 0 ? { locked } : {}) });
  if (plan.status !== "ok" && plan.status !== "insufficient_budget") return { ok: false, reason: "cannot_plan" };
  return {
    ok: true,
    plan,
    request: nextBase,
    locks: new Set((locked ?? []).map((l) => lockKey(l.day, l.slot))),
    form: syncForm(state.form, nextBase),
    released: patched.released.length,
    unknown,
    applied: patch,
  };
}
