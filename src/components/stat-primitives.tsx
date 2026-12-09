import React from 'react';
import { cn } from '@/lib/utils';
import { formatSG, sgTone, TONE_TEXT } from '@/lib/format';

/** A strokes gained number, signed and coloured by what it means. */
export function SgValue({
  value,
  digits = 2,
  className,
}: {
  value: number;
  digits?: number;
  className?: string;
}) {
  return (
    <span className={cn('tabular', TONE_TEXT[sgTone(value, digits)], className)}>
      {formatSG(value, digits)}
    </span>
  );
}

/**
 * Diverging bar: the centre line is zero, gains grow right, losses grow left.
 * `max` is the value that would fill half the track.
 */
export function SgBar({
  label,
  value,
  max,
  compact = false,
}: {
  label: React.ReactNode;
  value: number;
  max: number;
  compact?: boolean;
}) {
  const tone = sgTone(value);
  const pct = max > 0 ? Math.min(50, (Math.abs(value) / max) * 50) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className={cn('text-sm text-white/85', !compact && 'font-medium')}>{label}</span>
        <SgValue value={value} className="font-mono text-sm font-semibold" />
      </div>
      <div
        className={cn('relative rounded-full bg-black/25', compact ? 'h-1.5' : 'h-2.5')}
        aria-hidden
      >
        <span className="absolute left-1/2 top-1/2 h-[calc(100%+6px)] w-px -translate-x-1/2 -translate-y-1/2 bg-white/30" />
        {tone !== 'even' && (
          <span
            className={cn(
              'absolute top-0 h-full min-w-1 transition-[width] duration-500 ease-out',
              tone === 'gain' ? 'rounded-r-full bg-gain' : 'rounded-l-full bg-loss'
            )}
            style={
              tone === 'gain'
                ? { left: '50%', width: `${pct}%` }
                : { right: '50%', width: `${pct}%` }
            }
          />
        )}
      </div>
    </div>
  );
}

/** Small readout: label, big value, unit underneath. */
export function StatTile({
  label,
  value,
  sub,
  className,
}: {
  label: string;
  value: React.ReactNode;
  sub: string;
  className?: string;
}) {
  return (
    <div className={cn('glass min-w-0 p-4', className)}>
      <p className="label-micro mb-2 truncate">{label}</p>
      <p className="font-display text-2xl font-bold leading-none tabular">{value}</p>
      <p className="stat-unit mt-2 text-[0.6875rem] tracking-[0.08em]">{sub}</p>
    </div>
  );
}
