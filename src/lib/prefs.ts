import type { Gender } from './types';

/**
 * Golfer preferences that outlive a single round. Kept separate from the
 * round itself so they persist when a round is reset.
 */

const BASELINE_KEY = 'openstats-baseline-v1';

/** Which Broadie baseline set to score against. */
export function getBaseline(): Gender {
  if (typeof window === 'undefined') return 'Male';
  const v = localStorage.getItem(BASELINE_KEY);
  return v === 'Female' ? 'Female' : 'Male';
}

export function setBaseline(gender: Gender): void {
  localStorage.setItem(BASELINE_KEY, gender);
}
