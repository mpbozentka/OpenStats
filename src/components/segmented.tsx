'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export type SegmentedOption<T extends string | number> = {
  value: T;
  label: React.ReactNode;
  /** Spoken name when the visible label is too terse on its own, e.g. "3". */
  ariaLabel?: string;
};

type SegmentedProps<T extends string | number> = {
  options: readonly SegmentedOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** Names the group for screen readers. */
  label: string;
  /** Tighter track, for the par picker. */
  compact?: boolean;
  className?: string;
};

/** One-of-many picker on a recessed track. The amber pill is the selection. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
  compact = false,
  className,
}: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('segmented', compact && 'segmented-compact', className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            className="segmented-item"
            data-active={active}
            aria-pressed={active}
            aria-label={option.ariaLabel}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export const PAR_OPTIONS: readonly SegmentedOption<number>[] = [3, 4, 5].map((par) => ({
  value: par,
  label: par,
  ariaLabel: `Par ${par}`,
}));
