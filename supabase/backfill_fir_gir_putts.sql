-- Recalculate total_score, fir_count, gir_count and total_putts from round_state JSON.
-- Run in the Supabase SQL Editor. Safe to run more than once.
--
-- Run it again after upgrading past December 2026: earlier versions counted the
-- "in the hole" marker as a putt, which made every finished hole one putt too
-- many and greens in regulation one stroke too generous, and counted strokes on
-- holes that were never finished toward the score.
--
-- The rules match src/lib/scoring.ts and src/lib/round-stats.ts:
--   A finished hole's last entry is a marker (distance 0), not a stroke.
--   Score  = strokes on finished holes only.
--   Putts  = strokes played from the Green, never the marker.
--   FIR    = par 4/5 holes where the second entry was played from the Fairway.
--   GIR    = finished holes where (strokes - putts) <= par - 2.

WITH holes AS (
  SELECT
    r.id AS round_id,
    (h->>'par')::int AS par,
    (h->>'isCompleted') = 'true' AS completed,
    jsonb_array_length(h->'shots') AS entries,
    h->'shots' AS shots
  FROM public.rounds r,
       jsonb_array_elements(r.round_state->'holes') h
  WHERE r.round_state IS NOT NULL
    AND jsonb_typeof(r.round_state->'holes') = 'array'
),
per_hole AS (
  SELECT
    round_id,
    par,
    completed,
    entries,
    shots,
    CASE WHEN completed THEN entries - 1 ELSE entries END AS strokes,
    (
      SELECT count(*)
      FROM jsonb_array_elements(shots) WITH ORDINALITY AS s(elem, idx)
      WHERE s.elem->>'lie' = 'Green'
        AND NOT (completed AND s.idx = entries)  -- skip the in-the-hole marker
    ) AS putts
  FROM holes
),
totals AS (
  SELECT
    round_id,
    COALESCE(sum(strokes) FILTER (WHERE completed), 0)::int AS total_score,
    COALESCE(sum(putts), 0)::int AS total_putts,
    count(*) FILTER (
      WHERE par IN (4, 5) AND entries >= 2 AND shots->1->>'lie' = 'Fairway'
    )::int AS fir_count,
    count(*) FILTER (WHERE completed AND strokes - putts <= par - 2)::int AS gir_count
  FROM per_hole
  GROUP BY round_id
)
UPDATE public.rounds r
SET
  total_score = t.total_score,
  total_putts = t.total_putts,
  fir_count = t.fir_count,
  gir_count = t.gir_count
FROM totals t
WHERE r.id = t.round_id;
