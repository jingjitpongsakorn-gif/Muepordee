import { useEffect, useRef, useState } from "preact/hooks";
import { batchDays, confirmPatch, generatePlan, portionsFor, shoppingListText, type PlanResult } from "@muepordee/engine";
import type { PlanRequest } from "@muepordee/schema";
import { COPY, type Lang } from "./copy.ts";
import { ALL_MEALS, demoPriceBook, RECIPES, USING_SAMPLE_PRICES } from "./demo-data.ts";
import { clearState, loadState, restorePlan, saveState } from "./persist.ts";
import { RecipeView } from "./RecipeView.tsx";
import { BudgetPanel, isPlanned, MenuView, PlanProblem } from "./PlanView.tsx";
import { peopleText, StepPage } from "./StepPage.tsx";
import { listText, ShoppingChecklist } from "./ShoppingChecklist.tsx";
import { storeOf, type StoreId } from "./stores.ts";
import { Pinto, TabArt } from "./art.tsx";
import { nextStep, parseNav, previousStep, START, type Nav, type Step, type Tab } from "./nav.ts";
import { swapMeal } from "./swap.ts";
import { ChatBox, type ChatLine } from "./ChatBox.tsx";
import { applyChat, readMessage } from "./chat.ts";
import { buildRequest, DEFAULT_FORM, updateForm, type FormValues } from "./request.ts";

const BY_ID = new Map(ALL_MEALS.map((r) => [r.id, r]));
const PRICES = demoPriceBook(ALL_MEALS);

/** The set with the key added, or taken out when it was there. Used on the latest set, so two quick taps both count. */
const toggled = (set: ReadonlySet<string>, key: string): ReadonlySet<string> => {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
};

export function App({ initialLang = "th", chatApiUrl }: { initialLang?: Lang; chatApiUrl?: string | undefined }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [form, setForm] = useState<FormValues>(DEFAULT_FORM);
  /** Answers being edited. They replace `form` only when a new plan is made, so the plan on screen always matches `form`. */
  const [draft, setDraft] = useState<FormValues>(DEFAULT_FORM);
  const [nav, setNav] = useState<Nav>(START);
  const [planning, setPlanning] = useState(false);
  const [result, setResult] = useState<{ plan: PlanResult; request: PlanRequest } | null>(null);
  const [locks, setLocks] = useState<ReadonlySet<string>>(new Set());
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [chatLines, setChatLines] = useState<ChatLine[]>([]);
  const [chatBusy, setChatBusy] = useState(false);
  const t = COPY[lang];

  const hasPlan = useRef(false);
  hasPlan.current = result !== null;

  // Every page is a history entry, so the phone's back button goes back one page.
  const go = (patch: Partial<Nav>) => {
    const next: Nav = { ...nav, edit: false, recipe: null, ...patch, depth: nav.depth + 1 };
    window.history.pushState(next, "");
    setNav(next);
  };
  const replaceNav = (next: Nav) => {
    window.history.replaceState(next, "");
    setNav(next);
  };
  useEffect(() => {
    window.history.replaceState(START, "");
    const onPop = (e: PopStateEvent) => setNav(parseNav(e.state, hasPlan.current));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Restore the saved plan on this device (works offline).
  useEffect(() => {
    void loadState().then((saved) => {
      if (!saved) return;
      const plan = restorePlan(ALL_MEALS, PRICES, saved);
      if (!isPlanned(plan)) return;
      setForm(saved.form);
      setDraft(saved.form);
      setLocks(new Set(saved.locks));
      setChecked(new Set(saved.checked));
      setResult({ plan, request: saved.request });
      replaceNav({ ...START, screen: "plan" });
    });
  }, []);

  // Save after every change. Allergy words stay on this device.
  useEffect(() => {
    if (!result || !isPlanned(result.plan)) return;
    void saveState({
      version: 1,
      form,
      request: result.request,
      meals: result.plan.meals.map((m) => ({ day: m.day, slot: m.slot, recipe_id: m.recipe_id })),
      locks: [...locks],
      checked: [...checked],
    }).catch(() => undefined);
  }, [result, locks, checked, form]);

  // Messages at the bottom go away on their own.
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(id);
  }, [notice]);

  const startOver = () => {
    setResult(null);
    setLocks(new Set());
    setChecked(new Set());
    setNotice(null);
    setChatLines([]);
    setForm(DEFAULT_FORM);
    setDraft(DEFAULT_FORM);
    replaceNav(START);
    window.scrollTo(0, 0);
    void clearState().catch(() => undefined);
  };

  const editAnswer = (step: Step) => {
    setDraft(form);
    go({ screen: "steps", step });
  };

  const makePlan = () => {
    const built = buildRequest(draft);
    if (!built.ok) {
      go({ step: built.errors.people ? "people" : built.errors.days ? "days" : "budget", edit: true });
      return;
    }
    setPlanning(true);
    // Let the "planning" page show first: the search blocks a slow phone for a moment.
    setTimeout(() => {
      const plan = generatePlan(ALL_MEALS, PRICES, built.request);
      setForm(draft);
      setLocks(new Set());
      setChecked(new Set());
      setCopied(false);
      setNotice(null);
      setChatLines([]);
      setResult({ plan, request: built.request });
      // The old saved plan does not match the new answers (it may hold a new allergy), so it must not come back.
      if (!isPlanned(plan)) void clearState().catch(() => undefined);
      setPlanning(false);
      go({ screen: "plan", tab: "menu" });
      window.scrollTo(0, 0);
    }, 450);
  };

  const onNext = () => {
    if (nav.edit) return onBack();
    const next = nextStep(nav.step);
    if (next) go({ step: next });
    else makePlan();
  };
  const onBack = () => {
    if (nav.depth > 0) return window.history.back();
    const before = previousStep(nav.step);
    if (before) replaceNav({ ...nav, step: before });
  };

  const toggleCheck = (id: string) => {
    setChecked((now) => toggled(now, id));
    setCopied(false);
  };

  // Only a note on the list, so the plan stays as it is.
  const pickStore = (store: StoreId | null) => {
    setForm((f) => ({ ...f, store: store ?? "" }));
    setDraft((d) => ({ ...d, store: store ?? "" }));
    setCopied(false);
  };

  const copyList = () => {
    if (!result || !isPlanned(result.plan)) return;
    const text = listText(shoppingListText(result.plan.shopping, checked), storeOf(form.store), lang);
    void navigator.clipboard
      ?.writeText(text)
      .then(() => setCopied(true))
      .catch(() => setNotice(t.genericError));
  };

  const toggleLock = (day: number, slot: number) => {
    setLocks((now) => toggled(now, `${day}/${slot}`));
  };

  const swap = (day: number, slot: number) => {
    if (!result || !isPlanned(result.plan)) return;
    const out = swapMeal(ALL_MEALS, PRICES, result.request, result.plan, day, slot, locks);
    if (out) {
      setNotice(null);
      setResult(out);
    } else {
      setNotice(t.swapNoOther);
    }
  };

  const sendChat = async (message: string) => {
    if (!result || !isPlanned(result.plan)) return;
    const th = lang === "th";
    setChatLines((l) => [...l, { from: "me", text: message }]);
    setChatBusy(true);
    const reply = await readMessage(message, { apiUrl: chatApiUrl });
    let text = th ? reply.reply_th : reply.reply_en;
    if (reply.understood) {
      const quoted = (words: readonly string[]) => t.foodNotFound.replace("{x}", words.join(", "));
      const out = applyChat({ recipes: ALL_MEALS, prices: PRICES, request: result.request, plan: result.plan, locks, form }, reply.patch);
      if (out.ok) {
        setResult({ plan: out.plan, request: out.request });
        setLocks(out.locks);
        setForm(out.form);
        setNotice(null);
        if (out.unknown.length > 0) {
          const said = confirmPatch(out.applied); // without the food that no dish has
          text = th ? said.reply_th : said.reply_en;
        }
        text = `${text}. ${t.chatApplied}.${out.released > 0 ? ` ${t.chatReleased} ${out.released}` : ""}${out.unknown.length > 0 ? ` ${quoted(out.unknown)}` : ""}`;
      } else {
        text = out.reason === "unknown_food" ? quoted(out.unknown) : t.chatCannotPlan;
      }
    }
    setChatLines((l) => [...l, { from: "bot", text, ai: reply.source === "ai" }]);
    setChatBusy(false);
  };

  const strip = USING_SAMPLE_PRICES && (
    <p class="strip" role="note">
      {t.samplePrices}
    </p>
  );

  if (planning) {
    return (
      <main lang={lang} class="app planning">
        <Pinto closed />
        <p role="status">{t.loading}</p>
      </main>
    );
  }

  if (nav.screen === "steps" || !result) {
    return (
      <main lang={lang} class="app">
        {strip}
        <StepPage
          step={nav.step}
          form={draft}
          lang={lang}
          recipes={RECIPES}
          apiUrl={chatApiUrl}
          edit={nav.edit}
          canGoBack={nav.depth > 0 || previousStep(nav.step) !== null}
          onChange={(patch) => setDraft((d) => updateForm(d, patch))}
          onNext={onNext}
          onBack={onBack}
          onEdit={(step) => go({ step, edit: true })}
          onToggleLang={() => setLang(lang === "th" ? "en" : "th")}
        />
      </main>
    );
  }

  const plan = result.plan;
  const recipe = nav.recipe ? BY_ID.get(nav.recipe) : undefined;
  if (recipe) {
    // A big pot is cooked once for all its days, so the recipe opens at that size.
    const batch = result.request.constraints?.cook_style === "batch" && isPlanned(plan);
    const potDays = batch ? Math.max(1, ...plan.meals.filter((m) => m.recipe_id === recipe.id).map((m) => batchDays(plan.meals, m)).map((d) => d.last - d.first + 1)) : 1;
    return (
      <main lang={lang} class="app">
        <RecipeView key={recipe.id} recipe={recipe} lang={lang} initialPortions={portionsFor(result.request) * potDays} potDays={potDays} tools={result.request.constraints?.tools} onBack={onBack} />
      </main>
    );
  }

  const tabs: [Tab, string][] = [
    ["menu", t.tabMenu],
    ["shop", t.tabShop],
    ["chat", t.tabChat],
  ];
  return (
    <main lang={lang} class="app plan" data-tab={nav.tab}>
      {strip}
      <header class="plan-top">
        <div class="topbar">
          <span class="brand">{t.appName}</span>
          <button type="button" class="lang" onClick={() => setLang(lang === "th" ? "en" : "th")}>
            {t.langSwitch}
          </button>
        </div>
        <h1>{t.planTitle}</h1>
        <button type="button" class="answers" onClick={() => editAnswer("summary")}>
          <span>{`${peopleText(form, t)} · ${form.days} ${t.daysUnit}`}</span>
          <b>
            {t.editPlan}
          </b>
        </button>
        {isPlanned(plan) && <BudgetPanel result={plan} budget={result.request.budget_thb} lang={lang} onEdit={editAnswer} />}
      </header>
      <div class="plan-body">
        {!isPlanned(plan) && <PlanProblem result={plan} lang={lang} onEdit={editAnswer} />}
        {isPlanned(plan) && nav.tab === "menu" && (
          <MenuView
            result={plan}
            recipesById={BY_ID}
            lang={lang}
            locks={locks}
            batch={result.request.constraints?.cook_style === "batch"}
            wantsReady={result.request.constraints?.ready_made === true}
            onSwap={swap}
            onToggleLock={toggleLock}
            onOpenRecipe={(id) => {
              go({ recipe: id });
              window.scrollTo(0, 0);
            }}
          />
        )}
        {isPlanned(plan) && nav.tab === "shop" && (
          <ShoppingChecklist list={plan.shopping} checked={checked} lang={lang} onToggle={toggleCheck} onCopy={copyList} copied={copied} store={storeOf(form.store)} onStore={pickStore} pantry={result.request.pantry} onPantry={() => editAnswer("pantry")} />
        )}
        {isPlanned(plan) && nav.tab === "chat" && <ChatBox lang={lang} lines={chatLines} busy={chatBusy} onSend={(m) => void sendChat(m)} />}
        <details class="legal">
          <summary>{t.disclaimerTitle}</summary>
          <ul class="plain">
            <li>{t.disclaimerHealth}</li>
            <li>{t.disclaimerPrice}</li>
            <li>{t.disclaimerRecipe}</li>
            <li>{t.disclaimerAi}</li>
          </ul>
        </details>
        <p class="note">{t.disclaimerAllergy}</p>
        <button type="button" class="again" onClick={startOver}>
          {t.newPlan}
        </button>
      </div>
      {notice && (
        <p class="toast" role="status">
          {notice}
        </p>
      )}
      {isPlanned(plan) && (
        <nav class="tabs">
          {tabs.map(([tab, label]) => (
            <button key={tab} type="button" aria-current={nav.tab === tab ? "page" : undefined} onClick={() => {
              replaceNav({ ...nav, tab });
              window.scrollTo(0, 0);
            }}>
              <TabArt tab={tab} />
              {label}
            </button>
          ))}
        </nav>
      )}
    </main>
  );
}
