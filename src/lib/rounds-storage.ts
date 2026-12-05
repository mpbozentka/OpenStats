import type { RoundState } from './types';

// The scoring rules live in ./scoring. Re-exported here because the stats
// screens and the save API have always imported them from this module.
export { computeRoundStats, getSgByCategoryForRound } from './scoring';
export type { SGCategory } from './scoring';

export type SavedRound = {
  date: string; // ISO
  totalScore: number;
  totalSG: number;
  roundState: RoundState;
  /** Total fairways hit (Par 4 & 5). From DB when loaded; computed on save. */
  fir_count?: number;
  /** Total greens in regulation. From DB when loaded; computed on save. */
  gir_count?: number;
  /** Total putts for the round. From DB when loaded; computed on save. */
  total_putts?: number;
};

/** Shape of public.golfer_dashboard_stats view (optional; use when querying the view by user_id). */
export type GolferDashboardStats = {
  user_id: string;
  round_count: number;
  avg_score: number;
  avg_total_sg: number;
  avg_fir_count: number;
  avg_gir_count: number;
  avg_total_putts: number;
};

/** Fetch rounds from Supabase via API (uses current Clerk session). */
export async function getRounds(): Promise<SavedRound[]> {
  const res = await fetch('/api/rounds', { credentials: 'include' });
  if (!res.ok) {
    if (res.status === 401) return [];
    throw new Error(await res.text());
  }
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

/** Save a round to Supabase via API (uses current Clerk session). */
export async function saveRound(roundState: RoundState): Promise<void> {
  const res = await fetch('/api/rounds', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(roundState),
  });
  if (!res.ok) {
    // The API answers with { error: "..." }. Surface the sentence, not the JSON.
    const text = await res.text();
    let message = text || res.statusText;
    try {
      const parsed = JSON.parse(text);
      if (typeof parsed?.error === 'string') message = parsed.error;
    } catch {
      // Not JSON; the raw text is the best there is.
    }
    throw new Error(message);
  }
}
