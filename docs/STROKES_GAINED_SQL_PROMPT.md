# Strokes Gained Data Aggregation — SQL Prompt & Spec

Use this as the single source of truth for aggregating Strokes Gained (OTT, APP, ARG, PUTT) in **OpenStats**. Shot-level SG is computed as:  
**SG = (Baseline Strokes Start) − (Baseline Strokes End) − 1**.

---

## 1. Category Definitions (shot-level)

Classify each shot in `round_state.holes[].shots[]` using `lie`, `startDistance` (yards), and hole `par`:

| Category | Rule | Round Summary | Dashboard |
|----------|------|----------------|-----------|
| **PUTT** (Putting) | All shots from the putting surface: `lie = 'Green'` | Sum(SG) for these shots | Avg per round |
| **OTT** (Off-the-Tee) | `lie = 'Tee'` **and** `par >= 4` | Sum(SG) for these shots | Avg per round |
| **ARG** (Around-the-Green) | Any other shot from **30 yards or closer**: `lie != 'Green'`, `lie != 'Tee'`, `0 < startDistance <= 30` | Sum(SG) for these shots | Avg per round |
| **APP** (Approach) | Everything else: shots from **more than 30 yards** off any lie, and tee shots on par 3s | Sum(SG) for these shots | Avg per round |

Check the rules in that order; the first one that matches wins. The app applies exactly these rules in `getShotCategory` (`src/lib/scoring.ts`), and the round summary, the stats page and the SQL backfill all agree with it.

**Edge cases:**
- A shot with no distance entered (sentinel `-1` or null) is an approach, except from `Sand`, where it is taken to be a greenside bunker (ARG).
- A finished hole's last entry has `startDistance = 0`. It marks the ball going in, is not a stroke, and carries no strokes gained.

---

## 2. Round Summary (single round)

- **OTT:** `Sum(shot.strokesGained)` for tee shots on holes with `par >= 4`.
- **APP:** `Sum(shot.strokesGained)` for shots from more than 30 yards off the tee box (any lie), plus par-3 tee shots.
- **ARG:** `Sum(shot.strokesGained)` for shots where `0 < startDistance <= 30`, `lie != 'Green'` and `lie != 'Tee'`.
- **PUTT:** `Sum(shot.strokesGained)` for shots where `lie = 'Green'`.

**Display:** One value per category, e.g. `"+1.2"`, `"-0.5"`, etc.

---

## 3. Dashboard (multi-round averages)

- **Per-round average:**  
  `Total_SG_<CAT>_All_Time / Total_Rounds_Played`  
  where `Total_SG_<CAT>_All_Time` = sum of that category’s round total across all (filtered) rounds, and `Total_Rounds_Played` = count of rounds (optionally only complete rounds, e.g. 18 holes).
- **Display:** e.g. `"-0.5 Avg per round"` for APP; same pattern for OTT, ARG, PUTT.
- **Goal (OTT):** Show whether the player is consistently gaining or losing strokes with the driver (Par 4/5 tee shots).

---

## 4. SQL Implementation Notes

- **Source of truth:** Shot-level `strokesGained` and classification fields live in `round_state` (JSONB) per round. Optionally store **per-round totals** `sg_ott`, `sg_app`, `sg_arg`, `sg_putt` on `rounds` for fast dashboard queries.
- **Rounding:** Use 1 decimal place for display (e.g. `ROUND(..., 1)`).
- **Filtering:** Dashboard may restrict to “complete” rounds only (e.g. 18 holes completed) and/or to a date range or last N rounds; apply the same filter when summing SG and counting rounds.

---

## 5. Example SQL: Per-round totals from `round_state`

Use this pattern to compute **per-round** OTT/APP/ARG/PUTT from existing `round_state` (e.g. in a view or backfill). Adjust `startDistance` checks if your app uses a sentinel for “unknown” (e.g. `-1` or null).

```sql
-- Example: compute sg_ott, sg_app, sg_arg, sg_putt per round from round_state (jsonb).
-- Assumes: shots have "lie", "strokesGained", "startDistance"; holes have "par".

WITH shot_expanded AS (
  SELECT
    r.id AS round_id,
    (h->>'par')::int AS par,
    shot.elem AS shot
  FROM rounds r,
       jsonb_array_elements(r.round_state->'holes') h,
       jsonb_array_elements(h->'shots') WITH ORDINALITY AS shot(elem, idx)
  WHERE r.round_state IS NOT NULL
    AND jsonb_typeof(r.round_state->'holes') = 'array'
),
categorized AS (
  SELECT
    round_id,
    shot->>'lie' AS lie,
    (shot->>'strokesGained')::numeric AS sg,
    (shot->>'startDistance')::numeric AS start_distance,
    par,
    CASE
      WHEN shot->>'lie' = 'Green' THEN 'PUTT'
      WHEN shot->>'lie' = 'Tee' THEN CASE WHEN par >= 4 THEN 'OTT' ELSE 'APP' END
      WHEN COALESCE((shot->>'startDistance')::numeric, -1) > 0
        THEN CASE WHEN (shot->>'startDistance')::numeric <= 30 THEN 'ARG' ELSE 'APP' END
      WHEN shot->>'lie' = 'Sand' THEN 'ARG'
      ELSE 'APP'
    END AS cat
  FROM shot_expanded
  WHERE (shot->>'strokesGained') IS NOT NULL
)
SELECT
  round_id,
  sum(sg) FILTER (WHERE cat = 'OTT') AS sg_ott,
  sum(sg) FILTER (WHERE cat = 'APP') AS sg_app,
  sum(sg) FILTER (WHERE cat = 'ARG') AS sg_arg,
  sum(sg) FILTER (WHERE cat = 'PUTT') AS sg_putt
FROM categorized
GROUP BY round_id;
```

---

## 6. Example: Dashboard view (averages by user)

If you add columns `sg_ott`, `sg_app`, `sg_arg`, `sg_putt` to `rounds`, you can expose **per-user averages** with:

```sql
CREATE OR REPLACE VIEW public.golfer_sg_dashboard AS
SELECT
  user_id,
  count(*)::int AS rounds_played,
  round(avg(sg_ott)::numeric, 2) AS avg_sg_ott,
  round(avg(sg_app)::numeric, 2) AS avg_sg_app,
  round(avg(sg_arg)::numeric, 2) AS avg_sg_arg,
  round(avg(sg_putt)::numeric, 2) AS avg_sg_putt
FROM rounds
WHERE sg_ott IS NOT NULL  -- optional: only rounds with SG populated
GROUP BY user_id;
```

---

## 7. Run order (migration → backfill → view)

Run these in the Supabase SQL Editor in order:

1. **Migration** – Add the four SG columns to `rounds`: `supabase/migrations/20250214_add_sg_category_columns.sql`
2. **Backfill** – Populate `sg_ott`, `sg_app`, `sg_arg`, `sg_putt` from existing `round_state`: `supabase/backfill_sg_categories.sql`
3. **View** – Create the dashboard view: `supabase/views/golfer_sg_dashboard.sql`

After that, the app sets these columns on every new round it saves (if the columns are missing it still saves the round, just without them). The view gives per-user averages for reporting. Re-run the backfill whenever the category rules change.

Use this prompt when implementing or reviewing SG aggregation in SQL, app code, or BI tools.
