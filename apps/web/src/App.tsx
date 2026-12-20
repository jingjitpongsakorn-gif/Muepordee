import { useState } from "preact/hooks";
import { generatePlan, type PlanResult } from "@muepordee/engine";
import type { PlanRequest } from "@muepordee/schema";
import { COPY, type Lang } from "./copy.ts";
import { demoPriceBook, RECIPES, USING_SAMPLE_PRICES } from "./demo-data.ts";
import { PlanView } from "./PlanView.tsx";
import { buildRequest, DEFAULT_FORM, type FormErrors, type FormValues } from "./request.ts";

const BY_ID = new Map(RECIPES.map((r) => [r.id, r]));
const PRICES = demoPriceBook(RECIPES);

export function App({ initialLang = "th" }: { initialLang?: Lang }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [form, setForm] = useState<FormValues>(DEFAULT_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [result, setResult] = useState<{ plan: PlanResult; request: PlanRequest } | null>(null);
  const t = COPY[lang];

  const set = (k: keyof FormValues) => (e: Event) =>
    setForm({ ...form, [k]: (e.target as HTMLInputElement | HTMLSelectElement).value });

  const submit = (e: Event) => {
    e.preventDefault();
    const built = buildRequest(form);
    if (!built.ok) {
      setErrors(built.errors);
      setResult(null);
      return;
    }
    setErrors({});
    setResult({ plan: generatePlan(RECIPES, PRICES, built.request), request: built.request });
  };

  return (
    <main lang={lang}>
      <button class="btn" type="button" onClick={() => setLang(lang === "th" ? "en" : "th")}>
        {lang === "th" ? "EN" : "ไทย"}
      </button>
      <h1>{t.appName}</h1>
      <p class="sub">{t.tagline}</p>
      {USING_SAMPLE_PRICES && (
        <p class="banner" role="note">
          {t.samplePrices}
        </p>
      )}
      <form class="card" onSubmit={submit} noValidate>
        <label class="field">
          <span>{t.budget}</span>
          <input inputMode="decimal" value={form.budget} onInput={set("budget")} aria-invalid={errors.budget === true} />
          {errors.budget && <p class="error">{t.errBudget}</p>}
        </label>
        <div class="row">
          <label class="field">
            <span>{t.people}</span>
            <input inputMode="numeric" value={form.people} onInput={set("people")} aria-invalid={errors.people === true} />
            {errors.people && <p class="error">{t.errPeople}</p>}
          </label>
          <label class="field">
            <span>{t.days}</span>
            <input inputMode="numeric" value={form.days} onInput={set("days")} aria-invalid={errors.days === true} />
            {errors.days && <p class="error">{t.errDays}</p>}
          </label>
        </div>
        <label class="field">
          <span>{t.meals}</span>
          <select value={form.meals} onChange={set("meals")}>
            {([1, 2, 3] as const).map((n) => (
              <option key={n} value={String(n)}>
                {t.mealsOpt[n]}
              </option>
            ))}
          </select>
        </label>
        <label class="field">
          <span>{t.allergies}</span>
          <input value={form.allergies} onInput={set("allergies")} />
        </label>
        <p class="sub">{t.allergiesHint}</p>
        <label class="field">
          <span>{t.dislikes}</span>
          <input value={form.dislikes} onInput={set("dislikes")} />
        </label>
        <button class="btn" type="submit">
          {t.submit}
        </button>
      </form>
      {result && <PlanView result={result.plan} recipesById={BY_ID} budget={result.request.budget_thb} lang={lang} />}
    </main>
  );
}
