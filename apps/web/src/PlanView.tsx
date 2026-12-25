import { useState } from "preact/hooks";
import type { PlanResult } from "@muepordee/engine";
import { batchDays, formatBaht } from "@muepordee/engine";
import type { PlannedMeal, Recipe } from "@muepordee/schema";
import { BowlMeter, FoodArt, Icon } from "./art.tsx";
import { COPY, type CopyText, type Lang } from "./copy.ts";
import type { Step } from "./nav.ts";

export type Planned = Extract<PlanResult, { status: "ok" | "insufficient_budget" }>;

export const isPlanned = (r: PlanResult): r is Planned => r.status === "ok" || r.status === "insufficient_budget";

/** No plan could be made. Says why and opens the answer that has to change. */
export function PlanProblem({ result, lang, onEdit }: { result: Exclude<PlanResult, Planned>; lang: Lang; onEdit?: (step: Step) => void }) {
  const t = COPY[lang];
  const fix = (step: Step, label: string) =>
    onEdit && (
      <button type="button" class="btn big" onClick={() => onEdit(step)}>
        {label}
      </button>
    );
  if (result.status === "unresolved_allergen") {
    return (
      <section class="card" role="alert">
        <p class="error">{t.unresolved}</p>
        <ul class="plain">
          {result.unresolved.map((u) => (
            <li key={u.term}>{u.term}</li>
          ))}
        </ul>
        <p>{t.allergiesUnknownHelp}</p>
        <p>{t.unresolvedHint}</p>
        {fix("allergies", t.fixAllergies)}
      </section>
    );
  }
  return (
    <section class="card" role="alert">
      <p class="error">
        {result.status === "invalid_request" ? t.genericError : { breakfast: t.noBreakfast, snack: t.noSnack, main: t.noRecipesAllergy }[result.meal_type]}
      </p>
      {fix("summary", t.fixLimits)}
    </section>
  );
}

/** Spent against the budget, in one glance: the bowl fills up as the money is used. */
export function BudgetPanel({ result, budget, lang, onEdit }: { result: Planned; budget: number; lang: Lang; onEdit?: (step: Step) => void }) {
  const t = COPY[lang];
  const over = result.status === "insufficient_budget";
  const total = over ? result.shopping.total_thb : result.total_thb;
  const pct = Math.max(0, Math.round((total / budget) * 100));
  return (
    <section class="spend" data-over={over}>
      <BowlMeter percent={pct} />
      <p class="spend-total">
        <b>{formatBaht(total)}</b> <span>{`${t.outOf} ${formatBaht(budget)} ${t.baht}`}</span>
      </p>
      {over ? (
        <p role="alert" class="spend-line">
          {t.short} {formatBaht(result.shortfall_thb)} {t.baht}
        </p>
      ) : (
        <p class="spend-line">
          {t.left} {formatBaht(result.budget_left_thb)} {t.baht}
        </p>
      )}
      <p class="spend-note">{t.approxPrice}</p>
      {over && onEdit && (
        <button type="button" class="btn light" onClick={() => onEdit("budget")}>
          {t.fixBudget}
        </button>
      )}
    </section>
  );
}

/** Lunch and dinner by name when a day has two main meals, and which snack it is. */
export function mealLabel(meal: PlannedMeal, dayMeals: readonly PlannedMeal[], t: CopyText): string {
  if (meal.meal_type === "breakfast") return t.mealBreakfast;
  if (meal.meal_type === "snack") {
    // With one snack a day it is the afternoon one.
    return dayMeals.some((m) => m.meal_type === "snack" && m.slot > meal.slot) ? t.mealSnackMorning : t.mealSnackAfternoon;
  }
  const mains = dayMeals.filter((m) => m.meal_type === "main").sort((a, b) => a.slot - b.slot);
  if (mains.length !== 2) return t.mealMain;
  return mains[0] === meal ? t.mealLunch : t.mealDinner;
}

/** What came out of the wanted cooking style, also when the limits left nothing for it. */
export function styleText({ style, meals }: Pick<Planned, "style" | "meals">, t: CopyText): string {
  if (!style) return "";
  const name = t.styles[style.id][0];
  if (style.matched === 0) return `${name}: ${t.styleNone}`;
  const count = meals.filter((m) => m.meal_type !== "snack").length;
  return `${name} ${style.matched} ${t.outOfMeals} ${count} ${t.mealsUnit}${count < meals.length ? ` ${t.withoutSnacks}` : ""}`;
}

interface MenuProps {
  result: Planned;
  recipesById: ReadonlyMap<string, Recipe>;
  lang: Lang;
  /** Keys "day/slot" of kept meals. */
  locks: ReadonlySet<string>;
  /** One big pot covers several days. */
  batch?: boolean;
  /** The user asked for frozen ready meals. */
  wantsReady?: boolean;
  onSwap: (day: number, slot: number) => void;
  onToggleLock: (day: number, slot: number) => void;
  onOpenRecipe: (recipeId: string) => void;
  initialDay?: number;
}

/** The menu, one day at a time. */
export function MenuView({ result, recipesById, lang, locks, batch = false, wantsReady = false, onSwap, onToggleLock, onOpenRecipe, initialDay = 0 }: MenuProps) {
  const t = COPY[lang];
  const days = [...new Set(result.meals.map((m) => m.day))];
  const [picked, setPicked] = useState(initialDay);
  const day = days.includes(picked) ? picked : 0;
  const meals = result.meals.filter((m) => m.day === day);
  const hasReady = result.meals.some((m) => recipesById.get(m.recipe_id)?.ready_made);
  const potText = (m: PlannedMeal): string | null => {
    const { first, last } = batchDays(result.meals, m);
    if (!batch || first === last) return null;
    return m.day === first ? `${t.potCook} ${last + 1}` : `${t.potReheat} ${first + 1}`;
  };
  return (
    <section>
      <h2 class="sr">{t.menu}</h2>
      {days.length > 1 && (
        <div class="days">
          {days.map((d) => (
            <button key={d} type="button" aria-pressed={d === day} onClick={() => setPicked(d)}>
              <small>{t.day}</small>
              {d + 1}
            </button>
          ))}
        </div>
      )}
      {result.style && <p class="style-note">{styleText(result, t)}</p>}
      {wantsReady && !hasReady && <p class="style-note">{t.readyNone}</p>}
      {meals.map((m) => {
        const r = recipesById.get(m.recipe_id);
        const pot = potText(m);
        const kept = locks.has(`${m.day}/${m.slot}`);
        if (!r) return null;
        return (
          <article class="meal" key={`${m.day}-${m.slot}-${m.recipe_id}`}>
            <button type="button" class="meal-open" onClick={() => onOpenRecipe(m.recipe_id)}>
              <FoodArt recipe={r} />
              <span>
                <small>{mealLabel(m, meals, t)}</small>
                <b>{lang === "th" ? r.name_th : r.name_en}</b>
                <span class="meal-meta">
                  {r.ready_made ? t.readyBadge : `${r.time_minutes.total} ${t.minutesUnit}`}
                  <span class="link">{r.ready_made ? t.readyOpen : t.openRecipe}</span>
                </span>
              </span>
            </button>
            {pot && <p class="pot-note">{pot}</p>}
            <div class="meal-actions">
              <button type="button" aria-pressed={kept} onClick={() => onToggleLock(m.day, m.slot)}>
                {kept ? t.unlockMeal : t.lockMeal}
              </button>
              {!kept && (
                <button type="button" onClick={() => onSwap(m.day, m.slot)}>
                  <Icon name="swap" />
                  {t.reroll}
                </button>
              )}
            </div>
          </article>
        );
      })}
      {batch && result.meals.some((m) => potText(m)) && <p class="note">{t.potSafety}</p>}
      {hasReady && <p class="note">{t.readySample}</p>}
      {result.meals.some((m) => recipesById.get(m.recipe_id)?.tested_in_kitchen === false && !recipesById.get(m.recipe_id)?.ready_made) && <p class="note">{t.notCookedYet}</p>}
    </section>
  );
}
