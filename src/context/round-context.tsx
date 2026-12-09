'use client';

import React, { createContext, useReducer, useContext, useEffect, type ReactNode } from 'react';
import type { RoundState, Hole, Shot, Gender, CourseProfile } from '@/lib/types';
import { BLANK_DISTANCE } from '@/lib/types';
import { getExpectedStrokes } from '@/lib/strokes-gained';
import { getHoleTemplate } from '@/lib/course';

const LOCAL_STORAGE_KEY = 'openstats-round-v1';

/** Placeholder course used when no round is in progress. */
const NO_COURSE: CourseProfile = {
  id: '',
  name: '',
  teeName: '',
  rating: null,
  slope: null,
  holeCount: 0,
  holes: [],
  isQuickStart: true,
  createdAt: '',
};

const getInitialHole = (holeIndex: number, course: CourseProfile): Hole => {
  const template = getHoleTemplate(course, holeIndex);
  return {
    holeNumber: holeIndex + 1,
    par: template.par,
    yardage: template.yardage,
    shots: [
      {
        shotNumber: 1,
        // A known yardage seeds the tee shot; otherwise the golfer types it in.
        startDistance: template.yardage ?? BLANK_DISTANCE,
        lie: 'Tee',
        club: 'Dr',
      },
    ],
    isCompleted: false,
  };
};

/**
 * Where to land on a hole: the latest shot of one still in progress (so the
 * next tap adds a shot), the first shot of a finished one.
 */
const landingShotIndex = (hole: Hole | undefined): number =>
  !hole || hole.isCompleted ? 0 : hole.shots.length - 1;

const emptyState: RoundState = {
  golferName: null,
  gender: 'Male',
  course: NO_COURSE,
  holes: [],
  currentHoleIndex: 0,
  activeShotIndex: 0,
  isRoundCompleted: false,
};

const calculateStrokesGainedForHole = (hole: Hole, gender: Gender): Hole => {
  if (hole.shots.length < 2) return { ...hole, shots: hole.shots.map(s => ({ ...s, strokesGained: undefined })) };

  const shotsWithSG = hole.shots.map((shot, index) => {
    if (shot.startDistance === 0) return shot;
    if (shot.startDistance === BLANK_DISTANCE) return { ...shot, strokesGained: undefined };
    // The latest shot of a hole in progress has no result yet. Clearing it
    // matters: after a later shot is deleted or a hole is reopened, this shot
    // would otherwise keep the value it had when something followed it.
    if (index === hole.shots.length - 1 && !hole.isCompleted) {
      return { ...shot, strokesGained: undefined };
    }

    const nextShot = hole.shots[index + 1];
    if (nextShot && nextShot.startDistance === BLANK_DISTANCE) return { ...shot, strokesGained: undefined };

    const startDist = shot.lie === 'Green' ? shot.startDistance * 3 : shot.startDistance;
    const startSG = getExpectedStrokes(shot.lie, startDist, gender);

    let endSG = 0;

    if (nextShot && nextShot.startDistance > 0) {
      const endDist = nextShot.lie === 'Green' ? nextShot.startDistance * 3 : nextShot.startDistance;
      endSG = getExpectedStrokes(nextShot.lie, endDist, gender);
    } else if (!nextShot && !hole.isCompleted) {
      return { ...shot, strokesGained: undefined };
    }

    const strokesGained = startSG - endSG - 1;
    return { ...shot, strokesGained };
  });

  return { ...hole, shots: shotsWithSG };
};


export type RoundAction =
  | { type: 'START_ROUND'; payload: { golferName: string; gender: Gender; course: CourseProfile } }
  | { type: 'UPDATE_YARDAGE'; payload: number }
  | { type: 'UPDATE_PAR'; payload: number }
  | { type: 'ADD_SHOT' }
  | { type: 'UPDATE_SHOT'; payload: { shotIndex: number, shot: Partial<Shot> & { units?: 'yards' | 'feet' } } }
  | { type: 'HOLE_OUT' }
  | { type: 'NEXT_HOLE' }
  | { type: 'PREVIOUS_HOLE' }
  | { type: 'SET_ACTIVE_SHOT'; payload: number }
  | { type: 'REMOVE_SHOT'; payload: number }
  | { type: 'END_ROUND' }
  | { type: 'RESUME_ROUND' }
  | { type: 'REOPEN_HOLE' }
  | { type: 'RESET_ROUND' }
  | { type: 'LOAD_STATE'; payload: RoundState };

export const roundReducer = (state: RoundState, action: RoundAction): RoundState => {
  switch (action.type) {
    case 'LOAD_STATE':
      return action.payload;

    case 'START_ROUND': {
      const { golferName, gender, course } = action.payload;
      const firstHole = getInitialHole(0, course);
      return {
        ...emptyState,
        golferName,
        gender,
        course,
        holes: [firstHole],
        currentHoleIndex: 0,
        activeShotIndex: 0,
        isRoundCompleted: false,
      };
    }

    case 'UPDATE_YARDAGE': {
      if (state.isRoundCompleted || state.holes[state.currentHoleIndex]?.shots.length > 1) {
        return state;
      }
      const newHoles = [...state.holes];
      const currentHole = { ...newHoles[state.currentHoleIndex] };
      currentHole.yardage = action.payload;
      if (currentHole.shots.length === 1) {
        currentHole.shots = [{ ...currentHole.shots[0], startDistance: action.payload }];
      }
      newHoles[state.currentHoleIndex] = currentHole;

      // Remember it on the course snapshot so the card fills in as the round goes.
      const courseHoles = state.course.holes.map((h, i) =>
        i === state.currentHoleIndex ? { ...h, yardage: action.payload } : h
      );
      return { ...state, holes: newHoles, course: { ...state.course, holes: courseHoles } };
    }

    case 'UPDATE_PAR': {
      if (state.isRoundCompleted) return state;
      const par = action.payload;
      if (par < 3 || par > 6) return state;
      const newHoles = [...state.holes];
      newHoles[state.currentHoleIndex] = { ...newHoles[state.currentHoleIndex], par };
      const courseHoles = state.course.holes.map((h, i) =>
        i === state.currentHoleIndex ? { ...h, par } : h
      );
      return { ...state, holes: newHoles, course: { ...state.course, holes: courseHoles } };
    }

    case 'ADD_SHOT': {
      const newHoles = [...state.holes];
      let currentHole = { ...newHoles[state.currentHoleIndex] };
      const lastShot = currentHole.shots[currentHole.shots.length - 1];

      const newShot: Shot = {
        shotNumber: currentHole.shots.length + 1,
        lie: lastShot.lie === 'Green' ? 'Green' : 'Fairway',
        startDistance: BLANK_DISTANCE,
        club: lastShot.lie === 'Green' ? 'Putter' : undefined,
      };

      currentHole.shots = [...currentHole.shots, newShot];
      currentHole = calculateStrokesGainedForHole(currentHole, state.gender);
      newHoles[state.currentHoleIndex] = currentHole;
      return {
        ...state,
        holes: newHoles,
        activeShotIndex: currentHole.shots.length - 1
      };
    }

    case 'UPDATE_SHOT': {
      const { shotIndex, shot } = action.payload;
      const newHoles = [...state.holes];
      let currentHole = { ...newHoles[state.currentHoleIndex] };
      const newShots = [...currentHole.shots];

      // `units` only says how to read the incoming distance. It is not part
      // of a shot, so it must not be stored (or saved) with one.
      const { units, ...patch } = shot;
      let updatedShotData: Shot = { ...newShots[shotIndex], ...patch };

      if (patch.startDistance !== undefined) {
        const distNum = typeof patch.startDistance === 'string' ? parseFloat(patch.startDistance) : patch.startDistance;
        if (!isNaN(distNum)) {
          if (distNum <= 0) {
            // Zero is reserved for the in-the-hole marker, so a stroke can
            // never be stored at zero. Treat it as "not entered".
            updatedShotData.startDistance = BLANK_DISTANCE;
          } else if (units) {
            updatedShotData.startDistance = units === 'feet' ? distNum / 3 : distNum;
          } else {
            updatedShotData.startDistance = distNum;
          }
        }
      }

      newShots[shotIndex] = updatedShotData;
      currentHole.shots = newShots;
      currentHole = calculateStrokesGainedForHole(currentHole, state.gender);

      newHoles[state.currentHoleIndex] = currentHole;
      return { ...state, holes: newHoles };
    }

    case 'REMOVE_SHOT': {
      const shotIndex = action.payload;
      const newHoles = [...state.holes];
      const currentHole = { ...newHoles[state.currentHoleIndex] };
      if (currentHole.shots.length <= 1 || shotIndex < 0 || shotIndex >= currentHole.shots.length) {
        return state;
      }
      const newShots = currentHole.shots
        .filter((_, i) => i !== shotIndex)
        .map((shot, i) => ({ ...shot, shotNumber: i + 1 }));
      currentHole.shots = newShots;
      if (currentHole.shots.every((s) => s.startDistance !== 0)) {
        currentHole.isCompleted = false;
      }
      const updatedHole = calculateStrokesGainedForHole(currentHole, state.gender);
      newHoles[state.currentHoleIndex] = updatedHole;
      let newActiveIndex = state.activeShotIndex;
      if (state.activeShotIndex === shotIndex) {
        newActiveIndex = Math.max(0, shotIndex - 1);
      } else if (state.activeShotIndex > shotIndex) {
        newActiveIndex = state.activeShotIndex - 1;
      }
      return { ...state, holes: newHoles, activeShotIndex: newActiveIndex };
    }

    case 'HOLE_OUT': {
      const newHoles = [...state.holes];
      let currentHole = { ...newHoles[state.currentHoleIndex] };

      if (currentHole.shots[currentHole.shots.length - 1]?.startDistance === 0) {
        return state;
      }

      currentHole.shots = [
        ...currentHole.shots,
        { shotNumber: currentHole.shots.length + 1, startDistance: 0, lie: 'Green' },
      ];

      currentHole.isCompleted = true;
      currentHole = calculateStrokesGainedForHole(currentHole, state.gender);
      newHoles[state.currentHoleIndex] = currentHole;

      return {
        ...state,
        holes: newHoles,
        activeShotIndex: currentHole.shots.length - 1
      };
    }

    case 'PREVIOUS_HOLE': {
      const prevHoleIndex = state.currentHoleIndex - 1;
      if (prevHoleIndex < 0) return state;
      return {
        ...state,
        currentHoleIndex: prevHoleIndex,
        activeShotIndex: landingShotIndex(state.holes[prevHoleIndex]),
      };
    }

    case 'NEXT_HOLE': {
      const nextHoleIndex = state.currentHoleIndex + 1;
      if (nextHoleIndex >= state.course.holeCount) {
        return { ...state, isRoundCompleted: true };
      }

      const newHoles = [...state.holes];
      if (!newHoles[nextHoleIndex]) {
        newHoles[nextHoleIndex] = getInitialHole(nextHoleIndex, state.course);
      }

      return {
        ...state,
        holes: newHoles,
        currentHoleIndex: nextHoleIndex,
        activeShotIndex: landingShotIndex(newHoles[nextHoleIndex]),
      };
    }

    case 'SET_ACTIVE_SHOT': {
      return { ...state, activeShotIndex: action.payload };
    }

    case 'END_ROUND': {
      return { ...state, isRoundCompleted: true };
    }

    // Back from the summary into the round, on the hole it was left on.
    case 'RESUME_ROUND': {
      if (!state.golferName || state.holes.length === 0) return state;
      const index = Math.min(state.currentHoleIndex, state.holes.length - 1);
      return {
        ...state,
        isRoundCompleted: false,
        currentHoleIndex: index,
        activeShotIndex: landingShotIndex(state.holes[index]),
      };
    }

    // Undo "holed out": drop the in-the-hole marker so more shots can be added.
    case 'REOPEN_HOLE': {
      const hole = state.holes[state.currentHoleIndex];
      if (!hole?.isCompleted || hole.shots.length < 2) return state;
      const reopened = calculateStrokesGainedForHole(
        { ...hole, shots: hole.shots.slice(0, -1), isCompleted: false },
        state.gender
      );
      const newHoles = [...state.holes];
      newHoles[state.currentHoleIndex] = reopened;
      return { ...state, holes: newHoles, activeShotIndex: reopened.shots.length - 1 };
    }

    case 'RESET_ROUND': {
      return emptyState;
    }

    default:
      return state;
  }
};


const RoundContext = createContext<{
  state: RoundState;
  dispatch: React.Dispatch<RoundAction>;
} | undefined>(undefined);

export const RoundProvider = ({ children }: { children: ReactNode }) => {
  const [state, dispatch] = useReducer(roundReducer, emptyState);

  useEffect(() => {
    try {
      const savedState = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (savedState) {
        const parsed = JSON.parse(savedState);
        // Only restore rounds that carry a course, so older shapes can't crash the app.
        if (parsed?.course?.holeCount) {
          dispatch({ type: 'LOAD_STATE', payload: parsed });
        } else {
          localStorage.removeItem(LOCAL_STORAGE_KEY);
        }
      }
    } catch (error) {
      console.error('Failed to parse state from localStorage', error);
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    if (state.golferName) {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
    } else {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    }
  }, [state]);


  return (
    <RoundContext.Provider value={{ state, dispatch }}>
      {children}
    </RoundContext.Provider>
  );
};

export const useRound = () => {
  const context = useContext(RoundContext);
  if (context === undefined) {
    throw new Error('useRound must be used within a RoundProvider');
  }
  return context;
};
