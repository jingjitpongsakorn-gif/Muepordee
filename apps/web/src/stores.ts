/**
 * Stores the user can note down on the shopping list. It is only a note: it never changes a price.
 * No store has agreed to anything yet, so no logos, no store prices and no "partner" wording.
 * Planned for later and not shown: Big C, Tops, 7-Eleven, CJ MORE.
 */
export const STORES = ["lotuss", "makro"] as const;
export type StoreId = (typeof STORES)[number];

/** The saved store, or null when none is picked (or a store we no longer list was saved). */
export const storeOf = (v: string): StoreId | null => STORES.find((s) => s === v) ?? null;
