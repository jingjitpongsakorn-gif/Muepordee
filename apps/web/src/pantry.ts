import { PANTRY_ITEMS, PANTRY_MAX_GRAMS, pantryItem, type PantryItem } from "@muepordee/schema";

/** The home food answer as one text, like every other answer: "egg:200,salt:*". The star means "enough for the plan". */
export function writePantry(items: readonly PantryItem[]): string {
  const grams = new Map(items.map((i) => [i.item_id, i.grams]));
  return PANTRY_ITEMS.filter((i) => grams.has(i.id)).map((i) => `${i.id}:${grams.get(i.id) ?? "*"}`).join(",");
}

/** Reads the text back. Unknown food and impossible amounts are left out, so old or damaged data cannot stop a plan. */
export function readPantry(text: string): PantryItem[] {
  const found = new Map<string, PantryItem>();
  for (const part of text.split(",")) {
    const [id = "", amount = ""] = part.split(":");
    const info = pantryItem(id);
    if (!info) continue;
    const grams = Number(amount);
    if (!info.count) found.set(id, { item_id: id, grams: null });
    else if (Number.isInteger(grams) && grams > 0 && grams <= PANTRY_MAX_GRAMS) found.set(id, { item_id: id, grams });
  }
  return PANTRY_ITEMS.flatMap((i) => found.get(i.id) ?? []);
}

const starting = (id: string): PantryItem => {
  const count = pantryItem(id)?.count;
  return { item_id: id, grams: count ? count.grams * count.start : null };
};

/** Adds food with a starting amount. What is already there keeps its amount. */
export function addPantry(text: string, ids: readonly string[]): string {
  const now = readPantry(text);
  return writePantry([...now, ...ids.filter((id) => !now.some((x) => x.item_id === id)).map(starting)]);
}

export function togglePantry(text: string, id: string): string {
  const now = readPantry(text);
  return now.some((x) => x.item_id === id) ? writePantry(now.filter((x) => x.item_id !== id)) : addPantry(text, [id]);
}

export const setPantryGrams = (text: string, id: string, grams: number): string =>
  writePantry(readPantry(text).map((x) => (x.item_id === id ? { item_id: id, grams } : x)));
