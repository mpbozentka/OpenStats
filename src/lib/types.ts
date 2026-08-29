import { z } from 'zod';

export type Lie = 'Tee' | 'Fairway' | 'Rough' | 'Sand' | 'Green';

export const CLUBS = [
  'Dr', '3w', '5w',
  '3i', '4i', '5i', '6i', '7i', '8i', '9i',
  'PW', 'GW', 'SW', 'LW',
  'Putter'
] as const;

export type Club = typeof CLUBS[number] | string;

/** Sentinel for "distance not entered" (show blank in UI). Only tee shot gets a default (hole yardage). */
export const BLANK_DISTANCE = -1;

export type Shot = {
  shotNumber: number;
  startDistance: number; // Always in yards; use BLANK_DISTANCE for "not entered"
  lie: Lie;
  club?: Club;
  strokesGained?: number;
};

export type Hole = {
  holeNumber: number;
  par: number;
  /** Null when the golfer hasn't entered a yardage for this hole. SG never depends on it. */
  yardage: number | null;
  shots: Shot[];
  isCompleted: boolean;
};

/**
 * A tee is just a name the golfer types ("Blue", "Whites", "Championship").
 * OpenStats ships with no course or tee data — every course is user-defined.
 */
export type TeeBox = string;

export type Gender = 'Male' | 'Female';

/** One row of a user-entered scorecard. Yardage is optional. */
export type HoleTemplate = {
  holeNumber: number;
  par: number;
  yardage: number | null;
};

/**
 * A course the golfer defined themselves. Created either via Quick Start
 * (name + hole count, pars default to 4, fill in as you play) or Full Setup
 * (enter the whole card up front). Saved locally and reusable.
 */
export type CourseProfile = {
  id: string;
  name: string;
  /** Free-text tee name. Blank is fine. */
  teeName: string;
  rating: number | null;
  slope: number | null;
  holeCount: number;
  holes: HoleTemplate[];
  /** True when created via Quick Start, so the UI knows to prompt for par/yardage inline. */
  isQuickStart: boolean;
  createdAt: string;
};

export type RoundState = {
  golferName: string | null;
  gender: Gender;
  /** Snapshot of the course as it was when the round started. */
  course: CourseProfile;
  holes: Hole[];
  currentHoleIndex: number;
  activeShotIndex: number; // The shot currently being viewed/edited
  isRoundCompleted: boolean;
};

// AI-related types
const LieEnum = z.enum(['Tee', 'Fairway', 'Rough', 'Sand', 'Green']);
const UnitsEnum = z.enum(['yards', 'feet']);

export const ShotCommandInputSchema = z.string();
export type ShotCommandInput = z.infer<typeof ShotCommandInputSchema>;

export const ShotCommandOutputSchema = z.object({
  lie: LieEnum.describe('The lie or surface the ball was on.'),
  distance: z.number().describe('The distance to the pin.'),
  units: UnitsEnum.describe('The unit of measurement for the distance.'),
  club: z.string().optional().describe('The club used for the shot.'),
});
export type ShotCommandOutput = z.infer<typeof ShotCommandOutputSchema>;
