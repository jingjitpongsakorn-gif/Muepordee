export type MealType = "breakfast" | "main" | "snack";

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
}

export interface PlanRequest {
  budget_thb: number;
  people: number;
  days: number;
  /** 1 = lunch; 2 = lunch + dinner; 3 = breakfast + lunch + dinner. */
  meals_per_day: 1 | 2 | 3;
  /** Same seed and inputs give the same plan. */
  seed: number;
  constraints?: PlanConstraints;
  /** Meals the user kept ("lock"). The plan keeps these and plans the rest around them. */
  locked?: LockedMeal[];
  /** Recipes the user does not want again (for "swap this meal"). Locked meals are never changed by this. */
  exclude_recipe_ids?: string[];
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
}

export interface ShoppingList {
  lines: ShoppingLine[];
  /** Sum of line costs: what the budget is checked against. */
  total_thb: number;
}

/**
 * A safe, allowlisted change the chat can propose. The engine applies it and
 * recomputes the plan. Never contains health data (see PlanConstraints).
 */
export interface ConstraintsPatch {
  /** Ingredients or proteins to drop (Thai or English, e.g. "หมู"). Mapped to dislikes. */
  excludeIngredients?: string[];
  /** Change to the total budget in THB (negative = reduce). */
  budgetDelta?: number;
  /** What to favour, e.g. "protein", "veg". Informational until the engine weights it. */
  boost?: string[];
}

/** Untrusted chat output from the Worker, validated by parseChatResponse. */
export type ChatResponse =
  | { ok: true; patch: ConstraintsPatch; reply: string }
  | { ok: false; reply: string };
