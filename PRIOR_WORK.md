# Prior work disclosure

Cosmo Hacks rules ask us to say what existed before the build window (2026-12-19 10:00 CST = 23:00 ICT) and what was built during it.

## Existed before the window
| Item | What it is | Where it is | In this repo? |
|---|---|---|---|
| Idea / concept | A budget meal planner: "฿X feeds N people for how many days" | n/a | idea only |
| Prototype v0.1 and v0.2 | Browser mockups of the idea (single-page HTML/JS, including a planning engine) | not in this repo | **No code copied.** The engine here is rewritten from scratch inside the window. |
| Feature-lab experiments | Small HTML/JS experiments (cook vs buy, leftovers, share card, in-store mode, community price, spent-vs-plan) | not in this repo | **No code copied**; used only as a spec of ideas already tried |
| Landing page and waitlist Worker | Static page and a small Cloudflare Worker, built 3-6 Dec 2026, deployed then deleted, never part of this project | not in this repo | **No** |
| Recipe dataset | 117 Thai budget recipes (JSON), written by the author before the event, not all cooked in a kitchen yet | `data/recipes.json`, added in a commit labelled "pre-event data" | Yes (data only) |
| Price schema | Empty CSV template for a weekly price book | `data/price-schema.csv`, added in a commit labelled "pre-event data" | Yes (data only, no prices) |
| Visual identity | Colour tokens, logo idea, mockup images | design token values re-typed in this repo, labelled "pre-event design" if added | Values only; no mockup HTML/CSS copied |
| Planning and draft documents | Product plan, privacy/disclaimer drafts, video scripts, hackathon notes | not in this repo, except adapted text under `docs/` | adapted text only |
| Short-video channel plan | Social-media content plan (separate project) | not in this repo | No |
| Prototype store prices | A prototype price list from one store | not in this repo | **No, never used in this app** |
| Extra 44 recipes | Converted recipe set, held back by decision | not in this repo | **No** (excluded until after the event) |

## Built during the window (from 2026-12-19 23:00 ICT)
Repository and all application code. Planned: planning engine and tests, PWA/offline, Worker and Gemini features, on-device health store and leak tests, receipt-based price book, UI, docs, README. This list is updated at submission.

## How to verify
`git log --reverse --format='%h %ad %s' --date=iso`: the first commit time must be after 2026-12-19 23:00 +07:00. Data-only commits are labelled "pre-event data".

## Data commits (updated as they land)
| Commit | Content |
|---|---|
| `b3122b9` | `data/recipes.json`, `data/price-schema.csv` |
| (no data commit) | Colour values in `apps/web/src/styles/tokens.css` re-typed by hand as design tokens (no mockup HTML/CSS copied). Fonts Prompt and Sarabun come from the `@fontsource` npm packages (SIL OFL), not from any local file. |
| (this data commit) | `data/recipes.json` updated from 117 to 130 recipes. 117 are pre-event data; 13 new dorm-kit recipes (ids `b_dk_*` and `m_dk_*`) were written on 2026-12-20 during the window, as data only. None are tested in a kitchen yet (`tested_in_kitchen: false`). |
| (2026-12-25 data commit) | `data/recipes.json` updated from 130 to 140 recipes: 10 new easy baked-rice recipes (`m_rc_chickgarlic`, `m_rc_porksoy`, `m_rc_tilapiaginger`, `m_rc_tunacorn`, `m_rc_sardinetom`, `m_rc_shrimpcarrot`, `m_rc_pumpkinchick`, `m_rc_tofuveg`, `m_rc_meatballchoy`, `m_rc_porkmushroom`) written on 2026-12-25 during the window, as data only (`tested_in_kitchen: false`). |
| (2027-01-02 data commit) | `data/recipes.json` updated from 140 to 640 recipes: 500 new recipes (ids `m_v_*` 399, `b_v_*` 58, `s_v_*` 43) made on 2027-01-02 during the window, **drafted with AI from templates**, as data only. None has been cooked (`tested_in_kitchen: false`) and the nutrition numbers are estimates. In the same commit 18 older recipes got stricter allergy tags (oyster sauce may contain soy; chilli paste and instant noodles may contain fish). |
