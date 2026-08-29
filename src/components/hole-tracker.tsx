'use client';

import React from 'react';
import { useRound } from '@/context/round-context';
import { ActiveShotEntry } from './active-shot-entry';
import { cn } from '@/lib/utils';
import {
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  X,
} from 'lucide-react';

type HoleTrackerProps = {
  /** Leave the round screen without ending the round. */
  onExit?: () => void;
};

export function HoleTracker({ onExit }: HoleTrackerProps) {
  const { state, dispatch } = useRound();
  const currentHole = state.holes[state.currentHoleIndex];
  const activeShotIndex = state.activeShotIndex;
  const activeShot = currentHole?.shots[activeShotIndex];

  if (!currentHole) return null;

  const handleAddShot = () => dispatch({ type: 'ADD_SHOT' });
  const handleHoleOut = () => {
    dispatch({ type: 'HOLE_OUT' });
    dispatch({ type: 'NEXT_HOLE' });
  };

  const holeCount = state.course.holeCount;
  const isLastHole = state.currentHoleIndex === holeCount - 1;
  const isHoledOut = currentHole.isCompleted;
  const canHoleOut =
    activeShot?.lie === 'Green' &&
    !isHoledOut &&
    activeShotIndex === currentHole.shots.length - 1;

  const strokes = isHoledOut ? currentHole.shots.length - 1 : currentHole.shots.length;
  const toPar = strokes - currentHole.par;

  return (
    <div className="ground ground-play">
      <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col px-4 pb-10 pt-6">
        {/* Course + exit */}
        <header className="mb-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="label-micro truncate">
              {state.course.name}
              {state.course.teeName && ` · ${state.course.teeName}`}
            </p>
            <h1 className="font-display text-xl font-bold tracking-tight">
              Hole {currentHole.holeNumber}
              <span className="text-white/40"> / {holeCount}</span>
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="glass-well focus-glass flex size-10 items-center justify-center text-white/70 transition-colors hover:text-white"
                aria-label="View stats"
              >
                <BarChart3 className="size-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => dispatch({ type: 'END_ROUND' })}
              className="glass-well focus-glass flex size-10 items-center justify-center text-white/70 transition-colors hover:text-loss"
              aria-label="End round"
            >
              <X className="size-4" />
            </button>
          </div>
        </header>

        {/* Hole strip */}
        <HoleStrip
          holeCount={holeCount}
          currentIndex={state.currentHoleIndex}
          holes={state.holes}
        />

        {/* Par / yardage — editable, because the golfer owns the card */}
        <HoleFacts
          par={currentHole.par}
          yardage={currentHole.yardage}
          strokes={strokes}
          toPar={toPar}
          shotCount={currentHole.shots.length}
          onPar={(p) => dispatch({ type: 'UPDATE_PAR', payload: p })}
          onYardage={(y) => dispatch({ type: 'UPDATE_YARDAGE', payload: y })}
        />

        <main className="mt-5 flex-1">
          {!isHoledOut ? (
            <ActiveShotEntry
              currentHole={currentHole}
              activeShot={activeShot!}
              activeShotIndex={activeShotIndex}
              onAddShot={handleAddShot}
              onHoleOut={handleHoleOut}
              canHoleOut={canHoleOut}
            />
          ) : (
            <div className="glass-strong flex flex-col items-center gap-6 p-10 text-center animate-rise">
              <span className="flex size-16 items-center justify-center rounded-full bg-primary/20 text-primary">
                <Check className="size-8" strokeWidth={3} />
              </span>
              <div>
                <p className="label-micro">Hole {currentHole.holeNumber} complete</p>
                <p className="stat-figure mt-2">{strokes}</p>
                <p className="stat-unit mt-2">
                  {toPar === 0 ? 'Par' : toPar > 0 ? `+${toPar}` : toPar}
                </p>
              </div>

              <div className="flex w-full flex-col gap-3">
                {!isLastHole ? (
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'NEXT_HOLE' })}
                    className="btn-solid focus-glass flex items-center justify-center gap-2 py-4 text-lg"
                  >
                    Next hole
                    <ChevronRight className="size-5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'END_ROUND' })}
                    className="btn-solid focus-glass flex items-center justify-center gap-2 py-4 text-lg"
                  >
                    <Flag className="size-5" />
                    Finish round
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SET_ACTIVE_SHOT', payload: 0 })}
                  className="btn-glass focus-glass py-3"
                >
                  Review shots
                </button>
              </div>
            </div>
          )}
        </main>

        {/* Hole nav */}
        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => dispatch({ type: 'PREVIOUS_HOLE' })}
            disabled={state.currentHoleIndex === 0}
            className="btn-glass focus-glass flex items-center gap-1.5 px-5 py-3 text-sm disabled:opacity-30"
          >
            <ChevronLeft className="size-4" />
            Prev
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'NEXT_HOLE' })}
            className="btn-glass focus-glass flex items-center gap-1.5 px-5 py-3 text-sm"
          >
            {isLastHole ? 'Finish' : 'Next'}
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Dots for every hole: filled once played, ringed for the current one. */
function HoleStrip({
  holeCount,
  currentIndex,
  holes,
}: {
  holeCount: number;
  currentIndex: number;
  holes: { isCompleted: boolean }[];
}) {
  return (
    <div className="glass-well mb-4 flex items-center gap-1 overflow-x-auto p-2 hide-scrollbar">
      {Array.from({ length: holeCount }, (_, i) => {
        const done = holes[i]?.isCompleted;
        const current = i === currentIndex;
        return (
          <span
            key={i}
            className={cn(
              'flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg font-mono text-[0.6875rem] font-semibold tabular transition-colors',
              current
                ? 'bg-accent text-accent-foreground'
                : done
                  ? 'bg-primary/25 text-primary'
                  : 'text-white/30'
            )}
          >
            {i + 1}
          </span>
        );
      })}
    </div>
  );
}

function HoleFacts({
  par,
  yardage,
  strokes,
  toPar,
  shotCount,
  onPar,
  onYardage,
}: {
  par: number;
  yardage: number | null;
  strokes: number;
  toPar: number;
  shotCount: number;
  onPar: (p: number) => void;
  onYardage: (y: number) => void;
}) {
  const [editingYards, setEditingYards] = React.useState(false);
  const [draft, setDraft] = React.useState('');

  const commit = () => {
    const n = parseInt(draft, 10);
    if (!isNaN(n) && n > 0) onYardage(n);
    setEditingYards(false);
    setDraft('');
  };

  return (
    <div className="glass grid grid-cols-3 divide-x divide-white/10 p-4">
      {/* Par */}
      <div className="pr-3">
        <p className="label-micro mb-2">Par</p>
        <div className="segmented !gap-0.5 !p-0.5">
          {[3, 4, 5].map((p) => (
            <button
              key={p}
              type="button"
              className="segmented-item !px-1 !py-1 !text-[0.7rem]"
              data-active={par === p}
              onClick={() => onPar(p)}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Yardage */}
      <div className="px-3">
        <p className="label-micro mb-1">Yards</p>
        {editingYards ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') setEditingYards(false);
            }}
            inputMode="numeric"
            className="w-full rounded-lg border border-accent/60 bg-black/30 px-2 py-1 font-display text-2xl font-bold tabular outline-none"
            aria-label="Hole yardage"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(yardage ? String(yardage) : '');
              setEditingYards(true);
            }}
            className="focus-glass font-display text-2xl font-bold tabular text-left transition-colors hover:text-accent"
          >
            {yardage ?? <span className="text-white/30">—</span>}
          </button>
        )}
      </div>

      {/* Live score */}
      <div className="pl-3">
        <p className="label-micro mb-1">Strokes</p>
        <p className="font-display text-2xl font-bold tabular">
          {shotCount > 1 || strokes > 1 ? strokes : '—'}
          {shotCount > 1 && (
            <span
              className={cn(
                'ml-1.5 font-mono text-xs font-medium',
                toPar > 0 ? 'text-loss' : toPar < 0 ? 'text-gain' : 'text-white/50'
              )}
            >
              {toPar === 0 ? 'E' : toPar > 0 ? `+${toPar}` : toPar}
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
