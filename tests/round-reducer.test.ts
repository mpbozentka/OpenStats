import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundReducer, type RoundAction } from '@/context/round-context';
import { computeRoundStats, getHolePutts, getHoleScore } from '@/lib/scoring';
import { getGIRForRound, getPuttsForRound } from '@/lib/round-stats';
import { getExpectedStrokes } from '@/lib/strokes-gained';
import { BLANK_DISTANCE, type Lie, type RoundState } from '@/lib/types';
import { makeCourse } from './helpers';

const EMPTY = {} as RoundState;

function run(state: RoundState, ...actions: RoundAction[]): RoundState {
  return actions.reduce(roundReducer, state);
}

function start(pars = [4, 3, 5], yardages: (number | null)[] = [400, 160, 520]): RoundState {
  return roundReducer(EMPTY, {
    type: 'START_ROUND',
    payload: { golferName: 'Test Golfer', gender: 'Male', course: makeCourse(pars, yardages) },
  });
}

/** Enter a shot the way the screen does: add it, then set its lie and distance. */
function shot(state: RoundState, lie: Lie, distance: number): RoundState {
  const added = roundReducer(state, { type: 'ADD_SHOT' });
  const shotIndex = added.holes[added.currentHoleIndex].shots.length - 1;
  return roundReducer(added, {
    type: 'UPDATE_SHOT',
    payload: {
      shotIndex,
      shot: { lie, startDistance: distance, units: lie === 'Green' ? 'feet' : 'yards' },
    },
  });
}

/** Tee (pre-filled), fairway 150, two putts from 20 ft and 2 ft, holed. */
function playParOnFirstHole(state: RoundState): RoundState {
  let s = shot(state, 'Fairway', 150);
  s = shot(s, 'Green', 20);
  s = shot(s, 'Green', 2);
  return roundReducer(s, { type: 'HOLE_OUT' });
}

test('a hole played through the reducer scores and counts putts correctly', () => {
  const s = playParOnFirstHole(start());
  const hole = s.holes[0];
  assert.equal(hole.isCompleted, true);
  assert.equal(getHoleScore(hole), 4);
  assert.equal(getHolePutts(hole), 2);
  assert.deepEqual(getGIRForRound(s), { hit: 1, total: 1 });
});

test('strokes gained on a finished hole add up to expected strokes minus strokes taken', () => {
  const s = playParOnFirstHole(start());
  const hole = s.holes[0];
  const total = hole.shots.reduce((sum, sh) => sum + (sh.strokesGained ?? 0), 0);
  const expected = getExpectedStrokes('Tee', 400, 'Male') - 4;
  assert.ok(Math.abs(total - expected) < 1e-9, `${total} vs ${expected}`);
  // The marker itself carries no value.
  assert.equal(hole.shots[hole.shots.length - 1].strokesGained, undefined);
});

test('putt distances are entered in feet and stored in yards, with no stray fields', () => {
  const s = shot(shot(start(), 'Fairway', 150), 'Green', 24);
  const putt = s.holes[0].shots[2];
  assert.equal(putt.startDistance, 8);
  assert.equal('units' in putt, false);
});

test('changing a shot to the green keeps the typed number as feet', () => {
  let s = shot(start(), 'Fairway', 24);
  // What the lie buttons send when "24" is on screen and Green is tapped.
  s = roundReducer(s, {
    type: 'UPDATE_SHOT',
    payload: { shotIndex: 1, shot: { lie: 'Green', club: 'Putter', startDistance: 24, units: 'feet' } },
  });
  assert.equal(s.holes[0].shots[1].startDistance, 8);
  assert.equal(s.holes[0].shots[1].club, 'Putter');
});

test('a stroke can never be stored at zero, which is reserved for "in the hole"', () => {
  const s = shot(start(), 'Fairway', 0);
  assert.equal(s.holes[0].shots[1].startDistance, BLANK_DISTANCE);
  assert.equal(s.holes[0].isCompleted, false);
  assert.equal(s.holes[0].shots[0].strokesGained, undefined);
});

test('the latest shot of an unfinished hole has no strokes gained yet', () => {
  let s = shot(shot(start(), 'Fairway', 150), 'Green', 20);
  assert.notEqual(s.holes[0].shots[1].strokesGained, undefined);
  assert.equal(s.holes[0].shots[2].strokesGained, undefined);
  // Deleting the putt makes the approach the latest shot again.
  s = roundReducer(s, { type: 'REMOVE_SHOT', payload: 2 });
  assert.equal(s.holes[0].shots.length, 2);
  assert.equal(s.holes[0].shots[1].strokesGained, undefined);
});

test('"Not holed" reopens a hole and clears the value of the last stroke', () => {
  let s = playParOnFirstHole(start());
  assert.notEqual(s.holes[0].shots[3].strokesGained, undefined);
  s = roundReducer(s, { type: 'REOPEN_HOLE' });
  const hole = s.holes[0];
  assert.equal(hole.isCompleted, false);
  assert.equal(hole.shots.length, 4);
  assert.equal(hole.shots.every((sh) => sh.startDistance !== 0), true);
  assert.equal(hole.shots[3].strokesGained, undefined);
  assert.equal(s.activeShotIndex, 3);
  // Add the putt that was missed and hole out again.
  s = roundReducer(shot(s, 'Green', 1), { type: 'HOLE_OUT' });
  assert.equal(getHoleScore(s.holes[0]), 5);
  assert.equal(getHolePutts(s.holes[0]), 3);
});

test('deleting a stroke from a finished hole keeps it finished and renumbers', () => {
  let s = playParOnFirstHole(start());
  s = roundReducer(s, { type: 'REMOVE_SHOT', payload: 3 });
  const hole = s.holes[0];
  assert.equal(hole.isCompleted, true);
  assert.equal(getHoleScore(hole), 3);
  assert.equal(getHolePutts(hole), 1);
  assert.deepEqual(hole.shots.map((sh) => sh.shotNumber), [1, 2, 3, 4]);
});

test('holing out twice does nothing the second time', () => {
  const once = playParOnFirstHole(start());
  const twice = roundReducer(once, { type: 'HOLE_OUT' });
  assert.equal(twice, once);
});

test('ending early leaves the untouched next hole out of every total', () => {
  let s = playParOnFirstHole(start());
  s = run(s, { type: 'NEXT_HOLE' }, { type: 'END_ROUND' });
  assert.equal(s.holes.length, 2);
  assert.equal(s.isRoundCompleted, true);
  const totals = computeRoundStats(s);
  assert.equal(totals.totalScore, 4);
  assert.equal(totals.totalPar, 4);
  assert.equal(totals.holesCompleted, 1);
  assert.equal(getPuttsForRound(s), 2);
  assert.deepEqual(getGIRForRound(s), { hit: 1, total: 1 });
});

test('a round can be resumed from the summary on the hole it was left on', () => {
  let s = playParOnFirstHole(start());
  s = run(s, { type: 'NEXT_HOLE' }, { type: 'END_ROUND' }, { type: 'RESUME_ROUND' });
  assert.equal(s.isRoundCompleted, false);
  assert.equal(s.currentHoleIndex, 1);
  assert.equal(s.holes[1].shots.length, 1);
});

test('arriving on a hole in progress lands on its latest shot, ready for the next one', () => {
  let s = playParOnFirstHole(start());
  s = roundReducer(s, { type: 'NEXT_HOLE' });
  s = shot(shot(s, 'Green', 30), 'Green', 3);
  s = roundReducer(s, { type: 'PREVIOUS_HOLE' });
  assert.equal(s.activeShotIndex, 0); // finished hole: start of the review
  s = roundReducer(s, { type: 'NEXT_HOLE' });
  assert.equal(s.activeShotIndex, 2);
  s = run(s, { type: 'END_ROUND' }, { type: 'RESUME_ROUND' });
  assert.equal(s.activeShotIndex, 2);
});

test('finishing the last hole completes the round', () => {
  let s = start([3], [150]);
  s = shot(s, 'Green', 12);
  s = run(s, { type: 'HOLE_OUT' }, { type: 'NEXT_HOLE' });
  assert.equal(s.isRoundCompleted, true);
  assert.equal(s.holes.length, 1);
  assert.equal(computeRoundStats(s).totalScore, 2);
});

test('the hole yardage locks once a second shot exists', () => {
  let s = roundReducer(start(), { type: 'UPDATE_YARDAGE', payload: 410 });
  assert.equal(s.holes[0].yardage, 410);
  assert.equal(s.holes[0].shots[0].startDistance, 410);
  s = shot(s, 'Fairway', 150);
  s = roundReducer(s, { type: 'UPDATE_YARDAGE', payload: 999 });
  assert.equal(s.holes[0].yardage, 410);
});
