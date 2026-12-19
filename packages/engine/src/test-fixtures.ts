import { readFileSync } from "node:fs";
import { parseRecipes, type PriceBook, type Recipe } from "@muepordee/schema";

/** The real 117-recipe data file. */
export function loadRecipes(): Recipe[] {
  const url = new URL("../../../data/recipes.json", import.meta.url);
  return parseRecipes(JSON.parse(readFileSync(url, "utf8")) as unknown);
}

/**
 * SAMPLE prices, synthetic, for tests only. Not real store prices.
 * Deterministic from the item id so tests are repeatable.
 */
export function samplePriceBook(recipes: readonly Recipe[]): PriceBook {
  const book: PriceBook = {};
  for (const r of recipes) {
    for (const i of [...r.ingredients, ...r.serve_with]) {
      if (book[i.item_id]) continue;
      let h = 0;
      for (const ch of i.item_id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const pack_grams = [250, 500, 1000][h % 3] as number;
      book[i.item_id] = { pack_grams, price_thb: 15 + (h % 40) };
    }
  }
  return book;
}
