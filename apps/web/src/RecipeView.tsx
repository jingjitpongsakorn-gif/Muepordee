import { useState } from "preact/hooks";
import { formatGrams, toolNeeds } from "@muepordee/engine";
import type { KitchenTool, Recipe } from "@muepordee/schema";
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
  /** How many days one cooking covers ("cook once, eat for days"). */
  potDays?: number;
  onBack?: () => void;
}

export function RecipeView({ recipe, lang, initialPortions = 1, potDays = 1, onBack }: Props) {
  const t = COPY[lang];
  const most = Math.max(20, initialPortions);
  const names = (group: readonly KitchenTool[]) => group.map((tool) => t.toolNames[tool]).join(` ${t.or} `);
  const needs = toolNeeds(recipe);
  const last = needs.at(-1);
  // The rice group comes last, after what the dish itself needs. On its own it is rice for a no-heat dish.
  const rice = last?.join() === "rice_cooker,pot" && (needs.length > 1 || recipe.appliances.includes("no_cook")) ? last : null;
  const dish = rice ? needs.slice(0, -1) : needs;
  const [portions, setPortions] = useState(Math.max(0.5, initialPortions));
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
            <p>{recipe.ready_made ? t.readyBadge : `${recipe.time_minutes.total} ${t.minutesUnit}`}</p>
          </div>
          <FoodArt recipe={recipe} />
        </div>
      </header>
      <div class="sheet">
        <Stepper t={t} label={t.portions} hint={t.portionsHint} value={portions} min={0.5} max={most} step={0.5} onChange={setPortions} />
        {potDays > 1 && (
          <p class="note lock">
            {`${t.potSize[0]} ${potDays} ${t.potSize[1]}`} {t.potSafety}
          </p>
        )}
        <h2>{t.toolsTitle}</h2>
        <p>
          {t.toolsDish}: {dish.map(names).join(" + ") || t.kitNone}
          {rice && (
            <>
              <br />
              {t.toolsRice}: {names(rice)}
            </>
          )}
        </p>
        <h2>{recipe.ready_made ? t.readyBuy : t.ingredientsTitle}</h2>
        <ul class="plain ledger ingredients">
          {items.map((i) => (
            <li key={i.item_id}>
              <span>{i.name_th}</span> <b>{formatGrams(scaleGrams(i.grams, portions))}</b>
            </li>
          ))}
        </ul>
        <h2>{t.stepsTitle}</h2>
        <ol class="method">
          {(recipe.ready_made ? t.readySteps : recipe.steps_th).map((s, n) => (
            <li key={n}>{s}</li>
          ))}
        </ol>
        {recipe.ready_made ? (
          <p class="note lock">{t.readySample}</p>
        ) : (
          <div class="timers">
            <RecipeTimer minutes={recipe.time_minutes.prep} label={t.timerPrep} lang={lang} />
            <RecipeTimer minutes={recipe.time_minutes.cook} label={t.timerCook} lang={lang} />
          </div>
        )}
        {!recipe.tested_in_kitchen && !recipe.ready_made && <p class="note">{t.notCookedYet}</p>}
        <p class="note">{t.disclaimerRecipe}</p>
        <p class="note">{t.disclaimerAllergy}</p>
      </div>
    </article>
  );
}
