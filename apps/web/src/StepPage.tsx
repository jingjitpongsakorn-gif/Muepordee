import { useEffect, useRef, useState } from "preact/hooks";
import { COOK_STYLES, fitsTools, matchesStyle, unusedDislikes } from "@muepordee/engine";
import type { CookStyle, DietStyle, KitchenTool, Recipe } from "@muepordee/schema";
import { Icon, Pinto, Plates, ReadyArt, StyleArt, ToolArt } from "./art.tsx";
import { Checks, Choices, Pick, Stepper } from "./controls.tsx";
import { COPY, type CopyText, type Lang } from "./copy.ts";
import { PantryStep, pantryText } from "./PantryStep.tsx";
import { stepNumber, STEPS, type Step } from "./nav.ts";
import { buildRequest, joinPicks, KIT_GROUPS, KIT_PRESETS, kitTools, MAX_DAYS, MAX_PEOPLE, MEAL_COUNTS, mealsOf, splitPicks, splitTerms, styleOf, suggestBudget, toggleTool, unknownAllergies, type FormValues } from "./request.ts";

/** The five allergy groups the data covers. The Thai word is what the engine reads. */
export const ALLERGY_PICKS = ["ไข่", "กลูเตน", "ถั่วเหลือง", "ปลา", "กุ้ง"] as const;
export const DISLIKE_PICKS = ["ผักชี", "เห็ด", "มะเขือเทศ", "หอมหัวใหญ่", "พริกขี้หนู", "กุ้ง", "ปลา", "เต้าหู้", "ขิง"] as const;

interface Props {
  step: Step;
  form: FormValues;
  lang: Lang;
  recipes: readonly Recipe[];
  /** Our server. Without one the home food page has no photo button. */
  apiUrl?: string | undefined;
  /** Opened from the summary to change one answer: the button goes back there. */
  edit?: boolean;
  canGoBack?: boolean;
  onChange: (patch: Partial<FormValues>) => void;
  onNext: () => void;
  onBack: () => void;
  onEdit: (step: Step) => void;
  onToggleLang: () => void;
}

/** One question per page. The coloured top asks, the part below answers, the button moves on. */
export function StepPage(props: Props) {
  const { step, form, lang, recipes, edit = false, canGoBack = false, onNext, onBack, onToggleLang } = props;
  const t = COPY[lang];
  const [error, setError] = useState<string | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const problemBox = useRef<HTMLParagraphElement>(null);
  const first = useRef(true);
  const number = stepNumber(step);

  // A new page starts at the top and is read out by screen readers.
  useEffect(() => {
    setError(null);
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [step]);

  // The button is at the bottom of a phone screen, so bring the reason into view.
  useEffect(() => {
    if (error) problemBox.current?.scrollIntoView({ block: "center" });
  }, [error]);

  const next = (e: Event) => {
    e.preventDefault();
    const problem = stepProblem(step, form, recipes, t);
    setError(problem);
    if (!problem) onNext();
  };

  const noAllergy = step === "allergies" && form.allergies.trim() === "";
  const noPantry = step === "pantry" && form.pantry === "";
  const button = step === "summary" ? t.submit : edit ? t.stepSave : noAllergy ? t.stepNoAllergy : noPantry ? t.stepNoPantry : t.stepNext;
  const [heading, sub] = t.steps[step];

  return (
    <form class="steps" data-step={step} onSubmit={next} noValidate>
      <header class="hero">
        <div class="topbar">
          {canGoBack ? (
            <button type="button" class="round" aria-label={t.back} onClick={onBack}>
              <Icon name="back" />
            </button>
          ) : (
            <span class="brand">{t.appName}</span>
          )}
          <button type="button" class="lang" onClick={onToggleLang}>
            {t.langSwitch}
          </button>
        </div>
        <div class="ask">
          <div>
            <p class="count">
              {number}/{STEPS.length}
            </p>
            <h1 ref={title} tabIndex={-1}>
              {heading}
            </h1>
            <p>{sub}</p>
          </div>
          <Pinto tiers={number - 1} closed={step === "summary"} />
        </div>
      </header>
      <div class="sheet" key={step}>
        {error && (
          <p ref={problemBox} class="error" role="alert">
            {error}
          </p>
        )}
        <Answer {...props} t={t} />
      </div>
      <footer class="dock">
        <button class="btn big" type="submit">
          {button}
        </button>
      </footer>
    </form>
  );
}

/** Why this page cannot be left yet, or null. */
export function stepProblem(step: Step, form: FormValues, recipes: readonly Recipe[], t: CopyText): string | null {
  const built = buildRequest(form);
  if (!built.ok) {
    if (step === "people" && built.errors.people) return t.errPeople;
    if (step === "days" && built.errors.days) return t.errDays;
    if (step === "budget" && built.errors.budget) return t.errBudget;
  }
  if (step === "allergies") {
    const unknown = unknownAllergies(form.allergies, recipes);
    if (unknown.length > 0) return `${t.unresolved} ${unknown.join(", ")}. ${t.allergiesUnknownHelp}`;
  }
  return null;
}

/** Below this many main dishes the same food comes back often, so the kitchen page says so. */
const FEW_MAINS = 7;

/** How many dishes this kitchen can make. Snacks only count when the plan has them. */
export function cookable(kit: string, recipes: readonly Recipe[], snacks = false): { dishes: number; mains: number; total: number } {
  const tools = kitTools(kit);
  const planned = recipes.filter((r) => snacks || r.meal_type !== "snack");
  const fits = planned.filter((r) => fitsTools(r, tools));
  return { dishes: fits.length, mains: fits.filter((r) => r.meal_type === "main").length, total: planned.length };
}

/** Rice on the side needs one of these. */
const COOKS_RICE: readonly KitchenTool[] = ["rice_cooker", "pot", "electric_pot", "multi_cooker"];

/** How many dishes of this style the kitchen can make. */
export const styleDishes = (style: CookStyle, kit: string, recipes: readonly Recipe[]): number =>
  recipes.filter((r) => matchesStyle(r, style) && fitsTools(r, kitTools(kit))).length;

function Answer({ step, form, lang, recipes, apiUrl, t, onChange, onEdit }: Props & { t: CopyText }) {
  const adults = Number(form.adults);
  const children = Number(form.children);
  const days = Number(form.days);

  if (step === "people") {
    return (
      <>
        <Stepper t={t} label={t.adults} hint={t.adultsHint} value={adults} min={1} max={MAX_PEOPLE - children} onChange={(n) => onChange({ adults: String(n) })} />
        <Stepper t={t} label={t.children} hint={t.childrenHint} value={children} min={0} max={MAX_PEOPLE - adults} onChange={(n) => onChange({ children: String(n) })} />
        <Plates adults={adults} children={children} />
        <p class="note">{t.childrenNote}</p>
      </>
    );
  }
  if (step === "days") {
    return (
      <>
        <Stepper t={t} label={t.daysLabel} value={days} min={1} max={MAX_DAYS} onChange={(n) => onChange({ days: String(n) })} />
        <div class="picks">
          {[3, 5, 7, 14].map((n) => (
            <Pick key={n} on={days === n} onClick={() => onChange({ days: String(n) })}>
              {n} {t.daysUnit}
            </Pick>
          ))}
        </div>
        <Choices
          name="meals"
          legend={t.meals}
          value={form.meals}
          onChange={(meals) => onChange({ meals })}
          options={MEAL_COUNTS.map((n) => ({ value: String(n), title: t.mealsPick[n][0], hint: t.mealsPick[n][1] }))}
        />
      </>
    );
  }
  if (step === "budget") {
    const budget = Number(form.budget);
    const move = (by: number) => onChange({ budget: String(Math.max(50, (Number.isFinite(budget) ? budget : 0) + by)) });
    const quick = [...new Set([70, 100, 150].map((perDay) => String(suggestBudget(form, perDay))))];
    return (
      <>
        <div class="money">
          <button type="button" class="round" aria-label={`${t.less} 50`} onClick={() => move(-50)}>
            <Icon name="minus" />
          </button>
          <label>
            <input inputMode="decimal" autoComplete="off" maxLength={7} value={form.budget} aria-label={t.budget} onInput={(e) => onChange({ budget: (e.target as HTMLInputElement).value })} />
            <span>{t.baht}</span>
          </label>
          <button type="button" class="round" aria-label={`${t.more} 50`} onClick={() => move(50)}>
            <Icon name="plus" />
          </button>
        </div>
        <div class="picks center">
          {quick.map((q) => (
            <Pick key={q} on={form.budget === q} onClick={() => onChange({ budget: q })}>
              {Number(q).toLocaleString("en-US")}
            </Pick>
          ))}
        </div>
        {budget > 0 && days > 0 && (
          <p class="note center">
            {t.perDayBefore} <b>{Math.round(budget / days).toLocaleString("en-US")}</b> {t.perDayAfter}
          </p>
        )}
      </>
    );
  }
  if (step === "kitchen") {
    const snacks = mealsOf(form) > 3;
    const has = kitTools(form.kit);
    const can = cookable(form.kit, recipes, snacks);
    // What one more tool would add to this kitchen, so nobody has to guess what is worth ticking.
    const gain = (tool: KitchenTool): string | undefined => {
      const n = has.includes(tool) ? 0 : cookable(toggleTool(form.kit, tool), recipes, snacks).dishes - can.dishes;
      return n > 0 ? `${t.kitGain[0]} ${n} ${t.kitGain[n === 1 ? 1 : 2]}` : undefined;
    };
    return (
      <>
        <div class="picks">
          <Pick on={form.kit === KIT_PRESETS.dorm} onClick={() => onChange({ kit: KIT_PRESETS.dorm })}>
            {t.kitDormTitle}
          </Pick>
          <Pick on={form.kit === KIT_PRESETS.noStove} onClick={() => onChange({ kit: KIT_PRESETS.noStove })}>
            {t.kitNoStoveTitle}
          </Pick>
          <Pick on={form.kit === KIT_PRESETS.full} onClick={() => onChange({ kit: KIT_PRESETS.full })}>
            {t.kitFullTitle}
          </Pick>
        </div>
        <p class="note kit-count" role="status">
          <span>
            {t.kitCount[0]} <b>{can.dishes}</b> {t.kitCount[1]} {can.total} {t.kitCount[2]}
          </span>
        </p>
        {!has.some((x) => COOKS_RICE.includes(x)) ? <p class="note">{t.kitNoRice}</p> : can.mains < FEW_MAINS && <p class="note">{t.kitFew}</p>}
        <p class="kit-pick">{t.kitPick}</p>
        {KIT_GROUPS.map((group, i) => (
          <Checks
            key={i}
            legend={t.kitGroups[i] ?? ""}
            values={has}
            onToggle={(tool) => onChange({ kit: toggleTool(form.kit, tool) })}
            options={group.map((tool) => ({ value: tool, title: t.toolNames[tool], hint: t.toolHints[tool], extra: gain(tool), art: <ToolArt tool={tool} /> }))}
          />
        ))}
      </>
    );
  }
  if (step === "style") {
    const styles = (["any", ...COOK_STYLES] as const).filter((s) => s !== "batch" || days > 1);
    const picked = styleOf(form);
    const few = picked === "any" || picked === "batch" ? FEW_MAINS : styleDishes(picked, form.kit, recipes);
    return (
      <>
        <Choices<CookStyle | "any">
          name="style"
          legend={t.stylePick}
          value={picked}
          onChange={(style) => onChange({ style })}
          options={styles.map((s) => ({ value: s, title: t.styles[s][0], hint: t.styles[s][1], art: <StyleArt style={s} /> }))}
        />
        {few < FEW_MAINS && (
          <p class="note" role="status">
            {t.styleFew[0]} <b>{few}</b>
            {lang === "th" ? " " : ""}
            {t.styleFew[1]}
          </p>
        )}
        <Checks
          legend={t.readyLegend}
          values={form.ready === "yes" ? ["ready"] : []}
          onToggle={() => onChange({ ready: form.ready === "yes" ? "no" : "yes" })}
          options={[{ value: "ready", title: t.readyTitle, hint: t.readyHint, art: <ReadyArt /> }]}
        />
        {form.ready === "yes" && <p class="note">{t.readyRules}</p>}
      </>
    );
  }
  if (step === "diet") {
    const notFound = unusedDislikes(splitTerms(form.dislikes), recipes);
    return (
      <>
        <Choices<DietStyle>
          name="diet"
          legend={t.dietTitle}
          value={form.diet}
          onChange={(diet) => onChange({ diet })}
          options={[
            { value: "any", title: t.dietNone },
            { value: "no_pork", title: t.dietNoPork },
            { value: "vegetarian", title: t.dietVeg },
          ]}
        />
        <PickList key="dislikes" title={t.dislikesTitle} known={DISLIKE_PICKS} names={t.dislikeNames} value={form.dislikes} label={t.dislikesOther} placeholder={t.dislikesPlaceholder} onChange={(dislikes) => onChange({ dislikes })} />
        {notFound.length > 0 && <p class="note" role="status">{t.foodNotFound.replace("{x}", notFound.join(", "))}</p>}
      </>
    );
  }
  if (step === "allergies") {
    return (
      <>
        <PickList key="allergies" title={t.allergiesPick} known={ALLERGY_PICKS} names={t.allergyNames} value={form.allergies} label={t.allergiesOther} placeholder={t.allergiesPlaceholder} onChange={(allergies) => onChange({ allergies })} />
        <p class="note">{t.allergiesUnknownHelp}</p>
        <p class="note lock">{t.privacy}</p>
        <p class="note">{t.disclaimerAllergy}</p>
      </>
    );
  }
  if (step === "pantry") return <PantryStep value={form.pantry} lang={lang} apiUrl={apiUrl} onChange={(pantry) => onChange({ pantry })} />;
  return <Summary form={form} lang={lang} onEdit={onEdit} />;
}

/** Buttons for the common words plus a box for anything else. Both end up in one comma separated text. */
function PickList({ title, known, names, value, label, placeholder, onChange }: {
  title: string;
  known: readonly string[];
  names: readonly string[];
  value: string;
  label: string;
  placeholder: string;
  onChange: (text: string) => void;
}) {
  const [start] = useState(() => splitPicks(value, known));
  const [picked, setPicked] = useState<readonly string[]>(start.picked);
  const [typed, setTyped] = useState(start.typed);
  const toggle = (word: string) => {
    const next = picked.includes(word) ? picked.filter((w) => w !== word) : [...picked, word];
    setPicked(next);
    onChange(joinPicks(next, typed));
  };
  return (
    <fieldset class="choices">
      <legend>{title}</legend>
      <div class="picks">
        {known.map((w, i) => (
          <Pick key={w} on={picked.includes(w)} onClick={() => toggle(w)}>
            {names[i]}
          </Pick>
        ))}
      </div>
      <label class="field">
        <span>{label}</span>
        <input
          value={typed}
          placeholder={placeholder}
          autoComplete="off"
          onInput={(e) => {
            const text = (e.target as HTMLInputElement).value;
            setTyped(text);
            onChange(joinPicks(picked, text));
          }}
        />
      </label>
    </fieldset>
  );
}

/** Words as people read them: a button word is shown in the current language, a typed word as typed. */
function wordsFor(text: string, known: readonly string[], names: readonly string[]): string {
  const s = splitPicks(text, known);
  return [...s.picked.map((w) => names[known.indexOf(w)] ?? w), ...(s.typed ? [s.typed] : [])].join(", ");
}

/** "2 ผู้ใหญ่ 1 เด็ก": used on the summary and on the plan page. */
export function peopleText(form: Pick<FormValues, "adults" | "children">, t: CopyText): string {
  const kids = Number(form.children);
  return `${t.adults} ${form.adults}${kids > 0 ? ` · ${t.children} ${kids}` : ""}`;
}

function Summary({ form, lang, onEdit }: { form: FormValues; lang: Lang; onEdit: (s: Step) => void }) {
  const t = COPY[lang];
  const diet = { any: t.dietNone, no_pork: t.dietNoPork, vegetarian: t.dietVeg }[form.diet];
  const dislikes = wordsFor(form.dislikes, DISLIKE_PICKS, t.dislikeNames);
  const kit = form.kit === KIT_PRESETS.full ? t.kitFullTitle : kitTools(form.kit).map((x) => t.toolNames[x]).join(", ") || t.kitNone;
  const rows: [Step, string, string][] = [
    ["people", t.people, peopleText(form, t)],
    ["days", t.daysLabel, `${form.days} ${t.daysUnit} · ${t.mealsPick[mealsOf(form)][0]}`],
    ["budget", t.budgetShort, `${Number(form.budget).toLocaleString("en-US")} ${t.baht}`],
    ["kitchen", t.kitTitle, kit],
    ["style", t.styleTitle, `${t.styles[styleOf(form)][0]}${form.ready === "yes" ? ` · ${t.readyShort}` : ""}`],
    ["diet", t.dietTitle, dislikes ? `${diet} · ${t.dislikes} ${dislikes}` : diet],
    ["allergies", t.allergyShort, wordsFor(form.allergies, ALLERGY_PICKS, t.allergyNames) || t.noneWord],
    ["pantry", t.pantryShort, pantryText(form.pantry, lang) ?? t.noneWord],
  ];
  return (
    <>
      <ul class="summary">
        {rows.map(([step, label, value]) => (
          <li key={step}>
            <button type="button" onClick={() => onEdit(step)}>
              <span>
                <small>{label}</small>
                <b>{value}</b>
              </span>
              <span class="change">{t.change}</span>
            </button>
          </li>
        ))}
      </ul>
      <p class="note">{t.disclaimerAllergy}</p>
    </>
  );
}
