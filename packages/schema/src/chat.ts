import type { ChatResponse, ConstraintsPatch } from "./types.ts";

export class ChatSchemaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChatSchemaError";
  }
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function strArr(v: unknown, path: string): string[] {
  if (!Array.isArray(v)) throw new ChatSchemaError(`${path}: expected an array`);
  return v.map((x, i) => {
    if (typeof x !== "string" || x.length === 0) throw new ChatSchemaError(`${path}[${i}]: expected a non-empty string`);
    return x;
  });
}

/** Allowlist validation of an untrusted patch (never trust the model). */
export function parseConstraintsPatch(v: unknown): ConstraintsPatch {
  if (!isObj(v)) throw new ChatSchemaError("patch: expected an object");
  for (const k of Object.keys(v)) {
    if (!["excludeIngredients", "budgetDelta", "boost"].includes(k)) throw new ChatSchemaError(`patch.${k}: unexpected field`);
  }
  const patch: ConstraintsPatch = {};
  if (v["excludeIngredients"] !== undefined) patch.excludeIngredients = strArr(v["excludeIngredients"], "patch.excludeIngredients");
  if (v["budgetDelta"] !== undefined) {
    if (typeof v["budgetDelta"] !== "number" || !Number.isFinite(v["budgetDelta"])) {
      throw new ChatSchemaError("patch.budgetDelta: expected a finite number");
    }
    patch.budgetDelta = v["budgetDelta"];
  }
  if (v["boost"] !== undefined) patch.boost = strArr(v["boost"], "patch.boost");
  return patch;
}

/** Validate the Worker's chat response before it reaches the engine. */
export function parseChatResponse(v: unknown): ChatResponse {
  if (!isObj(v)) throw new ChatSchemaError("response: expected an object");
  if (typeof v["reply"] !== "string" || v["reply"].length === 0) throw new ChatSchemaError("response.reply: expected a non-empty string");
  const reply = v["reply"];
  if (v["ok"] === true) {
    if (v["patch"] === undefined) throw new ChatSchemaError("response.patch: required when ok");
    return { ok: true, patch: parseConstraintsPatch(v["patch"]), reply };
  }
  if (v["ok"] === false) return { ok: false, reply };
  throw new ChatSchemaError("response.ok: expected true or false");
}
