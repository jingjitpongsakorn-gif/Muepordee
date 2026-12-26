import { describe, expect, it, vi } from "vitest";
import { generatePlan, resolveAllergies, violatesAllergies } from "@muepordee/engine";
import type { PlanRequest } from "@muepordee/schema";
import { applyChat, readMessage, syncForm, type ChatState } from "./chat.ts";
import { demoPriceBook, RECIPES } from "./demo-data.ts";
import { buildRequest, DEFAULT_FORM, type FormValues } from "./request.ts";

const PRICES = demoPriceBook(RECIPES);
const BY_ID = new Map(RECIPES.map((r) => [r.id, r]));

function start(form: FormValues = DEFAULT_FORM, locks: string[] = []): ChatState {
  const built = buildRequest(form);
  if (!built.ok) throw new Error("form should be valid");
  const plan = generatePlan(RECIPES, PRICES, built.request);
  if (plan.status !== "ok" && plan.status !== "insufficient_budget") throw new Error(`plan: ${plan.status}`);
  return { recipes: RECIPES, prices: PRICES, request: built.request, plan, locks: new Set(locks), form };
}

const okJson = (body: unknown): typeof fetch =>
  vi.fn(async () => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;

describe("readMessage", () => {
  it("reads a clear message on the device and never calls the network", async () => {
    const fetchFn = vi.fn() as unknown as typeof fetch;
    const r = await readMessage("ไม่เอาหมู", { apiUrl: "https://api.example.test", fetchFn });
    expect(r.understood).toBe(true);
    expect(r.patch.diet).toBe("no_pork");
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("works with no server set up", async () => {
    const r = await readMessage("lower the budget by 100");
    expect(r.patch.budget_delta_thb).toBe(-100);
    expect((await readMessage("blah blah")).understood).toBe(false);
  });

  it("never sends a message about allergies, even when a server is set up", async () => {
    const fetchFn = vi.fn() as unknown as typeof fetch;
    const r = await readMessage("ฉันแพ้ถั่ว", { apiUrl: "https://api.example.test", fetchFn });
    expect(r.understood).toBe(false);
    expect(r.reply_th).toContain("หน้าแพ้อาหาร");
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("asks the server only when the rules do not understand, sending only the message", async () => {
    const fetchFn = okJson({ understood: true, patch: { add_dislikes: ["ผักชี"] }, reply_th: "ได้", reply_en: "ok", source: "ai" });
    const r = await readMessage("อยากให้เบา ๆ หน่อย", { apiUrl: "https://api.example.test/", fetchFn });
    expect(r.source).toBe("ai");
    const call = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(call[0]).toBe("https://api.example.test/api/chat");
    expect(JSON.parse(String(call[1].body))).toEqual({ message: "อยากให้เบา ๆ หน่อย" });
    expect(call[1].credentials).toBe("omit");
  });

  it("falls back to the local answer when the server fails, is slow, or sends something invalid", async () => {
    const api = "https://api.example.test";
    const down = vi.fn(async () => { throw new TypeError("offline"); }) as unknown as typeof fetch;
    expect((await readMessage("hmm", { apiUrl: api, fetchFn: down })).source).toBe("rules");
    const err = vi.fn(async () => new Response("{}", { status: 500 })) as unknown as typeof fetch;
    expect((await readMessage("hmm", { apiUrl: api, fetchFn: err })).understood).toBe(false);
    const evil = okJson({ understood: true, patch: { allergies: [] }, reply_th: "x", reply_en: "x", source: "ai" });
    expect((await readMessage("hmm", { apiUrl: api, fetchFn: evil })).understood).toBe(false);
    const hang = vi.fn((_u: unknown, init?: RequestInit) => new Promise((_res, rej) => init?.signal?.addEventListener("abort", () => rej(new Error("aborted"))))) as unknown as typeof fetch;
    expect((await readMessage("hmm", { apiUrl: api, fetchFn: hang, timeoutMs: 20 })).understood).toBe(false);
  });

  it("does not send a message over 300 characters", async () => {
    const fetchFn = vi.fn() as unknown as typeof fetch;
    const r = await readMessage("x".repeat(301), { apiUrl: "https://api.example.test", fetchFn });
    expect(r.understood).toBe(false);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe("applyChat", () => {
  it("lowers the budget, keeps the plan inside it, and updates the form", () => {
    const s = start();
    const out = applyChat(s, { budget_delta_thb: -100 });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.request.budget_thb).toBe(600);
    expect(out.form.budget).toBe("600");
    expect(out.plan.status).toBe("ok");
    if (out.plan.status === "ok") expect(out.plan.total_thb).toBeLessThanOrEqual(600);
  });

  it("removes a disliked food from the new plan", () => {
    const s = start();
    const out = applyChat(s, { add_dislikes: ["หมู"] });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.form.dislikes).toContain("หมู");
    for (const m of out.plan.meals) {
      const r = BY_ID.get(m.recipe_id);
      expect(r?.ingredients.some((i) => /หมู|pork/i.test(i.name_th + i.item_id))).toBe(false);
    }
  });

  it("sets the whole budget", () => {
    const out = applyChat(start(), { budget_set_thb: 700 });
    expect(out.ok && [out.request.budget_thb, out.form.budget]).toEqual([700, "700"]);
  });

  it("says when no dish has the food, and does not save it", () => {
    expect(applyChat(start(), { add_dislikes: ["สเต๊กจระเข้"] })).toEqual({ ok: false, reason: "unknown_food", unknown: ["สเต๊กจระเข้"] });
    const out = applyChat(start(), { add_dislikes: ["สเต๊กจระเข้", "เห็ด"] });
    expect(out.ok && [out.unknown, out.applied, out.form.dislikes]).toEqual([["สเต๊กจระเข้"], { add_dislikes: ["เห็ด"] }, "เห็ด"]);
  });

  it("switches to vegetarian and shows it in the form", () => {
    const out = applyChat(start(), { diet: "vegetarian" });
    expect(out.ok && out.form.diet).toBe("vegetarian");
  });

  it("keeps the meals the user kept, and releases one that no longer fits", () => {
    const s = start();
    const first = s.plan.meals[0];
    if (!first) throw new Error("plan has meals");
    const key = `${first.day}/${first.slot}`;
    const kept = applyChat({ ...s, locks: new Set([key]) }, { budget_delta_thb: 50 });
    expect(kept.ok).toBe(true);
    if (kept.ok) {
      expect(kept.plan.meals.find((m) => m.day === first.day && m.slot === first.slot)?.recipe_id).toBe(first.recipe_id);
      expect(kept.locks.has(key)).toBe(true);
      expect(kept.released).toBe(0);
    }
    const recipe = BY_ID.get(first.recipe_id);
    const word = recipe?.ingredients[0]?.name_th;
    if (!word) throw new Error("recipe has ingredients");
    const released = applyChat({ ...s, locks: new Set([key]) }, { add_dislikes: [word] });
    expect(released.ok).toBe(true);
    if (released.ok) {
      expect(released.released).toBe(1);
      expect(released.locks.has(key)).toBe(false);
    }
  });

  it("never changes allergies, and the new plan still has no allergen", () => {
    const s = start({ ...DEFAULT_FORM, allergies: "ไข่, กุ้ง" });
    const out = applyChat(s, { add_dislikes: ["เห็ด"], diet: "no_pork", budget_delta_thb: 80 });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.request.constraints?.allergies).toEqual(["ไข่", "กุ้ง"]);
    expect(out.form.allergies).toBe("ไข่, กุ้ง");
    const res = resolveAllergies(["ไข่", "กุ้ง"], RECIPES);
    if (!res.ok) throw new Error("allergies should resolve");
    for (const m of out.plan.meals) {
      const r = BY_ID.get(m.recipe_id);
      expect(r).toBeDefined();
      if (r) expect(violatesAllergies(r, res)).toBe(false);
    }
  });

  it("changes nothing for an empty patch", () => {
    expect(applyChat(start(), {})).toEqual({ ok: false, reason: "nothing_to_change" });
  });

  it("does not modify the state it was given", () => {
    const s = start();
    const before = JSON.stringify(s.request);
    applyChat(s, { budget_delta_thb: -100, add_dislikes: ["กุ้ง"] });
    expect(JSON.stringify(s.request)).toBe(before);
  });

  it("says cannot_plan when no recipe is left, so the caller keeps the old plan", () => {
    const words = [...new Set(RECIPES.flatMap((r) => r.ingredients.map((i) => i.name_th)))];
    expect(applyChat(start(), { add_dislikes: words })).toEqual({ ok: false, reason: "cannot_plan" });
  });
});

describe("syncForm", () => {
  it("copies budget, dislikes and diet from the request and keeps allergies", () => {
    const req: PlanRequest = { ...start().request, budget_thb: 450, constraints: { allergies: ["x"], dislikes: ["a", "b"], diet: "no_pork" } };
    const f = syncForm({ ...DEFAULT_FORM, allergies: "ไข่" }, req);
    expect(f).toMatchObject({ budget: "450", dislikes: "a, b", diet: "no_pork", allergies: "ไข่" });
  });
});
