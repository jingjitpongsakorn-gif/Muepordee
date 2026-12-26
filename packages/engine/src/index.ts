import { SCHEMA_VERSION } from "@muepordee/schema";

/** Plan engine entry point. */
export const ENGINE_SCHEMA_VERSION = SCHEMA_VERSION;

export { createRng, randInt } from "./rng.ts";
export { toSatang, toThb } from "./money.ts";
export { buildShoppingList, gramsNeeded, isPriced, packedCostSatang } from "./shopping.ts";
export { generatePlan, planSlots, validateRequest } from "./plan.ts";
export type { PlanResult } from "./plan.ts";
export {
  ALLERGENS,
  ALLERGEN_SYNONYMS,
  UNTRACKED_ALLERGEN_WORDS,
  recipeAllergens,
  resolveAllergies,
  violatesAllergies,
} from "./allergens.ts";
export type { AllergenResolution, UnresolvedAllergen } from "./allergens.ts";
export { DORM_KIT, applyConstraints, fitsAppliances, fitsDiet } from "./constraints.ts";
export { matchesDislike, unusedDislikes } from "./foods.ts";
export type { FilterReport, FilterResult } from "./constraints.ts";
export { ESTIMATE_LABEL_TH, formatBaht, formatGrams, shoppingLineText, shoppingListText } from "./shopping-text.ts";
export { CHILD_PORTION, portionsFor } from "./portions.ts";
export { estimateMealSatang, explainPlan } from "./explain.ts";
export type { MealExplanation, Reason, ReasonCode } from "./explain.ts";
export { applyChatPatch } from "./chat-patch.ts";
export type { PatchedRequest } from "./chat-patch.ts";
export { isVegetableOnly } from "./constraints.ts";
export { batchDays, COOK_STYLES, fitsTools, KITCHEN_TOOLS, kitchenNeeds, matchesStyle, MAX_BATCH_DAYS, toolNeeds } from "./kitchen.ts";
export type { ToolNeeds } from "./kitchen.ts";
export { confirmPatch, describePatch, interpretMessage, mentionsAllergy } from "./chat-rules.ts";
