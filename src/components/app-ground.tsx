import { cn } from '@/lib/utils';

export type GroundVariant = 'open' | 'play' | 'stats';

/** Spelled out so Tailwind sees the class names and keeps them. */
const LAYERS: { variant: GroundVariant; className: string }[] = [
  { variant: 'open', className: 'ground-open' },
  { variant: 'play', className: 'ground-play' },
  { variant: 'stats', className: 'ground-stats' },
];

/**
 * The gradient behind every screen. All three grounds are always mounted and
 * only their opacity changes, so moving between stats, setup and a round
 * cross-fades instead of cutting.
 */
export function AppGround({ variant }: { variant: GroundVariant }) {
  return (
    <div aria-hidden>
      {LAYERS.map((layer) => (
        <div
          key={layer.variant}
          className={cn('ground-layer', layer.className)}
          data-active={layer.variant === variant}
        />
      ))}
    </div>
  );
}
