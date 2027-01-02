# มื้อพอดี (MuePordee)

> Budget → a week of meals, a shopping list, and recipes that fit. Thai-first PWA. Built for **Cosmo Hacks 2026**, **College/University division**, theme *Tech for Student & Community Life*.

🇹🇭 สรุปไทย: แอปจัดเมนูและลิสต์ซื้อของตามงบสำหรับนักศึกษา/ชุมชน ใช้ AI เฉพาะอ่านรูปตู้เย็น/ใบเสร็จและแปลคำสั่งเป็นเงื่อนไข ส่วนการคำนวณแผนและงบเป็นโค้ดแน่นอน ข้อมูลสุขภาพอยู่ในเครื่องเท่านั้น

**Live demo:** <https://muepordee.pskjj.workers.dev> (sample prices, no AI calls yet) · **Demo video:** not recorded yet · **Devpost:** not submitted yet

## Disclosures (read first)
- **Prior work:** see [PRIOR_WORK.md](PRIOR_WORK.md). This repository, and all application code in it, was created during the hackathon window (opens 2026-12-19 23:00 ICT = 10:00 CST). The first commit comes after that time; verify with `git log --reverse --format='%h %ad %s' --date=iso`.
- **AI use:** see [AI_DISCLOSURE.md](AI_DISCLOSURE.md).
- **Prices are estimates**, not live store prices. **Nutrition values are approximate.** Not medical or dietary advice.

## What it does
Status is updated at every milestone. Allowed values: ✅ works · 🟡 partial · ❌ not built.

| Feature | Status | Notes |
|---|---|---|
| Adults/children/days/budget → meal plan within budget | 🟡 | works in the app, one question per page. SAMPLE prices, not real |
| Shopping list with pack rounding | 🟡 | works, tick off and copy. SAMPLE prices |
| Recipes (serving scaler, timers) | 🟡 | works; 640 recipes, 500 of them AI-drafted and not cooked yet |
| Allergy hard filter (on-device) | ✅ | fails closed: an unknown allergy word gives no plan |
| Offline PWA | 🟡 | opens with no internet once it has been opened online; `npm run check:pwa` proves it on every push. Live site checked offline in desktop Edge, not tried on a real phone yet |
| Food at home → used first, not bought again | 🟡 | works: tap what you have and set a rough amount |
| Fridge photo → ingredients → plan | 🟡 | app and server written, tested with a made-up AI answer only. Never called a live model, needs network |
| Receipt photo → on-device price book | ❌ | needs network |
| Chat → constraints patch | 🟡 | rule-based on the device; AI helper written but never called live |
| English / Thai UI | 🟡 | all screens; ingredient names and recipe steps are Thai only |

## How it works (planned architecture)
1. **Plan engine** (`packages/engine`): deterministic, seeded, no AI. Hard allergen filter fails closed.
2. **PWA** (`apps/web`): Vite + TypeScript + Preact, offline-first, data in IndexedDB.
3. **Worker** (`workers/api`): proxies Gemini, validates schemas, rate-limits, never logs content.
4. **Privacy design:** health data stays on the device; AI requests are built from an allow-list type, with a test that fails if health keys appear in any payload.

## Run it locally
```bash
npm install
npm run dev        # web app
npm test           # unit tests
npm run check      # lint + typecheck + tests
npm run scan:secrets
npm run build && npm run check:pwa   # installable, and opens with no internet
```
New to the code? Start with [docs/code-tour.md](docs/code-tour.md) (Thai).

The Worker needs your own Gemini key later: copy `workers/api/.dev.vars.example` to `.dev.vars` (git-ignored). Never commit it.

## Data and credits
| Item | Source / licence |
|---|---|
| Recipes (640) | 117 written by the author before the event (pre-event data), 23 added during it, and 500 drafted with AI from templates on 2 January 2027 that nobody has cooked yet. Nutrition values are estimates. See PRIOR_WORK.md and AI_DISCLOSURE.md |
| Price book samples | Clearly labelled sample data only: no scraped or store-published prices |
| Fonts Prompt, Sarabun | SIL Open Font License 1.1 |

## Team
jingjitpongsakorn-gif: College/University, Thailand.

## License
Code: MIT, see [LICENSE](LICENSE). Recipe data licence is stated separately when the data is added.
