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
import {
  getFIRForRounds,
  getGIRForRounds,
  getPuttsForRounds,
  isCompleteRound,
} from '@/lib/round-stats';
import { DEMO_ROUND_COUNT, getDemoRoundState } from '@/lib/demo-round';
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
import { formatSG } from '@/lib/format';
import { BarChart3, FlaskConical, X } from 'lucide-react';
import { Segmented } from './segmented';
import { SgBar, SgValue, StatTile } from './stat-primitives';

type RangeOption = 5 | 20 | 50;
const RANGE_OPTIONS: readonly { value: RangeOption; label: string }[] = [
  { value: 5, label: 'Last 5' },
  { value: 20, label: 'Last 20' },
  { value: 50, label: 'Last 50' },
];

const CATEGORY_LABELS: Record<SGCategory, string> = {
  Tee: 'Off the tee',
  Approach: 'Approach',
  'Short Game': 'Around green',
  Putting: 'Putting',
};
const CATEGORY_ORDER: SGCategory[] = ['Tee', 'Approach', 'Short Game', 'Putting'];

/** Clubs are stored by short code; the table spells out the ambiguous ones. */
const CLUB_NAMES: Record<string, string> = {
  Dr: 'Driver',
  '3w': '3 wood',
  '5w': '5 wood',
  '3i': '3 iron',
  '4i': '4 iron',
  '5i': '5 iron',
  '6i': '6 iron',
  '7i': '7 iron',
  '8i': '8 iron',
  '9i': '9 iron',
  PW: 'Pitching wedge',
  GW: 'Gap wedge',
  SW: 'Sand wedge',
  LW: 'Lob wedge',
};

/**
 * Recharts writes colours as SVG presentation attributes, where `var()` does
 * not resolve. Keep this in step with --chart-2 in globals.css.
 */
const SERIES_COLOR = 'hsl(42, 96%, 62%)';

type DetailTab = 'distance' | 'putting' | 'club';
const DETAIL_OPTIONS: readonly { value: DetailTab; label: string }[] = [
  { value: 'distance', label: 'Distance' },
  { value: 'putting', label: 'Putting' },
  { value: 'club', label: 'Club' },
];

const AXIS_TICK = { fill: 'rgba(255,255,255,0.5)', fontSize: 11 };

type DashboardProps = {
  /** Shown as the main action when there are no rounds yet. */
  onStartRound?: () => void;
};

export function Dashboard({ onStartRound }: DashboardProps) {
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

  // A round that stopped after 12 holes has a score of 50-something. Averaging
  // that in with full rounds says nothing, so only complete rounds count here,
  // the same rule the fairways, greens and putts tiles use.
  const avgScore = useMemo(() => {
    const complete = displayedRounds.filter(isCompleteRound);
    if (complete.length === 0) return null;
    const total = complete.reduce((s, r) => s + computeRoundStats(r.roundState).totalScore, 0);
    return Math.round((total / complete.length) * 10) / 10;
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
        score: r.totalScore,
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
    return rows.map(({ club, strokesGained }) => ({
      label: CLUB_NAMES[club] ?? club,
      strokesGained,
    }));
  }, [roundsForTables]);

  const generateDemoRounds = useCallback((): SavedRound[] => {
    const baseDate = new Date();
    // Newest first, the same order /api/rounds returns.
    return Array.from({ length: DEMO_ROUND_COUNT }, (_, i) => {
      const state = getDemoRoundState(i);
      const { totalScore, totalSG } = computeRoundStats(state);
      const date = new Date(baseDate);
      // About two rounds a week.
      date.setDate(date.getDate() - 2 - i * 4);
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
    setDemoRounds((prev) => (prev.length === DEMO_ROUND_COUNT ? prev : generateDemoRounds()));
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

  const maxAbsDetail = Math.max(0.5, ...detailRows.map((r) => Math.abs(r.strokesGained)));

  const selectedRound = safeSelectedIndex !== null ? currentRounds[safeSelectedIndex] : null;
  const selectedLabel = selectedRound
    ? new Date(selectedRound.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    : null;

  /* ------------------------------------------------------------- render */

  if (loading) return <DashboardSkeleton />;

  if (displayedRounds.length === 0) {
    return (
      <div className="glass-strong mx-auto flex max-w-lg animate-rise flex-col items-center gap-6 px-8 py-10 text-center">
        <span className="glass-well flex size-16 items-center justify-center">
          <BarChart3 className="size-7 text-accent" />
        </span>
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">No rounds yet</h1>
          <p className="mx-auto mt-2 max-w-xs text-pretty leading-relaxed text-white/70">
            Save a round and your strokes gained trends show up here.
          </p>
        </div>
        <div className="flex w-full flex-col gap-3">
          {onStartRound && (
            <button
              type="button"
              onClick={onStartRound}
              className="btn-solid focus-glass w-full py-4 text-lg"
            >
              Start a round
            </button>
          )}
          <button type="button" onClick={toggleDemo} className="btn-glass focus-glass w-full py-3.5">
            Explore with demo rounds
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex animate-rise flex-col gap-4">
      <h1 className="sr-only">Your stats</h1>

      {useDemoStats && (
        <div className="glass flex items-center gap-3 border-accent/35 p-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-accent">
            <FlaskConical className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Demo data</p>
            <p className="hint">Sample rounds, not yours.</p>
          </div>
          <button
            type="button"
            onClick={toggleDemo}
            className="btn-glass focus-glass shrink-0 px-4 py-2.5 text-sm"
          >
            Exit demo
          </button>
        </div>
      )}

      {/* Range */}
      <Segmented
        label="Rounds to include"
        className="lg:max-w-sm"
        options={RANGE_OPTIONS}
        value={range}
        onChange={(r) => {
          setRange(r);
          setSelectedRoundIndex(null);
        }}
      />

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-4">
          {/* Headline */}
          <section className="glass-strong p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="label-micro">Strokes gained</h2>
                <p className="hint mt-1">Average per round</p>
              </div>
              <SgValue value={totalAvgSG} className="stat-figure text-right" />
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5">
              <div>
                <p className="label-micro mb-2">Avg score</p>
                <p className="stat-figure-sm">{avgScore ?? '–'}</p>
              </div>
              <div>
                <p className="label-micro mb-2">Rounds</p>
                <p className="stat-figure-sm">{displayedRounds.length}</p>
              </div>
            </div>
          </section>

          {/* Trend */}
          <section className="glass-strong p-5">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="label-micro-strong">Round by round</h2>
              <p className="label-micro">Total SG</p>
            </div>
            <div
              className="h-52 w-full [&_.recharts-surface]:cursor-pointer [&_.recharts-surface]:outline-none [&_.recharts-wrapper]:outline-none"
              role="img"
              aria-label={`Strokes gained for each of the last ${chartData.length} rounds, oldest to newest: ${chartData
                .map((d) => formatSG(d.sg))
                .join(', ')}`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={chartData}
                  margin={{ top: 10, right: 10, bottom: 4, left: -14 }}
                  onClick={(chart) => {
                    const point = chart?.activePayload?.[0]?.payload as
                      | { roundIndex: number }
                      | undefined;
                    if (!point) return;
                    setSelectedRoundIndex((prev) =>
                      prev === point.roundIndex ? null : point.roundIndex
                    );
                  }}
                >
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
                    tick={AXIS_TICK}
                    interval="preserveStartEnd"
                    minTickGap={24}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    tick={AXIS_TICK}
                    tickFormatter={(v: number) => formatSG(v, 0)}
                    allowDecimals={false}
                    width={44}
                  />
                  <ReferenceLine y={0} stroke="rgba(255,255,255,0.4)" strokeWidth={1} />
                  <Tooltip
                    separator=": "
                    cursor={{ stroke: 'rgba(255,255,255,0.25)' }}
                    contentStyle={{
                      background: 'rgba(20,18,30,0.94)',
                      border: '1px solid rgba(255,255,255,0.16)',
                      borderRadius: 14,
                      fontSize: 12,
                      padding: '8px 12px',
                      boxShadow: '0 12px 30px -10px rgba(0,0,0,0.7)',
                    }}
                    labelStyle={{ color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}
                    itemStyle={{ color: 'white', padding: 0 }}
                    formatter={(v: number) => [formatSG(v), 'Strokes gained']}
                  />
                  <Line
                    type="monotone"
                    dataKey="sg"
                    stroke={SERIES_COLOR}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    animationDuration={600}
                    dot={({ cx, cy, index, payload }) => {
                      const selected = payload?.roundIndex === safeSelectedIndex;
                      return (
                        <circle
                          key={index}
                          cx={cx}
                          cy={cy}
                          r={selected ? 6 : 3.5}
                          fill={SERIES_COLOR}
                          stroke={selected ? 'white' : 'none'}
                          strokeWidth={2}
                        />
                      );
                    }}
                    activeDot={{ r: 6, fill: SERIES_COLOR, stroke: 'white', strokeWidth: 2 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="hint mt-3">
              {selectedLabel
                ? `Showing the ${selectedLabel} round in the detail table.`
                : 'Tap a round to see its detail on its own.'}
            </p>
          </section>
        </div>

        <div className="flex flex-col gap-4">
          {/* Category breakdown */}
          <section className="glass-strong p-6">
            <h2 className="label-micro-strong mb-5">By category</h2>
            <div className="flex flex-col gap-4">
              {CATEGORY_ORDER.map((cat) => (
                <SgBar
                  key={cat}
                  label={CATEGORY_LABELS[cat]}
                  value={avgByCategory[cat] ?? 0}
                  max={maxAbsCategory}
                />
              ))}
            </div>

            {avgByCategory[worstCategory] < 0 && (
              <p className="mt-5 border-t border-white/10 pt-4 text-pretty text-sm leading-relaxed text-white/65">
                Your biggest leak is{' '}
                <span className="font-semibold text-white">
                  {CATEGORY_LABELS[worstCategory].toLowerCase()}
                </span>
                , costing {Math.abs(avgByCategory[worstCategory]).toFixed(2)} strokes a round.
              </p>
            )}
          </section>

          {/* Tiles */}
          <div className="grid grid-cols-3 gap-3">
            <StatTile
              label="Fairways"
              value={firAgg.roundCount === 0 ? '–' : `${firAgg.percentage}%`}
              sub={firAgg.roundCount === 0 ? 'no data' : `${firAgg.hit}/${firAgg.total}`}
            />
            <StatTile
              label="Greens"
              value={girAgg.roundCount === 0 ? '–' : String(girAgg.averagePerRound)}
              sub={girAgg.roundCount === 0 ? 'no data' : 'per round'}
            />
            <StatTile
              label="Putts"
              value={puttsAgg.roundCount === 0 ? '–' : String(puttsAgg.averagePutts)}
              sub={puttsAgg.roundCount === 0 ? 'no data' : 'per round'}
            />
          </div>
        </div>
      </div>

      {/* Detail tables */}
      <section className="glass-strong overflow-hidden">
        <div className="border-b border-white/10 p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="label-micro-strong">Detail</h2>
              <p className="hint mt-1">
                {selectedLabel
                  ? `Strokes gained in the ${selectedLabel} round`
                  : displayedRounds.length === 1
                    ? 'Strokes gained in your last round'
                    : `Strokes gained, added up over ${displayedRounds.length} rounds`}
              </p>
            </div>
            {safeSelectedIndex !== null && (
              <button
                type="button"
                onClick={() => setSelectedRoundIndex(null)}
                className="focus-glass flex shrink-0 items-center gap-1 rounded-lg bg-white/10 py-1.5 pl-2.5 pr-1.5 font-mono text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-white/80 transition-colors hover:bg-white/[0.18] hover:text-white"
              >
                All rounds
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <Segmented
            label="Detail breakdown"
            className="lg:max-w-sm"
            options={DETAIL_OPTIONS}
            value={detailTab}
            onChange={setDetailTab}
          />
        </div>

        {detailRows.length === 0 ? (
          <p className="p-8 text-center text-sm text-white/50">No club data in these rounds.</p>
        ) : (
          // Columns, not a grid, so the buckets read top to bottom on desktop.
          <div className="p-5 lg:columns-2 lg:gap-10">
            {detailRows.map(({ label, strokesGained }) => (
              <div key={label} className="mb-4 break-inside-avoid last:mb-0">
                <SgBar label={label} value={strokesGained} max={maxAbsDetail} compact />
              </div>
            ))}
          </div>
        )}
      </section>

      {!useDemoStats && (
        <button
          type="button"
          onClick={toggleDemo}
          className="focus-glass mx-auto rounded-xl px-4 py-3 text-sm font-medium text-white/55 transition-colors hover:text-white"
        >
          See demo rounds instead
        </button>
      )}
    </div>
  );
}

/** Placeholder with the same shape as the loaded page, so nothing jumps. */
function DashboardSkeleton() {
  const block = 'animate-pulse rounded-lg bg-white/10';
  return (
    <div className="flex flex-col gap-4" role="status" aria-label="Loading your rounds">
      <div className="glass-well h-[3.25rem] lg:max-w-sm" />
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-4">
          <div className="glass-strong p-6">
            <div className="flex items-start justify-between">
              <div className={cn(block, 'h-3 w-28')} />
              <div className={cn(block, 'h-14 w-40')} />
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5">
              <div className={cn(block, 'h-10 w-24')} />
              <div className={cn(block, 'h-10 w-16')} />
            </div>
          </div>
          <div className="glass-strong h-72 p-5">
            <div className={cn(block, 'h-3 w-32')} />
          </div>
        </div>
        <div className="glass-strong flex flex-col gap-5 p-6">
          <div className={cn(block, 'h-3 w-24')} />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <div className={cn(block, 'h-3 w-24')} />
              <div className={cn(block, 'h-2.5 w-full rounded-full')} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
