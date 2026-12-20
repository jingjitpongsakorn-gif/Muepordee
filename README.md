# มื้อพอดี (MuePordee)

> Budget → a week of meals, a shopping list, and recipes that fit. Thai-first PWA. Built for **Cosmo Hacks 2026**, **College/University division**, theme *Tech for Student & Community Life*.

🇹🇭 สรุปไทย: แอปจัดเมนูและลิสต์ซื้อของตามงบสำหรับนักศึกษา/ชุมชน ใช้ AI เฉพาะอ่านรูปตู้เย็น/ใบเสร็จและแปลคำสั่งเป็นเงื่อนไข ส่วนการคำนวณแผนและงบเป็นโค้ดแน่นอน ข้อมูลสุขภาพอยู่ในเครื่องเท่านั้น

**Live demo:** not deployed yet · **Demo video:** not recorded yet · **Devpost:** not submitted yet

## Disclosures (read first)
- **Prior work:** see [PRIOR_WORK.md](PRIOR_WORK.md). This repository, and all application code in it, was created during the hackathon window (opens 2026-12-19 23:00 ICT = 10:00 CST). The first commit comes after that time; verify with `git log --reverse --format='%h %ad %s' --date=iso`.
- **AI use:** see [AI_DISCLOSURE.md](AI_DISCLOSURE.md).
- **Prices are estimates**, not live store prices. **Nutrition values are approximate.** Not medical or dietary advice.

## What it does
Status is updated at every milestone. Allowed values: ✅ works · 🟡 partial · ❌ not built.

| Feature | Status | Notes |
|---|---|---|
| Budget/people/days → meal plan within budget | 🟡 | engine + CLI only (`npm run plan`), no UI yet. SAMPLE prices |
| Shopping list with pack rounding | 🟡 | engine + copy-as-text, no UI yet |
| Recipes (serving scaler, timers) | ❌ | |
| Allergy hard filter (on-device) | 🟡 | engine done and tested (fails closed); no UI yet |
| Offline PWA | ❌ | |
| Fridge photo → ingredients → plan | ❌ | needs network |
| Receipt photo → on-device price book | ❌ | needs network |
| Chat → constraints patch | ❌ | needs network |
| English / Thai UI | ❌ | |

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
```
The Worker needs your own Gemini key later: copy `workers/api/.dev.vars.example` to `.dev.vars` (git-ignored). Never commit it.

## Data and credits
| Item | Source / licence |
|---|---|
| Recipes | Written by the author before the event (pre-event data), nutrition values estimated; see PRIOR_WORK.md |
| Price book samples | Clearly labelled sample data only: no scraped or store-published prices |
| Fonts Prompt, Sarabun | SIL Open Font License 1.1 |

## Team
jingjitpongsakorn-gif: College/University, Thailand.

## License
Code: MIT, see [LICENSE](LICENSE). Recipe data licence is stated separately when the data is added.
