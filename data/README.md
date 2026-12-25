# data

Pre-event data (made before the build window). Listed in `../PRIOR_WORK.md`.

| File | What | Notes |
|---|---|---|
| `recipes.json` | 140 Thai budget recipes: 117 pre-event data + 13 added 2026-12-20 during the window (ids `b_dk_*`, `m_dk_*`, data only, for the dorm kit) + 10 added 2026-12-25 during the window (ids `m_rc_*`, data only, for the easy baked-rice style) | Written by the author; nutrition and allergen fields are estimates and conservative; not every recipe has been cooked in a kitchen (`tested_in_kitchen`). Fields named `cost_band*` were computed from prototype prices for internal grouping only and are ignored by this app. |
| `price-schema.csv` | Empty weekly price-book template (header + one example row) | Contains no real prices. |

Price data used by the app must come from the author's own receipts, or be clearly labelled SAMPLE.
