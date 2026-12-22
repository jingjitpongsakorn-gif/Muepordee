import { useState } from "preact/hooks";
import { formatGrams } from "@muepordee/engine";
import type { Recipe } from "@muepordee/schema";
import { COPY, type Lang } from "./copy.ts";
import { RecipeTimer } from "./RecipeTimer.tsx";

/** Grams for a number of people. One decimal is enough for a kitchen. */
export const scaleGrams = (grams: number, people: number): number => Math.round(grams * people * 10) / 10;

interface Props {
  recipe: Recipe;
  lang: Lang;
  initialPeople?: number;
  onBack?: () => void;
}

export function RecipeView({ recipe, lang, initialPeople = 1, onBack }: Props) {
  const t = COPY[lang];
  const [people, setPeople] = useState(Math.min(20, Math.max(1, initialPeople)));
  const items = [...recipe.ingredients, ...recipe.serve_with];
  return (
    <article class="card">
      {onBack && (
        <button type="button" class="btn ghost" onClick={onBack}>
          {t.back}
        </button>
      )}
      <h2>{lang === "th" ? recipe.name_th : recipe.name_en}</h2>
      <p class="sub">
        <span class="chip">
          {recipe.time_minutes.total} {t.minutesUnit}
        </span>
      </p>
      {!recipe.tested_in_kitchen && <p class="sub">{t.notCookedYet}</p>}
      <label class="field">
        <span>{t.forPeople}</span>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={20}
          value={people}
          onInput={(e) => {
            const n = Number((e.target as HTMLInputElement).value);
            if (Number.isInteger(n) && n >= 1 && n <= 20) setPeople(n);
          }}
        />
      </label>
      <h3>{t.ingredientsTitle}</h3>
      <ul class="plain">
        {items.map((i) => (
          <li key={i.item_id}>
            {i.name_th} <b>{formatGrams(scaleGrams(i.grams, people))}</b>
          </li>
        ))}
      </ul>
      <h3>{t.stepsTitle}</h3>
      <div class="timers">
        <RecipeTimer minutes={recipe.time_minutes.prep} label={t.timerPrep} lang={lang} />
        <RecipeTimer minutes={recipe.time_minutes.cook} label={t.timerCook} lang={lang} />
      </div>
      <ol>
        {recipe.steps_th.map((s, n) => (
          <li key={n}>{s}</li>
        ))}
      </ol>
      <p class="sub">{t.disclaimerRecipe}</p>
    </article>
  );
}
