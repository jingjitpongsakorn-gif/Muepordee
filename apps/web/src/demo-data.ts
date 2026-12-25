import { parseRecipes, type PriceBook, type Recipe } from "@muepordee/schema";
import readyJson from "../../../data/ready-made-sample.json";
import recipesJson from "../../../data/recipes.json";

export const RECIPES: Recipe[] = parseRecipes(recipesJson as unknown);

/** SAMPLE frozen ready meals: made-up examples, not real products. They are only planned when the user asks. */
export const READY_MADE: Recipe[] = parseRecipes(readyJson as unknown);

/** Everything the planner may use. */
export const ALL_MEALS: Recipe[] = [...RECIPES, ...READY_MADE];

/** SAMPLE price of one frozen box: one round number for all of them, so nobody reads it as a real price. */
const SAMPLE_BOX_THB = 50;

/**
 * SAMPLE prices, synthetic, for the demo only. NOT real store prices.
 * Replaced by the real price book when we have one. The UI shows a loud banner while this is in use.
 */
export function demoPriceBook(recipes: readonly Recipe[]): PriceBook {
  const book: PriceBook = {};
  for (const r of recipes) {
    for (const i of [...r.ingredients, ...r.serve_with]) {
      if (book[i.item_id]) continue;
      if (r.ready_made) {
        book[i.item_id] = { pack_grams: i.grams, price_thb: SAMPLE_BOX_THB };
        continue;
      }
      let h = 0;
      for (const ch of i.item_id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      book[i.item_id] = { pack_grams: [250, 500, 1000][h % 3] as number, price_thb: 15 + (h % 40) };
    }
  }
  return book;
}

export const USING_SAMPLE_PRICES = true;
