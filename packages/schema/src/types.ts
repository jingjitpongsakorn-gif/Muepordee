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

export interface PlanRequest {
  budget_thb: number;
  people: number;
  days: number;
  /** 1 = lunch; 2 = lunch + dinner; 3 = breakfast + lunch + dinner. */
  meals_per_day: 1 | 2 | 3;
  /** Same seed and inputs give the same plan. */
  seed: number;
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
