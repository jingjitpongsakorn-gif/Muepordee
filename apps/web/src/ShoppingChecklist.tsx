import { ESTIMATE_LABEL_TH, formatBaht, formatGrams } from "@muepordee/engine";
import type { PantryItem, ShoppingList } from "@muepordee/schema";
import { Pick } from "./controls.tsx";
import { COPY, type Lang } from "./copy.ts";
import { pantryName } from "./PantryStep.tsx";
import { STORES, type StoreId } from "./stores.ts";

interface Props {
  list: ShoppingList;
  /** Item ids already in the basket. */
  checked: ReadonlySet<string>;
  lang: Lang;
  onToggle: (itemId: string) => void;
  onCopy: () => void;
  copied?: boolean;
  /** The store noted on the list. */
  store?: StoreId | null;
  onStore?: (store: StoreId | null) => void;
  /** What the user said is at home. */
  pantry?: readonly PantryItem[] | undefined;
  onPantry?: () => void;
}

/** The list to paste elsewhere. With a store on top it also says that the prices are not the store's. */
export function listText(list: string, store: StoreId | null, lang: Lang): string {
  const t = COPY[lang];
  return store ? `${t.storeAt} ${t.storeNames[store]}\n${t.samplePrices}\n${list}` : list;
}

export function ShoppingChecklist({ list, checked, lang, onToggle, onCopy, copied, store = null, onStore, pantry = [], onPantry }: Props) {
  const t = COPY[lang];
  const done = list.lines.filter((l) => checked.has(l.item_id)).length;
  const atHome = list.from_home ?? [];
  const used = new Set([...atHome.map((x) => x.item_id), ...list.lines.filter((l) => l.have_grams).map((l) => l.item_id)]);
  const unused = pantry.filter((x) => !used.has(x.item_id));
  return (
    <section class="shop">
      <div class="shop-head">
        <h2>{t.shopping}</h2>
        <span>
          {t.bought} {done}/{list.lines.length}
        </span>
      </div>
      {onStore && (
        <fieldset class="choices">
          <legend>{t.storeTitle}</legend>
          <div class="picks">
            {STORES.map((s) => (
              <Pick key={s} on={store === s} onClick={() => onStore(store === s ? null : s)}>
                {t.storeNames[s]}
              </Pick>
            ))}
          </div>
          <p class="note">{t.storeNote}</p>
        </fieldset>
      )}
      {list.lines.length === 0 && <p>{t.nothingToBuy}</p>}
      <ul class="plain ledger">
        {list.lines.map((l) => {
          const have = checked.has(l.item_id);
          return (
            <li key={l.item_id}>
              <label class="check">
                <input type="checkbox" checked={have} onChange={() => onToggle(l.item_id)} />
                <span class={have ? "done" : ""}>
                  <b>{l.name_th}</b>
                  <small>
                    {l.packs} {t.pack} × {formatGrams(l.pack_grams)} · {t.needs} {formatGrams(l.grams_needed)}
                    {l.have_grams ? ` · ${t.haveWord} ${formatGrams(l.have_grams)}` : ""}
                  </small>
                </span>
                <span class="price">~{formatBaht(l.cost_thb)}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <p class="shop-total">
        <span>{t.totalLabel}</span>
        <b>
          ~{formatBaht(list.total_thb)} {t.baht}
        </b>
        <small>({lang === "th" ? ESTIMATE_LABEL_TH : t.approxPrice})</small>
      </p>
      {onPantry && (
        <section class="home-food">
          <h3>{t.pantryShort}</h3>
          {atHome.length > 0 && (
            <p>
              {t.pantryNoBuy}: {atHome.map((x) => `${pantryName(x.item_id, lang)} ${formatGrams(x.grams_needed)}`).join(", ")}
            </p>
          )}
          {unused.length > 0 && (
            <p class="note">
              {t.pantryUnused}: {unused.map((x) => pantryName(x.item_id, lang)).join(", ")}
            </p>
          )}
          <button type="button" class="btn ghost" onClick={onPantry}>
            {pantry.length > 0 ? t.pantryEdit : t.pantryAsk}
          </button>
        </section>
      )}
      <button type="button" class="btn big" onClick={onCopy}>
        {copied ? t.copied : t.copyList}
      </button>
      <p class="note">
        {t.approxPrice}. {t.allergyLabelWarn}
      </p>
    </section>
  );
}
