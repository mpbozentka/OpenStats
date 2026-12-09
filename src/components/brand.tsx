import { Flag } from 'lucide-react';
import { cn } from '@/lib/utils';

const SIZES = {
  sm: { mark: 'size-9 rounded-xl', icon: 'size-4', word: 'text-lg' },
  md: { mark: 'size-10 rounded-xl', icon: 'size-5', word: 'text-xl' },
  lg: { mark: 'size-14 rounded-2xl', icon: 'size-7', word: 'text-2xl' },
} as const;

/** The flag in a fairway-green tile. */
export function BrandMark({
  size = 'sm',
  className,
}: {
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const s = SIZES[size];
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center bg-primary text-primary-foreground',
        'shadow-[0_1px_0_0_hsl(0_0%_100%/0.3)_inset,0_8px_20px_-8px_hsl(var(--primary)/0.7)]',
        s.mark,
        className
      )}
    >
      <Flag className={s.icon} strokeWidth={2.5} />
    </span>
  );
}

/** Mark plus wordmark. */
export function Brand({
  size = 'sm',
  className,
}: {
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <BrandMark size={size} />
      <span className={cn('font-display font-bold tracking-tight', SIZES[size].word)}>
        OpenStats
      </span>
    </span>
  );
}
