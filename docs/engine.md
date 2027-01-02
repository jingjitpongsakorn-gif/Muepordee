# Plan engine (`packages/engine`)

Plain TypeScript, no DOM, no AI. Same inputs and same `seed` give the same plan.

## Try it (no install beyond `npm ci`)
```bash
npm ci
npm run plan -- --budget 700 --people 1 --days 7          # dorm kit: microwave + rice cooker
npm run plan -- --budget 1500 --people 2 --days 7 --kit full --why
npm run plan -- --allergy "กะปิ,egg" --dislike "หมู" --diet no_pork
npm run plan -- --kit pan,rice_cooker --style batch      # pick tools, cook once and eat for days
npm run plan -- --help
```
Prices in the CLI are **SAMPLE** (synthetic, for tests). Real prices come later from our own receipts. Use `--prices file.json` (`{ "item_id": { "pack_grams": 500, "price_thb": 40 } }`) to try another price book. Exit code: 0 ok, 1 refused (bad input or unresolved allergy), 2 budget too low.

## What it does
| Step | Where | Notes |
|---|---|---|
| Validate request | `plan.ts` `validateRequest` | budget, people 1-20, days 1-14, meals 1-5 (4 and 5 add one or two snacks), constraint shapes |
| Personal limits | `constraints.ts`, `allergens.ts` | allergies (hard, fails closed), diet, dislikes, kitchen tools |
| Tools and styles | `kitchen.ts` | what each recipe needs, one-pot / soup / big-pot lists, cooking rounds |
| Search | `plan.ts` `generatePlan` | seeded simulated annealing, 4 restarts, incremental cost |
| Shopping list | `shopping.ts` | amounts added up, rounded UP to whole packs; the budget is checked on this list |
| Text for LINE/notes | `shopping-text.ts` | every price says "ราคาประมาณ" |
| Why this meal | `explain.ts` | rule-based facts, Thai + English |

## Guarantees (each one has tests)
- `cost <= budget` whenever the status is `ok`, on the pack-rounded list. Too little money returns `insufficient_budget` with the shortfall, never a fake pass.
- An allergen the user named never appears in any planned recipe (property tests over 1,000 seeds per allergen, plus 13 data-driven cases in `packages/engine/test-data/allergy-cases.json`).
- Allergies fail closed: a word the engine cannot resolve, or an allergen the recipe data has no flag for (peanut, milk, sesame, tree nuts), returns `unresolved_allergen`. No plan is made.
- A recipe is dropped if its own may-contain tags OR its ingredient names point to the allergen (the union). On top of that, a test holds a table of what each ingredient may contain (`test-data/ingredient-allergens.json`), and every recipe must carry those tags.
- Determinism: same seed and inputs, same plan.

## Rules in plain words
- **Allergies**: Thai or English words map to the 5 tracked groups (egg, gluten, soy, fish, shellfish). กะปิ = shellfish. อาหารทะเล = fish + shellfish. ปลาหมึก = both (safe side). A named ingredient (e.g. มะเขือยาว) blocks that ingredient.
- **Diet**: `vegetarian` uses the recipe's `vegetarian` flag (eggs allowed). `no_pork` drops pork protein and any pork ingredient.
- **Dislikes** (`foods.ts`): a Thai or English word stands for a list of ingredients, so "fish" does not remove fish sauce and "onion" does not remove bananas (กล้วยหอม). A word that is not on the list is looked for inside the names. `unusedDislikes` returns words that no dish has, so the app can say so. Allergies never use this list.
- **Kitchen tools** (`tools`): pan, pot, rice cooker, microwave, kettle, electric pan, electric pot, electric pressure cooker, slow cooker, steamer, air fryer, oven, grill. The last eight stand in for the first five only in dishes they can really make (lists in `kitchen.ts`). A recipe is usable only if everything it needs is there, including something to cook the rice it is served with. The data only says "stove", so pan or pot is read from the steps. `tools` left out = no filter. The older `appliances` limit still works for plans saved before 23 Dec.
- **Cooking style** (`cook_style`): `one_pot` and `soup` are soft wishes (all meals / about 70%, each dish counted at most twice). `batch` cooks one big pot per round of up to 3 days. `result.style.matched` says how many meals follow it; when nothing fits, a normal plan is made and the app says so.

- **Food at home** (`pantry`): each item has grams, or `null` for "enough". It is taken off the shopping list before packs are rounded up, so only the missing part costs money. Food with an amount is also a soft wish: plans that leave it unused score worse. Allergies and every other limit still come first.

## Known limits (honest list)
- A dorm kitchen (rice cooker + microwave) can make 63 of the 129 breakfasts and mains. Pan or pot, one-pot, soup and "keeps for days" were decided by reading the recipe steps. Nobody has test-cooked them.
- All data is "may contain"; read the label. This is not medical advice.
- No real price book yet. SAMPLE prices only.
- Not built yet: unit conversion to pieces (eggs by the dozen).
