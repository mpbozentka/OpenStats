import type { CourseProfile, Hole, Lie, RoundState, Shot } from '@/lib/types';

/** [lie, distance in yards]. Green distances are given in feet for readability. */
export type ShotSpec = [Lie, number];

/** Build a hole from its strokes. `holed` appends the in-the-hole marker. */
export function makeHole(holeNumber: number, par: number, strokes: ShotSpec[], holed = true): Hole {
  const shots: Shot[] = strokes.map(([lie, distance], i) => ({
    shotNumber: i + 1,
    lie,
    startDistance: lie === 'Green' ? distance / 3 : distance,
  }));
  if (holed) shots.push({ shotNumber: shots.length + 1, lie: 'Green', startDistance: 0 });
  return { holeNumber, par, yardage: null, shots, isCompleted: holed };
}

export function makeCourse(pars: number[], yardages: (number | null)[] = []): CourseProfile {
  return {
    id: 'test-course',
    name: 'Test Course',
    teeName: 'Blue',
    rating: null,
    slope: null,
    holeCount: pars.length,
    holes: pars.map((par, i) => ({ holeNumber: i + 1, par, yardage: yardages[i] ?? null })),
    isQuickStart: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

export function makeRound(holes: Hole[], holeCount = holes.length, completed = true): RoundState {
  const pars = Array.from({ length: holeCount }, (_, i) => holes[i]?.par ?? 4);
  return {
    golferName: 'Test Golfer',
    gender: 'Male',
    course: makeCourse(pars),
    holes,
    currentHoleIndex: Math.max(0, holes.length - 1),
    activeShotIndex: 0,
    isRoundCompleted: completed,
  };
}
