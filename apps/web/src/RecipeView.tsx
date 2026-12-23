import { useState } from "preact/hooks";
import { formatGrams } from "@muepordee/engine";
import type { Recipe } from "@muepordee/schema";
import { FoodArt, Icon } from "./art.tsx";
import { Stepper } from "./controls.tsx";
import { COPY, type Lang } from "./copy.ts";
import { RecipeTimer } from "./RecipeTimer.tsx";

/** Grams for a number of adult portions. One decimal is enough for a kitchen. */
export const scaleGrams = (grams: number, portions: number): number => Math.round(grams * portions * 10) / 10;

interface Props {
  recipe: Recipe;
  lang: Lang;
  /** Adult-size portions. A child counts as half, so this can be 1.5. */
  initialPortions?: number;
  onBack?: () => void;
}

export function RecipeView({ recipe, lang, initialPortions = 1, onBack }: Props) {
  const t = COPY[lang];
  const [portions, setPortions] = useState(Math.min(20, Math.max(0.5, initialPortions)));
  const items = [...recipe.ingredients, ...recipe.serve_with];
  return (
    <article class="recipe">
      <header class="recipe-top">
        {onBack && (
          <button type="button" class="round" aria-label={t.back} onClick={onBack}>
            <Icon name="back" />
          </button>
        )}
        <div class="ask">
          <div>
            <h1>{lang === "th" ? recipe.name_th : recipe.name_en}</h1>
            <p>{`${recipe.time_minutes.total} ${t.minutesUnit}`}</p>
          </div>
          <FoodArt recipe={recipe} />
        </div>
      </header>
      <div class="sheet">
        <Stepper t={t} label={t.portions} hint={t.portionsHint} value={portions} min={0.5} max={20} step={0.5} onChange={setPortions} />
        <h2>{t.ingredientsTitle}</h2>
        <ul class="plain ledger ingredients">
          {items.map((i) => (
            <li key={i.item_id}>
              <span>{i.name_th}</span> <b>{formatGrams(scaleGrams(i.grams, portions))}</b>
            </li>
          ))}
        </ul>
        <h2>{t.stepsTitle}</h2>
        <ol class="method">
          {recipe.steps_th.map((s, n) => (
            <li key={n}>{s}</li>
          ))}
        </ol>
        <div class="timers">
          <RecipeTimer minutes={recipe.time_minutes.prep} label={t.timerPrep} lang={lang} />
          <RecipeTimer minutes={recipe.time_minutes.cook} label={t.timerCook} lang={lang} />
        </div>
        {!recipe.tested_in_kitchen && <p class="note">{t.notCookedYet}</p>}
        <p class="note">{t.disclaimerRecipe}</p>
        <p class="note">{t.disclaimerAllergy}</p>
      </div>
    </article>
  );
}
