/** The recipe fields the app reads (see parseRecipe). Notes, sources and nutrition estimates stay in the repo. */
const FIELDS = [
  ...["id", "name_th", "name_en", "meal_type", "protein_source", "servings", "ingredients", "serve_with", "steps_th"],
  ...["time_minutes", "tags", "appliances", "vegetarian", "allergens_conservative", "tested_in_kitchen", "ready_made"],
];

/** Makes the recipe file smaller for the phone. Parsing the result must give the same recipes as the full file. */
export function slimRecipes(json: string): string {
  const { recipes } = JSON.parse(json) as { recipes: Record<string, unknown>[] };
  return JSON.stringify({ recipes: recipes.map((r) => Object.fromEntries(FIELDS.filter((f) => f in r).map((f) => [f, r[f]]))) });
}
