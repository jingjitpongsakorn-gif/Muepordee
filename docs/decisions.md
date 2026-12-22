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


## 2026-12-23: contrast checked by a test (redone)
- `a11y-contrast.test.ts` reads the colours from `tokens.css` and checks 17 text pairs (4.5:1, or 3:1 for the 28px title) and 4 non-text pairs (3:1) that the CSS really uses. A colour change that breaks AA now fails CI.
- Found two gaps. `--enamel` on `--enamel-l` (chip, ghost hover) was 4.46:1, so `--enamel` went from `#1e6f7c` to `#1c6b78` (4.71:1). Input borders used the pale divider colour (1.39:1), so there is a new `--field-border: #907460` (4.3:1 on white).
- Buttons and inputs keep the 44px touch size (`--touch`), also checked in the test.

## 2026-12-23: /api/chat and the chat patch (redone)
- **The chat can only change four things** (`ChatPatch` in `packages/schema`): diet, extra dislikes, "more protein" and a budget change. `parseChatPatch` rejects every other field, so an AI answer or a client can not slip in "allergies". Allergies are never part of chat: a message about allergies gets a reply that points to the allergy field on the device.
- **The request holds only the message.** Any extra field (plan, constraints, allergies) is a 400. Nothing is logged or stored (a test checks that nothing reaches `console`).
- **Rule-based reader first** (Thai and English). It is also the fallback when AI is down. When Gemini is connected (30 Dec) its answer goes through the same validator and falls back to these rules on any failure.
- **Engine:** `applyChatPatch` builds a new request (the old one is not changed) and the engine recalculates. Allergies pass through untouched (tested over 30 seeds). A locked meal that breaks a new limit is released instead of failing the plan. "More protein" is a soft preference: vegetable-only meals cost extra in the search, so it never makes a plan impossible.
- **CORS:** a browser origin that is not in `ALLOWED_ORIGINS` gets 403 (also for the preflight). A call with no `Origin` header (curl, not a browser) is allowed because CORS only protects browsers; it is still rate limited.
- **Rate limit:** 30 per minute per client IP, in memory, per Worker instance. It slows one noisy client. It is not a global quota, so the AI key needs a daily cap at the provider before AI is switched on (29 Dec plan).
