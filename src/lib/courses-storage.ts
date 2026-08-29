import type { CourseProfile } from './types';

/**
 * Saved courses live in localStorage. A golfer sets a course up once and
 * picks it from a list every round after. No server, no account needed.
 */

const STORAGE_KEY = 'openstats-courses-v1';

export function getSavedCourses(): CourseProfile[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    // Corrupt entry: drop it rather than trapping the golfer on a broken list.
    localStorage.removeItem(STORAGE_KEY);
    return [];
  }
}

function write(courses: CourseProfile[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(courses));
}

/** Insert or replace by id. Most recently saved ends up first. */
export function saveCourse(course: CourseProfile): CourseProfile[] {
  const existing = getSavedCourses().filter((c) => c.id !== course.id);
  const next = [course, ...existing];
  write(next);
  return next;
}

export function deleteCourse(id: string): CourseProfile[] {
  const next = getSavedCourses().filter((c) => c.id !== id);
  write(next);
  return next;
}

export function getCourseById(id: string): CourseProfile | undefined {
  return getSavedCourses().find((c) => c.id === id);
}
