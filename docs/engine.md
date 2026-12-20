# Plan engine (`packages/engine`)

Plain TypeScript, no DOM, no AI. Same inputs and same `seed` give the same plan.

## Try it (no install beyond `npm ci`)
```bash
npm ci
npm run plan -- --budget 700 --people 1 --days 7          # dorm kit: microwave + rice cooker
npm run plan -- --budget 1500 --people 2 --days 7 --kit full --why
npm run plan -- --allergy "กะปิ,egg" --dislike "หมู" --diet no_pork
npm run plan -- --help
```
Prices in the CLI are **SAMPLE** (synthetic, for tests). Real prices come later from our own receipts. Use `--prices file.json` (`{ "item_id": { "pack_grams": 500, "price_thb": 40 } }`) to try another price book. Exit code: 0 ok, 1 refused (bad input or unresolved allergy), 2 budget too low.

## What it does
| Step | Where | Notes |
|---|---|---|
| Validate request | `plan.ts` `validateRequest` | budget, people 1-20, days 1-14, meals 1-3, constraint shapes |
| Personal limits | `constraints.ts`, `allergens.ts` | allergies (hard, fails closed), diet, dislikes, appliances |
| Search | `plan.ts` `generatePlan` | seeded simulated annealing, 4 restarts, incremental cost |
| Shopping list | `shopping.ts` | amounts added up, rounded UP to whole packs; the budget is checked on this list |
| Text for LINE/notes | `shopping-text.ts` | every price says "ราคาประมาณ" |
| Why this meal | `explain.ts` | rule-based facts, Thai + English |

## Guarantees (each one has tests)
- `cost <= budget` whenever the status is `ok`, on the pack-rounded list. Too little money returns `insufficient_budget` with the shortfall, never a fake pass.
- An allergen the user named never appears in any planned recipe (property tests over 1,000 seeds per allergen, plus 13 data-driven cases in `packages/engine/test-data/allergy-cases.json`).
- Allergies fail closed: a word the engine cannot resolve, or an allergen the recipe data has no flag for (peanut, milk, sesame, tree nuts), returns `unresolved_allergen`. No plan is made.
- A recipe is dropped if its own may-contain tags OR its ingredient names point to the allergen (the union). Today the two agree on all 117 recipes.
- Determinism: same seed and inputs, same plan.

## Rules in plain words
- **Allergies**: Thai or English words map to the 5 tracked groups (egg, gluten, soy, fish, shellfish). กะปิ = shellfish. อาหารทะเล = fish + shellfish. ปลาหมึก = both (safe side). A named ingredient (e.g. มะเขือยาว) blocks that ingredient.
- **Diet**: `vegetarian` uses the recipe's `vegetarian` flag (eggs allowed). `no_pork` drops pork protein and any pork ingredient.
- **Dislikes**: Thai or English word, matched against recipe name, ingredient names and protein. "spicy" matches the `spicy` tag.
- **Appliances**: a recipe is usable if it needs at least one appliance the user has, or no heat. Dorm kit = microwave + rice cooker (`DORM_KIT`). `appliances` left out = no filter.

## Known limits (honest list)
- Dorm kit leaves 29 of 117 recipes (14 mains, 8 breakfasts). The data says rice-cooker/kettle tags were not checked recipe by recipe, so some recipes may be missing from the kit. Fix is in the data, not the engine.
- All data is "may contain"; read the label. This is not medical advice.
- No real price book yet. SAMPLE prices only.
- Not built yet: pantry-aware pricing, swap/lock a meal, unit conversion to pieces (eggs by the dozen).
