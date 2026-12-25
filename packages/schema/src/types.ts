import type { PantryItem } from "./pantry.ts";

export type MealType = "breakfast" | "main" | "snack";
/** 4 and 5 are the three meals of the day plus one or two snacks. */
export type MealsPerDay = 1 | 2 | 3 | 4 | 5;

export type Appliance =
  | "stove"
  | "rice_cooker"
  | "microwave"
  | "kettle"
  | "no_cook"
  | "oven"
  | "air_fryer";

export type Allergen = "egg" | "gluten" | "soy" | "fish" | "shellfish";

export interface RecipeIngredient {
  item_id: string;
  name_th: string;
  /** Grams for ONE serving (one person). Rice/noodles are raw weight. */
  grams: number;
}

export interface Recipe {
  id: string;
  name_th: string;
  name_en: string;
  meal_type: MealType;
  protein_source: string;
  /** Always 1: all numbers are per person. */
  servings: 1;
  ingredients: RecipeIngredient[];
  /** Side items (usually rice), per person, bought like ingredients. */
  serve_with: RecipeIngredient[];
  steps_th: string[];
  time_minutes: { prep: number; cook: number; total: number };
  tags: string[];
  appliances: Appliance[];
  vegetarian: boolean;
  /** Conservative: "may contain". Used by the allergen hard filter (engine v2). */
  allergens_conservative: Allergen[];
  tested_in_kitchen: boolean;
  /**
   * A frozen meal from a shop that is only heated. Its one "ingredient" is the box itself.
   * What is inside differs by brand, so it is never planned for someone with an allergy.
   */
  ready_made?: true;
}

/** How one ingredient is sold: whole packs only. */
export interface PricePack {
  /** Grams in one pack. */
  pack_grams: number;
  /** Price of one pack in THB. An estimate, never a live shelf price. */
  price_thb: number;
}

/** item_id -> pack info. */
export type PriceBook = Record<string, PricePack>;

/**
 * Eating style. "vegetarian" uses the recipe's `vegetarian` flag (eggs allowed).
 * "no_pork" drops recipes with pork as protein or a pork ingredient.
 */
export type DietStyle = "any" | "vegetarian" | "no_pork";

/** Things in the user's kitchen. The stove is split into what stands on it. */
export type KitchenTool =
  | "pan" | "pot" | "rice_cooker" | "microwave" | "kettle"
  | "electric_pan" | "electric_pot" | "multi_cooker" | "slow_cooker" | "steamer" | "air_fryer" | "oven" | "grill";

/** easy = rice and everything else cooked together in one pot; one_pot = the dish is made in one pot; soup = mostly dishes with a broth; batch = cook once, eat for up to 3 days. */
export type CookStyle = "easy" | "one_pot" | "soup" | "batch";

/**
 * Personal limits. This stays on the device: it is never sent to a server or to AI.
 * Every field is optional; an empty object means no limits.
 */
export interface PlanConstraints {
  /**
   * Allergies as the user typed or picked them (Thai or English, e.g. "กะปิ", "shrimp", "egg").
   * Hard filter that fails closed: a term the engine cannot resolve stops the plan.
   */
  allergies?: string[];
  /** Foods the user dislikes (Thai or English). Recipes that contain them are dropped. */
  dislikes?: string[];
  diet?: DietStyle;
  /**
   * Cooking gear the user has. A recipe is usable when it needs at least one of these
   * (or no heat at all). Leave undefined to allow every recipe.
   */
  appliances?: Appliance[];
  /**
   * The same question in more detail: each thing the user can cook with. A recipe is usable when
   * everything it needs is here (a stew with rice needs a pot, fried rice needs a pan and a way to cook rice).
   */
  tools?: KitchenTool[];
  /** Soft preference for a way of cooking. It never makes a plan impossible and never beats an allergy. */
  cook_style?: CookStyle;
  /** Also plan frozen ready meals, about one for every 3 days. Off unless the user asks for it. */
  ready_made?: boolean;
  /** Soft preference: meals with a real protein source are favoured over vegetable-only meals. */
  prefer_protein?: boolean;
}

export interface PlanRequest {
  budget_thb: number;
  /** Everyone who eats, adults and children together. */
  people: number;
  /** How many of `people` are children (smaller portions). At least one person must be an adult. */
  children?: number;
  days: number;
  /** 1 = lunch; 2 = lunch + dinner; 3 = breakfast + lunch + dinner. */
  meals_per_day: MealsPerDay;
  /** Same seed and inputs give the same plan. */
  seed: number;
  constraints?: PlanConstraints;
  /** Meals the user kept ("lock"). The plan keeps these and plans the rest around them. */
  locked?: LockedMeal[];
  /** Recipes the user does not want again (for "swap this meal"). Locked meals are never changed by this. */
  exclude_recipe_ids?: string[];
  /** Food the user already has. It is taken off the shopping list, and the plan tries to use up the counted items. */
  pantry?: PantryItem[];
}

export interface LockedMeal {
  day: number; // 0-based
  slot: number; // 0-based within the day
  recipe_id: string;
}

export interface PlannedMeal {
  day: number; // 0-based
  slot: number; // 0-based within the day
  meal_type: MealType;
  recipe_id: string;
}

export interface ShoppingLine {
  item_id: string;
  name_th: string;
  grams_needed: number;
  packs: number;
  pack_grams: number;
  cost_thb: number;
  leftover_grams: number;
  /** Part of `grams_needed` the user already has. Only there when it is more than nothing. */
  have_grams?: number;
}

/** Something the plan needs that is fully covered by what the user has. */
export interface FromHome {
  item_id: string;
  name_th: string;
  grams_needed: number;
}

export interface ShoppingList {
  lines: ShoppingLine[];
  /** Needed, but not bought. Only there when the user said what they have. */
  from_home?: FromHome[];
  /** Sum of line costs: what the budget is checked against. */
  total_thb: number;
}
