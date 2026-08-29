'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { CourseProfile, Gender, HoleTemplate } from '@/lib/types';
import {
  blankHoles,
  createFullCourse,
  createQuickStartCourse,
  describeCourse,
  getCoursePar,
} from '@/lib/course';
import { deleteCourse, getSavedCourses, saveCourse } from '@/lib/courses-storage';
import { getBaseline, setBaseline } from '@/lib/prefs';
import { cn } from '@/lib/utils';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Flag,
  ListPlus,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';

type Step = 'pick' | 'mode' | 'quick' | 'full';

type CourseSetupProps = {
  onCourseReady: (course: CourseProfile, gender: Gender) => void;
  onCancel?: () => void;
};

const HOLE_COUNT_OPTIONS = [9, 18] as const;

export function CourseSetup({ onCourseReady, onCancel }: CourseSetupProps) {
  const [step, setStep] = useState<Step>('pick');
  const [saved, setSaved] = useState<CourseProfile[]>([]);
  const [gender, setGender] = useState<Gender>('Male');

  useEffect(() => {
    const courses = getSavedCourses();
    setSaved(courses);
    // Nothing saved yet, so skip the empty list and go straight to the choice.
    if (courses.length === 0) setStep('mode');
    setGender(getBaseline());
  }, []);

  const changeGender = (g: Gender) => {
    setGender(g);
    setBaseline(g);
  };

  const handleDelete = (id: string) => {
    const next = deleteCourse(id);
    setSaved(next);
    if (next.length === 0) setStep('mode');
  };

  const handleCreated = (course: CourseProfile, persist: boolean) => {
    if (persist) setSaved(saveCourse(course));
    onCourseReady(course, gender);
  };

  return (
    <div className="ground ground-open">
      <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col px-5 pb-10 pt-8">
        <Header
          onBack={
            step === 'pick'
              ? onCancel
              : step === 'mode'
                ? saved.length > 0
                  ? () => setStep('pick')
                  : onCancel
                : () => setStep('mode')
          }
          title={
            step === 'pick'
              ? 'Your courses'
              : step === 'mode'
                ? 'Add a course'
                : step === 'quick'
                  ? 'Quick start'
                  : 'Full setup'
          }
        />

        {step === 'pick' && (
          <CoursePicker
            courses={saved}
            onSelect={(c) => onCourseReady(c, gender)}
            onDelete={handleDelete}
            onAdd={() => setStep('mode')}
            gender={gender}
            onGenderChange={changeGender}
          />
        )}

        {step === 'mode' && (
          <ModeChooser onQuick={() => setStep('quick')} onFull={() => setStep('full')} />
        )}

        {step === 'quick' && (
          <QuickStartForm onCreate={handleCreated} gender={gender} onGenderChange={changeGender} />
        )}

        {step === 'full' && (
          <FullSetupForm onCreate={handleCreated} gender={gender} onGenderChange={changeGender} />
        )}
      </div>
    </div>
  );
}

function Header({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <header className="mb-8 flex items-center gap-3">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="glass-well focus-glass flex size-10 shrink-0 items-center justify-center text-white/80 transition-colors hover:text-white"
          aria-label="Go back"
        >
          <ArrowLeft className="size-4" />
        </button>
      )}
      <div>
        <p className="label-micro">OpenStats</p>
        <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
      </div>
    </header>
  );
}

/* ---------------------------------------------------------------- picker */

function CoursePicker({
  courses,
  onSelect,
  onDelete,
  onAdd,
  gender,
  onGenderChange,
}: {
  courses: CourseProfile[];
  onSelect: (c: CourseProfile) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
  gender: Gender;
  onGenderChange: (g: Gender) => void;
}) {
  return (
    <div className="flex flex-col gap-3 animate-rise">
      {courses.map((course) => (
        <div key={course.id} className="glass glass-hover group flex items-center gap-3 p-4">
          <button
            type="button"
            onClick={() => onSelect(course)}
            className="focus-glass flex flex-1 items-center gap-4 text-left"
          >
            <span className="glass-well flex size-11 shrink-0 items-center justify-center">
              <Flag className="size-5 text-primary" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-display text-lg font-semibold">
                {course.name}
              </span>
              <span className="label-micro mt-0.5 block truncate">{describeCourse(course)}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-white/40" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(course.id)}
            className="focus-glass shrink-0 rounded-xl p-2 text-white/30 transition-colors hover:bg-loss/15 hover:text-loss"
            aria-label={`Delete ${course.name}`}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={onAdd}
        className="focus-glass flex items-center justify-center gap-2 rounded-3xl border border-dashed border-white/25 py-5 font-semibold text-white/70 transition-colors hover:border-white/40 hover:text-white"
      >
        <Plus className="size-4" />
        Add a course
      </button>

      <BaselineToggle value={gender} onChange={onGenderChange} />
    </div>
  );
}

/* ------------------------------------------------------------ mode choice */

function ModeChooser({ onQuick, onFull }: { onQuick: () => void; onFull: () => void }) {
  return (
    <div className="flex flex-col gap-4 animate-rise">
      <p className="mb-1 text-white/70">
        OpenStats ships with no course data. Set your course up however suits you — strokes gained
        works either way, because it&apos;s calculated from each shot, not from the scorecard.
      </p>

      <ModeCard
        icon={<Zap className="size-5 text-accent" />}
        title="Quick start"
        blurb="Name your course, pick 9 or 18 holes, and go. Enter each hole's par and yardage as you play."
        footnote="Fastest way to start · save it when you're done"
        onClick={onQuick}
      />

      <ModeCard
        icon={<ListPlus className="size-5 text-primary" />}
        title="Full setup"
        blurb="Enter the whole scorecard now — par and yardage per hole, plus your tee's rating and slope."
        footnote="Set up once · reuse every round"
        onClick={onFull}
      />
    </div>
  );
}

function ModeCard({
  icon,
  title,
  blurb,
  footnote,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  blurb: string;
  footnote: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="glass glass-hover focus-glass p-6 text-left"
    >
      <div className="mb-3 flex items-center gap-3">
        <span className="glass-well flex size-10 items-center justify-center">{icon}</span>
        <h2 className="font-display text-xl font-bold">{title}</h2>
        <ChevronRight className="ml-auto size-5 text-white/40" />
      </div>
      <p className="mb-3 text-sm leading-relaxed text-white/75">{blurb}</p>
      <p className="label-micro">{footnote}</p>
    </button>
  );
}

/* ------------------------------------------------------------ shared bits */

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="label-micro-strong mb-2 block">{label}</span>
      {children}
      {hint && <span className="label-micro mt-1.5 block normal-case tracking-normal">{hint}</span>}
    </label>
  );
}

const inputClass =
  'w-full rounded-2xl border border-white/15 bg-black/25 px-4 py-3 text-white placeholder:text-white/30 outline-none transition-colors focus:border-accent/70 focus:bg-black/35';

/* -------------------------------------------------------------- quick start */

function QuickStartForm({
  onCreate,
  gender,
  onGenderChange,
}: {
  onCreate: (course: CourseProfile, persist: boolean) => void;
  gender: Gender;
  onGenderChange: (g: Gender) => void;
}) {
  const [name, setName] = useState('');
  const [teeName, setTeeName] = useState('');
  const [holeCount, setHoleCount] = useState<number>(18);
  const [persist, setPersist] = useState(true);

  const canSubmit = name.trim().length > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onCreate(createQuickStartCourse(name, holeCount, teeName), persist);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 animate-rise">
      <div className="glass-strong flex flex-col gap-5 p-6">
        <Field label="Course name">
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Municipal Links"
            autoFocus
          />
        </Field>

        <Field label="Holes">
          <div className="segmented">
            {HOLE_COUNT_OPTIONS.map((n) => (
              <button
                key={n}
                type="button"
                className="segmented-item"
                data-active={holeCount === n}
                onClick={() => setHoleCount(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Tee" hint="Optional — whatever you call them at your course.">
          <input
            className={inputClass}
            value={teeName}
            onChange={(e) => setTeeName(e.target.value)}
            placeholder="Blue"
          />
        </Field>
      </div>

      <BaselineToggle value={gender} onChange={onGenderChange} />

      <SaveToggle checked={persist} onChange={setPersist} />

      <p className="label-micro leading-relaxed normal-case tracking-normal">
        Every hole starts as a par 4 with no yardage. You can change both on the hole itself while
        you play.
      </p>

      <button type="submit" disabled={!canSubmit} className="btn-solid focus-glass py-4 text-lg">
        Start round
      </button>
    </form>
  );
}

/* --------------------------------------------------------------- full setup */

function FullSetupForm({
  onCreate,
  gender,
  onGenderChange,
}: {
  onCreate: (course: CourseProfile, persist: boolean) => void;
  gender: Gender;
  onGenderChange: (g: Gender) => void;
}) {
  const [name, setName] = useState('');
  const [teeName, setTeeName] = useState('');
  const [rating, setRating] = useState('');
  const [slope, setSlope] = useState('');
  const [holeCount, setHoleCount] = useState<number>(18);
  const [holes, setHoles] = useState<HoleTemplate[]>(() => blankHoles(18));
  const [persist, setPersist] = useState(true);

  const setCount = (n: number) => {
    setHoleCount(n);
    setHoles((prev) => {
      if (n <= prev.length) return prev.slice(0, n);
      return [...prev, ...blankHoles(n).slice(prev.length)];
    });
  };

  const updateHole = (index: number, patch: Partial<HoleTemplate>) => {
    setHoles((prev) => prev.map((h, i) => (i === index ? { ...h, ...patch } : h)));
  };

  const totalPar = useMemo(() => holes.reduce((s, h) => s + (h.par || 0), 0), [holes]);
  const totalYards = useMemo(
    () => holes.reduce((s, h) => s + (h.yardage ?? 0), 0),
    [holes]
  );

  const canSubmit = name.trim().length > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onCreate(
      createFullCourse({
        name,
        teeName,
        rating: rating.trim() === '' ? null : Number(rating),
        slope: slope.trim() === '' ? null : Number(slope),
        holes,
      }),
      persist
    );
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 animate-rise">
      <div className="glass-strong flex flex-col gap-5 p-6">
        <Field label="Course name">
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Municipal Links"
            autoFocus
          />
        </Field>

        <Field label="Holes">
          <div className="segmented">
            {HOLE_COUNT_OPTIONS.map((n) => (
              <button
                key={n}
                type="button"
                className="segmented-item"
                data-active={holeCount === n}
                onClick={() => setCount(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </Field>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Tee">
            <input
              className={inputClass}
              value={teeName}
              onChange={(e) => setTeeName(e.target.value)}
              placeholder="Blue"
            />
          </Field>
          <Field label="Rating">
            <input
              className={inputClass}
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              placeholder="71.2"
              inputMode="decimal"
            />
          </Field>
          <Field label="Slope">
            <input
              className={inputClass}
              value={slope}
              onChange={(e) => setSlope(e.target.value)}
              placeholder="128"
              inputMode="numeric"
            />
          </Field>
        </div>
      </div>

      {/* Scorecard */}
      <div className="glass-strong overflow-hidden">
        <div className="flex items-baseline justify-between border-b border-white/10 px-5 py-4">
          <h2 className="label-micro-strong">Scorecard</h2>
          <p className="label-micro">
            Par {totalPar}
            {totalYards > 0 && ` · ${totalYards.toLocaleString()} yds`}
          </p>
        </div>

        <div className="grid grid-cols-[2.5rem_1fr_1fr] gap-2 px-5 pb-2 pt-4">
          <span className="label-micro">#</span>
          <span className="label-micro">Par</span>
          <span className="label-micro">Yards</span>
        </div>

        <div className="flex flex-col gap-2 px-5 pb-5">
          {holes.map((hole, i) => (
            <div key={hole.holeNumber} className="grid grid-cols-[2.5rem_1fr_1fr] items-center gap-2">
              <span className="font-mono text-sm text-white/50 tabular">{hole.holeNumber}</span>
              <div className="segmented !gap-0.5 !p-0.5">
                {[3, 4, 5].map((p) => (
                  <button
                    key={p}
                    type="button"
                    className="segmented-item !px-1 !py-1.5 !text-[0.7rem]"
                    data-active={hole.par === p}
                    onClick={() => updateHole(i, { par: p })}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <input
                className="w-full rounded-xl border border-white/15 bg-black/25 px-3 py-2 text-center font-mono text-sm text-white tabular placeholder:text-white/25 outline-none transition-colors focus:border-accent/70"
                value={hole.yardage ?? ''}
                onChange={(e) => {
                  const v = e.target.value.trim();
                  updateHole(i, { yardage: v === '' ? null : Number(v) });
                }}
                placeholder="—"
                inputMode="numeric"
                aria-label={`Hole ${hole.holeNumber} yardage`}
              />
            </div>
          ))}
        </div>
      </div>

      <BaselineToggle value={gender} onChange={onGenderChange} />

      <SaveToggle checked={persist} onChange={setPersist} />

      <button type="submit" disabled={!canSubmit} className="btn-solid focus-glass py-4 text-lg">
        Start round
      </button>
    </form>
  );
}

/** Which Broadie baseline the round is scored against. */
function BaselineToggle({
  value,
  onChange,
}: {
  value: Gender;
  onChange: (g: Gender) => void;
}) {
  return (
    <div className="glass p-4">
      <p className="label-micro-strong mb-1">Strokes gained baseline</p>
      <p className="label-micro mb-3 normal-case tracking-normal">
        The reference set your shots are scored against.
      </p>
      <div className="segmented">
        {(['Male', 'Female'] as const).map((g) => (
          <button
            key={g}
            type="button"
            className="segmented-item"
            data-active={value === g}
            onClick={() => onChange(g)}
          >
            {g === 'Male' ? "Men's" : "Women's"}
          </button>
        ))}
      </div>
    </div>
  );
}

function SaveToggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="glass focus-glass flex items-center gap-3 p-4 text-left"
    >
      <span
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-lg border transition-colors',
          checked ? 'border-primary bg-primary text-primary-foreground' : 'border-white/25 bg-black/20'
        )}
      >
        {checked && <Check className="size-4" strokeWidth={3} />}
      </span>
      <span>
        <span className="block text-sm font-semibold">Save this course</span>
        <span className="label-micro normal-case tracking-normal">
          Kept on this device so you can pick it next time.
        </span>
      </span>
    </button>
  );
}
