'use client';

import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useOptionalUser } from '@/hooks/use-optional-user';
import {
  getRounds,
  computeRoundStats,
  getSgByCategoryForRound,
  type SavedRound,
  type SGCategory,
} from '@/lib/rounds-storage';
import { getFIRForRounds, getGIRForRounds, getPuttsForRounds } from '@/lib/round-stats';
import { getDemoRoundState } from '@/lib/demo-round';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { CLUBS, BLANK_DISTANCE } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

const RANGE_OPTIONS = [5, 20, 50] as const;
type RangeOption = (typeof RANGE_OPTIONS)[number];

const CATEGORY_LABELS: Record<SGCategory, string> = {
  Tee: 'Off the tee',
  Approach: 'Approach',
  'Short Game': 'Around green',
  Putting: 'Putting',
};
const CATEGORY_ORDER: SGCategory[] = ['Tee', 'Approach', 'Short Game', 'Putting'];

/**
 * Recharts writes colours as SVG presentation attributes, where `var()` does
 * not resolve. Keep this in step with --chart-2 in globals.css.
 */
const SERIES_COLOR = 'hsl(42, 96%, 62%)';

type DetailTab = 'distance' | 'putting' | 'club';

export function Dashboard() {
  const { user } = useOptionalUser();
  const [rounds, setRounds] = useState<SavedRound[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRoundIndex, setSelectedRoundIndex] = useState<number | null>(null);
  const [useDemoStats, setUseDemoStats] = useState(false);
  const [demoRounds, setDemoRounds] = useState<SavedRound[]>([]);
  const [range, setRange] = useState<RangeOption>(5);
  const [detailTab, setDetailTab] = useState<DetailTab>('distance');

  useEffect(() => {
    if (!user?.id) {
      setRounds([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    getRounds()
      .then((data) => {
        if (!cancelled) setRounds(data);
      })
      .catch(() => {
        if (!cancelled) setRounds([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const currentRounds = useMemo(
    () => (useDemoStats ? demoRounds : rounds),
    [useDemoStats, demoRounds, rounds]
  );

  const displayedRounds = useMemo(
    () => currentRounds.slice(0, range),
    [currentRounds, range]
  );

  const safeSelectedIndex =
    selectedRoundIndex !== null &&
    selectedRoundIndex >= 0 &&
    selectedRoundIndex < currentRounds.length
      ? selectedRoundIndex
      : null;

  const roundsForTables = useMemo(
    () =>
      (safeSelectedIndex !== null ? [currentRounds[safeSelectedIndex]] : displayedRounds).filter(
        Boolean
      ),
    [currentRounds, safeSelectedIndex, displayedRounds]
  );

  const avgByCategory = useMemo(() => {
    const sum: Record<SGCategory, number> = { Tee: 0, Approach: 0, 'Short Game': 0, Putting: 0 };
    if (displayedRounds.length === 0) return sum;
    for (const r of displayedRounds) {
      const cat = getSgByCategoryForRound(r.roundState);
      for (const k of CATEGORY_ORDER) sum[k] += cat[k];
    }
    for (const k of CATEGORY_ORDER) {
      sum[k] = Math.round((sum[k] / displayedRounds.length) * 100) / 100;
    }
    return sum;
  }, [displayedRounds]);

  const totalAvgSG = useMemo(
    () => Math.round(CATEGORY_ORDER.reduce((s, k) => s + avgByCategory[k], 0) * 100) / 100,
    [avgByCategory]
  );

  const avgScore = useMemo(() => {
    if (displayedRounds.length === 0) return null;
    const total = displayedRounds.reduce((s, r) => s + r.totalScore, 0);
    return Math.round((total / displayedRounds.length) * 10) / 10;
  }, [displayedRounds]);

  const firAgg = useMemo(() => getFIRForRounds(displayedRounds), [displayedRounds]);
  const girAgg = useMemo(() => getGIRForRounds(displayedRounds), [displayedRounds]);
  const puttsAgg = useMemo(() => getPuttsForRounds(displayedRounds), [displayedRounds]);

  const chartData = useMemo(() => {
    const reversed = [...displayedRounds].reverse();
    return reversed.map((r, i) => {
      const roundIndex = displayedRounds.length - 1 - i;
      return {
        round: `R${i + 1}`,
        sg: Math.round(r.totalSG * 100) / 100,
        date: new Date(r.date).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        roundIndex,
      };
    });
  }, [displayedRounds]);

  const sgByDistanceTable = useMemo(() => {
    const buckets: Record<string, number> = {
      'Off the tee': 0,
      '0–50 yds': 0,
      '50–100 yds': 0,
      '100–150 yds': 0,
      '150–200 yds': 0,
      '200–250 yds': 0,
      '250–300 yds': 0,
    };
    for (const round of roundsForTables) {
      for (const hole of round.roundState.holes) {
        for (const shot of hole.shots) {
          if (
            shot.strokesGained === undefined ||
            shot.lie === 'Green' ||
            shot.startDistance === BLANK_DISTANCE
          )
            continue;
          if (shot.lie === 'Tee') {
            buckets['Off the tee'] += shot.strokesGained;
            continue;
          }
          const d = shot.startDistance;
          if (d <= 50) buckets['0–50 yds'] += shot.strokesGained;
          else if (d <= 100) buckets['50–100 yds'] += shot.strokesGained;
          else if (d <= 150) buckets['100–150 yds'] += shot.strokesGained;
          else if (d <= 200) buckets['150–200 yds'] += shot.strokesGained;
          else if (d <= 250) buckets['200–250 yds'] += shot.strokesGained;
          else if (d <= 300) buckets['250–300 yds'] += shot.strokesGained;
        }
      }
    }
    return Object.entries(buckets).map(([label, sg]) => ({
      label,
      strokesGained: Math.round(sg * 100) / 100,
    }));
  }, [roundsForTables]);

  const sgPuttingByDistanceTable = useMemo(() => {
    const buckets: Record<string, number> = {
      '0–5 ft': 0,
      '5–10 ft': 0,
      '10–15 ft': 0,
      '15–20 ft': 0,
      '20–30 ft': 0,
      '30–40 ft': 0,
      '40–50 ft': 0,
      '50–60 ft': 0,
    };
    for (const round of roundsForTables) {
      for (const hole of round.roundState.holes) {
        for (const shot of hole.shots) {
          if (
            shot.lie !== 'Green' ||
            shot.strokesGained === undefined ||
            shot.startDistance === 0 ||
            shot.startDistance === BLANK_DISTANCE
          )
            continue;
          const feet = shot.startDistance * 3;
          if (feet <= 5) buckets['0–5 ft'] += shot.strokesGained;
          else if (feet <= 10) buckets['5–10 ft'] += shot.strokesGained;
          else if (feet <= 15) buckets['10–15 ft'] += shot.strokesGained;
          else if (feet <= 20) buckets['15–20 ft'] += shot.strokesGained;
          else if (feet <= 30) buckets['20–30 ft'] += shot.strokesGained;
          else if (feet <= 40) buckets['30–40 ft'] += shot.strokesGained;
          else if (feet <= 50) buckets['40–50 ft'] += shot.strokesGained;
          else if (feet <= 60) buckets['50–60 ft'] += shot.strokesGained;
        }
      }
    }
    return Object.entries(buckets).map(([label, sg]) => ({
      label,
      strokesGained: Math.round(sg * 100) / 100,
    }));
  }, [roundsForTables]);

  const sgByClubTable = useMemo(() => {
    const byClub: Record<string, number> = {};
    for (const round of roundsForTables) {
      for (const hole of round.roundState.holes) {
        for (const shot of hole.shots) {
          if (shot.strokesGained === undefined || !shot.club) continue;
          byClub[shot.club] = (byClub[shot.club] ?? 0) + shot.strokesGained;
        }
      }
    }
    const order = [...CLUBS] as string[];
    const rows = Object.entries(byClub).map(([club, sg]) => ({
      club,
      strokesGained: Math.round(sg * 100) / 100,
      sortKey: order.indexOf(club) >= 0 ? order.indexOf(club) : order.length,
    }));
    rows.sort((a, b) => a.sortKey - b.sortKey || a.club.localeCompare(b.club));
    return rows.map(({ club, strokesGained }) => ({ label: club, strokesGained }));
  }, [roundsForTables]);

  const generateDemoRounds = useCallback((): SavedRound[] => {
    const baseDate = new Date();
    // Newest first, the same order /api/rounds returns.
    return Array.from({ length: 20 }, (_, i) => {
      const state = getDemoRoundState(i % 10);
      const { totalScore, totalSG } = computeRoundStats(state);
      const date = new Date(baseDate);
      date.setDate(date.getDate() - i);
      return { date: date.toISOString(), totalScore, totalSG, roundState: state };
    });
  }, []);

  const toggleDemo = useCallback(() => {
    setSelectedRoundIndex(null);
    if (useDemoStats) {
      setUseDemoStats(false);
      return;
    }
    setUseDemoStats(true);
    setDemoRounds((prev) => (prev.length === 20 ? prev : generateDemoRounds()));
  }, [useDemoStats, generateDemoRounds]);

  const worstCategory = useMemo(() => {
    let worst: SGCategory = CATEGORY_ORDER[0];
    for (const k of CATEGORY_ORDER) {
      if (avgByCategory[k] < avgByCategory[worst]) worst = k;
    }
    return worst;
  }, [avgByCategory]);

  const maxAbsCategory = Math.max(
    0.5,
    ...CATEGORY_ORDER.map((c) => Math.abs(avgByCategory[c] ?? 0))
  );

  const detailRows =
    detailTab === 'distance'
      ? sgByDistanceTable
      : detailTab === 'putting'
        ? sgPuttingByDistanceTable
        : sgByClubTable;

  /* ------------------------------------------------------------- render */

  if (loading) {
    return (
      <div className="glass flex items-center justify-center gap-3 p-12 text-white/60">
        <Loader2 className="size-4 animate-spin" />
        <span className="label-micro">Loading your rounds</span>
      </div>
    );
  }

  if (displayedRounds.length === 0) {
    return (
      <div className="glass-strong flex flex-col items-center gap-5 p-10 text-center animate-rise">
        <div>
          <h2 className="font-display text-2xl font-bold">No rounds yet</h2>
          <p className="mt-2 text-white/70">
            Save a round and your strokes gained trends show up here.
          </p>
        </div>
        <button type="button" onClick={toggleDemo} className="btn-glass focus-glass px-6 py-3">
          Load demo rounds
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 animate-rise">
      {/* Range */}
      <div className="segmented">
        {RANGE_OPTIONS.map((r) => (
          <button
            key={r}
            type="button"
            className="segmented-item"
            data-active={range === r}
            onClick={() => {
              setRange(r);
              setSelectedRoundIndex(null);
            }}
          >
            Last {r}
          </button>
        ))}
      </div>

      {/* Headline */}
      <div className="glass-strong p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="label-micro">Strokes gained</p>
            <p className="label-micro mt-1 normal-case tracking-normal text-white/40">
              average per round
            </p>
          </div>
          <div className="text-right">
            <span className={cn('stat-figure', totalAvgSG >= 0 ? 'text-gain' : 'text-loss')}>
              {totalAvgSG >= 0 ? '+' : ''}
              {totalAvgSG.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5">
          <div>
            <p className="label-micro mb-1.5">Avg score</p>
            <p className="stat-figure-sm">{avgScore ?? '—'}</p>
          </div>
          <div>
            <p className="label-micro mb-1.5">Rounds</p>
            <p className="stat-figure-sm">{displayedRounds.length}</p>
          </div>
        </div>
      </div>

      {/* Trend */}
      <div className="glass-strong p-5">
        <div className="mb-4 flex items-baseline justify-between">
          <p className="label-micro-strong">Round by round</p>
          <p className="label-micro">total SG</p>
        </div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: -18 }}>
              <CartesianGrid
                strokeDasharray="2 6"
                vertical={false}
                stroke="rgba(255,255,255,0.14)"
              />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 11 }}
                interval="preserveStartEnd"
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 11 }}
                tickFormatter={(v) => (v >= 0 ? `+${v}` : `${v}`)}
                width={44}
              />
              <ReferenceLine y={0} stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
              <Tooltip
                cursor={{ stroke: 'rgba(255,255,255,0.25)' }}
                contentStyle={{
                  background: 'rgba(20,18,30,0.92)',
                  border: '1px solid rgba(255,255,255,0.16)',
                  borderRadius: 14,
                  backdropFilter: 'blur(12px)',
                  fontSize: 12,
                }}
                labelStyle={{ color: 'rgba(255,255,255,0.6)' }}
                formatter={(v: number) => [
                  `${v >= 0 ? '+' : ''}${v.toFixed(2)}`,
                  'Strokes gained',
                ]}
              />
              <Line
                type="monotone"
                dataKey="sg"
                stroke={SERIES_COLOR}
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: SERIES_COLOR, strokeWidth: 0 }}
                activeDot={{ r: 6, fill: SERIES_COLOR, stroke: 'white', strokeWidth: 2 }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category breakdown */}
      <div className="glass-strong p-6">
        <p className="label-micro-strong mb-5">By category</p>
        <div className="flex flex-col gap-4">
          {CATEGORY_ORDER.map((cat) => {
            const value = avgByCategory[cat] ?? 0;
            const pct = (Math.abs(value) / maxAbsCategory) * 50;
            const positive = value >= 0;
            return (
              <div key={cat}>
                <div className="mb-1.5 flex items-baseline justify-between">
                  <span className="text-sm font-medium text-white/85">{CATEGORY_LABELS[cat]}</span>
                  <span
                    className={cn(
                      'font-mono text-sm font-semibold tabular',
                      positive ? 'text-gain' : 'text-loss'
                    )}
                  >
                    {positive ? '+' : ''}
                    {value.toFixed(2)}
                  </span>
                </div>
                <div className="relative h-2.5 rounded-full bg-black/25">
                  <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white/20" />
                  <span
                    className={cn(
                      'absolute top-0 h-full rounded-full',
                      positive ? 'bg-gain' : 'bg-loss'
                    )}
                    style={
                      positive
                        ? { left: '50%', width: `${pct}%` }
                        : { right: '50%', width: `${pct}%` }
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>

        {avgByCategory[worstCategory] < 0 && (
          <p className="mt-5 border-t border-white/10 pt-4 text-sm leading-relaxed text-white/65">
            Your biggest leak is{' '}
            <span className="font-semibold text-white">
              {CATEGORY_LABELS[worstCategory].toLowerCase()}
            </span>
            , costing {Math.abs(avgByCategory[worstCategory]).toFixed(2)} strokes a round.
          </p>
        )}
      </div>

      {/* Tiles */}
      <div className="grid grid-cols-3 gap-3">
        <StatTile
          label="Fairways"
          value={firAgg.roundCount === 0 ? '—' : `${firAgg.percentage}%`}
          sub={firAgg.roundCount === 0 ? 'no data' : `${firAgg.hit}/${firAgg.total}`}
        />
        <StatTile
          label="Greens"
          value={girAgg.roundCount === 0 ? '—' : String(girAgg.averagePerRound)}
          sub="per round"
        />
        <StatTile
          label="Putts"
          value={puttsAgg.roundCount === 0 ? '—' : String(puttsAgg.averagePutts)}
          sub="per round"
        />
      </div>

      {/* Detail tables */}
      <div className="glass-strong overflow-hidden">
        <div className="border-b border-white/10 p-5">
          <div className="mb-4 flex items-baseline justify-between">
            <p className="label-micro-strong">Detail</p>
            {safeSelectedIndex !== null && (
              <button
                type="button"
                onClick={() => setSelectedRoundIndex(null)}
                className="label-micro focus-glass hover:text-white"
              >
                ← all rounds
              </button>
            )}
          </div>
          <div className="segmented">
            {(
              [
                ['distance', 'Distance'],
                ['putting', 'Putting'],
                ['club', 'Club'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="segmented-item"
                data-active={detailTab === key}
                onClick={() => setDetailTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-white/[0.07]">
          {detailRows.length === 0 ? (
            <p className="p-6 text-center text-sm text-white/45">
              No club data in these rounds.
            </p>
          ) : (
            detailRows.map(({ label, strokesGained }) => (
              <div key={label} className="flex items-center justify-between px-5 py-3">
                <span className="text-sm text-white/80">{label}</span>
                <span
                  className={cn(
                    'font-mono text-sm font-semibold tabular',
                    strokesGained > 0
                      ? 'text-gain'
                      : strokesGained < 0
                        ? 'text-loss'
                        : 'text-white/40'
                  )}
                >
                  {strokesGained >= 0 ? '+' : ''}
                  {strokesGained.toFixed(2)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Demo toggle */}
      <button
        type="button"
        onClick={toggleDemo}
        className="btn-glass focus-glass py-3 text-sm"
      >
        {useDemoStats ? 'Show my rounds' : 'Show demo rounds'}
      </button>
    </div>
  );
}

function StatTile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="glass p-4">
      <p className="label-micro mb-2">{label}</p>
      <p className="font-display text-2xl font-bold leading-none tabular">{value}</p>
      <p className="stat-unit mt-1.5">{sub}</p>
    </div>
  );
}
