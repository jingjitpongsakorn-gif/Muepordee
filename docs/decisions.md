# Decisions

Short log of choices, with the reason. Newest last.

## 2026-12-19: stack
- **Vite + TypeScript + Preact PWA**: small bundle, fast on cheap phones, installable and offline. Preact over React for size.
- **npm workspaces** (`apps/web`, `packages/engine`, `packages/schema`, `workers/api`): one install, shared types, no extra tooling.
- **Plan engine is plain TypeScript with no DOM or AI**: deterministic and seeded, so it is testable and explainable.
- **Vitest** for unit/property tests, **ESLint + typescript-eslint** for lint, **GitHub Actions** CI runs lint, typecheck, test.
- **Cloudflare Worker** for the AI proxy later; key only in Worker secrets (`.dev.vars` locally, git-ignored).
- **npm audit** shows moderate advisories in `vite-plugin-pwa`'s build-time dependency chain (workbox). They affect the build tool, not code shipped to users. Revisit before the freeze.

## 2026-12-20: engine v2
- **Allergies fail closed.** Unknown words and allergens the data does not track (peanut, milk, sesame, nuts) return `unresolved_allergen` and make no plan. Reason: a silent "ok" on an allergy is the worst bug this app can have. A UI that offers a fixed picker avoids most refusals.
- **Allergen check is a union**: the recipe's own may-contain tags plus its ingredient names. A missing tag in the data cannot let an allergen through.
- **Appliances are "any of"** (matches the data note): a recipe needs one of its listed appliances, or no heat.
- **Incremental cost in the search**: a swap updates only the touched items, in integer milligrams. Plans are identical to before and tests run about 6x faster. The final list is still built from scratch and is what the budget is checked on.
- **Explanations are rule-based**, computed from the plan, so they cannot invent reasons.
- **Scripts run TypeScript directly** with Node (type stripping), so source avoids parameter properties and enums.

## 2026-12-22: UI base polish (AA contrast)
- **Darkened `--enamel` from `#1e6f7c` to `#1a6873`** so the teal-on-light-teal pair (`.chip` badge, ghost-button hover) meets WCAG AA (4.46:1 → 4.93:1). Every other text/background pair already passed.
- **Contrast is now an automated test** (`apps/web/src/styles/contrast.test.ts`): it reads `tokens.css`, then checks body-text pairs ≥ 4.5:1 and large text ≥ 3:1, so a future colour change that breaks AA fails CI.
- **Touch targets ≥ 44px**: buttons, inputs, selects and checklist rows all use `--touch` (44px); the only smaller element is the non-interactive `.chip` badge.

