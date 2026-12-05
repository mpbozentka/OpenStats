import type { RoundState } from './types';
import { getHolePutts, isGreenInRegulation } from './scoring';
import type { SavedRound } from './rounds-storage';

/**
 * Whether a round counts toward dashboard averages: every hole on the golfer's
 * own course was played and holed out. Courses can be any length, so the
 * target comes from the round's own course rather than a fixed 18.
 */
export function isCompleteRound(round: SavedRound): boolean {
  const { roundState } = round;
  const expected = roundState.course?.holeCount ?? 0;
  return (
    roundState.isRoundCompleted === true &&
    expected > 0 &&
    roundState.holes.length === expected &&
    roundState.holes.every((h) => h.isCompleted)
  );
}

/** Filter options for dashboard aggregates. Incomplete rounds are excluded when completeRoundsOnly is true. */
export type DashboardFilter = {
  /** Max number of rounds to include (most recent first). Omit for all rounds in the list. */
  roundLimit?: number;
  /** If true, only include rounds where every hole of the course was completed. Default true. */
  completeRoundsOnly?: boolean;
};

function applyFilter(rounds: SavedRound[], filter: DashboardFilter): SavedRound[] {
  let list = filter.completeRoundsOnly !== false ? rounds.filter(isCompleteRound) : rounds;
  if (filter.roundLimit != null && filter.roundLimit > 0) list = list.slice(0, filter.roundLimit);
  return list;
}

/** Fairway in Regulation: only Par 4 and Par 5. Hit = second shot was from Fairway. */
export function getFIRForRound(state: RoundState): { hit: number; total: number; percentage: number } {
  let hit = 0;
  let total = 0;
  for (const hole of state.holes) {
    if (hole.par !== 4 && hole.par !== 5) continue;
    // Only count holes where we have at least 2 shots (tee + next) so we know fairway status
    if (hole.shots.length < 2) continue;
    total += 1;
    if (hole.shots[1].lie === 'Fairway') hit += 1;
  }
  const percentage = total > 0 ? Math.round((hit / total) * 100) : 0;
  return { hit, total, percentage };
}

/**
 * Greens in regulation, out of the holes that were finished. A hole still in
 * progress can't be judged, so it is left out of both numbers.
 */
export function getGIRForRound(state: RoundState): { hit: number; total: number } {
  let hit = 0;
  let total = 0;
  for (const hole of state.holes) {
    if (!hole.isCompleted) continue;
    total += 1;
    if (isGreenInRegulation(hole)) hit += 1;
  }
  return { hit, total };
}

/** Total putts for the round (sum of putts on each hole). */
export function getPuttsForRound(state: RoundState): number {
  return state.holes.reduce((sum, hole) => sum + getHolePutts(hole), 0);
}

/** Dashboard: FIR across rounds. Uses only complete rounds by default; incomplete rounds are excluded. */
export function getFIRForRounds(
  rounds: SavedRound[],
  filter: DashboardFilter = {}
): { hit: number; total: number; percentage: number; roundCount: number } {
  const list = applyFilter(rounds, { completeRoundsOnly: true, ...filter });
  let hit = 0;
  let total = 0;
  for (const r of list) {
    const fir = getFIRForRound(r.roundState);
    hit += fir.hit;
    total += fir.total;
  }
  const percentage = total > 0 ? Math.round((hit / total) * 100) : 0;
  return { hit, total, percentage, roundCount: list.length };
}

/** Dashboard: GIR average per round. Uses only complete rounds by default. */
export function getGIRForRounds(
  rounds: SavedRound[],
  filter: DashboardFilter = {}
): { totalGIR: number; roundCount: number; averagePerRound: number } {
  const list = applyFilter(rounds, { completeRoundsOnly: true, ...filter });
  let totalGIR = 0;
  for (const r of list) {
    totalGIR += getGIRForRound(r.roundState).hit;
  }
  const roundCount = list.length;
  const averagePerRound = roundCount > 0 ? Math.round((totalGIR / roundCount) * 10) / 10 : 0;
  return { totalGIR, roundCount, averagePerRound };
}

/** Dashboard: Putts average per round. Uses only complete rounds by default. */
export function getPuttsForRounds(
  rounds: SavedRound[],
  filter: DashboardFilter = {}
): { totalPutts: number; roundCount: number; averagePutts: number } {
  const list = applyFilter(rounds, { completeRoundsOnly: true, ...filter });
  let totalPutts = 0;
  for (const r of list) {
    totalPutts += getPuttsForRound(r.roundState);
  }
  const roundCount = list.length;
  const averagePutts = roundCount > 0 ? Math.round((totalPutts / roundCount) * 10) / 10 : 0;
  return { totalPutts, roundCount, averagePutts };
}
