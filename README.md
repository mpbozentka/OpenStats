# OpenStats

Open-source, shot-by-shot **strokes gained** tracking for golf — for any course, anywhere.

Most strokes gained tools are tied to a course database, a club, or a subscription. OpenStats
isn't. It ships with **no course data at all**: you describe your own course once (or as you
play), and every shot is scored against Mark Broadie's baseline expected-strokes tables.

## Start here: pick how you want to use it

| | **OpenStats Coach** (no coding) | **The full app** (for developers) |
|---|---|---|
| What it is | Your own strokes gained assistant inside ChatGPT, Claude, or Gemini | A web app you host yourself |
| Setup | About 5 minutes of copy and paste | Node.js, Clerk, and Supabase accounts |
| How you log shots | Type or say them in plain English | Tap them into the app on your phone |
| Same math? | Yes, the exact same baseline numbers | Yes |

### OpenStats Coach: no coding needed

👉 **[Set it up in ChatGPT, Claude, or Gemini](ai-coach/README.md)**

You copy one set of instructions and one file into your chatbot. After a round you send it your
shots, like this:

```
1 P4: T385, F142, G22, G3, in
```

and it sends back your score, strokes gained off the tee, on approach, around the green, and
putting, plus the one thing to work on. See [how to log your shots](ai-coach/how-to-log-shots.md).

## How it works

Strokes gained is calculated from **each shot's lie and distance to the hole**, never from the
scorecard. Hit a shot from 150 yards in the fairway to 18 feet on the green, and the app looks up
the expected strokes from both positions — the difference, minus the stroke you took, is what you
gained or lost. That means yardages and pars are conveniences for scoring, not requirements.

## App features

- **Bring your own course.** Two ways to set one up:
  - **Quick start** — name it, pick 9 or 18 holes, and go. Enter each hole's par and yardage on
    the hole itself as you play.
  - **Full setup** — enter the whole card up front: par and yardage per hole, plus your tee's
    name, rating, and slope.
  - Courses are saved on your device and reused, so setup is a one-time cost.
- **Shot entry built for a phone.** Big keypad, lie and club as single taps, distance in yards
  off the green and feet on it.
- **Per-shot strokes gained**, broken into off-the-tee, approach, around-green, and putting.
  Choose the men's or women's baseline.
- **Round summary** — score to par, total strokes gained, a diverging bar per category,
  fairways/greens/putts, and hole-by-hole detail.
- **Trends** across your last 5, 20, or 50 rounds, plus strokes gained sliced by distance bucket,
  putt length, and club.
- **CSV export** of any round.
- **Optional AI insight** — one sentence about what stood out. Skipped entirely if you don't set
  an API key.

## Run the full app (for developers)

Everything below is only needed if you want to host the web app yourself.

### Tech stack

- **Next.js 15** (App Router) + **React 19**
- **Tailwind CSS** + **Radix UI** primitives
- **Clerk** — authentication
- **Supabase** — saved rounds
- **Recharts** — trend chart
- **Genkit / Gemini** — optional round insight

### Setup

#### 1. Install

```bash
git clone https://github.com/mpbozentka/OpenStats.git
cd OpenStats
npm install
```

#### 2. Environment variables

Create `.env.local` in the project root:

```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

- **Clerk** keys come from the [Clerk dashboard](https://dashboard.clerk.com). Without them the
  app builds and runs, but shows a setup notice instead of the sign-in screen.
- **Supabase** keys come from your project's Settings → API. See
  [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md), and run `supabase/rounds-table.sql` in the SQL
  editor to create the `rounds` table.
- **`GEMINI_API_KEY`** is optional ([Google AI Studio](https://aistudio.google.com/app/apikey)).
  Leave it out and the round summary falls back to a locally computed insight — no AI code is
  even loaded.

#### 3. Run

```bash
npm run dev
```

Then open [http://localhost:9002](http://localhost:9002).

### Scripts

| Command              | Description                    |
|----------------------|--------------------------------|
| `npm run dev`        | Dev server on port 9002        |
| `npm run build`      | Production build               |
| `npm run start`      | Serve the production build     |
| `npm run lint`       | ESLint                         |
| `npm run typecheck`  | TypeScript, no emit            |
| `npm run genkit:dev` | Genkit dev server (optional)   |
| `npm run build:ai-coach` | Rebuild the chatbot kit's tables from `strokes-gained.ts` |

### Project structure

```
src/
  app/            Routes, layout, API routes (rounds, weather)
  components/     Course setup, hole tracker, shot entry, dashboard, summary
  context/        Round state (holes, shots, active shot)
  lib/
    course.ts           Building and reading user-defined courses
    courses-storage.ts  Saved courses (localStorage)
    strokes-gained.ts   Broadie baseline tables + interpolation
    round-stats.ts      Fairways, greens, putts
    rounds-storage.ts   Supabase read/write via the API routes
  ai/             Optional Genkit flow for the round insight
supabase/         SQL for the rounds table and helper views
ai-coach/         No-code chatbot kit (instructions + baseline tables)
scripts/          build-ai-coach.mjs regenerates the kit from the app's tables
```

## Notes

- Saved courses live in `localStorage`, so they're per-device and per-browser. Rounds you save go
  to Supabase and follow your account.
- The baseline tables are Broadie's published PGA Tour averages. "Strokes gained" here means
  gained against that reference, not against your own scoring average.
- Demo rounds are generated from a fictional par-72 layout so you can see the dashboard before
  logging anything real.

## License

MIT — see [LICENSE](LICENSE).
