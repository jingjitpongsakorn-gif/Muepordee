import type { ShoppingLine, ShoppingList } from "@muepordee/schema";

/** Label that must sit next to every price: prices are estimates, never live shelf prices. */
export const ESTIMATE_LABEL_TH = "ราคาประมาณ";

/** Grams as people say them: 350 ก. or 1.5 กก. */
export function formatGrams(grams: number): string {
  if (grams >= 1000) {
    const kg = Math.round((grams / 1000) * 100) / 100;
    return `${kg} กก.`;
  }
  return `${Math.round(grams * 10) / 10} ก.`;
}

/** Baht with no trailing .00: 45 or 45.5. */
export const formatBaht = (n: number): string =>
  n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

/** One line of the list: what to buy, how many packs, estimated cost. */
export function shoppingLineText(line: ShoppingLine): string {
  const pack = `${line.packs} แพ็ก × ${formatGrams(line.pack_grams)}`;
  return `${line.name_th}: ${pack} (ต้องใช้ ${formatGrams(line.grams_needed)}${line.have_grams ? ` มีแล้ว ${formatGrams(line.have_grams)}` : ""}) ~${formatBaht(line.cost_thb)} บาท`;
}

/**
 * Plain text to paste into LINE or a note. Every price carries "ราคาประมาณ".
 * `checked` item ids get a tick so a half-done list can be copied too.
 */
export function shoppingListText(list: ShoppingList, checked: ReadonlySet<string> = new Set()): string {
  const rows = list.lines.map((l) => `${checked.has(l.item_id) ? "☑" : "☐"} ${shoppingLineText(l)}`);
  const home = list.from_home?.length ? [`มีที่บ้านแล้ว: ${list.from_home.map((x) => x.name_th).join(", ")}`] : [];
  return [...rows, ...home, `รวม ~${formatBaht(list.total_thb)} บาท (${ESTIMATE_LABEL_TH})`].join("\n");
}
