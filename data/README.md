# data

Pre-event data (made before the build window), plus recipes added during it. Listed in `../PRIOR_WORK.md`.

| File | What | Notes |
|---|---|---|
| `recipes.json` | 640 Thai budget recipes: 117 pre-event data + 13 added 2026-12-20 during the window (ids `b_dk_*`, `m_dk_*`, data only, for the dorm kit) + 10 added 2026-12-25 during the window (ids `m_rc_*`, data only, for the easy baked-rice style) + 500 added 2027-01-02 during the window (ids `b_v_*`, `m_v_*`, `s_v_*`, data only) | **The 500 `_v_` recipes were drafted with AI from templates. Nobody has cooked them, and the author did not write them by hand.** For the others: written by the author. For all: nutrition and allergen fields are estimates and conservative; not every recipe has been cooked in a kitchen (`tested_in_kitchen`). Fields named `cost_band*` were computed from prototype prices for internal grouping only and are ignored by this app. |
| `price-schema.csv` | Empty weekly price-book template (header + one example row) | Contains no real prices. |

Price data used by the app must come from the author's own receipts, or be clearly labelled SAMPLE.
