import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRoundStats,
  getHolePutts,
  getHoleScore,
  getSgByCategoryForRound,
  getShotCategory,
  isGreenInRegulation,
  isHoleStarted,
  isHoledStroke,
} from '@/lib/scoring';
import { getFIRForRound, getGIRForRound, getPuttsForRound, isCompleteRound } from '@/lib/round-stats';
import { DEMO_ROUND_COUNT, getDemoRoundState } from '@/lib/demo-round';
import { BLANK_DISTANCE } from '@/lib/types';
import { makeHole, makeRound } from './helpers';

test('a two-putt par counts 4 strokes and 2 putts, not 3', () => {
  const hole = makeHole(1, 4, [['Tee', 400], ['Fairway', 150], ['Green', 20], ['Green', 2]]);
  assert.equal(getHoleScore(hole), 4);
  assert.equal(getHolePutts(hole), 2);
  assert.equal(isGreenInRegulation(hole), true);
});

test('on the green in 3 on a par 4 is not a green in regulation', () => {
  // Before the fix the in-the-hole marker counted as a putt, which made this a GIR.
  const hole = makeHole(1, 4, [['Tee', 400], ['Rough', 160], ['Rough', 20], ['Green', 6]]);
  assert.equal(getHoleScore(hole), 4);
  assert.equal(getHolePutts(hole), 1);
  assert.equal(isGreenInRegulation(hole), false);
});

test('a chip-in has no putts', () => {
  const hole = makeHole(1, 4, [['Tee', 400], ['Fairway', 150], ['Rough', 12]]);
  assert.equal(getHoleScore(hole), 3);
  assert.equal(getHolePutts(hole), 0);
  assert.equal(isGreenInRegulation(hole), false);
  assert.equal(isHoledStroke(hole, 2), true);
  assert.equal(isHoledStroke(hole, 1), false);
});

test('a hole in one is 1 stroke, 0 putts and a green in regulation', () => {
  const hole = makeHole(1, 3, [['Tee', 155]]);
  assert.equal(getHoleScore(hole), 1);
  assert.equal(getHolePutts(hole), 0);
  assert.equal(isGreenInRegulation(hole), true);
});

test('reaching a par 5 in two is a green in regulation', () => {
  const hole = makeHole(1, 5, [['Tee', 520], ['Fairway', 240], ['Green', 30], ['Green', 3]]);
  assert.equal(isGreenInRegulation(hole), true);
});

test('a hole still in progress is never a green in regulation', () => {
  const hole = makeHole(1, 4, [['Tee', 400], ['Fairway', 150], ['Green', 20]], false);
  assert.equal(getHoleScore(hole), 3);
  assert.equal(getHolePutts(hole), 1);
  assert.equal(isGreenInRegulation(hole), false);
});

test('the pre-filled tee shot of the next hole is not a played hole', () => {
  const phantom = makeHole(3, 4, [['Tee', 380]], false);
  assert.equal(isHoleStarted(phantom), false);
  assert.equal(isHoleStarted(makeHole(3, 4, [['Tee', 380], ['Fairway', 120]], false)), true);
  assert.equal(isHoleStarted(makeHole(3, 3, [['Tee', 150]])), true);
});

test('ending early: score, par and GIR cover only the holes that were finished', () => {
  const round = makeRound(
    [
      makeHole(1, 4, [['Tee', 400], ['Fairway', 150], ['Green', 20], ['Green', 2]]),
      makeHole(2, 3, [['Tee', 160], ['Green', 15], ['Green', 1]]),
      makeHole(3, 5, [['Tee', 510], ['Fairway', 250]], false),
      makeHole(4, 4, [['Tee', 390]], false),
    ],
    18
  );
  const totals = computeRoundStats(round);
  assert.equal(totals.totalScore, 7);
  assert.equal(totals.totalPar, 7);
  assert.equal(totals.holesCompleted, 2);
  assert.deepEqual(getGIRForRound(round), { hit: 2, total: 2 });
  assert.equal(getPuttsForRound(round), 4);
  assert.equal(isCompleteRound({ roundState: round } as never), false);
});

test('fairways: only par 4s and 5s with a second shot count', () => {
  const round = makeRound([
    makeHole(1, 4, [['Tee', 400], ['Fairway', 150], ['Green', 20], ['Green', 2]]),
    makeHole(2, 3, [['Tee', 160], ['Green', 15], ['Green', 1]]),
    makeHole(3, 5, [['Tee', 510], ['Rough', 250], ['Fairway', 90], ['Green', 12], ['Green', 1]]),
    makeHole(4, 4, [['Tee', 390]], false),
  ]);
  const fir = getFIRForRound(round);
  assert.equal(fir.hit, 1);
  assert.equal(fir.total, 2);
});

test('strokes gained categories follow the standard distance rules', () => {
  assert.equal(getShotCategory({ lie: 'Tee', startDistance: 400 }, 4), 'Tee');
  assert.equal(getShotCategory({ lie: 'Tee', startDistance: 540 }, 5), 'Tee');
  assert.equal(getShotCategory({ lie: 'Tee', startDistance: 160 }, 3), 'Approach');
  assert.equal(getShotCategory({ lie: 'Fairway', startDistance: 150 }, 4), 'Approach');
  assert.equal(getShotCategory({ lie: 'Rough', startDistance: 31 }, 4), 'Approach');
  assert.equal(getShotCategory({ lie: 'Rough', startDistance: 30 }, 4), 'Short Game');
  assert.equal(getShotCategory({ lie: 'Fairway', startDistance: 12 }, 4), 'Short Game');
  assert.equal(getShotCategory({ lie: 'Sand', startDistance: 15 }, 4), 'Short Game');
  assert.equal(getShotCategory({ lie: 'Sand', startDistance: 120 }, 4), 'Approach');
  assert.equal(getShotCategory({ lie: 'Sand', startDistance: BLANK_DISTANCE }, 4), 'Short Game');
  assert.equal(getShotCategory({ lie: 'Rough', startDistance: BLANK_DISTANCE }, 4), 'Approach');
  assert.equal(getShotCategory({ lie: 'Green', startDistance: 10 }, 4), 'Putting');
});

test('category totals add up to the round total and skip the marker', () => {
  const hole = makeHole(1, 4, [['Tee', 400], ['Fairway', 150], ['Rough', 20], ['Green', 6]]);
  hole.shots[0].strokesGained = 0.25;
  hole.shots[1].strokesGained = -0.5;
  hole.shots[2].strokesGained = 0.1;
  hole.shots[3].strokesGained = 0.3;
  hole.shots[4].strokesGained = 99; // the marker must never be read
  const round = makeRound([hole]);
  const sg = getSgByCategoryForRound(round);
  assert.deepEqual(sg, { Tee: 0.25, Approach: -0.5, 'Short Game': 0.1, Putting: 0.3 });
  assert.ok(Math.abs(computeRoundStats(round).totalSG - 0.15) < 1e-9);
});

test('every demo round has believable numbers', () => {
  assert.equal(DEMO_ROUND_COUNT, 20);
  for (let i = 0; i < DEMO_ROUND_COUNT; i++) {
    const round = getDemoRoundState(i);
    const { totalScore, totalPar, holesCompleted, totalSG } = computeRoundStats(round);
    const putts = getPuttsForRound(round);
    const gir = getGIRForRound(round);
    const sg = getSgByCategoryForRound(round);
    const label = `demo round ${i}`;
    assert.equal(holesCompleted, 18, label);
    assert.equal(totalPar, round.course.holes.reduce((s, h) => s + h.par, 0), label);
    assert.ok(totalScore >= 66 && totalScore <= 88, `${label}: score ${totalScore}`);
    assert.ok(putts >= 24 && putts <= 38, `${label}: putts ${putts}`);
    assert.equal(gir.total, 18, label);
    assert.ok(gir.hit >= 4 && gir.hit <= 15, `${label}: GIR ${gir.hit}`);
    // No eagles or worse than triple on a par 5, the old data's giveaway.
    for (const hole of round.holes) {
      const diff = getHoleScore(hole) - hole.par;
      assert.ok(diff >= -2 && diff <= 3, `${label} hole ${hole.holeNumber}: ${diff}`);
    }
    // Putts can never exceed strokes, and every hole needs at least one non-putt.
    assert.ok(putts <= totalScore - 18, label);
    const sum = sg.Tee + sg.Approach + sg['Short Game'] + sg.Putting;
    assert.ok(Math.abs(sum - totalSG) < 1e-9, label);
  }
});
