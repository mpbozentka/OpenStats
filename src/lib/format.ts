/**
 * Display formatting for the numbers that appear all over the app. One place,
 * so a strokes gained value reads the same on every screen.
 */

const MINUS = '−';

/** Sign-less zero, "+1.25" for a gain, "−0.47" (true minus) for a loss. */
export function formatSG(value: number, digits = 2): string {
  const rounded = Number(value.toFixed(digits));
  if (rounded === 0) return (0).toFixed(digits);
  const abs = Math.abs(rounded).toFixed(digits);
  return rounded > 0 ? `+${abs}` : `${MINUS}${abs}`;
}

export type Tone = 'gain' | 'loss' | 'even';

/** Colour meaning for a strokes gained value. Zero is neutral, not a gain. */
export function sgTone(value: number, digits = 2): Tone {
  const rounded = Number(value.toFixed(digits));
  if (rounded > 0) return 'gain';
  if (rounded < 0) return 'loss';
  return 'even';
}

/** Golf is the one place where a lower number is the good one. */
export function scoreTone(toPar: number): Tone {
  if (toPar < 0) return 'gain';
  if (toPar > 0) return 'loss';
  return 'even';
}

/** "E", "+3", "−2". */
export function formatToPar(toPar: number): string {
  if (toPar === 0) return 'E';
  return toPar > 0 ? `+${toPar}` : `${MINUS}${Math.abs(toPar)}`;
}

export const TONE_TEXT: Record<Tone, string> = {
  gain: 'text-gain',
  loss: 'text-loss',
  even: 'text-white/55',
};
