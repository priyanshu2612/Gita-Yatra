import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { setAnalyticsConsent, track } from '../analytics';
import { Access, Entitlement, episodeAccess, lessonAccess } from '../logic/entitlement';
import { localDateStr, tzOffsetMinutes } from '../logic/dates';
import { computeStreaks, StreakSummary } from '../logic/streak';
import { startRemoteAnalytics } from '../analyticsRemote';
import { loadContent } from '../content/remote';
import { pushState } from '../sync';
import { Action, reducer, Stamp } from './reducer';
import { AppState, initialState } from './types';

const STORAGE_KEY = 'gy.state.v1';

export const stampNow = (): Stamp => {
  const d = new Date();
  return { iso: d.toISOString(), date: localDateStr(d), tz: tzOffsetMinutes(d) };
};

interface Ctx {
  state: AppState;
  dispatch: React.Dispatch<Action>;
  entitlement: Entitlement;
  completedLessons: ReadonlySet<string>;
  completedEpisodes: ReadonlySet<string>;
  streak: StreakSummary;
  today: string;
  canOpenLesson: (id: string) => Access;
  canOpenEpisode: (id: string) => Access;
  completeLesson: (lessonId: string, mode: 'video' | 'manual' | 'transcript', elapsedSeconds?: number) => boolean;
  toggleSaved: (type: 'shlok' | 'episode' | 'lesson', id: string) => void;
  isSaved: (type: 'shlok' | 'episode' | 'lesson', id: string) => boolean;
}

const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Hydrate once. Progress is stored locally first; cloud sync is a later, opt-in layer.
  useEffect(() => {
    let alive = true;
    (async () => {
      startRemoteAnalytics();
      await loadContent();
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (alive) dispatch({ type: 'HYDRATE', state: raw ? JSON.parse(raw) : null });
      } catch {
        if (alive) dispatch({ type: 'HYDRATE', state: null });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Persist after hydration. Writes are debounced so frequent position updates stay cheap.
  useEffect(() => {
    if (!state.hydrated) return;
    const t = setTimeout(() => {
      const { hydrated, ...rest } = state;
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(rest)).catch(() => {});
    }, 400);
    const cloud = setTimeout(() => pushState(state), 5000);
    return () => {
      clearTimeout(t);
      clearTimeout(cloud);
    };
  }, [state]);

  useEffect(() => {
    setAnalyticsConsent(state.prefs.analyticsConsent);
  }, [state.prefs.analyticsConsent]);

  const entitlement = useMemo<Entitlement>(() => ({ subscribed: state.subscription.status === 'active' }), [state.subscription.status]);

  const completedLessons = useMemo(
    () => new Set(Object.entries(state.lessons).filter(([, p]) => p.state === 'completed').map(([id]) => id)),
    [state.lessons],
  );
  const completedEpisodes = useMemo(
    () => new Set(Object.entries(state.episodes).filter(([, p]) => p.completed).map(([id]) => id)),
    [state.episodes],
  );

  const today = localDateStr();
  const streak = useMemo(() => computeStreaks(state.practice.map((p) => p.localDate), today), [state.practice, today]);

  const canOpenLesson = useCallback(
    (id: string) => lessonAccess(id, entitlement, completedLessons),
    [entitlement, completedLessons],
  );
  const canOpenEpisode = useCallback((id: string) => episodeAccess(id, entitlement), [entitlement]);

  /** Returns true only when this call produced the completion (false for duplicates/replays). */
  const completeLesson = useCallback<Ctx['completeLesson']>((lessonId, mode, elapsedSeconds = 0) => {
    const before = stateRef.current;
    if (before.lessons[lessonId]?.state === 'completed') return false;
    const prevStreak = computeStreaks(before.practice.map((p) => p.localDate), localDateStr());
    const stamp = stampNow();
    dispatch({ type: 'COMPLETE_LESSON', lessonId, mode, stamp });
    const dates = [...before.practice.map((p) => p.localDate), stamp.date];
    const nextStreak = computeStreaks(dates, stamp.date);
    track('lesson_completed', {
      lesson_id: lessonId,
      completion_mode: mode,
      elapsed_seconds: Math.round(elapsedSeconds),
      completion_date_local: stamp.date,
    });
    if (nextStreak.current !== prevStreak.current) {
      track('streak_updated', {
        old_count: prevStreak.current,
        new_count: nextStreak.current,
        grace_used: nextStreak.usingRestDay,
        local_date: stamp.date,
      });
    }
    return true;
  }, []);

  const toggleSaved = useCallback<Ctx['toggleSaved']>((type, id) => {
    const existed = stateRef.current.saved.some((s) => s.id === id && s.type === type);
    dispatch({ type: 'TOGGLE_SAVED', item: { id, type }, stamp: stampNow() });
    if (!existed) track('content_saved', { content_id: id, content_type: type });
  }, []);
  const isSaved = useCallback<Ctx['isSaved']>(
    (type, id) => state.saved.some((s) => s.id === id && s.type === type),
    [state.saved],
  );

  const value = useMemo<Ctx>(
    () => ({
      state,
      dispatch,
      entitlement,
      completedLessons,
      completedEpisodes,
      streak,
      today,
      canOpenLesson,
      canOpenEpisode,
      completeLesson,
      toggleSaved,
      isSaved,
    }),
    [state, entitlement, completedLessons, completedEpisodes, streak, today, canOpenLesson, canOpenEpisode, completeLesson, toggleSaved, isSaved],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

export const STORAGE_KEYS = { state: STORAGE_KEY };
