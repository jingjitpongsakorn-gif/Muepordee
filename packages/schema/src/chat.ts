import type { DietStyle } from "./types.ts";

/**
 * What a chat message can change. This is an allowlist: the Worker (and later the AI) can only ask for
 * these changes, and anything else is rejected. Allergies are NOT here on purpose: health data stays on
 * the device and a chat message can never add, remove or loosen an allergy.
 */
export interface ChatPatch {
  /** Foods to add to the dislike list (short words, Thai or English). */
  add_dislikes?: string[];
  diet?: DietStyle;
  prefer_protein?: boolean;
  /** Change the budget by this many THB. Negative lowers it. */
  budget_delta_thb?: number;
}

/** What the Worker answers for one chat message. */
export interface ChatReply {
  /** False when nothing in the message could be turned into a change. The patch is then empty. */
  understood: boolean;
  patch: ChatPatch;
  reply_th: string;
  reply_en: string;
  /** "rules" = deterministic parser (works without AI). "ai" = model output that passed the same validator. */
  source: "rules" | "ai";
}

export const CHAT_MAX_MESSAGE_CHARS = 300;
export const CHAT_MAX_DISLIKES = 5;
export const CHAT_MAX_TERM_CHARS = 30;
export const CHAT_MAX_BUDGET_DELTA_THB = 100_000;

const PATCH_KEYS = ["add_dislikes", "diet", "prefer_protein", "budget_delta_thb"] as const;
const DIETS: readonly DietStyle[] = ["any", "vegetarian", "no_pork"];

export type ChatPatchResult = { ok: true; patch: ChatPatch } | { ok: false; reason: string };

/** True when the patch changes nothing. */
export function isEmptyPatch(p: ChatPatch): boolean {
  return (
    (p.add_dislikes?.length ?? 0) === 0 &&
    p.diet === undefined &&
    p.prefer_protein === undefined &&
    p.budget_delta_thb === undefined
  );
}

/**
 * Check untrusted data (from a client or from an AI model) and return a clean patch.
 * Unknown keys fail the whole patch, so a prompt-injected field such as "allergies" cannot slip through.
 */
export function parseChatPatch(input: unknown): ChatPatchResult {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, reason: "patch must be an object" };
  }
  const raw = input as Record<string, unknown>;
  for (const key of Object.keys(raw)) {
    if (!(PATCH_KEYS as readonly string[]).includes(key)) return { ok: false, reason: `unknown field "${key}"` };
  }
  const patch: ChatPatch = {};

  if (raw.add_dislikes !== undefined) {
    const list = raw.add_dislikes;
    if (!Array.isArray(list) || list.length > CHAT_MAX_DISLIKES) {
      return { ok: false, reason: `add_dislikes must be a list of at most ${CHAT_MAX_DISLIKES} words` };
    }
    const clean: string[] = [];
    for (const w of list) {
      if (typeof w !== "string") return { ok: false, reason: "add_dislikes must contain text only" };
      const term = w.trim();
      if (term === "" || term.length > CHAT_MAX_TERM_CHARS) return { ok: false, reason: "add_dislikes words must be 1 to 30 characters" };
      if (!clean.includes(term)) clean.push(term);
    }
    if (clean.length > 0) patch.add_dislikes = clean;
  }
  if (raw.diet !== undefined) {
    if (typeof raw.diet !== "string" || !(DIETS as readonly string[]).includes(raw.diet)) {
      return { ok: false, reason: "diet must be any, vegetarian or no_pork" };
    }
    patch.diet = raw.diet as DietStyle;
  }
  if (raw.prefer_protein !== undefined) {
    if (typeof raw.prefer_protein !== "boolean") return { ok: false, reason: "prefer_protein must be true or false" };
    patch.prefer_protein = raw.prefer_protein;
  }
  if (raw.budget_delta_thb !== undefined) {
    const d = raw.budget_delta_thb;
    if (typeof d !== "number" || !Number.isFinite(d) || Math.abs(d) > CHAT_MAX_BUDGET_DELTA_THB) {
      return { ok: false, reason: `budget_delta_thb must be a number within ${CHAT_MAX_BUDGET_DELTA_THB} THB` };
    }
    const whole = Math.round(d);
    if (whole !== 0) patch.budget_delta_thb = whole;
  }
  return { ok: true, patch };
}
