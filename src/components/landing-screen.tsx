'use client';

import { SignInButton, SignUpButton } from '@clerk/nextjs';
import { LineChart, MapPinned, Target } from 'lucide-react';
import { Brand } from './brand';
import { SgBar, SgValue } from './stat-primitives';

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

/** Illustrative numbers for the preview card. Not anyone's real round. */
const SAMPLE = [
  { label: 'Off the tee', value: 0.84 },
  { label: 'Approach', value: 1.62 },
  { label: 'Around green', value: -0.31 },
  { label: 'Putting', value: -0.9 },
];
const SAMPLE_TOTAL = SAMPLE.reduce((sum, row) => sum + row.value, 0);

export function LandingScreen() {
  return (
    <div className="screen mx-auto flex max-w-lg flex-col justify-center px-5 py-12 lg:max-w-5xl lg:px-8">
      <div className="animate-rise lg:grid lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16">
        <div>
          <Brand size="md" className="mb-8" />

          <h1 className="text-balance font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
            Strokes gained for <span className="text-primary">your</span> golf course.
          </h1>

          <p className="mt-5 max-w-md text-pretty text-lg leading-relaxed text-white/70">
            Open-source shot tracking that works anywhere you play. Bring your own scorecard.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row lg:max-w-md">
            <SignUpButton mode="modal">
              <button className="btn-solid focus-glass w-full px-6 py-4 text-lg">Get started</button>
            </SignUpButton>
            <SignInButton mode="modal">
              <button className="btn-glass focus-glass w-full px-6 py-4 text-lg">Sign in</button>
            </SignInButton>
          </div>

          <p className="hint mt-4">Free and open source under the MIT license.</p>
        </div>

        <div className="mt-10 flex flex-col gap-3 lg:mt-0">
          <SamplePreview />

          <ul className="flex flex-col gap-3">
            {FEATURES.map((f) => (
              <li key={f.title} className="glass-row flex gap-4 p-4">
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

/** What a finished round looks like, so the pitch isn't only words. */
function SamplePreview() {
  return (
    <div className="glass-strong p-6" aria-label="Example of a round's strokes gained breakdown">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="label-micro">Strokes gained</p>
          <p className="hint mt-1">Example round</p>
        </div>
        <SgValue value={SAMPLE_TOTAL} className="stat-figure-sm" />
      </div>
      <div className="mt-5 flex flex-col gap-3.5 border-t border-white/10 pt-5">
        {SAMPLE.map((row) => (
          <SgBar key={row.label} label={row.label} value={row.value} max={1.62} compact />
        ))}
      </div>
    </div>
  );
}
