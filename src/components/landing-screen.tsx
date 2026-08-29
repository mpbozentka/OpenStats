'use client';

import { SignInButton, SignUpButton } from '@clerk/nextjs';
import { Flag, LineChart, MapPinned, Target } from 'lucide-react';

const FEATURES = [
  {
    icon: <Target className="size-4" />,
    title: 'Shot by shot',
    body: 'Log lie, club, and distance to the hole. Strokes gained is computed per shot against Broadie baselines.',
  },
  {
    icon: <MapPinned className="size-4" />,
    title: 'Any course',
    body: 'No course database, no lock-in. Enter your own card up front or fill it in as you play.',
  },
  {
    icon: <LineChart className="size-4" />,
    title: 'Real trends',
    body: 'Off-the-tee, approach, around-green, and putting broken out over your last 5, 20, or 50 rounds.',
  },
];

export function LandingScreen() {
  return (
    <div className="ground ground-open">
      <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-5 py-12">
        <div className="animate-rise">
          <div className="mb-8 flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Flag className="size-5" strokeWidth={2.5} />
            </span>
            <span className="font-display text-xl font-bold tracking-tight">OpenStats</span>
          </div>

          <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
            Strokes gained for
            <br />
            <span className="text-primary">your</span> golf course.
          </h1>

          <p className="mt-5 text-lg leading-relaxed text-white/70">
            Open-source shot tracking that works anywhere you play. Bring your own scorecard.
          </p>

          <div className="mt-8 flex flex-col gap-3">
            <SignUpButton mode="modal">
              <button className="btn-solid focus-glass w-full py-4 text-lg">Get started</button>
            </SignUpButton>
            <SignInButton mode="modal">
              <button className="btn-glass focus-glass w-full py-4 text-lg">Sign in</button>
            </SignInButton>
          </div>

          <ul className="mt-10 flex flex-col gap-3">
            {FEATURES.map((f) => (
              <li key={f.title} className="glass flex gap-4 p-5">
                <span className="glass-well flex size-9 shrink-0 items-center justify-center text-primary">
                  {f.icon}
                </span>
                <div>
                  <h2 className="font-display font-semibold">{f.title}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-white/65">{f.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
