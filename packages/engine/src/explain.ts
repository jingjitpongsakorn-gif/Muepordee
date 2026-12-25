import type { PlanConstraints, PlannedMeal, PriceBook, Recipe } from "@muepordee/schema";
import { toSatang } from "./money.ts";

/**
 * Rule-based "why this meal". No AI: every reason is a fact computed from the plan,
 * so it can be tested and cannot make things up.
 */
export type ReasonCode = "cheap" | "shares_items" | "quick" | "variety" | "fits_limits";

export interface Reason {
  code: ReasonCode;
  /** Numbers behind the sentence, for the UI and for tests. */
  params: Record<string, number | string>;
  text_th: string;
  text_en: string;
}

export interface MealExplanation {
  day: number;
  slot: number;
  recipe_id: string;
  reasons: Reason[];
}

const QUICK_MINUTES = 20;

const items = (r: Recipe) => [...r.ingredients, ...r.serve_with];

/** Estimated cost in satang of one meal for `people`, by grams (not pack-rounded): "ราคาประมาณ". */
export function estimateMealSatang(recipe: Recipe, people: number, prices: PriceBook): number {
  let total = 0;
  for (const i of items(recipe)) {
    const p = prices[i.item_id];
    if (!p) continue;
    total += (i.grams * people * toSatang(p.price_thb)) / p.pack_grams;
  }
  return Math.round(total);
}

export function explainPlan(
  meals: readonly PlannedMeal[],
  recipesById: ReadonlyMap<string, Recipe>,
  prices: PriceBook,
  people: number,
  constraints?: PlanConstraints,
): MealExplanation[] {
  const recipes = meals.map((m) => recipesById.get(m.recipe_id) as Recipe);
  const costs = recipes.map((r) => estimateMealSatang(r, people, prices));
  const sorted = [...costs].sort((a, b) => a - b);
  const median = sorted.length === 0 ? 0 : (sorted[Math.floor((sorted.length - 1) / 2)] as number);

  // how many meals in the plan use each item
  const itemUse = new Map<string, number>();
  for (const r of recipes) for (const id of new Set(items(r).map((i) => i.item_id))) itemUse.set(id, (itemUse.get(id) ?? 0) + 1);

  const limitsTh: string[] = [];
  const limitsEn: string[] = [];
  if (constraints?.allergies?.some((a) => a.trim() !== "")) {
    limitsTh.push("ผ่านตัวกรองอาการแพ้ที่ตั้งไว้ (ยังต้องอ่านฉลากทุกครั้ง)");
    limitsEn.push("passed your allergy filter (still read every label)");
  }
  if (constraints?.diet && constraints.diet !== "any") {
    limitsTh.push(constraints.diet === "vegetarian" ? "เป็นมังสวิรัติ" : "ไม่มีหมู");
    limitsEn.push(constraints.diet === "vegetarian" ? "vegetarian" : "no pork");
  }
  if (constraints?.appliances || constraints?.tools) {
    limitsTh.push("ทำได้ด้วยเครื่องครัวที่มี");
    limitsEn.push("cookable with your kit");
  }

  return meals.map((m, idx) => {
    const r = recipes[idx] as Recipe;
    const reasons: Reason[] = [];

    const cost = costs[idx] as number;
    if (cost <= median) {
      const baht = Math.round(cost / 100);
      reasons.push({
        code: "cheap",
        params: { est_thb: baht, median_thb: Math.round(median / 100) },
        text_th: `ราคาประมาณ ~${baht} บาท ไม่เกินค่ากลางของมื้ออื่นในแผน`,
        text_en: `Estimated ~${baht} THB, at or below the plan's middle meal cost`,
      });
    }

    const shared = items(r).filter((i) => (itemUse.get(i.item_id) ?? 0) > 1).length;
    if (shared > 0) {
      reasons.push({
        code: "shares_items",
        params: { shared },
        text_th: `ใช้วัตถุดิบร่วมกับมื้ออื่น ${shared} อย่าง ซื้อครั้งเดียวใช้หลายมื้อ ของเหลือน้อยลง`,
        text_en: `Shares ${shared} ingredient(s) with other meals, so less is left over`,
      });
    }

    // A frozen meal is heated as its label says, so there is no time to promise.
    if (!r.ready_made && r.time_minutes.total <= QUICK_MINUTES) {
      reasons.push({
        code: "quick",
        params: { minutes: r.time_minutes.total },
        text_th: `ทำเร็ว ใช้เวลารวม ${r.time_minutes.total} นาที`,
        text_en: `Quick: ${r.time_minutes.total} minutes in total`,
      });
    }

    const prev = idx > 0 ? (recipes[idx - 1] as Recipe) : undefined;
    if (prev && prev.protein_source !== r.protein_source) {
      reasons.push({
        code: "variety",
        params: { protein: r.protein_source },
        text_th: "โปรตีนต่างจากมื้อก่อนหน้า กินไม่ซ้ำ",
        text_en: "Different protein from the meal before, for variety",
      });
    }

    if (limitsTh.length > 0) {
      reasons.push({
        code: "fits_limits",
        params: { count: limitsTh.length },
        text_th: limitsTh.join(" · "),
        text_en: limitsEn.join(" · "),
      });
    }

    return { day: m.day, slot: m.slot, recipe_id: m.recipe_id, reasons };
  });
}
