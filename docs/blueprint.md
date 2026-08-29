# OpenStats — design blueprint

## What it is

Shot-by-shot strokes gained tracking that isn't tied to any course, club, or subscription.
The app ships with no course data; the golfer defines their own.

## Core principle

Strokes gained is derived from **lie + distance to the hole** on every shot, using Broadie's
baseline expected-strokes tables. The scorecard (par, yardage) is used for scoring and context
only. This is why the app can work at any course with no data of its own — and why yardage is
always optional.

## Course model

Two setup paths, both producing the same `CourseProfile`:

- **Quick start** — name and hole count. Pars default to 4, yardages blank, both editable on the
  hole while playing.
- **Full setup** — the whole card entered up front, plus tee name, rating, and slope.

Courses are saved to `localStorage` and reused. Each round stores a snapshot of the course it was
played on, so editing a course later never rewrites past rounds.

## Visual language

- **Ground:** saturated gradients, one per context — cool blue for entry and setup, fairway green
  during a round, dusk amber/plum for stats.
- **Surfaces:** frosted glass panels (`.glass`, `.glass-strong`, `.glass-well`) with hairline
  white borders and an inset top highlight.
- **Type:** Space Grotesk for display and figures, Inter for body, JetBrains Mono for the small
  uppercase labels above every stat.
- **Data first:** oversized tabular numerals, tiny monospace labels, and colour reserved for
  meaning — green for strokes gained, red for lost. Never decorative.
- **Charts:** diverging bars centred on zero for category breakdowns; a single line for the
  round-by-round trend. No gradients, no shadows, no 3D.

## Layout

Mobile-first, single column, max width ~32rem. A floating glass tab bar handles Stats / Play,
with the centre button starting or returning to a round.
