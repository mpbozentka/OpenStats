import type { Hole, RoundState, Shot } from './types';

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

/** Strokes gained category of a shot, by the lie it was played from. */
export function getShotCategory(shot: Pick<Shot, 'lie'>): SGCategory {
  switch (shot.lie) {
    case 'Tee':
      return 'Tee';
    case 'Green':
      return 'Putting';
    case 'Sand':
      return 'Short Game';
    default:
      return 'Approach';
  }
}

/** Strokes gained per category for a round. */
export function getSgByCategoryForRound(state: RoundState): Record<SGCategory, number> {
  const acc: Record<SGCategory, number> = { Tee: 0, Approach: 0, 'Short Game': 0, Putting: 0 };
  for (const hole of state.holes) {
    for (const shot of getStrokes(hole)) {
      if (shot.strokesGained != null) {
        acc[getShotCategory(shot)] += shot.strokesGained;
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
