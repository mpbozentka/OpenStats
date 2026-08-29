'use client';

import React, { useState, useCallback } from 'react';
import { useRound } from '@/context/round-context';
import type { Hole, Shot, Lie, Club } from '@/lib/types';
import { CLUBS, BLANK_DISTANCE } from '@/lib/types';
import { ArrowRight, Delete, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const LIES: { value: Lie; label: string }[] = [
  { value: 'Tee', label: 'Tee' },
  { value: 'Fairway', label: 'Fwy' },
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

type ActiveShotEntryProps = {
  currentHole: Hole;
  activeShot: Shot;
  activeShotIndex: number;
  onAddShot: () => void;
  onHoleOut: () => void;
  canHoleOut: boolean;
};

export function ActiveShotEntry({
  currentHole,
  activeShot,
  activeShotIndex,
  onAddShot,
  onHoleOut,
  canHoleOut,
}: ActiveShotEntryProps) {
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
    dispatch({ type: 'UPDATE_SHOT', payload: { shotIndex: activeShotIndex, shot: { lie } } });
    if (lie === 'Green') {
      dispatch({
        type: 'UPDATE_SHOT',
        payload: { shotIndex: activeShotIndex, shot: { club: 'Putter' } },
      });
    }
  };

  const handleClubChange = (club: Club) => {
    dispatch({ type: 'UPDATE_SHOT', payload: { shotIndex: activeShotIndex, shot: { club } } });
  };

  const handleDistanceDelta = (delta: number) => {
    const num = displayStr === '' ? 0 : parseInt(displayStr, 10) || 0;
    const next = Math.max(0, Math.min(999, num + delta));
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
    if (next <= 999) {
      setDisplayStr(nextStr);
      applyDistance(next);
    }
  };

  return (
    <div className="flex flex-col gap-4 animate-rise">
      <div className="glass-strong overflow-hidden">
        {/* Lie */}
        <div className="border-b border-white/10 p-5">
          <p className="label-micro-strong mb-3">Lie</p>
          <div className="segmented">
            {LIES.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className="segmented-item"
                data-active={activeShot.lie === value}
                onClick={() => handleLieChange(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Distance */}
        <div className="flex flex-col items-center border-b border-white/10 px-5 py-7">
          <p className="label-micro-strong mb-4">
            Distance to hole · shot {activeShot.shotNumber}
          </p>

          <div className="mb-6 flex items-center gap-5">
            <button
              type="button"
              className="glass-well focus-glass flex size-12 items-center justify-center text-white transition-colors hover:bg-white/10"
              onClick={() => handleDistanceDelta(isGreen ? -1 : -5)}
              aria-label="Decrease distance"
            >
              <Minus className="size-5" />
            </button>

            <div className="flex min-w-[9rem] flex-col items-center">
              <span className="stat-figure">
                {displayStr === '' ? <span className="text-white/25">—</span> : displayStr}
              </span>
              <span className="stat-unit mt-2">{isGreen ? 'feet' : 'yards'}</span>
            </div>

            <button
              type="button"
              className="glass-well focus-glass flex size-12 items-center justify-center text-white transition-colors hover:bg-white/10"
              onClick={() => handleDistanceDelta(isGreen ? 1 : 5)}
              aria-label="Increase distance"
            >
              <Plus className="size-5" />
            </button>
          </div>

          {/* Keypad */}
          <div className="grid w-full max-w-[19rem] grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                className="glass-well focus-glass h-12 font-display text-xl font-semibold tabular transition-colors hover:bg-white/12 active:scale-[0.97]"
                onClick={() => handleKeypad(d)}
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              className="glass-well focus-glass h-12 font-mono text-sm font-semibold uppercase tracking-widest text-loss transition-colors hover:bg-loss/15"
              onClick={() => handleKeypad('C')}
            >
              Clr
            </button>
            <button
              type="button"
              className="glass-well focus-glass h-12 font-display text-xl font-semibold tabular transition-colors hover:bg-white/12 active:scale-[0.97]"
              onClick={() => handleKeypad('0')}
            >
              0
            </button>
            <button
              type="button"
              className="glass-well focus-glass flex h-12 items-center justify-center transition-colors hover:bg-white/12 active:scale-[0.97]"
              onClick={() => handleKeypad('backspace')}
              aria-label="Backspace"
            >
              <Delete className="size-5" />
            </button>
          </div>
        </div>

        {/* Club */}
        <div className="p-5">
          <p className="label-micro-strong mb-3">Club</p>
          <div className="-mx-1 overflow-x-auto px-1 hide-scrollbar">
            <div className="flex gap-2 pb-1">
              {CLUBS.map((club) => {
                const selected = activeShot.club === club;
                return (
                  <button
                    key={club}
                    type="button"
                    onClick={() => handleClubChange(club)}
                    className={cn(
                      'focus-glass h-11 shrink-0 rounded-xl px-4 font-mono text-xs font-semibold uppercase tracking-wider transition-all',
                      selected
                        ? 'bg-primary text-primary-foreground'
                        : 'glass-well text-white/65 hover:bg-white/10 hover:text-white'
                    )}
                  >
                    {clubLabel(club)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onAddShot}
          className="btn-solid focus-glass flex items-center justify-center gap-2 py-4 text-lg"
        >
          Next shot
          <ArrowRight className="size-5" />
        </button>
        {canHoleOut && (
          <button type="button" onClick={onHoleOut} className="btn-glass focus-glass py-4 text-lg">
            Holed out
          </button>
        )}
      </div>

      {/* Shot history */}
      <div className="mt-2 flex flex-col gap-2">
        <p className="label-micro px-1">Shots this hole</p>
        {currentHole.shots.map((shot, idx) => {
          const toHole =
            shot.startDistance === BLANK_DISTANCE
              ? '—'
              : shot.startDistance === 0
                ? 'holed'
                : shot.lie === 'Green'
                  ? `${Math.round(shot.startDistance * 3)} ft`
                  : `${Math.round(shot.startDistance)} yd`;
          const sg = shot.strokesGained;
          return (
            <div
              key={idx}
              className={cn(
                'glass flex items-center gap-3 p-3.5',
                idx === activeShotIndex && 'border-accent/40 bg-white/[0.12]'
              )}
            >
              <span className="glass-well flex size-8 shrink-0 items-center justify-center font-mono text-xs font-semibold tabular">
                {shot.shotNumber}
              </span>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {shot.lie} <span className="text-white/40">·</span>{' '}
                  <span className="text-white/70">{toHole}</span>
                </p>
                <p className="label-micro mt-0.5 truncate">
                  {shot.club ? clubLabel(shot.club) : 'No club'}
                </p>
              </div>

              {typeof sg === 'number' && (
                <span
                  className={cn(
                    'shrink-0 font-mono text-sm font-semibold tabular',
                    sg >= 0 ? 'text-gain' : 'text-loss'
                  )}
                >
                  {sg >= 0 ? '+' : ''}
                  {sg.toFixed(2)}
                </span>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="focus-glass shrink-0 rounded-lg p-2 text-white/35 transition-colors hover:text-white"
                    aria-label={`Edit shot ${shot.shotNumber}`}
                  >
                    <Pencil className="size-3.5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() => dispatch({ type: 'SET_ACTIVE_SHOT', payload: idx })}
                  >
                    <Pencil className="mr-2 size-4" />
                    Edit shot
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={currentHole.shots.length <= 1}
                    onClick={() => dispatch({ type: 'REMOVE_SHOT', payload: idx })}
                    className="text-destructive focus:text-destructive"
                  >
                    <Trash2 className="mr-2 size-4" />
                    Delete shot
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        })}
      </div>
    </div>
  );
}
