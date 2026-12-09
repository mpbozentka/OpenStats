'use client';

import React from 'react';
import { useUser, SignedIn, UserButton } from '@clerk/nextjs';
import { useRound } from '@/context/round-context';
import type { CourseProfile, Gender } from '@/lib/types';
import { AppGround, type GroundVariant } from './app-ground';
import { Brand, BrandMark } from './brand';
import { CourseSetup } from './course-setup';
import { LandingScreen } from './landing-screen';
import { Dashboard } from './dashboard';
import { HoleTracker } from './hole-tracker';
import { RoundSummary } from './round-summary';
import { cn } from '@/lib/utils';
import { BarChart3, ChevronRight, Flag, Plus } from 'lucide-react';

type Tab = 'play' | 'stats';

type Screen = 'loading' | 'landing' | 'summary' | 'setup' | 'round' | 'stats' | 'play';

const GROUND: Record<Screen, GroundVariant> = {
  loading: 'open',
  landing: 'open',
  setup: 'open',
  round: 'play',
  play: 'play',
  stats: 'stats',
  summary: 'stats',
};

/**
 * Constant for the lifetime of the bundle, so switching on it never changes
 * hook order between renders.
 */
const AUTH_CONFIGURED = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

export function MainApp() {
  if (!AUTH_CONFIGURED) {
    return (
      <>
        <AppGround variant="open" />
        <SetupNotice />
      </>
    );
  }
  return <AuthedApp />;
}

/** Shown on a fresh clone before Clerk keys are added to .env.local. */
function SetupNotice() {
  return (
    <div className="screen mx-auto flex max-w-lg flex-col justify-center px-5 py-12">
      <div className="glass-strong animate-rise p-8">
        <BrandMark size="md" className="mb-5" />
        <h1 className="font-display text-2xl font-bold tracking-tight">Finish the setup</h1>
        <p className="mt-3 leading-relaxed text-white/70">
          OpenStats uses Clerk for sign-in. Add your keys to{' '}
          <code className="rounded-md bg-black/30 px-1.5 py-0.5 font-mono text-sm">.env.local</code>{' '}
          and restart the dev server.
        </p>
        <pre className="glass-well mt-5 overflow-x-auto p-4 font-mono text-xs leading-relaxed text-white/75">
{`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...`}
        </pre>
        <p className="hint mt-4">
          See the README for Supabase setup, which stores your saved rounds.
        </p>
      </div>
    </div>
  );
}

function AuthedApp() {
  const { isSignedIn, isLoaded, user } = useUser();
  const { state, dispatch } = useRound();
  const [isClient, setIsClient] = React.useState(false);
  const [tab, setTab] = React.useState<Tab>('stats');
  const [showCourseSetup, setShowCourseSetup] = React.useState(false);

  React.useEffect(() => {
    setIsClient(true);
  }, []);

  const roundInProgress = Boolean(state.golferName) && !state.isRoundCompleted;

  const handleCourseReady = (course: CourseProfile, gender: Gender) => {
    dispatch({
      type: 'START_ROUND',
      // The name is what the CSV export puts in its Golfer column.
      payload: {
        golferName: user?.fullName || user?.firstName || state.golferName || 'Golfer',
        gender,
        course,
      },
    });
    setShowCourseSetup(false);
    setTab('play');
  };

  const startRound = () => setShowCourseSetup(true);

  // Server render and first paint must match, so hold until mounted. Waiting
  // for Clerk as well keeps a signed-in golfer from seeing the landing page
  // flash by on every load.
  const screen: Screen =
    !isClient || !isLoaded
      ? 'loading'
      : !isSignedIn
        ? 'landing'
        : state.isRoundCompleted
          ? 'summary'
          : showCourseSetup
            ? 'setup'
            : roundInProgress && tab === 'play'
              ? 'round'
              : tab;

  // Each screen is its own page as far as the golfer is concerned.
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  const nav = (
    <BottomNav
      tab={tab}
      onTab={setTab}
      roundInProgress={roundInProgress}
      onStartRound={startRound}
    />
  );

  return (
    <>
      <AppGround variant={GROUND[screen]} />

      {screen === 'loading' && <Splash />}

      {screen === 'landing' && <LandingScreen />}

      {screen === 'summary' && (
        <RoundSummary
          onNewRound={() => dispatch({ type: 'RESET_ROUND' })}
          onResume={() => setTab('play')}
        />
      )}

      {screen === 'setup' && (
        <CourseSetup
          onCourseReady={handleCourseReady}
          onCancel={() => setShowCourseSetup(false)}
        />
      )}

      {screen === 'round' && <HoleTracker onExit={() => setTab('stats')} />}

      {screen === 'stats' && (
        <>
          <div className="screen pt-safe mx-auto max-w-2xl px-4 pb-32 lg:max-w-5xl">
            <TopBar />
            {roundInProgress && (
              <ResumeBanner
                courseName={state.course.name}
                hole={state.currentHoleIndex + 1}
                holeCount={state.course.holeCount}
                onResume={() => setTab('play')}
              />
            )}
            <Dashboard onStartRound={roundInProgress ? undefined : startRound} />
          </div>
          {nav}
        </>
      )}

      {screen === 'play' && (
        <>
          <div className="screen pt-safe mx-auto max-w-2xl px-4 pb-32">
            <TopBar />
            <div className="glass-strong mx-auto mt-10 flex max-w-lg animate-rise flex-col items-center gap-6 px-8 py-10 text-center">
              <span className="glass-well flex size-16 items-center justify-center">
                <Flag className="size-7 text-primary" />
              </span>
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight">
                  Ready when you are
                </h1>
                <p className="mx-auto mt-2 max-w-xs leading-relaxed text-white/70">
                  Pick a saved course or set up a new one, then log each shot as you play.
                </p>
              </div>
              <button
                type="button"
                onClick={startRound}
                className="btn-solid focus-glass w-full py-4 text-lg"
              >
                Start a round
              </button>
            </div>
          </div>
          {nav}
        </>
      )}
    </>
  );
}

/** Held for the moment between first paint and Clerk reporting who is here. */
function Splash() {
  return (
    <div
      className="screen flex items-center justify-center"
      role="status"
      aria-label="Loading OpenStats"
    >
      <BrandMark size="lg" className="animate-pulse" />
    </div>
  );
}

function TopBar() {
  return (
    <header className="mb-6 flex h-10 items-center justify-between">
      <Brand />
      <SignedIn>
        <UserButton afterSignOutUrl="/" />
      </SignedIn>
    </header>
  );
}

/** On the stats tab mid-round: one tap back to the hole being played. */
function ResumeBanner({
  courseName,
  hole,
  holeCount,
  onResume,
}: {
  courseName: string;
  hole: number;
  holeCount: number;
  onResume: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onResume}
      className="glass glass-hover focus-glass mb-4 flex w-full animate-rise items-center gap-3 border-primary/35 p-3.5 text-left"
    >
      <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-primary">
        <Flag className="size-4" />
        <span className="absolute -right-0.5 -top-0.5 flex size-2.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
          <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="label-micro block">Round in progress</span>
        <span className="mt-0.5 block truncate text-sm font-semibold">
          Hole {hole} of {holeCount}
          {courseName && <span className="font-normal text-white/60"> · {courseName}</span>}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-primary">
        Resume
        <ChevronRight className="size-4" />
      </span>
    </button>
  );
}

function BottomNav({
  tab,
  onTab,
  roundInProgress,
  onStartRound,
}: {
  tab: Tab;
  onTab: (t: Tab) => void;
  roundInProgress: boolean;
  onStartRound: () => void;
}) {
  return (
    <nav
      aria-label="Main"
      className="pb-safe pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pt-2"
    >
      <div className="glass-bar pointer-events-auto mx-auto flex w-full max-w-sm items-center gap-1 p-1.5">
        <NavButton
          active={tab === 'stats'}
          onClick={() => onTab('stats')}
          icon={<BarChart3 className="size-5" />}
          label="Stats"
        />

        <button
          type="button"
          onClick={roundInProgress ? () => onTab('play') : onStartRound}
          className="btn-solid focus-glass mx-2 flex size-12 shrink-0 items-center justify-center"
          aria-label={roundInProgress ? 'Back to round' : 'Start a round'}
        >
          {roundInProgress ? <Flag className="size-5" /> : <Plus className="size-6" />}
        </button>

        <NavButton
          active={tab === 'play'}
          onClick={() => onTab('play')}
          icon={<Flag className="size-5" />}
          label="Play"
          dot={roundInProgress}
        />
      </div>
    </nav>
  );
}

function NavButton({
  active,
  onClick,
  icon,
  label,
  dot = false,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  /** Small marker for "something is live here". */
  dot?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'focus-glass flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-[1.125rem] transition-colors duration-200',
        active ? 'bg-white/[0.12] text-white' : 'text-white/50 hover:bg-white/[0.06] hover:text-white/80'
      )}
      aria-current={active ? 'page' : undefined}
    >
      <span className="relative">
        {icon}
        {dot && (
          <span className="absolute -right-1.5 -top-1 size-2 rounded-full bg-primary ring-2 ring-black/40" />
        )}
      </span>
      <span className="font-mono text-[0.625rem] font-semibold uppercase tracking-[0.12em]">
        {label}
      </span>
    </button>
  );
}
