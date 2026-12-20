import type { PlanResult } from "@muepordee/engine";
import { shoppingListText, formatBaht } from "@muepordee/engine";
import type { MealType, Recipe } from "@muepordee/schema";
import type { Lang } from "./copy.ts";
import { COPY } from "./copy.ts";
import { ShoppingChecklist } from "./ShoppingChecklist.tsx";

interface Props {
  result: PlanResult;
  recipesById: ReadonlyMap<string, Recipe>;
  budget: number;
  lang: Lang;
  /** Keys "day/slot" of kept meals. */
  locks?: ReadonlySet<string>;
  onSwap?: (day: number, slot: number) => void;
  onToggleLock?: (day: number, slot: number) => void;
  notice?: string | null;
  onOpenRecipe?: (recipeId: string) => void;
  checked?: ReadonlySet<string>;
  onToggleCheck?: (itemId: string) => void;
  onCopy?: () => void;
  copied?: boolean;
}

export function PlanView({ result, recipesById, budget, lang, locks, onSwap, onToggleLock, notice, onOpenRecipe, checked, onToggleCheck, onCopy, copied }: Props) {
  const t = COPY[lang];
  const mealLabel: Record<MealType, string> = { breakfast: t.mealBreakfast, main: t.mealMain, snack: t.mealSnack };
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
      </section>
    );
  }
  if (result.status === "no_recipes") {
    return (
      <p class="card error" role="alert">
        {result.meal_type === "breakfast" ? t.noBreakfast : t.noRecipesAllergy}
      </p>
    );
  }
  if (result.status === "invalid_request") return <p class="card error">{t.genericError}</p>;

  const total = result.status === "ok" ? result.total_thb : result.shopping.total_thb;
  const pct = Math.min(100, Math.max(0, Math.round((total / budget) * 100)));
  const days = [...new Set(result.meals.map((m) => m.day))];
  return (
    <div>
      <h2>{t.planTitle}</h2>
      {notice && (
        <p class="card error" role="status">
          {notice}
        </p>
      )}
      {result.status === "insufficient_budget" ? (
        <p class="card error" role="alert">
          {t.overBudget}: {t.short} {formatBaht(result.shortfall_thb)}
        </p>
      ) : (
        <p class="card">
          <span class="chip">{t.withinBudget}</span> {t.left} {formatBaht(result.budget_left_thb)}
        </p>
      )}
      <div class="meter" role="img" aria-label={`${pct}%`}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <p class="sub">
        {t.totalLabel} {formatBaht(total)} · {t.approxPrice}
      </p>
      <h2>{t.menu}</h2>
      {result.meals.some((m) => recipesById.get(m.recipe_id)?.tested_in_kitchen === false) && (
        <p class="sub">{t.notCookedYet}</p>
      )}
      {days.map((d) => (
        <section class="card" key={d}>
          <h3>
            {t.day} {d + 1}
          </h3>
          <ul class="plain">
            {result.meals
              .filter((m) => m.day === d)
              .map((m) => {
                const r = recipesById.get(m.recipe_id);
                const kept = locks?.has(`${m.day}/${m.slot}`) === true;
                return (
                  <li key={`${m.day}-${m.slot}`}>
                    <span class="chip">{mealLabel[m.meal_type]}</span> {r ? (lang === "th" ? r.name_th : r.name_en) : m.recipe_id}
                    {(onSwap || onToggleLock || onOpenRecipe) && (
                      <span class="actions">
                        {onOpenRecipe && (
                          <button type="button" class="btn ghost" onClick={() => onOpenRecipe(m.recipe_id)}>
                            {t.openRecipe}
                          </button>
                        )}
                        {onToggleLock && (
                          <button type="button" class="btn ghost" aria-pressed={kept} onClick={() => onToggleLock(m.day, m.slot)}>
                            {kept ? t.unlockMeal : t.lockMeal}
                          </button>
                        )}
                        {onSwap && !kept && (
                          <button type="button" class="btn ghost" onClick={() => onSwap(m.day, m.slot)}>
                            {t.reroll}
                          </button>
                        )}
                      </span>
                    )}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
      <h2>{t.shopping}</h2>
      <section class="card">
        {onToggleCheck && onCopy ? (
          <ShoppingChecklist
            list={result.shopping}
            checked={checked ?? new Set()}
            lang={lang}
            onToggle={onToggleCheck}
            onCopy={onCopy}
            {...(copied === undefined ? {} : { copied })}
          />
        ) : (
          <pre class="list">{shoppingListText(result.shopping)}</pre>
        )}
        <p class="sub">{t.approxPrice}</p>
        <p class="sub">{t.allergyLabelWarn}</p>
      </section>
    </div>
  );
}
