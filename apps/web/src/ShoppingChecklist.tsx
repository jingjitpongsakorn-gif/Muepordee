import { ESTIMATE_LABEL_TH, formatBaht, shoppingLineText } from "@muepordee/engine";
import type { ShoppingList } from "@muepordee/schema";
import { COPY, type Lang } from "./copy.ts";

interface Props {
  list: ShoppingList;
  checked: ReadonlySet<string>;
  lang: Lang;
  onToggle: (itemId: string) => void;
  onCopy: () => void;
  copied?: boolean;
}

export function ShoppingChecklist({ list, checked, lang, onToggle, onCopy, copied }: Props) {
  const t = COPY[lang];
  return (
    <div>
      <ul class="plain">
        {list.lines.map((l) => (
          <li key={l.item_id}>
            <label class="check">
              <input type="checkbox" checked={checked.has(l.item_id)} onChange={() => onToggle(l.item_id)} />
              <span class={checked.has(l.item_id) ? "done" : ""}>{shoppingLineText(l)}</span>
            </label>
          </li>
        ))}
      </ul>
      <p>
        <b>
          {t.totalLabel} ~{formatBaht(list.total_thb)} ({ESTIMATE_LABEL_TH})
        </b>
      </p>
      <button type="button" class="btn" onClick={onCopy}>
        {copied ? t.copied : t.copyList}
      </button>
    </div>
  );
}
