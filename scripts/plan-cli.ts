/**
 * Try the plan engine from a terminal: budget + people + days in, menu + shopping list out.
 *   npm run plan -- --budget 700 --people 1 --days 7
 * Prices: there is no real price book yet, so this uses SAMPLE prices (synthetic, not real).
 * Pass --prices file.json (item_id -> { pack_grams, price_thb }) to use your own.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parseRecipes, type CookStyle, type DietStyle, type KitchenTool, type MealsPerDay, type PlanConstraints, type PriceBook, type Recipe } from "@muepordee/schema";
import {
  ESTIMATE_LABEL_TH,
  explainPlan,
  formatBaht,
  generatePlan,
  KITCHEN_TOOLS,
  shoppingListText,
} from "@muepordee/engine";
import { samplePriceBook } from "../packages/engine/src/test-fixtures.ts";

const { values } = parseArgs({
  options: {
    budget: { type: "string", default: "700" },
    people: { type: "string", default: "1" },
    days: { type: "string", default: "7" },
    meals: { type: "string", default: "2" },
    seed: { type: "string", default: "1" },
    allergy: { type: "string", default: "" },
    dislike: { type: "string", default: "" },
    diet: { type: "string", default: "any" },
    kit: { type: "string", default: "dorm" },
    style: { type: "string", default: "any" },
    ready: { type: "boolean", default: false },
    prices: { type: "string" },
    why: { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
});

if (values.help) {
  console.log(`ใช้: npm run plan -- --budget 700 --people 1 --days 7 [--meals 1|2|3|4|5] [--seed N]
  [--allergy "กะปิ,egg"] [--dislike "หมู,เห็ด"] [--diet any|vegetarian|no_pork]
  [--kit dorm|full|pan,pot,rice_cooker,microwave,kettle] [--style any|easy|one_pot|soup|batch] [--ready] [--prices file.json] [--why]
dorm = ไมโครเวฟ + หม้อหุงข้าว (ค่าเริ่มต้น), full = ทุกอย่าง, หรือเลือกเองคั่นด้วยจุลภาค
easy = ข้าวหม้ออบ ใส่ทุกอย่างหม้อเดียว, batch = ทำทีเดียว กินหลายวัน
--ready = ใส่อาหารแช่แข็งสำเร็จรูปด้วย (รายการตัวอย่าง ไม่ใช่สินค้าจริง)`);
  process.exit(0);
}

const split = (s: string): string[] => s.split(",").map((x) => x.trim()).filter((x) => x !== "");
const load = (file: string): Recipe[] => parseRecipes(JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), "utf8")) as unknown);
const recipes: Recipe[] = [...load("recipes.json"), ...(values.ready ? load("ready-made-sample.json") : [])];
const usingSample = values.prices === undefined;
const prices: PriceBook = usingSample
  ? samplePriceBook(recipes)
  : (JSON.parse(readFileSync(values.prices as string, "utf8")) as PriceBook);

const KITS: Record<string, readonly KitchenTool[]> = { dorm: ["rice_cooker", "microwave"], full: KITCHEN_TOOLS };
const kit = values.kit as string;

const constraints: PlanConstraints = {
  allergies: split(values.allergy as string),
  dislikes: split(values.dislike as string),
  diet: values.diet as DietStyle,
  tools: [...(KITS[kit] ?? (split(kit) as KitchenTool[]))],
  ...(values.ready ? { ready_made: true } : {}),
  ...(values.style === "any" ? {} : { cook_style: values.style as CookStyle }),
};

const budget = Number(values.budget);
const people = Number(values.people);
const result = generatePlan(recipes, prices, {
  budget_thb: budget,
  people,
  days: Number(values.days),
  meals_per_day: Number(values.meals) as MealsPerDay,
  seed: Number(values.seed),
  constraints,
});

if (usingSample) {
  console.log("!! ราคาในผลนี้เป็นราคาตัวอย่าง (SAMPLE) สร้างขึ้นเพื่อทดสอบ ไม่ใช่ราคาจริง !!\n");
}

if (result.status === "invalid_request") {
  console.log(`ข้อมูลไม่ถูกต้อง: ${result.reason}`);
  process.exit(1);
}
if (result.status === "unresolved_allergen") {
  console.log("ทำแผนไม่ได้: ระบบยังไม่รู้จัก/ยังรับรองข้อมูลการแพ้เหล่านี้ไม่ได้ จึงไม่เดา:");
  for (const u of result.unresolved) console.log(`  - ${u.term} (${u.reason === "untracked" ? "ข้อมูลสูตรไม่มีแฟลกนี้" : "ไม่รู้จักคำนี้"})`);
  process.exit(1);
}
if (result.status === "no_recipes") {
  console.log(`ไม่มีสูตรประเภท "${result.meal_type}" เหลือหลังกรองตามเงื่อนไข ลองผ่อนเงื่อนไข`);
  process.exit(1);
}

const byId = new Map(recipes.map((r) => [r.id, r]));
const MEAL_NAMES: Record<number, string[]> = {
  1: ["กลางวัน"],
  2: ["กลางวัน", "เย็น"],
  3: ["เช้า", "กลางวัน", "เย็น"],
  4: ["เช้า", "กลางวัน", "ของว่างบ่าย", "เย็น"],
  5: ["เช้า", "ของว่างสาย", "กลางวัน", "ของว่างบ่าย", "เย็น"],
};
const mealNames = MEAL_NAMES[Number(values.meals)] ?? [];
console.log(`งบ ${formatBaht(budget)} บาท · ${people} คน · ${values.days} วัน · ${values.meals} มื้อ/วัน · seed ${values.seed}`);
console.log(`สูตรที่ใช้ได้หลังกรอง: ${result.filter.kept}/${result.filter.total} (ตัดเพราะแพ้ ${result.filter.excluded.allergy}, รูปแบบการกิน ${result.filter.excluded.diet}, ไม่ชอบ ${result.filter.excluded.dislike}, เครื่องครัว ${result.filter.excluded.appliance})\n`);

const why = values.why
  ? explainPlan(result.meals, byId, prices, people, constraints)
  : [];
let lastDay = -1;
result.meals.forEach((m, i) => {
  if (m.day !== lastDay) {
    console.log(`วันที่ ${m.day + 1}`);
    lastDay = m.day;
  }
  const r = byId.get(m.recipe_id) as Recipe;
  console.log(`  ${mealNames[m.slot] ?? `มื้อ${m.slot + 1}`}: ${r.name_th}  (${r.ready_made ? "อุ่นตามฉลาก" : `${r.time_minutes.total} นาที`})`);
  for (const reason of why[i]?.reasons ?? []) console.log(`      - ${reason.text_th}`);
});

console.log("\nรายการซื้อของ");
console.log(shoppingListText(result.shopping));
if (result.status === "ok") {
  console.log(`\nอยู่ในงบ: เหลือ ~${formatBaht(result.budget_left_thb)} บาท (${ESTIMATE_LABEL_TH})`);
} else {
  console.log(`\nงบไม่พอ: ถูกที่สุดที่หาได้ ~${formatBaht(result.cheapest_found_thb)} บาท ขาดอีก ~${formatBaht(result.shortfall_thb)} บาท (${ESTIMATE_LABEL_TH})`);
  process.exit(2);
}
