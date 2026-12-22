import { useEffect, useState } from "preact/hooks";
import { generatePlan, shoppingListText, type PlanResult } from "@muepordee/engine";
import type { PlanRequest, Recipe } from "@muepordee/schema";
import { COPY, type Lang } from "./copy.ts";
import { demoPriceBook, RECIPES, USING_SAMPLE_PRICES } from "./demo-data.ts";
import { clearState, loadState, restorePlan, saveState } from "./persist.ts";
import { RecipeView } from "./RecipeView.tsx";
import { PlanView } from "./PlanView.tsx";
import { swapMeal } from "./swap.ts";
import { ChatBox, type ChatLine } from "./ChatBox.tsx";
import { applyChat, readMessage } from "./chat.ts";
import { buildRequest, DEFAULT_FORM, type FormErrors, type FormValues } from "./request.ts";

const BY_ID = new Map(RECIPES.map((r) => [r.id, r]));
const PRICES = demoPriceBook(RECIPES);

export function App({ initialLang = "th", chatApiUrl }: { initialLang?: Lang; chatApiUrl?: string | undefined }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [form, setForm] = useState<FormValues>(DEFAULT_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [result, setResult] = useState<{ plan: PlanResult; request: PlanRequest } | null>(null);
  const [locks, setLocks] = useState<ReadonlySet<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [chatLines, setChatLines] = useState<ChatLine[]>([]);
  const [chatBusy, setChatBusy] = useState(false);
  const t = COPY[lang];

  // Restore the saved plan on this device (works offline).
  useEffect(() => {
    void loadState().then((saved) => {
      if (!saved) return;
      const plan = restorePlan(RECIPES, PRICES, saved);
      if (plan.status !== "ok" && plan.status !== "insufficient_budget") return;
      setForm(saved.form);
      setLocks(new Set(saved.locks));
      setChecked(new Set(saved.checked));
      setResult({ plan, request: saved.request });
    });
  }, []);

  // Save after every change. Allergy words stay on this device.
  useEffect(() => {
    if (!result || (result.plan.status !== "ok" && result.plan.status !== "insufficient_budget")) return;
    void saveState({
      version: 1,
      form,
      request: result.request,
      meals: result.plan.meals.map((m) => ({ day: m.day, slot: m.slot, recipe_id: m.recipe_id })),
      locks: [...locks],
      checked: [...checked],
    }).catch(() => undefined);
  }, [result, locks, checked, form]);

  const startOver = () => {
    setResult(null);
    setOpenId(null);
    setLocks(new Set());
    setChecked(new Set());
    setNotice(null);
    setChatLines([]);
    void clearState().catch(() => undefined);
  };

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
    setLocks(new Set());
    setChecked(new Set());
    setOpenId(null);
    setNotice(null);
    setResult({ plan: generatePlan(RECIPES, PRICES, built.request), request: built.request });
  };

  const toggleCheck = (id: string) => {
    const next = new Set(checked);
    if (!next.delete(id)) next.add(id);
    setChecked(next);
    setCopied(false);
  };

  const copyList = () => {
    if (!result || (result.plan.status !== "ok" && result.plan.status !== "insufficient_budget")) return;
    const text = shoppingListText(result.plan.shopping, checked);
    void navigator.clipboard
      ?.writeText(text)
      .then(() => setCopied(true))
      .catch(() => setNotice(t.genericError));
  };

  const toggleLock = (day: number, slot: number) => {
    const next = new Set(locks);
    const key = `${day}/${slot}`;
    if (!next.delete(key)) next.add(key);
    setLocks(next);
  };

  const swap = (day: number, slot: number) => {
    if (!result || (result.plan.status !== "ok" && result.plan.status !== "insufficient_budget")) return;
    const out = swapMeal(RECIPES, PRICES, result.request, result.plan, day, slot);
    if (out) {
      setNotice(null);
      setResult(out);
    } else {
      setNotice(t.swapNoOther);
    }
  };

  const sendChat = async (message: string) => {
    if (!result || (result.plan.status !== "ok" && result.plan.status !== "insufficient_budget")) return;
    const th = lang === "th";
    setChatLines((l) => [...l, { from: "me", text: message }]);
    setChatBusy(true);
    const reply = await readMessage(message, { apiUrl: chatApiUrl });
    let text = th ? reply.reply_th : reply.reply_en;
    if (reply.understood) {
      const out = applyChat({ recipes: RECIPES, prices: PRICES, request: result.request, plan: result.plan, locks, form }, reply.patch);
      if (out.ok) {
        setResult({ plan: out.plan, request: out.request });
        setLocks(out.locks);
        setForm(out.form);
        setOpenId(null);
        setNotice(null);
        text = `${text}. ${t.chatApplied}.${out.released > 0 ? ` ${t.chatReleased} ${out.released}` : ""}`;
      } else {
        text = t.chatCannotPlan;
      }
    }
    setChatLines((l) => [...l, { from: "bot", text, ai: reply.source === "ai" }]);
    setChatBusy(false);
  };

  return (
    <main lang={lang}>
      <button class="btn" type="button" onClick={() => setLang(lang === "th" ? "en" : "th")}>
        {t.langSwitch}
      </button>
      <h1>{t.appName}</h1>
      <p class="sub">{t.tagline}</p>
      {USING_SAMPLE_PRICES && (
        <p class="banner" role="note">
          {t.samplePrices}
        </p>
      )}
      <h2>{t.formTitle}</h2>
      <form class="card" onSubmit={submit} noValidate>
        <label class="field">
          <span>{t.budget}</span>
          <input inputMode="decimal" value={form.budget} onInput={set("budget")} aria-invalid={errors.budget === true} />
          {errors.budget && <p class="error">{t.errBudget}</p>}
          <small class="sub">{t.perPersonHint}</small>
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
          <input value={form.allergies} onInput={set("allergies")} placeholder={t.allergiesPlaceholder} />
        </label>
        <p class="sub">{t.allergiesKnown}</p>
        <p class="sub">{t.allergiesUnknownHelp}</p>
        <p class="sub">{t.privacy}</p>
        <label class="field">
          <span>{t.dislikes}</span>
          <input value={form.dislikes} onInput={set("dislikes")} placeholder={t.dislikesPlaceholder} />
        </label>
        <label class="field">
          <span>{t.kitTitle}</span>
          <select value={form.kit} onChange={set("kit")}>
            <option value="dorm">{t.kitDorm}</option>
            <option value="full">{t.kitFull}</option>
          </select>
          <small class="sub">{t.kitHint}</small>
        </label>
        <label class="field">
          <span>{t.dietTitle}</span>
          <select value={form.diet} onChange={set("diet")}>
            <option value="any">{t.dietNone}</option>
            <option value="vegetarian">{t.dietVeg}</option>
            <option value="no_pork">{t.dietNoPork}</option>
          </select>
        </label>
        <button class="btn" type="submit">
          {t.submit}
        </button>
      </form>
      {result && (
        <button class="btn ghost" type="button" onClick={startOver}>
          {t.newPlan}
        </button>
      )}
      {openId && BY_ID.get(openId) && result && (
        <RecipeView recipe={BY_ID.get(openId) as Recipe} lang={lang} initialPeople={result.request.people} onBack={() => setOpenId(null)} />
      )}
      {result && !openId && (result.plan.status === "ok" || result.plan.status === "insufficient_budget") && (
        <ChatBox lang={lang} lines={chatLines} busy={chatBusy} onSend={(m) => void sendChat(m)} />
      )}
      {result && !openId && <PlanView result={result.plan} recipesById={BY_ID} budget={result.request.budget_thb} lang={lang} locks={locks} onSwap={swap} onToggleLock={toggleLock} notice={notice} onOpenRecipe={setOpenId} checked={checked} onToggleCheck={toggleCheck} onCopy={copyList} copied={copied} />}
      <footer class="card">
        <h2>{t.disclaimerTitle}</h2>
        <ul class="plain">
          <li>{t.disclaimerAllergy}</li>
          <li>{t.disclaimerHealth}</li>
          <li>{t.disclaimerPrice}</li>
          <li>{t.disclaimerRecipe}</li>
          <li>{t.disclaimerAi}</li>
        </ul>
      </footer>
    </main>
  );
}
