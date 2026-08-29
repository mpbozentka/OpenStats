'use client';

import React from 'react';
import { useUser, SignedIn, SignedOut, UserButton } from '@clerk/nextjs';
import { useRound } from '@/context/round-context';
import type { CourseProfile, Gender } from '@/lib/types';
import { CourseSetup } from './course-setup';
import { LandingScreen } from './landing-screen';
import { Dashboard } from './dashboard';
import { HoleTracker } from './hole-tracker';
import { RoundSummary } from './round-summary';
import { cn } from '@/lib/utils';
import { BarChart3, Flag, Plus } from 'lucide-react';

type Tab = 'play' | 'stats';

/**
 * Constant for the lifetime of the bundle, so switching on it never changes
 * hook order between renders.
 */
const AUTH_CONFIGURED = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

export function MainApp() {
  if (!AUTH_CONFIGURED) return <SetupNotice />;
  return <AuthedApp />;
}

/** Shown on a fresh clone before Clerk keys are added to .env.local. */
function SetupNotice() {
  return (
    <div className="ground ground-open">
      <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-5 py-12">
        <div className="glass-strong p-8 animate-rise">
          <span className="mb-5 flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <Flag className="size-5" strokeWidth={2.5} />
          </span>
          <h1 className="font-display text-2xl font-bold tracking-tight">Finish the setup</h1>
          <p className="mt-3 leading-relaxed text-white/70">
            OpenStats uses Clerk for sign-in. Add your keys to{' '}
            <code className="rounded-md bg-black/30 px-1.5 py-0.5 font-mono text-sm">
              .env.local
            </code>{' '}
            and restart the dev server.
          </p>
          <pre className="glass-well mt-5 overflow-x-auto p-4 font-mono text-xs leading-relaxed text-white/75">
{`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...`}
          </pre>
          <p className="label-micro mt-4 normal-case tracking-normal">
            See the README for Supabase setup, which stores your saved rounds.
          </p>
        </div>
      </div>
    </div>
  );
}

function AuthedApp() {
  const { isSignedIn } = useUser();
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
      payload: { golferName: state.golferName ?? 'Golfer', gender, course },
    });
    setShowCourseSetup(false);
    setTab('play');
  };

  // Server render and first paint must match, so hold until mounted.
  if (!isClient) {
    return <div className="ground ground-open" />;
  }

  if (!isSignedIn) {
    return <LandingScreen />;
  }

  if (state.isRoundCompleted) {
    return <RoundSummary onNewRound={() => dispatch({ type: 'RESET_ROUND' })} />;
  }

  if (showCourseSetup) {
    return (
      <CourseSetup
        onCourseReady={handleCourseReady}
        onCancel={() => setShowCourseSetup(false)}
      />
    );
  }

  if (roundInProgress && tab === 'play') {
    return <HoleTracker onExit={() => setTab('stats')} />;
  }

  if (tab === 'stats') {
    return (
      <div className="ground ground-stats">
        <div className="mx-auto w-full max-w-2xl px-4 pb-28 pt-6">
          <TopBar />
          <Dashboard />
        </div>
        <BottomNav
          tab={tab}
          onTab={setTab}
          roundInProgress={roundInProgress}
          onStartRound={() => setShowCourseSetup(true)}
        />
      </div>
    );
  }

  // Play tab with no round running: the start-a-round prompt.
  return (
    <div className="ground ground-play">
      <div className="mx-auto w-full max-w-2xl px-4 pb-28 pt-6">
        <TopBar />
        <div className="glass-strong mt-10 flex flex-col items-center gap-5 p-10 text-center animate-rise">
          <span className="glass-well flex size-16 items-center justify-center">
            <Flag className="size-7 text-primary" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-bold">No round in progress</h2>
            <p className="mt-2 text-white/70">
              Pick a saved course or set up a new one to start tracking shots.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCourseSetup(true)}
            className="btn-solid focus-glass w-full py-4 text-lg"
          >
            Start a round
          </button>
        </div>
      </div>
      <BottomNav
        tab={tab}
        onTab={setTab}
        roundInProgress={roundInProgress}
        onStartRound={() => setShowCourseSetup(true)}
      />
    </div>
  );
}

function TopBar() {
  return (
    <header className="mb-6 flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Flag className="size-4" strokeWidth={2.5} />
        </span>
        <span className="font-display text-lg font-bold tracking-tight">OpenStats</span>
      </div>
      <SignedIn>
        <UserButton afterSignOutUrl="/" />
      </SignedIn>
      <SignedOut>
        <span />
      </SignedOut>
    </header>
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
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 px-4 pt-2">
      <div className="glass-strong mx-auto flex w-full max-w-sm items-center justify-around p-2">
        <NavButton
          active={tab === 'stats'}
          onClick={() => onTab('stats')}
          icon={<BarChart3 className="size-5" />}
          label="Stats"
        />

        <button
          type="button"
          onClick={roundInProgress ? () => onTab('play') : onStartRound}
          className="btn-solid focus-glass flex size-12 items-center justify-center"
          aria-label={roundInProgress ? 'Back to round' : 'Start a round'}
        >
          {roundInProgress ? <Flag className="size-5" /> : <Plus className="size-5" />}
        </button>

        <NavButton
          active={tab === 'play'}
          onClick={() => onTab('play')}
          icon={<Flag className="size-5" />}
          label="Play"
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
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'focus-glass flex flex-1 flex-col items-center gap-1 rounded-2xl py-2 transition-colors',
        active ? 'text-white' : 'text-white/45 hover:text-white/75'
      )}
      aria-current={active ? 'page' : undefined}
    >
      {icon}
      <span className="font-mono text-[0.625rem] font-semibold uppercase tracking-[0.12em]">
        {label}
      </span>
    </button>
  );
}
