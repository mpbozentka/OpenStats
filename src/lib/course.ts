import type { CourseProfile, HoleTemplate } from './types';

/**
 * OpenStats ships with zero course data. Courses are created by the golfer,
 * either through Quick Start (just a name and a hole count) or Full Setup
 * (the whole scorecard up front). Everything here is a helper for building
 * and reading those user-defined courses.
 */

export const DEFAULT_PAR = 4;

export function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `course_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function blankHoles(holeCount: number): HoleTemplate[] {
  return Array.from({ length: holeCount }, (_, i) => ({
    holeNumber: i + 1,
    par: DEFAULT_PAR,
    yardage: null,
  }));
}

/** Quick Start: name + hole count only. Pars default to 4, yardages blank. */
export function createQuickStartCourse(name: string, holeCount: number, teeName = ''): CourseProfile {
  return {
    id: createId(),
    name: name.trim() || 'My Course',
    teeName: teeName.trim(),
    rating: null,
    slope: null,
    holeCount,
    holes: blankHoles(holeCount),
    isQuickStart: true,
    createdAt: new Date().toISOString(),
  };
}

/** Full Setup: the golfer entered the card. */
export function createFullCourse(params: {
  name: string;
  teeName?: string;
  rating?: number | null;
  slope?: number | null;
  holes: HoleTemplate[];
}): CourseProfile {
  const holes = params.holes.map((h, i) => ({
    holeNumber: i + 1,
    par: h.par,
    yardage: h.yardage,
  }));
  return {
    id: createId(),
    name: params.name.trim() || 'My Course',
    teeName: (params.teeName ?? '').trim(),
    rating: params.rating ?? null,
    slope: params.slope ?? null,
    holeCount: holes.length,
    holes,
    isQuickStart: false,
    createdAt: new Date().toISOString(),
  };
}

export function getCoursePar(course: CourseProfile): number {
  return course.holes.reduce((sum, h) => sum + (h.par || 0), 0);
}

/** Total yardage, or null when the golfer hasn't filled in every hole. */
export function getCourseYardage(course: CourseProfile): number | null {
  if (course.holes.some((h) => h.yardage == null)) return null;
  return course.holes.reduce((sum, h) => sum + (h.yardage ?? 0), 0);
}

export function getHoleTemplate(course: CourseProfile, holeIndex: number): HoleTemplate {
  return (
    course.holes[holeIndex] ?? {
      holeNumber: holeIndex + 1,
      par: DEFAULT_PAR,
      yardage: null,
    }
  );
}

/** Short description for course cards: "18 holes · Par 72 · Blue". */
export function describeCourse(course: CourseProfile): string {
  const parts = [`${course.holeCount} holes`, `Par ${getCoursePar(course)}`];
  if (course.teeName) parts.push(course.teeName);
  const yards = getCourseYardage(course);
  if (yards) parts.push(`${yards.toLocaleString()} yds`);
  return parts.join(' · ');
}
