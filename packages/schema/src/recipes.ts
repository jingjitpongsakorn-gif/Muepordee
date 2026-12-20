import type { Appliance, Allergen, MealType, Recipe, RecipeIngredient } from "./types.ts";

export class RecipeDataError extends Error {
  readonly path: string;
  constructor(path: string, message: string) {
    super(`${path}: ${message}`);
    this.path = path;
    this.name = "RecipeDataError";
  }
}

const MEAL_TYPES: readonly MealType[] = ["breakfast", "main", "snack"];
const APPLIANCES: readonly Appliance[] = ["stove", "rice_cooker", "microwave", "kettle", "no_cook", "oven", "air_fryer"];
const ALLERGENS: readonly Allergen[] = ["egg", "gluten", "soy", "fish", "shellfish"];

type Obj = Record<string, unknown>;

function obj(v: unknown, path: string): Obj {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new RecipeDataError(path, "expected an object");
  return v as Obj;
}
function str(v: unknown, path: string): string {
  if (typeof v !== "string" || v.length === 0) throw new RecipeDataError(path, "expected a non-empty string");
  return v;
}
function num(v: unknown, path: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new RecipeDataError(path, "expected a finite number");
  return v;
}
function arr(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) throw new RecipeDataError(path, "expected an array");
  return v;
}
function oneOf<T extends string>(v: unknown, allowed: readonly T[], path: string): T {
  const s = str(v, path);
  if (!(allowed as readonly string[]).includes(s)) throw new RecipeDataError(path, `unexpected value "${s}"`);
  return s as T;
}

function ingredient(v: unknown, path: string): RecipeIngredient {
  const o = obj(v, path);
  const grams = num(o["grams"], `${path}.grams`);
  if (grams <= 0) throw new RecipeDataError(`${path}.grams`, "must be greater than 0");
  return { item_id: str(o["item_id"], `${path}.item_id`), name_th: str(o["name_th"], `${path}.name_th`), grams };
}

export function parseRecipe(v: unknown, path = "recipe"): Recipe {
  const o = obj(v, path);
  if (o["servings"] !== 1) throw new RecipeDataError(`${path}.servings`, "must be 1 (per person)");
  const ingredients = arr(o["ingredients"], `${path}.ingredients`).map((x, i) => ingredient(x, `${path}.ingredients[${i}]`));
  if (ingredients.length === 0) throw new RecipeDataError(`${path}.ingredients`, "must not be empty");
  const time = obj(o["time_minutes"], `${path}.time_minutes`);
  return {
    id: str(o["id"], `${path}.id`),
    name_th: str(o["name_th"], `${path}.name_th`),
    name_en: str(o["name_en"], `${path}.name_en`),
    meal_type: oneOf(o["meal_type"], MEAL_TYPES, `${path}.meal_type`),
    protein_source: str(o["protein_source"], `${path}.protein_source`),
    servings: 1,
    ingredients,
    serve_with: arr(o["serve_with"], `${path}.serve_with`).map((x, i) => ingredient(x, `${path}.serve_with[${i}]`)),
    steps_th: arr(o["steps_th"], `${path}.steps_th`).map((x, i) => str(x, `${path}.steps_th[${i}]`)),
    time_minutes: {
      prep: num(time["prep"], `${path}.time_minutes.prep`),
      // The data uses null for no-cook recipes: read as 0 minutes.
      cook: time["cook"] === null ? 0 : num(time["cook"], `${path}.time_minutes.cook`),
      total: num(time["total"], `${path}.time_minutes.total`),
    },
    tags: arr(o["tags"], `${path}.tags`).map((x, i) => str(x, `${path}.tags[${i}]`)),
    appliances: arr(o["appliances"], `${path}.appliances`).map((x, i) => oneOf(x, APPLIANCES, `${path}.appliances[${i}]`)),
    vegetarian: o["vegetarian"] === true,
    allergens_conservative: arr(o["allergens_conservative"], `${path}.allergens_conservative`).map((x, i) =>
      oneOf(x, ALLERGENS, `${path}.allergens_conservative[${i}]`),
    ),
    tested_in_kitchen: o["tested_in_kitchen"] === true,
  };
}

/** Parse the recipe file (`{ recipes: [...] }`). Throws RecipeDataError with a path on bad data. */
export function parseRecipes(json: unknown): Recipe[] {
  const root = obj(json, "root");
  const list = arr(root["recipes"], "root.recipes").map((x, i) => parseRecipe(x, `recipes[${i}]`));
  const seen = new Set<string>();
  for (const r of list) {
    if (seen.has(r.id)) throw new RecipeDataError("root.recipes", `duplicate recipe id "${r.id}"`);
    seen.add(r.id);
  }
  return list;
}
