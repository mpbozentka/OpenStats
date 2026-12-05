import type { RoundState, Hole, Shot, Gender, CourseProfile } from './types';
import { getExpectedStrokes } from './strokes-gained';

const gender: Gender = 'Male';

/**
 * A fictional par-72 layout used only to populate the demo stats, so someone
 * can see what the dashboard looks like before they've saved a round.
 * It is not a real course and is never saved to the golfer's course list.
 */
const DEMO_HOLES = [
  { par: 4, yardage: 398 }, { par: 3, yardage: 176 }, { par: 5, yardage: 528 },
  { par: 4, yardage: 421 }, { par: 4, yardage: 365 }, { par: 3, yardage: 204 },
  { par: 4, yardage: 447 }, { par: 5, yardage: 561 }, { par: 4, yardage: 383 },
  { par: 4, yardage: 412 }, { par: 3, yardage: 158 }, { par: 5, yardage: 545 },
  { par: 4, yardage: 376 }, { par: 4, yardage: 434 }, { par: 3, yardage: 191 },
  { par: 5, yardage: 512 }, { par: 4, yardage: 405 }, { par: 4, yardage: 440 },
];

const DEMO_COURSE: CourseProfile = {
  id: 'demo-course',
  name: 'Sample Links',
  teeName: 'Blue',
  rating: 71.4,
  slope: 128,
  holeCount: DEMO_HOLES.length,
  holes: DEMO_HOLES.map((h, i) => ({ holeNumber: i + 1, par: h.par, yardage: h.yardage })),
  isQuickStart: false,
  createdAt: new Date(0).toISOString(),
};

/** Seeded RNG for deterministic but varied demo data (Mulberry32). */
function createSeededRandom(seed: number) {
  return function next() {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randIn(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

function calculateStrokesGainedForHole(hole: Hole, g: Gender): Hole {
  if (hole.shots.length < 2) {
    return { ...hole, shots: hole.shots.map((s) => ({ ...s, strokesGained: undefined })) };
  }

  const shotsWithSG = hole.shots.map((shot, index) => {
    if (shot.startDistance === 0) return shot;
    if (index === hole.shots.length - 1 && !hole.isCompleted) return shot;

    const startDist = shot.lie === 'Green' ? shot.startDistance * 3 : shot.startDistance;
    const startSG = getExpectedStrokes(shot.lie, startDist, g);

    let endSG = 0;
    const nextShot = hole.shots[index + 1];

    if (nextShot && nextShot.startDistance > 0) {
      const endDist = nextShot.lie === 'Green' ? nextShot.startDistance * 3 : nextShot.startDistance;
      endSG = getExpectedStrokes(nextShot.lie, endDist, g);
    } else if (!nextShot && !hole.isCompleted) {
      return { ...shot, strokesGained: undefined };
    }

    const strokesGained = startSG - endSG - 1;
    return { ...shot, strokesGained };
  });

  return { ...hole, shots: shotsWithSG };
}

type Lie = Shot['lie'];

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** Chance of holing a putt from this many feet, for a good club golfer. */
const MAKE_BY_FEET: [number, number][] = [
  [1, 0.999], [2, 0.985], [3, 0.94], [4, 0.85], [5, 0.74], [6, 0.64], [7, 0.56],
  [8, 0.49], [9, 0.43], [10, 0.38], [12, 0.3], [15, 0.22], [20, 0.14], [25, 0.1],
  [30, 0.07], [40, 0.04], [60, 0.02], [90, 0.01],
];

function makeProbability(feet: number): number {
  if (feet <= MAKE_BY_FEET[0][0]) return MAKE_BY_FEET[0][1];
  for (let i = 1; i < MAKE_BY_FEET.length; i++) {
    const [d1, p1] = MAKE_BY_FEET[i - 1];
    const [d2, p2] = MAKE_BY_FEET[i];
    if (feet <= d2) return p1 + ((feet - d1) / (d2 - d1)) * (p2 - p1);
  }
  return MAKE_BY_FEET[MAKE_BY_FEET.length - 1][1];
}

function clubFor(lie: Lie, yards: number): string {
  if (yards <= 40) return lie === 'Fairway' ? 'PW' : 'SW';
  if (yards >= 235) return '3w';
  if (yards >= 215) return '5w';
  if (yards >= 200) return '4i';
  if (yards >= 187) return '5i';
  if (yards >= 174) return '6i';
  if (yards >= 161) return '7i';
  if (yards >= 148) return '8i';
  if (yards >= 135) return '9i';
  if (yards >= 118) return 'PW';
  if (yards >= 98) return 'GW';
  if (yards >= 75) return 'SW';
  return 'LW';
}

/**
 * Play one hole shot by shot. Nothing about the score is decided up front:
 * each shot's result is drawn from odds that depend on the distance, the lie
 * and `skill` (0 to 1), so fairways, greens, putts and the score all come out
 * of the same story and always agree with each other.
 */
function playHole(rng: () => number, par: number, yardage: number, skill: number): Shot[] {
  const shots: Shot[] = [];
  const add = (lie: Lie, yards: number, club?: string) =>
    shots.push({ shotNumber: shots.length + 1, startDistance: yards, lie, club });

  let lie: Lie = 'Tee';
  let yards = yardage;

  // Tee to green. The stroke limit only guards against an endless loop.
  while (lie !== 'Green' && shots.length < 9) {
    if (lie === 'Tee' && par >= 4) {
      add('Tee', yards, 'Dr');
      const fairwayOdds = 0.46 + 0.2 * skill;
      const u = rng();
      const next: Lie =
        u < fairwayOdds ? 'Fairway' : u < fairwayOdds + (1 - fairwayOdds) * 0.88 ? 'Rough' : 'Sand';
      const drive = randIn(rng, 246, 280) + 12 * skill - (next === 'Fairway' ? 0 : 10);
      yards = Math.max(40, Math.round(yards - drive));
      lie = next;
      continue;
    }

    // Too far to reach: advance it and leave a wedge.
    if (yards > 245) {
      add(lie, yards, lie === 'Sand' ? '7i' : lie === 'Rough' ? '5i' : '3w');
      const advance =
        lie === 'Sand' ? randIn(rng, 140, 170) : lie === 'Rough' ? randIn(rng, 170, 200) : randIn(rng, 205, 235);
      yards = Math.max(55, Math.round(yards - advance));
      lie = rng() < 0.72 + 0.1 * skill ? 'Fairway' : 'Rough';
      continue;
    }

    add(lie, yards, clubFor(lie, yards));
    const shortShot = yards <= 40;
    const lieFactor = lie === 'Sand' ? 1.4 : lie === 'Rough' ? 1.15 : 1;
    const touch = 1.15 - 0.3 * skill;

    let onGreenOdds: number;
    if (shortShot) {
      onGreenOdds = (lie === 'Sand' ? 0.82 : lie === 'Rough' ? 0.9 : 0.95) + 0.04 * skill;
    } else {
      onGreenOdds = 0.8 - 0.0021 * yards + 0.16 * (skill - 0.5);
      if (lie === 'Rough') onGreenOdds -= 0.12;
      if (lie === 'Sand') onGreenOdds -= 0.22;
      if (lie === 'Tee') onGreenOdds += 0.04;
      onGreenOdds = clamp(onGreenOdds, 0.08, 0.9);
    }

    if (rng() < onGreenOdds) {
      const feet = shortShot
        ? (2 + yards * 0.3) * randIn(rng, 0.25, 1.75) * lieFactor * touch
        : yards * 0.17 * randIn(rng, 0.35, 1.65) * lieFactor * touch;
      yards = clamp(Math.round(feet), 2, 70) / 3;
      lie = 'Green';
    } else if (shortShot) {
      yards = Math.round(randIn(rng, 4, 12));
      lie = rng() < 0.7 ? 'Rough' : 'Fairway';
    } else {
      yards = Math.round(randIn(rng, 8, 30));
      const u = rng();
      lie = u < 0.5 ? 'Rough' : u < 0.78 ? 'Fairway' : 'Sand';
    }
  }

  // Putting.
  let feet = lie === 'Green' ? Math.round(yards * 3) : 20;
  for (let putts = 1; ; putts++) {
    add('Green', feet / 3, 'Putter');
    const makeOdds = Math.min(0.999, makeProbability(feet) * (0.88 + 0.14 * skill));
    if (putts >= 4 || rng() < makeOdds) break;
    let leave = feet <= 8 ? randIn(rng, 1, 2.5) : feet * randIn(rng, 0.04, 0.14) * (1.2 - 0.3 * skill);
    if (feet > 30 && rng() < 0.12) leave = randIn(rng, 5, 9);
    feet = clamp(Math.round(leave), 1, 12);
  }

  // The in-the-hole marker. It is not a stroke.
  shots.push({ shotNumber: shots.length + 1, startDistance: 0, lie: 'Green' });
  return shots;
}

function buildRound(seed: number, skill: number): Hole[] {
  return DEMO_HOLES.map((holeData, idx) => {
    const rng = createSeededRandom(seed * 1000 + idx * 37);
    const hole: Hole = {
      holeNumber: idx + 1,
      par: holeData.par,
      yardage: holeData.yardage,
      shots: playHole(rng, holeData.par, holeData.yardage, skill),
      isCompleted: true,
    };
    return calculateStrokesGainedForHole(hole, gender);
  });
}

/**
 * One entry per demo round, newest first: [seed, skill]. Skill drifts upward
 * toward the newest rounds so the trend chart shows a golfer getting better.
 */
const DEMO_ROUND_PLAN: [number, number][] = [
  [1, 0.95], [2, 0.85], [3, 0.9], [4, 0.8], [5, 0.8],
  [6, 0.7], [7, 0.75], [8, 0.65], [9, 0.65], [10, 0.55],
  [11, 0.6], [12, 0.5], [13, 0.5], [14, 0.4], [15, 0.45],
  [16, 0.35], [17, 0.35], [18, 0.25], [19, 0.3], [20, 0.2],
];

const DEMO_ROUNDS: RoundState[] = DEMO_ROUND_PLAN.map(([seed, skill]) => ({
  golferName: 'Demo Golfer',
  gender,
  course: DEMO_COURSE,
  holes: buildRound(seed, skill),
  currentHoleIndex: DEMO_HOLES.length - 1,
  activeShotIndex: 0,
  isRoundCompleted: true,
}));

export const DEMO_ROUND_COUNT = DEMO_ROUNDS.length;

/**
 * Returns one of the demo rounds (index 0 is the newest). Each is a full,
 * internally consistent round: the score is the number of strokes in it.
 */
export function getDemoRoundState(roundIndex?: number): RoundState {
  const index =
    roundIndex !== undefined
      ? clamp(Math.floor(roundIndex), 0, DEMO_ROUNDS.length - 1)
      : Math.floor(Math.random() * DEMO_ROUNDS.length);
  return DEMO_ROUNDS[index];
}
