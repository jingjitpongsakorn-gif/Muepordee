/** Where the user is. Kept in the browser history, so the phone's back button goes back one page. */
export const STEPS = ["people", "days", "budget", "kitchen", "style", "diet", "allergies", "pantry", "summary"] as const;
export type Step = (typeof STEPS)[number];
export type Tab = "menu" | "shop" | "chat";

export interface Nav {
  screen: "steps" | "plan";
  step: Step;
  /** True when a page was opened from the summary (or from the plan) to change one answer. */
  edit: boolean;
  tab: Tab;
  /** Open recipe on the plan screen. */
  recipe: string | null;
  /** How many pages of this visit lie behind this one. */
  depth: number;
}

export const START: Nav = { screen: "steps", step: "people", edit: false, tab: "menu", recipe: null, depth: 0 };

const TABS: readonly string[] = ["menu", "shop", "chat"];

/** Reads a history entry. Anything odd, or a plan page with no plan, becomes a safe page. */
export function parseNav(v: unknown, hasPlan: boolean): Nav {
  if (typeof v !== "object" || v === null) return START;
  const o = v as Record<string, unknown>;
  const step = STEPS.find((s) => s === o["step"]);
  const depth = o["depth"];
  if (!step || !TABS.includes(o["tab"] as string) || !Number.isInteger(depth) || (depth as number) < 0) return START;
  if (o["screen"] !== "steps" && o["screen"] !== "plan") return START;
  if (o["screen"] === "plan" && !hasPlan) return { ...START, depth: depth as number };
  return {
    screen: o["screen"],
    step,
    edit: o["edit"] === true,
    tab: o["tab"] as Tab,
    recipe: typeof o["recipe"] === "string" ? o["recipe"] : null,
    depth: depth as number,
  };
}

export const stepNumber = (s: Step): number => STEPS.indexOf(s) + 1;

/** The next question, or null after the summary. */
export function nextStep(s: Step): Step | null {
  return STEPS[STEPS.indexOf(s) + 1] ?? null;
}

/** Used only when there is no earlier page in the history to go back to. */
export function previousStep(s: Step): Step | null {
  return STEPS[STEPS.indexOf(s) - 1] ?? null;
}
