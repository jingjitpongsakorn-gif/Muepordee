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

## 2026-12-22: chat box in the app, and the AI helper on the Worker

- **The chat works with no server.** The rule-based reader moved from the Worker into `packages/engine` so the app reads messages on the device. Until the Worker is deployed (26 Dec at the earliest) the chat is fully offline. This also keeps the privacy promise simple: nothing leaves the device unless the rules cannot understand a message and a server is set up.
- **Order of reading:** device rules first; only if they fail, and `VITE_CHAT_API_URL` is set, the Worker (which tries its own rules, then the AI model). A message that mentions allergies is never sent anywhere. A bad, slow or invalid server answer falls back to "not understood".
- **The app checks the Worker's answer too** (`parseChatReply` → `parseChatPatch`), so a wrong or hostile server cannot change an allergy.
- **Applying a change keeps what the user kept.** Kept meals stay unless the new limits break them (then they are released and the user is told how many). If no plan can be made, nothing changes. The form on screen is synced (budget, dislikes, diet) so it never disagrees with the plan. "More protein" is not a form field: it holds until the user presses "Plan my meals" again.
- **AI helper (`workers/api/src/ai.ts`)** uses Gemini with JSON-only output and a fixed schema. The message is sent as data, the answer must pass `parseChatPatch` (extra keys such as `allergies` fail it), and the words shown to the user are written by our code from the checked patch, not copied from the model. The model name comes from `MUEPORDEE_GEMINI_MODEL`; no model is guessed. Not yet tried against the live API (no deploy, no spend); it is covered by tests with a fake network only.
- **Before turning the AI on:** set a daily spending cap on the key at the provider. The per-instance rate limit is not a global quota.

## 2026-12-23: phone-first, one question per page
- **Seven short pages instead of one long form:** people, days and meals, budget, kitchen, food style, allergies, summary. Each answer adds one tier to a tiffin carrier (pinto) and the summary closes the lid, so progress is visible without a progress bar.
- **Adults and children are asked separately.** A child counts as half an adult portion (`CHILD_PORTION` in the engine) for ingredients and the suggested budget. This is a rough team estimate, not nutrition advice; the page says so and the recipe page lets people change it.
- **Every page is a browser history entry**, so the phone's back button goes back one page.
- **Answers are edited in a draft.** The plan on screen only changes when a new plan is made, so an old menu is never shown next to a new allergy. If the new answers give no plan, the old saved plan is deleted too.
- **An unknown allergy word stops on the allergy page**, and the engine still refuses it as a second check.
- **The result has three tabs** (menu one day at a time, shopping, chat). Food pictures are drawn in code from the main protein, so there are no photos to license and they work offline.

## 2026-12-23: look and feel tied to the brand board
- **Why:** the first phone version worked but looked like any template: pale rounded cards everywhere, a rounded sheet over a pastel top, a plain progress bar, an arrow in every button.
- **One picture carries the pages:** each question has a colour, the page top uses it, and the same colour becomes the next tier of the tiffin carrier, which stands on the edge of the page top.
- **The budget is a bowl that fills up** (from the brand board). It shows the real percentage when a plan is over budget.
- **Boxes only for things you press** (dark outline, hard lower edge, goes down when pressed). Lists are ruled like a market bill. Corners are 4px or 12px, everything else is square.
- **Plates on the first page** show the group: a small plate for a child, because a child counts as half a portion.
- **Motion:** only the new tier drops in. No fade on every element and no bounce.
- `design.test.tsx` checks the corner sizes, the palette in the food pictures and the bowl. `apps/web/unslop.*.json` declare the same choices for the design scanner.

## 2026-12-23: kitchen tools one by one, and a cooking style
- **The user asked for more detail than "dorm" or "full kitchen".** The page now has five tools to tick (pan, pot, rice cooker, microwave, kettle), two quick presets, and a live count of the dishes that kitchen can make.
- **Pan and pot are separate** because the recipe data only says "stove". `kitchen.ts` reads it from the steps, with a short list of exceptions. Rice served with a dish needs a rice cooker or a pot.
- **Oven and air fryer are not offered:** no recipe needs them today, so ticking them would change nothing. (Changed on 25 Dec, see below.)
- **New page, cooking style:** a bit of everything, one pot, mostly soup, or cook once and eat for days. A style never overrides allergies, diet, tools or the budget.
- **Big pot: at most 3 days**, only stews, curries and soups. Not seafood, salads, fried food, or rice and noodles cooked into the dish. The app says: fridge within 1 hour, boil before every meal, finish within 3 days, fresh rice every day. This is stricter than USDA FSIS, which says 2 hours (1 hour above 32 C) and 3 to 4 days: https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/leftovers-and-food-safety
- **Swapping a big-pot meal swaps the whole pot**, except days the user kept.

## 2026-12-23: up to five meals a day
- **Asked by the user.** Four meals = breakfast, lunch, afternoon snack, dinner. Five adds a morning snack. The extra meals are light dishes from the 11 snack recipes, not more full meals.
- **Suggested budget** goes up by a tenth per daily snack. This is a rough team estimate to edit, not a price claim.
- **A snack between lunch and dinner does not hide a repeat:** the search still avoids the same dish at both, and the same snack twice in a row. Plans with one to three meals come out the same as before.

## 2026-12-24: installing the app and using it with no internet
- **PNG icons next to the SVG one.** iPhones ignore SVG icons and Android asks for 192 and 512 pixels. `npm run icons` draws them from the same shapes, with no image library.
- **The offline promise is checked on every push.** `check-pwa.mjs` looks for missing files, icons and anything loaded from another site. `check-offline.mjs` runs the real service worker with the network cut off and compares every file with the build.
- **Why a script and not only a browser:** the browser built into our tools drops service workers after a reload, also on an empty test page, so it can show one offline start but not prove it stays. A real phone still has to be tried.
- **Two quick taps on the shopping list both count now.** The second tap used to start from the old list.
- Lighthouse 13.9.1 on the local build, first page only: performance 100, accessibility 100, best practices 100. SEO was 91 because there was no `robots.txt`; it is added.

## 2026-12-25: frozen meals, an easy style, stores and plain day numbers
- **Days are just numbers (1, 2, 3 …).** No weekday names anywhere, because a plan may start on any day. `options.test.tsx` checks the copy deck, pages, menu and copied list in both languages for weekday labels.
- **Frozen ready meals are an opt-in toggle on the style page** (off by default), about one main meal every three days. They live in `data/ready-made-sample.json` marked `sample: true`, with one round 50-baht SAMPLE price for every box and all five allergen groups set on purpose, so they are never planned for anyone with an allergy or a vegetarian diet. No real product or price is claimed.
- **A new cooking style "ง่าย ๆ" (Easy):** rice and everything else cooked together in one rice-cooker pot. Started with three of 130 recipes (`m_rc_mushroomrice`, `m_rc_eggcarrot`, `m_dk_chickgingerrice`), then expanded on 2026-12-25 with 10 new rice-cooker baked-rice recipes (now 13 easy dishes, 140 total; all `tested_in_kitchen: false`).
- **Stores start with Lotus's and Makro only.** Big C, Tops, 7-Eleven and CJ MORE are not listed yet. A store is only a note on the copied list, never a price, and the copy says we work with no store yet while emails to Lotus's and Makro await a reply.

## 2026-12-25: thirteen kitchen tools instead of five
- **Eight machines were added:** electric pan, electric pot, electric pressure cooker, slow cooker, steamer, air fryer, oven and grill. The recipes did not change. Each machine is allowed only for dishes it can really make, listed by name in `kitchen.ts` (an air fryer for wings and whole fish, never for a stir-fry).
- **No tool without an effect.** A test checks that every tool opens up dishes in some small kitchen. Toaster, blender and wok are left out because they would change nothing.
- **The page says what one more tool would add** ("adds 8 dishes") and the count stays on screen while scrolling.
- **"Full kitchen" is still the first five tools.** They already make every dish, and plans saved before today keep their meaning.
- **The recipe page names only the tools the user has** and adds a short line per machine. Heat and time are left to the manual, because nobody in the team has tried these dishes in these machines, and the page says so. Slow cooker: thawed meat only, and no dish that needs eggs boiled first. Chicken: 74°C inside (USDA).

## 2026-12-25: food at home, and a fridge photo that only suggests
- **A ninth question, "what's at home?", right before the summary.** It can be skipped. 80 foods, all used by at least one recipe, on four shelves that open. Eggs are counted in pieces, meat and vegetables in rough grams, and seasonings are simply there or not.
- **Tapping works with no server and no internet.** The photo is a shortcut that ticks the same list, and its button is shown only when a server is set up.
- **The AI only picks from our list.** Any other field in its answer fails the whole answer, and food we do not know is dropped, so words on a label in the photo cannot do anything. It gives no amounts, no allergens and no opinion about freshness.
- **Nothing is added before the user agrees.** Sure items start ticked, unsure ones have a "?" and start empty.
- **The photo leaves the device small and without location data.** The app cuts the metadata out and the server refuses a photo that still has any. Photos have their own limit (6 a minute), because each one costs more than a chat message.
- **Not done:** no live model has been called, so we do not know yet how well it reads a real Thai fridge.
- **The slow allergy test file is now three files** with the same cases and seeds, because test files run side by side.

## 2026-12-26: words for unwanted food, and what the chat may guess
- **A disliked food is now a list of ingredients, not a piece of text.** Before, "หอม" also removed bananas and jasmine rice (84 recipes), "fish" removed every dish with fish sauce, and "eggs" or "mushrooms" removed nothing while the chat said "Got it". Allergies are not touched: they keep their own stricter list.
- **Known gap we chose:** the shop sells ต้นหอม and ผักชี as one bunch, so "ผักชี" also removes dishes with ต้นหอม.
- **A food that no dish has is not saved.** The chat and the food page say so instead of pretending.
- **The chat can set the whole budget** ("งบ 500", "budget to 500") with its own field `budget_set_thb`. It cannot come together with a change of the budget. Amounts per day or per person and percentages are not guessed.
- **"No" is read before the rest:** "ไม่งดหมู" and "not vegetarian" take a diet back, "ไม่ต้องลดงบ 100" does nothing, and "ไม่กินหมูสามชั้น" is one cut and not all pork.
- **To do before the server goes live:** the request limit is counted per address and per running copy of the server, so the AI key also needs a spending cap at the provider.

## 27 Dec: first public web version
- The built app is hosted as static files on Cloudflare's free plan (`apps/web/wrangler.jsonc`). It is its own project, with no server code and no keys.
- The AI server (`workers/api`) is still off, so chat uses the on-device rules only and the fridge photo button stays hidden.
- Publish by hand after the checks pass: `npm run build`, then `npx wrangler@4 deploy` in `apps/web`.

## 2 Jan 2027: 500 more recipes (140 -> 640)
- **What they are:** AI-drafted from templates, only with the 80 ingredients we already had. Nobody has cooked them. See `AI_DISCLOSURE.md`.
- **Stricter allergy tags on 18 older recipes.** Oyster sauce may contain soy, and chilli paste and instant noodles may contain fish. `ingredient-allergens.json` holds the careful table, and a test fails when a recipe misses a tag from it.
- **The planner needed a second search for small budgets.** With more recipes the cheap combinations are harder to find: 80 baht a day with a soy allergy worked for 12 of 12 seeds before and only 3 of 12 after. Now, only when the normal search ends over budget, it searches longer and may repeat a planned dish to finish a pack. Result: 12 of 12 again, and 60 baht a day works more often than it did with 140 recipes. The price is fewer different dishes on very small budgets.
- **The phone gets only the recipe fields it uses.** Notes, sources and nutrition stay in the repo (`apps/web/slim-recipes.ts`), and a test checks that the recipes stay the same.
