import type { Hole, Lie, RoundState, Shot } from './types';
import { BLANK_DISTANCE } from './types';

/**
 * The scoring rules, in one place. Every screen, the save API and the CSV all
 * read a round through these functions so they cannot disagree.
 *
 * How a hole is stored: one entry per stroke, each with the lie and distance
 * the stroke was played from. A finished hole ends with one extra entry at
 * distance 0. That last entry is a marker for "the ball is in the hole", not a
 * stroke, so nothing here may count it as one.
 */

export type SGCategory = 'Tee' | 'Approach' | 'Short Game' | 'Putting';

export const SG_CATEGORIES: readonly SGCategory[] = ['Tee', 'Approach', 'Short Game', 'Putting'];

/** Shots from this close (in yards) and not on the green are "around the green". */
export const AROUND_GREEN_MAX_YARDS = 30;

/** The strokes actually played on a hole: every entry except the in-the-hole marker. */
export function getStrokes(hole: Hole): Shot[] {
  return hole.isCompleted ? hole.shots.slice(0, -1) : hole.shots;
}

export function getHoleScore(hole: Hole): number {
  return hole.isCompleted ? hole.shots.length - 1 : hole.shots.length;
}

/**
 * False for a hole that only holds the tee shot the app pre-fills when you
 * arrive on it. Moving to the next hole creates one of these, so ending a
 * round early always leaves one behind.
 */
export function isHoleStarted(hole: Hole): boolean {
  return hole.isCompleted || hole.shots.length > 1;
}

/** Strokes played from the putting surface. */
export function getHolePutts(hole: Hole): number {
  return getStrokes(hole).filter((s) => s.lie === 'Green').length;
}

/**
 * Green in regulation: on the putting surface (or in the hole) in par − 2
 * strokes or fewer. Only a finished hole can be judged.
 */
export function isGreenInRegulation(hole: Hole): boolean {
  if (!hole.isCompleted) return false;
  return getHoleScore(hole) - getHolePutts(hole) <= hole.par - 2;
}

/**
 * Standard strokes gained categories:
 * - Off the tee: tee shots on par 4s and 5s. A par-3 tee shot is an approach.
 * - Putting: anything played from the green.
 * - Around the green: any other shot from 30 yards or closer.
 * - Approach: everything else.
 * A sand shot with no distance entered is taken to be a greenside bunker.
 */
export function getShotCategory(
  shot: Pick<Shot, 'lie' | 'startDistance'>,
  par: number
): SGCategory {
  const lie: Lie = shot.lie;
  if (lie === 'Green') return 'Putting';
  if (lie === 'Tee') return par >= 4 ? 'Tee' : 'Approach';

  const known = shot.startDistance !== BLANK_DISTANCE && shot.startDistance > 0;
  if (known) return shot.startDistance <= AROUND_GREEN_MAX_YARDS ? 'Short Game' : 'Approach';
  return lie === 'Sand' ? 'Short Game' : 'Approach';
}

/** Strokes gained per category for a round. */
export function getSgByCategoryForRound(state: RoundState): Record<SGCategory, number> {
  const acc: Record<SGCategory, number> = { Tee: 0, Approach: 0, 'Short Game': 0, Putting: 0 };
  for (const hole of state.holes) {
    for (const shot of getStrokes(hole)) {
      if (shot.strokesGained != null) {
        acc[getShotCategory(shot, hole.par)] += shot.strokesGained;
      }
    }
  }
  return acc;
}

export type RoundTotals = {
  /** Strokes on holes that were holed out. An unfinished hole has no score. */
  totalScore: number;
  /** Par of those same holes, so score and par always describe the same holes. */
  totalPar: number;
  totalSG: number;
  holesCompleted: number;
};

export function computeRoundStats(state: RoundState): RoundTotals {
  let totalScore = 0;
  let totalPar = 0;
  let holesCompleted = 0;
  for (const hole of state.holes) {
    if (!hole.isCompleted) continue;
    totalScore += getHoleScore(hole);
    totalPar += hole.par;
    holesCompleted += 1;
  }
  const totalSG = Object.values(getSgByCategoryForRound(state)).reduce((sum, v) => sum + v, 0);
  return { totalScore, totalPar, totalSG, holesCompleted };
}

/** Whether a putt (or any stroke) at this index is the one that went in. */
export function isHoledStroke(hole: Hole, strokeIndex: number): boolean {
  return hole.isCompleted && strokeIndex === hole.shots.length - 2;
}
