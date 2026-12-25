import { useState } from "preact/hooks";
import { PANTRY_ITEMS, PANTRY_MAX_GRAMS, pantryItem, type PantryGroup, type SeenItem } from "@muepordee/schema";
import { Pick, Stepper } from "./controls.tsx";
import { COPY, type CopyText, type Lang } from "./copy.ts";
import { addPantry, readPantry, setPantryGrams, togglePantry } from "./pantry.ts";
import { seePhoto, shrinkPhoto } from "./photo.ts";

const GROUPS: readonly PantryGroup[] = ["protein", "veg", "dry", "season"];

export const pantryName = (id: string, lang: Lang): string => pantryItem(id)?.[lang] ?? id;

/** "ไข่ไก่, กะหล่ำปลี และอีก 3 อย่าง" for the summary, or null with nothing at home. */
export function pantryText(text: string, lang: Lang, show = 3): string | null {
  const t = COPY[lang];
  const names = readPantry(text).map((x) => pantryName(x.item_id, lang));
  if (names.length === 0) return null;
  const rest = names.length - show;
  return names.slice(0, show).join(", ") + (rest > 0 ? ` ${t.pantryMore[0]} ${rest} ${t.pantryMore[1]}` : "");
}

/** What is already at home: tap it, then set a rough amount. Works without a server; the photo is only a shortcut. */
export function PantryStep({ value, lang, apiUrl, onChange }: { value: string; lang: Lang; apiUrl?: string | undefined; onChange: (pantry: string) => void }) {
  const t = COPY[lang];
  const have = readPantry(value);
  return (
    <>
      {apiUrl && <PhotoBox apiUrl={apiUrl} lang={lang} onAdd={(ids) => onChange(addPantry(value, ids))} />}
      <p class="note">{t.pantryHint}</p>
      <div class="shelves">
        {GROUPS.map((group, i) => {
          const items = PANTRY_ITEMS.filter((x) => x.group === group);
          const mine = have.filter((x) => pantryItem(x.item_id)?.group === group);
          return (
            <details key={group} class="shelf" open={i === 0}>
              <summary>
                <b>{t.pantryGroups[group]}</b>
                {mine.length > 0 && (
                  <span>
                    {t.pantryPicked} {mine.length}
                  </span>
                )}
              </summary>
              <div class="picks">
                {items.map((x) => (
                  <Pick key={x.id} on={mine.some((m) => m.item_id === x.id)} onClick={() => onChange(togglePantry(value, x.id))}>
                    {x[lang]}
                  </Pick>
                ))}
              </div>
              {mine.map(({ item_id, grams }) => {
                const count = pantryItem(item_id)?.count;
                if (!count || grams === null) return null;
                // Pieces are counted one by one, everything else in rough grams.
                const unit = count.piece ? count.grams : 1;
                return (
                  <Stepper
                    key={item_id}
                    t={t}
                    label={pantryName(item_id, lang)}
                    hint={count.piece ? count.piece[lang === "th" ? 0 : 1] : t.gramsWord}
                    value={grams / unit}
                    min={count.grams / unit}
                    max={Math.floor(PANTRY_MAX_GRAMS / count.grams) * (count.grams / unit)}
                    step={count.grams / unit}
                    onChange={(n) => onChange(setPantryGrams(value, item_id, n * unit))}
                  />
                );
              })}
            </details>
          );
        })}
      </div>
      <p class="note">{t.pantryFresh}</p>
    </>
  );
}

type PhotoState = { is: "idle" } | { is: "busy" } | { is: "found"; items: SeenItem[] } | { is: "said"; text: string };

/** Photo in, suggestions out. Nothing is added before the user has looked at the list and pressed the button. */
function PhotoBox({ apiUrl, lang, onAdd }: { apiUrl: string; lang: Lang; onAdd: (ids: string[]) => void }) {
  const t = COPY[lang];
  const [state, setState] = useState<PhotoState>({ is: "idle" });

  const read = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = ""; // the same photo can be picked again
    if (!file) return;
    setState({ is: "busy" });
    const image = await shrinkPhoto(file);
    const seen = image ? await seePhoto(image, { apiUrl }) : ({ ok: false, why: "failed" } as const);
    if (!seen.ok) setState({ is: "said", text: seen.why === "busy" ? t.photoWait : t.photoFail });
    else setState(seen.items.length > 0 ? { is: "found", items: seen.items } : { is: "said", text: t.photoNone });
  };

  return (
    <section class="photo">
      <h2>{t.photoTitle}</h2>
      {state.is === "found" ? (
        <SeenList items={state.items} lang={lang} t={t} onDrop={() => setState({ is: "idle" })} onAdd={(ids) => {
          onAdd(ids);
          setState({ is: "said", text: `${t.photoAdded[0]} ${ids.length} ${t.photoAdded[1]}` });
        }} />
      ) : (
        <>
          <p>{t.photoNotice}</p>
          <label class={state.is === "busy" ? "btn light waiting" : "btn light"}>
            <input class="sr" type="file" accept="image/*" disabled={state.is === "busy"} onChange={(e) => void read(e.target as HTMLInputElement)} />
            {state.is === "busy" ? t.photoBusy : t.photoButton}
          </label>
          <p role="status">{state.is === "said" ? state.text : ""}</p>
        </>
      )}
    </section>
  );
}

/** What the AI thinks it saw. Sure ones start ticked, the others wait for the user with a question mark. */
export function SeenList({ items, lang, t, onAdd, onDrop }: { items: readonly SeenItem[]; lang: Lang; t: CopyText; onAdd: (ids: string[]) => void; onDrop: () => void }) {
  const [picked, setPicked] = useState<readonly string[]>(() => items.filter((x) => x.sure).map((x) => x.item_id));
  return (
    <>
      <p role="status">{t.photoFound}</p>
      <div class="picks">
        {items.map(({ item_id, sure }) => (
          <Pick key={item_id} on={picked.includes(item_id)} onClick={() => setPicked((now) => (now.includes(item_id) ? now.filter((x) => x !== item_id) : [...now, item_id]))}>
            {pantryName(item_id, lang)}
            {sure ? "" : "?"}
          </Pick>
        ))}
      </div>
      <div class="photo-end">
        <button type="button" class="btn light" disabled={picked.length === 0} onClick={() => onAdd([...picked])}>
          {t.photoAdd[0]} {picked.length} {t.photoAdd[1]}
        </button>
        <button type="button" class="btn ghost" onClick={onDrop}>
          {t.photoDrop}
        </button>
      </div>
    </>
  );
}
