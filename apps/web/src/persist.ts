import { generatePlan, type PlanResult } from "@muepordee/engine";
import type { LockedMeal, PlanRequest, PriceBook, Recipe } from "@muepordee/schema";
import { KIT_PRESETS, type FormValues } from "./request.ts";

/**
 * What is saved on THIS device so the plan survives a reload and works offline.
 * It includes allergy words, so it must never be sent anywhere or logged.
 */
export interface SavedState {
  version: 1;
  form: FormValues;
  request: PlanRequest;
  meals: LockedMeal[];
  locks: string[];
  checked: string[];
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStrList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

/**
 * Answers saved by an older version of the app, in today's shape.
 * "people" was one number (all adults), the kitchen was "dorm" or "full", and there was no cooking style, no frozen food, no store and no food at home.
 */
function upgradeForm(form: unknown): unknown {
  if (!isObj(form)) return form;
  const { people, ...rest } = form;
  const out: Record<string, unknown> = typeof people === "string" && form["adults"] === undefined ? { ...rest, adults: people, children: "0" } : { ...form };
  if (out["kit"] === "dorm" || out["kit"] === "full") out["kit"] = KIT_PRESETS[out["kit"]];
  if (out["style"] === undefined) out["style"] = "any";
  if (out["ready"] === undefined) out["ready"] = "no";
  if (out["store"] === undefined) out["store"] = "";
  if (out["pantry"] === undefined) out["pantry"] = "";
  return out;
}

/** Checks data read back from storage. Anything odd returns null (start fresh). */
export function decodeState(v: unknown): SavedState | null {
  if (!isObj(v) || v["version"] !== 1) return null;
  const { request, meals, locks, checked } = v;
  const form = upgradeForm(v["form"]);
  if (!isObj(form) || !isObj(request) || !Array.isArray(meals) || !isStrList(locks) || !isStrList(checked)) return null;
  for (const k of ["budget", "adults", "children", "days", "meals", "allergies", "dislikes", "kit", "style", "diet", "ready", "store", "pantry"]) {
    if (typeof form[k] !== "string") return null;
  }
  const okMeals = meals.every(
    (m) => isObj(m) && Number.isInteger(m["day"]) && Number.isInteger(m["slot"]) && typeof m["recipe_id"] === "string",
  );
  if (!okMeals) return null;
  return { ...v, form } as unknown as SavedState;
}

/** Rebuilds the plan from saved meals. The engine re-checks every limit, so a bad file cannot sneak in an allergen. */
export function restorePlan(recipes: readonly Recipe[], prices: PriceBook, saved: SavedState): PlanResult {
  const { locked: _unused, exclude_recipe_ids: _unused2, ...base } = saved.request;
  void _unused;
  void _unused2;
  return generatePlan(recipes, prices, { ...base, locked: saved.meals });
}

const DB_NAME = "muepordee";
const STORE = "kv";
const KEY = "state";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, make: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = make(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export const saveState = (s: SavedState): Promise<IDBValidKey> => run("readwrite", (st) => st.put(s, KEY));
export const clearState = (): Promise<undefined> => run("readwrite", (st) => st.delete(KEY));
export async function loadState(): Promise<SavedState | null> {
  try {
    return decodeState(await run("readonly", (st) => st.get(KEY)));
  } catch {
    return null; // storage blocked or broken: start fresh
  }
}
