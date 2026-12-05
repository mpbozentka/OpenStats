'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRound } from '@/context/round-context';
import type { Hole } from '@/lib/types';
import { ActiveShotEntry } from './active-shot-entry';
import { ConfirmDialog } from './confirm-dialog';
import { PAR_OPTIONS, Segmented } from './segmented';
import { SgValue } from './stat-primitives';
import { formatToPar, scoreTone, TONE_TEXT } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  ArrowRight,
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  Pencil,
  X,
} from 'lucide-react';

type HoleTrackerProps = {
  /** Leave the round screen without ending the round. */
  onExit?: () => void;
};

const holeStrokes = (hole: Hole) =>
  hole.isCompleted ? hole.shots.length - 1 : hole.shots.length;

export function HoleTracker({ onExit }: HoleTrackerProps) {
  const { state, dispatch } = useRound();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [reviewing, setReviewing] = useState(false);

  const currentHole = state.holes[state.currentHoleIndex];
  const activeShotIndex = state.activeShotIndex;

  // Reviewing is per hole: moving on always lands on the normal view.
  useEffect(() => {
    setReviewing(false);
  }, [state.currentHoleIndex]);

  // Reopening a hole from the review list puts it back into play.
  const holeIsCompleted = currentHole?.isCompleted ?? false;
  useEffect(() => {
    if (!holeIsCompleted) setReviewing(false);
  }, [holeIsCompleted]);

  if (!currentHole) return null;

  const holeCount = state.course.holeCount;
  const isLastHole = state.currentHoleIndex === holeCount - 1;
  const isHoledOut = currentHole.isCompleted;
  const lastShotIndex = currentHole.shots.length - 1;
  // A finished hole ends with the "in the hole" entry, which is not editable.
  const lastEditableIndex = isHoledOut ? lastShotIndex - 1 : lastShotIndex;
  const safeActiveIndex = Math.min(Math.max(activeShotIndex, 0), Math.max(lastEditableIndex, 0));
  const activeShot = currentHole.shots[safeActiveIndex];
  const onLatestShot = safeActiveIndex === lastShotIndex;
  // Any shot can go in: a putt, a chip-in, or a hole-out from the fairway.
  const canHoleOut = !isHoledOut && onLatestShot;

  const strokes = holeStrokes(currentHole);
  const toPar = strokes - currentHole.par;
  const holeSG = currentHole.shots.reduce((sum, s) => sum + (s.strokesGained ?? 0), 0);
  const showEditor = !isHoledOut || reviewing;

  const handleHoleOut = () => {
    dispatch({ type: 'HOLE_OUT' });
    dispatch({ type: 'NEXT_HOLE' });
  };

  const startReview = () => {
    dispatch({ type: 'SET_ACTIVE_SHOT', payload: 0 });
    setReviewing(true);
  };

  const everyHolePlayed =
    state.holes.length === holeCount && state.holes.every((h) => h.isCompleted);
  const finishRound = () => {
    if (everyHolePlayed) dispatch({ type: 'END_ROUND' });
    else setConfirmEnd(true);
  };

  return (
    <>
      <div
        className={cn(
          'screen pt-safe mx-auto flex max-w-lg flex-col px-4',
          showEditor ? 'pb-36' : 'pb-10'
        )}
      >
        {/* Course + exit */}
        <header className="mb-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="label-micro truncate">
              {state.course.name}
              {state.course.teeName && ` · ${state.course.teeName}`}
            </p>
            <h1 className="mt-0.5 font-display text-2xl font-bold leading-tight tracking-tight tabular">
              Hole {currentHole.holeNumber}
              <span className="text-base font-semibold text-white/45"> of {holeCount}</span>
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="btn-icon focus-glass"
                aria-label="View stats"
              >
                <BarChart3 className="size-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setConfirmEnd(true)}
              className="btn-icon focus-glass hover:!text-loss"
              aria-label="End round"
            >
              <X className="size-4" />
            </button>
          </div>
        </header>

        <HoleStrip holeCount={holeCount} currentIndex={state.currentHoleIndex} holes={state.holes} />

        {/* Par / yardage — editable, because the golfer owns the card */}
        <HoleFacts
          par={currentHole.par}
          yardage={currentHole.yardage}
          strokes={strokes}
          toPar={toPar}
          shotCount={currentHole.shots.length}
          yardageLocked={currentHole.shots.length > 1}
          onPar={(p) => dispatch({ type: 'UPDATE_PAR', payload: p })}
          onYardage={(y) => dispatch({ type: 'UPDATE_YARDAGE', payload: y })}
        />

        <main className="mt-4 flex-1">
          {showEditor && activeShot ? (
            <ActiveShotEntry
              currentHole={currentHole}
              activeShot={activeShot}
              activeShotIndex={safeActiveIndex}
            />
          ) : (
            <div className="glass-strong flex animate-rise flex-col items-center gap-6 px-8 py-10 text-center">
              <span className="flex size-16 items-center justify-center rounded-full bg-primary/20 text-primary">
                <Check className="size-8" strokeWidth={3} />
              </span>
              <div>
                <p className="label-micro">Hole {currentHole.holeNumber} complete</p>
                <p className="stat-figure mt-3">{strokes}</p>
                <p className={cn('stat-unit mt-2.5', TONE_TEXT[scoreTone(toPar)])}>
                  {toPar === 0 ? 'Par' : `${formatToPar(toPar)} to par`}
                </p>
              </div>

              <div className="glass-well flex w-full items-center justify-between px-4 py-3">
                <span className="label-micro">Strokes gained</span>
                <SgValue value={holeSG} className="font-mono text-sm font-semibold" />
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
                    onClick={finishRound}
                    className="btn-solid focus-glass flex items-center justify-center gap-2 py-4 text-lg"
                  >
                    <Flag className="size-5" />
                    Finish round
                  </button>
                )}
                <button type="button" onClick={startReview} className="btn-glass focus-glass py-3.5">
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
            className="btn-glass focus-glass flex h-11 items-center gap-1.5 pl-3.5 pr-5 text-sm"
          >
            <ChevronLeft className="size-4" />
            Prev hole
          </button>
          <button
            type="button"
            onClick={isLastHole ? finishRound : () => dispatch({ type: 'NEXT_HOLE' })}
            className="btn-glass focus-glass flex h-11 items-center gap-1.5 pl-5 pr-3.5 text-sm"
          >
            {isLastHole ? 'Finish round' : 'Next hole'}
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      {/* Pinned actions: the one or two buttons pressed after every shot. */}
      {showEditor && (
        <div className="pb-safe pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pt-2">
          <div className="glass-bar pointer-events-auto mx-auto flex w-full max-w-lg gap-2 p-2">
            {reviewing ? (
              <button
                type="button"
                onClick={() => setReviewing(false)}
                className="btn-solid focus-glass flex h-14 flex-1 items-center justify-center gap-2 text-lg"
              >
                <Check className="size-5" strokeWidth={2.5} />
                Done reviewing
              </button>
            ) : !onLatestShot ? (
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_ACTIVE_SHOT', payload: lastShotIndex })}
                className="btn-solid focus-glass flex h-14 flex-1 items-center justify-center gap-2 text-lg"
              >
                <Check className="size-5" strokeWidth={2.5} />
                Done editing
              </button>
            ) : (
              <>
                {canHoleOut && (
                  <button
                    type="button"
                    onClick={handleHoleOut}
                    className="btn-glass focus-glass flex h-14 flex-1 items-center justify-center gap-2 text-base"
                  >
                    <Flag className="size-4" />
                    Holed out
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'ADD_SHOT' })}
                  className="btn-solid focus-glass flex h-14 flex-1 items-center justify-center gap-2 text-lg"
                >
                  Next shot
                  <ArrowRight className="size-5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmEnd}
        onOpenChange={setConfirmEnd}
        title="End this round?"
        description={
          <>
            You&apos;re on hole {currentHole.holeNumber} of {holeCount}. Ending now takes you to the
            round summary, and you won&apos;t be able to add more shots.
          </>
        }
        confirmLabel="End round"
        cancelLabel="Keep playing"
        onConfirm={() => dispatch({ type: 'END_ROUND' })}
      />
    </>
  );
}

/** Every hole at a glance: amber is the one being played, colour is the result. */
function HoleStrip({
  holeCount,
  currentIndex,
  holes,
}: {
  holeCount: number;
  currentIndex: number;
  holes: Hole[];
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Keep the current hole centred; an 18-hole strip is wider than a phone.
  useEffect(() => {
    const scroller = scrollerRef.current;
    const current = scroller?.querySelector<HTMLElement>('[data-current="true"]');
    if (!scroller || !current) return;
    scroller.scrollTo({
      left: Math.max(0, current.offsetLeft - scroller.clientWidth / 2 + current.clientWidth / 2),
      behavior: 'smooth',
    });
  }, [currentIndex]);

  return (
    <div
      ref={scrollerRef}
      className="glass-well hide-scrollbar relative mb-3 flex items-center gap-1 overflow-x-auto p-1.5"
      role="img"
      aria-label={`Hole ${currentIndex + 1} of ${holeCount}`}
    >
      {Array.from({ length: holeCount }, (_, i) => {
        const hole = holes[i];
        const current = i === currentIndex;
        const done = hole?.isCompleted;
        const tone = done ? scoreTone(holeStrokes(hole) - hole.par) : null;
        return (
          <span
            key={i}
            data-current={current}
            aria-hidden
            className={cn(
              'flex h-8 min-w-8 flex-1 shrink-0 items-center justify-center rounded-[0.6rem] font-mono text-xs font-semibold tabular transition-colors duration-300',
              current
                ? 'bg-accent text-accent-foreground shadow-sm'
                : tone === 'gain'
                  ? 'bg-gain/20 text-gain'
                  : tone === 'loss'
                    ? 'bg-loss/20 text-loss'
                    : tone === 'even'
                      ? 'bg-white/[0.12] text-white/80'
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
  yardageLocked,
  onPar,
  onYardage,
}: {
  par: number;
  yardage: number | null;
  strokes: number;
  toPar: number;
  shotCount: number;
  /** The tee shot's distance is the yardage, so it is fixed once shot 2 exists. */
  yardageLocked: boolean;
  onPar: (p: number) => void;
  onYardage: (y: number) => void;
}) {
  const [editingYards, setEditingYards] = useState(false);
  const [draft, setDraft] = useState('');

  const commit = () => {
    const n = parseInt(draft, 10);
    if (!isNaN(n) && n > 0) onYardage(n);
    setEditingYards(false);
    setDraft('');
  };

  const yardsText = yardage ?? <span className="font-light text-white/25">–</span>;

  return (
    <div className="glass grid grid-cols-[1.25fr_1fr_1fr] divide-x divide-white/10 px-4 py-3.5">
      {/* Par */}
      <div className="pr-3">
        <p className="label-micro mb-1.5">Par</p>
        <Segmented compact label="Par" options={PAR_OPTIONS} value={par} onChange={onPar} />
      </div>

      {/* Yardage */}
      <div className="px-3">
        <p className="label-micro mb-1.5">Yards</p>
        {editingYards ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 3))}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') {
                setEditingYards(false);
                setDraft('');
              }
            }}
            inputMode="numeric"
            pattern="[0-9]*"
            enterKeyHint="done"
            className="h-9 w-full rounded-lg border border-accent/60 bg-black/30 px-2 font-display text-2xl font-bold tabular outline-none"
            aria-label="Hole yardage"
          />
        ) : yardageLocked ? (
          <p className="flex h-9 items-center font-display text-2xl font-bold tabular">
            {yardsText}
          </p>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(yardage ? String(yardage) : '');
              setEditingYards(true);
            }}
            className="focus-glass group -mx-1 flex h-9 items-center gap-1.5 rounded-lg px-1 text-left font-display text-2xl font-bold tabular transition-colors hover:text-accent"
            aria-label={yardage ? `Hole yardage ${yardage}, tap to change` : 'Set hole yardage'}
          >
            {yardsText}
            <Pencil className="size-3 text-white/35 transition-colors group-hover:text-accent" />
          </button>
        )}
      </div>

      {/* Live score */}
      <div className="pl-3">
        <p className="label-micro mb-1.5">Strokes</p>
        <p className="flex h-9 items-baseline gap-1.5 font-display text-2xl font-bold leading-9 tabular">
          {shotCount > 1 || strokes > 1 ? strokes : <span className="font-light text-white/25">–</span>}
          {shotCount > 1 && (
            <span className={cn('font-mono text-xs font-medium', TONE_TEXT[scoreTone(toPar)])}>
              {formatToPar(toPar)}
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
