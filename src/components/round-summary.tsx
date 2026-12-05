'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { useOptionalUser } from '@/hooks/use-optional-user';
import { useRound } from '@/context/round-context';
import { Check, ChevronDown, Download, Loader2, Plus, Save, Sparkles } from 'lucide-react';
import { saveRound } from '@/lib/rounds-storage';
import type { Lie } from '@/lib/types';
import { BLANK_DISTANCE } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { getFIRForRound, getGIRForRound, getPuttsForRound } from '@/lib/round-stats';
import { exportRoundToCsv } from '@/lib/csv';
import { cn } from '@/lib/utils';
import { formatToPar, scoreTone, TONE_TEXT } from '@/lib/format';
import { ConfirmDialog } from './confirm-dialog';
import { SgBar, SgValue, StatTile } from './stat-primitives';
import { generateRoundInsight, type RoundInsightInput } from '@/ai/flows/round-insight-flow';

type SGCategory = 'Tee' | 'Approach' | 'Short Game' | 'Putting';

const getCategory = (lie: Lie): SGCategory => {
  switch (lie) {
    case 'Tee': return 'Tee';
    case 'Fairway':
    case 'Rough': return 'Approach';
    case 'Sand': return 'Short Game';
    case 'Green': return 'Putting';
    default: return 'Approach';
  }
};

const CATEGORY_LABELS: Record<SGCategory, string> = {
  Tee: 'Off the Tee',
  Approach: 'Approach',
  'Short Game': 'Around Green',
  Putting: 'Putting',
};

const CATEGORY_ORDER: SGCategory[] = ['Tee', 'Approach', 'Short Game', 'Putting'];

const UNFINISHED_STATUS = { label: 'Unfinished', className: 'bg-white/[0.06] text-white/45' };

function getScoreStatus(score: number, par: number): { label: string; className: string } {
  const diff = score - par;
  if (diff <= -2) return { label: 'Eagle', className: 'bg-gain/25 text-gain' };
  if (diff === -1) return { label: 'Birdie', className: 'bg-gain/15 text-gain' };
  if (diff === 0) return { label: 'Par', className: 'bg-white/10 text-white/80' };
  if (diff === 1) return { label: 'Bogey', className: 'bg-loss/15 text-loss' };
  return { label: `+${diff}`, className: 'bg-loss/25 text-loss' };
}

type RoundSummaryProps = {
  onNewRound?: () => void;
};

export function RoundSummary({ onNewRound }: RoundSummaryProps) {
  const { user } = useOptionalUser();
  const { state, dispatch } = useRound();
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [showAllHoles, setShowAllHoles] = useState(false);
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [aiInsightLoading, setAiInsightLoading] = useState(false);

  const playedHoles = state.holes;
  const allShots = playedHoles.flatMap((hole) =>
    hole.shots.filter((shot) => shot.strokesGained !== undefined)
  );

  const sgByCategory = useMemo(() => {
    const acc: Record<SGCategory, number> = {
      Tee: 0,
      Approach: 0,
      'Short Game': 0,
      Putting: 0,
    };
    allShots.forEach((shot) => {
      if (shot.lie) {
        const cat = getCategory(shot.lie);
        acc[cat] += shot.strokesGained ?? 0;
      }
    });
    return acc;
  }, [allShots]);

  const totalSG = useMemo(
    () => Object.values(sgByCategory).reduce((s, v) => s + v, 0),
    [sgByCategory]
  );

  const totalScore = playedHoles.reduce(
    (sum, hole) => sum + (hole.isCompleted ? hole.shots.length - 1 : hole.shots.length),
    0
  );
  const totalPar = playedHoles.reduce((sum, hole) => sum + hole.par, 0);
  const toPar = totalScore - totalPar;

  const holeRows = useMemo(() => {
    return playedHoles.map((hole) => {
      const score = hole.isCompleted ? hole.shots.length - 1 : hole.shots.length;
      const holeSG = hole.shots.reduce((s, shot) => s + (shot.strokesGained ?? 0), 0);
      // A hole that was never holed out has no result to name.
      const status = hole.isCompleted ? getScoreStatus(score, hole.par) : UNFINISHED_STATUS;
      return {
        hole: hole.holeNumber,
        par: hole.par,
        score,
        status,
        holeSG,
        completed: hole.isCompleted,
      };
    });
  }, [playedHoles]);

  const fir = useMemo(() => getFIRForRound(state), [state]);
  const gir = useMemo(() => getGIRForRound(state), [state]);
  const putts = useMemo(() => getPuttsForRound(state), [state]);

  const displayRows = showAllHoles ? holeRows : holeRows.slice(0, 6);

  /** Local fallback insight, used until (or instead of) the AI one. */
  const roundInsight = useMemo(() => {
    const facts: { fact: string; priority: number }[] = [];
    const oddHoles = holeRows.filter((r) => r.hole % 2 === 1);
    const evenHoles = holeRows.filter((r) => r.hole % 2 === 0);
    const par3s = holeRows.filter((r) => r.par === 3);
    const par5s = holeRows.filter((r) => r.par === 5);

    if (oddHoles.length >= 3 && oddHoles.every((r) => r.score === r.par)) {
      facts.push({ fact: 'You made par on every odd-numbered hole today.', priority: 90 });
    }
    if (evenHoles.length >= 3 && evenHoles.every((r) => r.score === r.par)) {
      facts.push({ fact: 'You made par on every even-numbered hole today.', priority: 90 });
    }
    if (par3s.length >= 2 && par3s.every((r) => r.score <= r.par - 1)) {
      facts.push({ fact: 'You birdied or better on every par 3.', priority: 95 });
    }
    if (par5s.length >= 2 && par5s.every((r) => r.score <= r.par - 1)) {
      facts.push({ fact: 'You went under par on every par 5.', priority: 92 });
    }

    const puttShots = allShots.filter(
      (s) => s.lie === 'Green' && s.startDistance > 0 && s.startDistance !== BLANK_DISTANCE
    );
    const puttFeet = puttShots.map((s) => s.startDistance * 3);
    if (puttFeet.length >= 3 && puttFeet.every((ft) => ft <= 6)) {
      facts.push({ fact: 'You made every putt from inside 6 feet.', priority: 88 });
    }
    if (puttFeet.length >= 2 && puttFeet.every((ft) => ft <= 10)) {
      facts.push({ fact: 'All of your putts today started from 10 feet or in.', priority: 75 });
    }

    let onePuttCount = 0;
    let threePuttCount = 0;
    playedHoles.forEach((hole) => {
      const puttsOnHole = hole.shots.filter((s) => s.lie === 'Green' && s.startDistance !== 0);
      if (puttsOnHole.length === 1) onePuttCount++;
      if (puttsOnHole.length >= 3) threePuttCount++;
    });
    if (onePuttCount >= 5 && playedHoles.length >= 9) {
      facts.push({ fact: `You one-putted ${onePuttCount} greens today.`, priority: 85 });
    }
    if (threePuttCount === 0 && playedHoles.length >= 5) {
      facts.push({ fact: 'No three-putts this round.', priority: 82 });
    }

    const sandShots = allShots.filter((s) => s.lie === 'Sand');
    if (sandShots.length === 0 && playedHoles.length >= 6) {
      facts.push({ fact: 'You stayed out of the sand all round.', priority: 70 });
    }

    const bestCat = CATEGORY_ORDER.reduce((a, b) =>
      (sgByCategory[a] ?? 0) >= (sgByCategory[b] ?? 0) ? a : b
    );
    const bestVal = sgByCategory[bestCat] ?? 0;
    if (bestVal > 0.5 && Object.values(sgByCategory).filter((v) => (v ?? 0) > 0).length === 1) {
      facts.push({
        fact: `Your standout today was ${CATEGORY_LABELS[bestCat].toLowerCase()} — you gained ${bestVal.toFixed(1)} strokes there.`,
        priority: 65,
      });
    }

    const frontNine = holeRows.filter((r) => r.hole <= 9);
    const backNine = holeRows.filter((r) => r.hole > 9);
    if (frontNine.length >= 5 && frontNine.every((r) => r.score <= r.par)) {
      facts.push({ fact: 'You were par or better on every hole on the front nine.', priority: 87 });
    }
    if (backNine.length >= 5 && backNine.every((r) => r.score <= r.par)) {
      facts.push({ fact: 'You were par or better on every hole on the back nine.', priority: 87 });
    }

    if (facts.length > 0) {
      facts.sort((a, b) => b.priority - a.priority);
      return facts[0].fact;
    }

    const toParStr = toPar >= 0 ? `+${toPar}` : `${toPar}`;
    if (totalSG >= 0) {
      return `You gained ${totalSG.toFixed(1)} strokes vs. baseline. Score: ${totalScore} (${toParStr} to par).`;
    }
    return `You were ${Math.abs(totalSG).toFixed(1)} strokes below baseline. Score: ${totalScore} (${toParStr} to par).`;
  }, [holeRows, playedHoles, allShots, sgByCategory, totalSG, totalScore, toPar]);

  useEffect(() => {
    if (playedHoles.length < 2) {
      setAiInsight(null);
      return;
    }
    setAiInsight(null);
    const puttShots = allShots.filter(
      (s) => s.lie === 'Green' && s.startDistance > 0 && s.startDistance !== BLANK_DISTANCE
    );
    const puttDistancesFeet = puttShots.map((s) => s.startDistance * 3);
    let onePuttCount = 0;
    let threePuttCount = 0;
    playedHoles.forEach((hole) => {
      const puttsOnHole = hole.shots.filter((s) => s.lie === 'Green' && s.startDistance !== 0);
      if (puttsOnHole.length === 1) onePuttCount++;
      if (puttsOnHole.length >= 3) threePuttCount++;
    });
    const payload: RoundInsightInput = {
      holeByHole: holeRows.map((r) => ({
        hole: r.hole,
        par: r.par,
        score: r.score,
        strokesGained: r.holeSG,
      })),
      strokesGainedByCategory: { ...sgByCategory },
      totalScore,
      totalPar,
      totalStrokesGained: totalSG,
      puttCount: puttShots.length,
      onePuttCount,
      threePuttCount,
      sandShotCount: allShots.filter((s) => s.lie === 'Sand').length,
      puttDistancesFeet,
    };
    let cancelled = false;
    setAiInsightLoading(true);
    generateRoundInsight(payload)
      .then((result) => {
        if (!cancelled && result) setAiInsight(result);
      })
      .catch(() => {
        // No AI key configured, or the call failed. The local insight already covers it.
      })
      .finally(() => {
        if (!cancelled) setAiInsightLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [holeRows, playedHoles, allShots, sgByCategory, totalSG, totalScore, totalPar]);

  const handleSubmitRound = async () => {
    if (!user?.id) return;
    setIsSaving(true);
    try {
      await saveRound(state);
      setIsSaved(true);
      toast({ title: 'Round saved', description: 'It will show up in your stats.' });
    } catch (e) {
      toast({
        variant: 'destructive',
        title: 'Could not save round',
        description: e instanceof Error ? e.message : 'Please try again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const startNewRound = () => {
    dispatch({ type: 'RESET_ROUND' });
    onNewRound?.();
  };

  // An unsaved round is gone for good once a new one starts, so ask first.
  const handleNewRound = () => {
    if (isSaved) startNewRound();
    else setConfirmDiscard(true);
  };

  const handleExport = () => {
    const result = exportRoundToCsv(state);
    if (result.ok) {
      toast({ title: 'CSV downloaded', description: result.filename });
    } else {
      toast({ variant: 'destructive', title: 'Nothing to export yet', description: result.reason });
    }
  };

  const completedCount = playedHoles.filter((h) => h.isCompleted).length;
  const holeCount = state.course.holeCount || playedHoles.length;
  const endedEarly = completedCount < holeCount;

  const maxAbsCategory = Math.max(
    0.5,
    ...CATEGORY_ORDER.map((c) => Math.abs(sgByCategory[c] ?? 0))
  );

  const roundDate = new Date().toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="screen pt-safe mx-auto flex max-w-lg flex-col gap-4 px-4 pb-12">
      {/* Headline score */}
      <header className="animate-rise pt-2">
        <p className="label-micro-strong">Round complete</p>
        <p className="label-micro mt-1.5 truncate">
          {state.course.name || 'Round'}
          {state.course.teeName && ` · ${state.course.teeName}`} · {roundDate}
        </p>
        <div className="mt-4 flex items-end gap-4">
          <span className="font-display text-7xl font-bold leading-none tracking-tight tabular">
            {totalScore}
          </span>
          <div className="pb-1.5">
            <span
              className={cn(
                'font-display text-2xl font-bold tabular',
                TONE_TEXT[scoreTone(toPar)]
              )}
            >
              {formatToPar(toPar)}
            </span>
            <p className="stat-unit mt-1">Par {totalPar}</p>
          </div>
        </div>
        {endedEarly && (
          <p className="hint mt-3">
            Ended early: {completedCount} of {holeCount} holes finished.
          </p>
        )}
      </header>

      {/* Total strokes gained */}
      <div className="glass-strong flex items-center justify-between gap-4 p-6">
        <div>
          <p className="label-micro">Strokes gained</p>
          <p className="hint mt-1">
            vs. {state.gender === 'Female' ? "women's" : "men's"} baseline
          </p>
        </div>
        <SgValue value={totalSG} className="stat-figure-sm" />
      </div>

      {/* Insight */}
      <div className="glass flex gap-3 p-5" aria-live="polite">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
        <p className="text-pretty text-sm leading-relaxed text-white/80">
          {aiInsightLoading ? (
            <span className="inline-flex items-center gap-2 text-white/50">
              <Loader2 className="size-3.5 animate-spin" />
              Reading your round…
            </span>
          ) : (
            aiInsight ?? roundInsight
          )}
        </p>
      </div>

      {/* Category breakdown */}
      <section className="glass-strong p-6">
        <h2 className="label-micro-strong mb-5">By category</h2>
        <div className="flex flex-col gap-4">
          {CATEGORY_ORDER.map((cat) => (
            <SgBar
              key={cat}
              label={CATEGORY_LABELS[cat]}
              value={sgByCategory[cat] ?? 0}
              max={maxAbsCategory}
            />
          ))}
        </div>
      </section>

      {/* Ball-striking tiles */}
      <div className="grid grid-cols-3 gap-3">
        <StatTile label="Fairways" value={`${fir.hit}/${fir.total}`} sub={`${fir.percentage}%`} />
        <StatTile label="Greens" value={`${gir.hit}/${gir.total}`} sub="in reg" />
        <StatTile label="Putts" value={String(putts)} sub="total" />
      </div>

      {/* Hole by hole */}
      <section className="glass-strong overflow-hidden">
        <div className={cn(HOLE_GRID, 'border-b border-white/10 px-5 py-4')}>
          <h2 className="label-micro-strong col-span-3">Hole by hole</h2>
          <span className="label-micro text-right">SG</span>
        </div>
        <ol className="divide-y divide-white/[0.07]">
          {displayRows.map((row) => (
            <li key={row.hole} className={cn(HOLE_GRID, 'px-5 py-3')}>
              <span className="font-mono text-sm text-white/45 tabular">{row.hole}</span>
              <span className="label-micro">Par {row.par}</span>
              <span className="flex items-center gap-2.5">
                <span
                  className={cn(
                    'w-5 text-center font-display text-lg font-bold tabular',
                    !row.completed && 'text-white/45'
                  )}
                >
                  {row.score}
                </span>
                <span
                  className={cn(
                    'rounded-lg px-2 py-0.5 font-mono text-[0.65rem] font-semibold uppercase tracking-wider',
                    row.status.className
                  )}
                >
                  {row.status.label}
                </span>
              </span>
              <SgValue value={row.holeSG} className="text-right font-mono text-sm" />
            </li>
          ))}
        </ol>
        {holeRows.length > 6 && (
          <button
            type="button"
            onClick={() => setShowAllHoles((v) => !v)}
            aria-expanded={showAllHoles}
            className="focus-glass flex w-full items-center justify-center gap-1.5 border-t border-white/10 py-3.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-white/60 transition-colors hover:bg-white/[0.04] hover:text-white"
          >
            {showAllHoles ? 'Show less' : `Show all ${holeRows.length}`}
            <ChevronDown
              className={cn('size-3.5 transition-transform duration-200', showAllHoles && 'rotate-180')}
            />
          </button>
        )}
      </section>

      {/* Actions */}
      <div className="mt-2 flex flex-col gap-3">
        <button
          type="button"
          onClick={handleSubmitRound}
          disabled={isSaving || isSaved || !user?.id}
          className={cn(
            'btn-solid focus-glass flex items-center justify-center gap-2 py-4 text-lg',
            isSaved && 'disabled:opacity-70'
          )}
        >
          {isSaving ? (
            <Loader2 className="size-5 animate-spin" />
          ) : isSaved ? (
            <Check className="size-5" strokeWidth={2.5} />
          ) : (
            <Save className="size-5" />
          )}
          {isSaving ? 'Saving…' : isSaved ? 'Saved to your stats' : 'Save round'}
        </button>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="btn-glass focus-glass flex flex-1 items-center justify-center gap-2 py-3.5"
          >
            <Download className="size-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleNewRound}
            className="btn-glass focus-glass flex flex-1 items-center justify-center gap-2 py-3.5"
          >
            <Plus className="size-4" />
            New round
          </button>
        </div>

        {!user?.id && (
          <p className="hint text-center">Sign in to save rounds to your stats.</p>
        )}
      </div>

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Start a new round?"
        description="This round hasn't been saved. Starting a new one discards it for good."
        confirmLabel="Discard and start new"
        cancelLabel="Go back"
        destructive
        onConfirm={startNewRound}
      />
    </div>
  );
}

/** Hole, par, score with its badge, strokes gained. Shared by header and rows. */
const HOLE_GRID = 'grid grid-cols-[1.5rem_3.25rem_minmax(0,1fr)_3.5rem] items-center gap-3';
