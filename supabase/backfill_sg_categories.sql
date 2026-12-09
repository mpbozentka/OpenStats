-- Backfill sg_ott, sg_app, sg_arg, sg_putt from round_state.
-- Run in Supabase SQL Editor after adding the columns (Step 2). Safe to run more than once.
-- Categories match getShotCategory in src/lib/scoring.ts:
--   PUTT = played from the Green.
--   OTT  = Tee shot on a par 4 or longer. A par-3 tee shot is an approach.
--   ARG  = any other shot from 30 yards or closer.
--   APP  = everything else.
-- A Sand shot with no distance entered (-1 or null) is taken to be greenside (ARG).
-- startDistance is cast to numeric to support decimal values in JSON.

WITH shot_expanded AS (
  SELECT
    r.id AS round_id,
    (h->>'par')::int AS par,
    shot.elem AS shot
  FROM public.rounds r,
       jsonb_array_elements(r.round_state->'holes') h,
       jsonb_array_elements(h->'shots') AS shot(elem)
  WHERE r.round_state IS NOT NULL
    AND jsonb_typeof(r.round_state->'holes') = 'array'
),
categorized AS (
  SELECT
    round_id,
    (shot->>'strokesGained')::numeric AS sg,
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
    -- distance 0 is the in-the-hole marker, never a stroke
    AND COALESCE((shot->>'startDistance')::numeric, -1) <> 0
),
totals AS (
  SELECT
    round_id,
    sum(sg) FILTER (WHERE cat = 'OTT') AS sg_ott,
    sum(sg) FILTER (WHERE cat = 'APP') AS sg_app,
    sum(sg) FILTER (WHERE cat = 'ARG') AS sg_arg,
    sum(sg) FILTER (WHERE cat = 'PUTT') AS sg_putt
  FROM categorized
  GROUP BY round_id
)
UPDATE public.rounds r
SET
  sg_ott = t.sg_ott,
  sg_app = t.sg_app,
  sg_arg = t.sg_arg,
  sg_putt = t.sg_putt
FROM totals t
WHERE r.id = t.round_id;
