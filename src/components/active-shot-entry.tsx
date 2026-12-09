'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useRound } from '@/context/round-context';
import type { Hole, Shot, Lie, Club } from '@/lib/types';
import { CLUBS, BLANK_DISTANCE } from '@/lib/types';
import { Delete, Flag, Minus, MoreHorizontal, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { Segmented, type SegmentedOption } from './segmented';
import { SgValue } from './stat-primitives';

const LIES: readonly SegmentedOption<Lie>[] = [
  { value: 'Tee', label: 'Tee' },
  { value: 'Fairway', label: 'Fwy', ariaLabel: 'Fairway' },
  { value: 'Rough', label: 'Rough' },
  { value: 'Sand', label: 'Sand' },
  { value: 'Green', label: 'Green' },
];

const CLUB_DISPLAY: Record<string, string> = {
  Dr: 'Driver',
  '3w': '3W',
  '5w': '5W',
  '3i': '3i',
  '4i': '4i',
  '5i': '5i',
  '6i': '6i',
  '7i': '7i',
  '8i': '8i',
  '9i': '9i',
  PW: 'PW',
  GW: 'GW',
  SW: 'SW',
  LW: 'LW',
  Putter: 'Putter',
};

function clubLabel(club: Club): string {
  return typeof club === 'string' && CLUB_DISPLAY[club] ? CLUB_DISPLAY[club] : String(club);
}

const KEYPAD_KEY =
  'glass-well focus-glass flex h-[3.25rem] select-none items-center justify-center transition-[background-color,transform] duration-100 hover:bg-white/10 active:scale-[0.96] active:bg-white/[0.16]';

type ActiveShotEntryProps = {
  currentHole: Hole;
  activeShot: Shot;
  activeShotIndex: number;
};

/**
 * The editor for one shot (lie, distance, club) plus the list of shots on the
 * hole. The "next shot" and "holed out" actions live in the hole tracker's
 * pinned bar so they are always under the thumb.
 */
export function ActiveShotEntry({ currentHole, activeShot, activeShotIndex }: ActiveShotEntryProps) {
  const { dispatch } = useRound();
  const isGreen = activeShot.lie === 'Green';
  const isBlank = activeShot.startDistance === BLANK_DISTANCE;
  const displayValue = isBlank
    ? ''
    : isGreen
      ? Math.round(activeShot.startDistance * 3)
      : Math.round(activeShot.startDistance);
  const [displayStr, setDisplayStr] = useState(isBlank ? '' : String(displayValue));

  const syncDisplayToShot = useCallback(() => {
    if (activeShot.startDistance === BLANK_DISTANCE) {
      setDisplayStr('');
      return;
    }
    const v = isGreen
      ? Math.round(activeShot.startDistance * 3)
      : Math.round(activeShot.startDistance);
    setDisplayStr(String(v));
  }, [activeShot.startDistance, isGreen]);

  React.useEffect(() => {
    syncDisplayToShot();
  }, [activeShot.startDistance, activeShot.lie, syncDisplayToShot]);

  const applyDistance = useCallback(
    (num: number) => {
      if (num === BLANK_DISTANCE) {
        dispatch({
          type: 'UPDATE_SHOT',
          payload: { shotIndex: activeShotIndex, shot: { startDistance: BLANK_DISTANCE } },
        });
        setDisplayStr('');
        return;
      }
      const units = isGreen ? 'feet' : 'yards';
      const yards = isGreen ? num / 3 : num;
      dispatch({
        type: 'UPDATE_SHOT',
        payload: { shotIndex: activeShotIndex, shot: { startDistance: num, units } },
      });
      // The tee shot's distance is the hole's yardage, so keep the card in sync.
      if (activeShotIndex === 0 && !isGreen) {
        dispatch({ type: 'UPDATE_YARDAGE', payload: yards });
      }
      setDisplayStr(String(num));
    },
    [dispatch, activeShotIndex, isGreen]
  );

  const handleLieChange = (lie: Lie) => {
    const toGreen = lie === 'Green';
    const shot: Partial<Shot> & { units?: 'yards' | 'feet' } = { lie };
    if (toGreen) shot.club = 'Putter';
    // Distances are yards off the green and feet on it. Moving on or off the
    // green keeps the number that was typed and changes its unit, so "24"
    // then "Green" is 24 feet, not 72.
    if (toGreen !== isGreen && displayStr !== '') {
      shot.startDistance = parseInt(displayStr, 10);
      shot.units = toGreen ? 'feet' : 'yards';
    }
    dispatch({ type: 'UPDATE_SHOT', payload: { shotIndex: activeShotIndex, shot } });
  };

  const handleClubChange = (club: Club) => {
    dispatch({ type: 'UPDATE_SHOT', payload: { shotIndex: activeShotIndex, shot: { club } } });
  };

  const handleDistanceDelta = (delta: number) => {
    const num = displayStr === '' ? 0 : parseInt(displayStr, 10) || 0;
    // Zero means "in the hole" to the scorer, so the stepper stops at 1.
    const next = Math.max(1, Math.min(999, num + delta));
    setDisplayStr(String(next));
    applyDistance(next);
  };

  const handleKeypad = (key: string) => {
    if (key === 'C') {
      setDisplayStr('');
      applyDistance(BLANK_DISTANCE);
      return;
    }
    if (key === 'backspace') {
      const next = displayStr.slice(0, -1);
      setDisplayStr(next);
      const num = next === '' ? BLANK_DISTANCE : parseInt(next, 10);
      applyDistance(next === '' || isNaN(num) ? BLANK_DISTANCE : num);
      return;
    }
    const nextStr = displayStr === '' || displayStr === '0' ? key : displayStr + key;
    const next = parseInt(nextStr, 10);
    // A leading zero is not a distance (zero means "in the hole").
    if (next === 0) return;
    if (next <= 999) {
      setDisplayStr(nextStr);
      applyDistance(next);
    }
  };

  // On a laptop the number row should work like the on-screen keypad.
  const keypadRef = useRef(handleKeypad);
  keypadRef.current = handleKeypad;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      // Leave the keys alone while a menu or dialog has the floor.
      if (document.querySelector('[role="menu"], [role="alertdialog"], [role="dialog"]')) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        keypadRef.current(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        keypadRef.current('backspace');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const unit = isGreen ? 'feet' : 'yards';
  const step = isGreen ? 1 : 5;
  const realShotCount = currentHole.isCompleted
    ? currentHole.shots.length - 1
    : currentHole.shots.length;

  return (
    <div className="flex animate-rise flex-col gap-4">
      <div className="glass-strong overflow-hidden">
        {/* Lie */}
        <div className="border-b border-white/10 p-5">
          <p className="label-micro-strong mb-3">Lie</p>
          <Segmented label="Lie" options={LIES} value={activeShot.lie} onChange={handleLieChange} />
        </div>

        {/* Distance */}
        <div className="flex flex-col items-center border-b border-white/10 px-5 py-6">
          <p className="label-micro-strong mb-4">
            Distance to hole <span className="text-white/40">·</span> shot {activeShot.shotNumber}
          </p>

          <div className="mb-5 flex items-center gap-5">
            <button
              type="button"
              className="btn-icon focus-glass size-12 text-white"
              onClick={() => handleDistanceDelta(-step)}
              aria-label={`Decrease distance by ${step} ${unit}`}
            >
              <Minus className="size-5" />
            </button>

            <div
              className="flex min-w-[9rem] flex-col items-center"
              role="status"
              aria-label={displayStr === '' ? 'No distance entered' : `${displayStr} ${unit}`}
            >
              <span className="stat-figure" aria-hidden>
                {displayStr === '' ? <span className="font-light text-white/20">–</span> : displayStr}
              </span>
              <span className="stat-unit mt-2" aria-hidden>
                {unit}
              </span>
            </div>

            <button
              type="button"
              className="btn-icon focus-glass size-12 text-white"
              onClick={() => handleDistanceDelta(step)}
              aria-label={`Increase distance by ${step} ${unit}`}
            >
              <Plus className="size-5" />
            </button>
          </div>

          {/* Keypad */}
          <div data-keypad className="grid w-full max-w-[20rem] grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                className={cn(KEYPAD_KEY, 'font-display text-2xl font-semibold tabular')}
                onClick={() => handleKeypad(d)}
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              className={cn(
                KEYPAD_KEY,
                'font-mono text-sm font-semibold uppercase tracking-widest text-loss hover:bg-loss/15'
              )}
              onClick={() => handleKeypad('C')}
              aria-label="Clear distance"
            >
              Clr
            </button>
            <button
              type="button"
              className={cn(KEYPAD_KEY, 'font-display text-2xl font-semibold tabular')}
              onClick={() => handleKeypad('0')}
            >
              0
            </button>
            <button
              type="button"
              className={KEYPAD_KEY}
              onClick={() => handleKeypad('backspace')}
              aria-label="Backspace"
            >
              <Delete className="size-5" />
            </button>
          </div>
        </div>

        {/* Club */}
        <div className="py-5">
          <p className="label-micro-strong mb-3 px-5">Club</p>
          <ClubStrip value={activeShot.club} onChange={handleClubChange} />
        </div>
      </div>

      {/* Shot history */}
      <div className="mt-2 flex flex-col gap-2">
        <p className="label-micro px-1">Shots this hole</p>
        <ol className="flex flex-col gap-2">
          {currentHole.shots.map((shot, idx) => {
            // The closing entry of a finished hole marks the ball going in.
            const holed =
              currentHole.isCompleted &&
              idx === currentHole.shots.length - 1 &&
              shot.startDistance === 0;
            if (holed) {
              return (
                <li
                  key={idx}
                  className="flex items-center gap-3 rounded-2xl border border-dashed border-primary/35 py-1.5 pl-3.5 pr-1.5 text-primary"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/15">
                    <Flag className="size-3.5" />
                  </span>
                  <span className="flex-1 text-sm font-semibold">In the hole</span>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'REOPEN_HOLE' })}
                    className="focus-glass flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <Undo2 className="size-3.5" />
                    Not holed
                  </button>
                </li>
              );
            }

            const toHole =
              shot.startDistance === BLANK_DISTANCE
                ? 'no distance'
                : shot.lie === 'Green'
                  ? `${Math.round(shot.startDistance * 3)} ft`
                  : `${Math.round(shot.startDistance)} yd`;
            const sg = shot.strokesGained;
            const active = idx === activeShotIndex;
            return (
              <li
                key={idx}
                className={cn(
                  'glass-row flex items-center transition-colors duration-200',
                  active ? 'border-accent/50 bg-white/[0.13]' : 'hover:bg-white/[0.1]'
                )}
              >
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SET_ACTIVE_SHOT', payload: idx })}
                  className="focus-glass flex min-w-0 flex-1 items-center gap-3 rounded-2xl py-3 pl-3.5 text-left"
                  aria-label={`Edit shot ${shot.shotNumber}`}
                  aria-current={active ? 'true' : undefined}
                >
                  <span
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-semibold tabular transition-colors',
                      active ? 'bg-accent text-accent-foreground' : 'bg-black/25 text-white/80'
                    )}
                  >
                    {shot.shotNumber}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {shot.lie} <span className="text-white/40">·</span>{' '}
                      <span
                        className={cn(
                          'font-medium tabular',
                          shot.startDistance === BLANK_DISTANCE ? 'text-white/40' : 'text-white/70'
                        )}
                      >
                        {toHole}
                      </span>
                    </span>
                    <span className="label-micro mt-0.5 block truncate">
                      {shot.club ? clubLabel(shot.club) : 'No club'}
                    </span>
                  </span>

                  {typeof sg === 'number' && (
                    <SgValue value={sg} className="shrink-0 font-mono text-sm font-semibold" />
                  )}
                </button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="focus-glass flex size-11 shrink-0 items-center justify-center rounded-xl text-white/40 transition-colors hover:text-white"
                      aria-label={`Shot ${shot.shotNumber} options`}
                    >
                      <MoreHorizontal className="size-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => dispatch({ type: 'SET_ACTIVE_SHOT', payload: idx })}
                    >
                      <Pencil />
                      Edit shot
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={realShotCount <= 1}
                      onClick={() => dispatch({ type: 'REMOVE_SHOT', payload: idx })}
                      className="text-loss focus:text-loss"
                    >
                      <Trash2 />
                      Delete shot
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/** Horizontal club picker that keeps the chosen club in view. */
function ClubStrip({ value, onChange }: { value: Club | undefined; onChange: (c: Club) => void }) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const selected = scroller.querySelector<HTMLElement>('[aria-pressed="true"]');
    const left = selected
      ? selected.offsetLeft - scroller.clientWidth / 2 + selected.clientWidth / 2
      : 0;
    scroller.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [value]);

  return (
    <div ref={scrollerRef} className="fade-x hide-scrollbar relative overflow-x-auto">
      <div role="group" aria-label="Club" className="flex w-max gap-2 px-5">
        {CLUBS.map((club) => {
          const selected = value === club;
          return (
            <button
              key={club}
              type="button"
              onClick={() => onChange(club)}
              aria-pressed={selected}
              className={cn(
                'focus-glass h-11 shrink-0 rounded-xl px-4 font-mono text-xs font-semibold uppercase tracking-wider transition-colors duration-200',
                selected
                  ? 'bg-accent text-accent-foreground shadow-sm'
                  : 'glass-well text-white/65 hover:bg-white/10 hover:text-white'
              )}
            >
              {clubLabel(club)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
