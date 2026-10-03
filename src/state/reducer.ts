import { collections, getLesson } from '../content';
import { AppState, ContentReport, initialState, LessonProgress, Prefs, SavedItem, Subscription } from './types';

export interface Stamp {
  iso: string; // UTC instant
  date: string; // local calendar date YYYY-MM-DD
  tz: number; // offset minutes at that instant
}

export type Action =
  | { type: 'HYDRATE'; state: Partial<AppState> | null }
  | { type: 'SET_PREFS'; prefs: Partial<Prefs> }
  | { type: 'COMPLETE_ONBOARDING'; stamp: Stamp }
  | { type: 'LESSON_POSITION'; lessonId: string; position: number }
  | { type: 'LESSON_EXERCISE'; lessonId: string; choiceId: string }
  | { type: 'COMPLETE_LESSON'; lessonId: string; mode: LessonProgress['completionMode']; stamp: Stamp }
  | { type: 'EPISODE_POSITION'; episodeId: string; position: number }
  | { type: 'COMPLETE_EPISODE'; episodeId: string; stamp: Stamp }
  | { type: 'TOGGLE_SAVED'; item: Omit<SavedItem, 'createdAt'>; stamp: Stamp }
  | { type: 'SAVE_REFLECTION'; lessonId: string; text: string; stamp: Stamp }
  | { type: 'RECORD_PRACTICE'; activityId: string; stamp: Stamp }
  | { type: 'MARK_REVIEWED'; lessonId: string; stamp: Stamp }
  | { type: 'SET_SUBSCRIPTION'; subscription: Subscription }
  | { type: 'SEEN_LESSON5_PAYWALL' }
  | { type: 'ADD_REPORT'; report: ContentReport }
  | { type: 'RESET_ALL' };

/** Adds a qualifying activity to the practice calendar exactly once (keyed by activity id). */
function withPractice(state: AppState, activityId: string, stamp: Stamp): AppState {
  if (state.practice.some((p) => p.activityIds.includes(activityId))) return state;
  const existing = state.practice.find((p) => p.localDate === stamp.date);
  const practice = existing
    ? state.practice.map((p) => (p === existing ? { ...p, activityIds: [...p.activityIds, activityId] } : p))
    : [
        ...state.practice,
        { localDate: stamp.date, tzOffsetMin: stamp.tz, firstAtUtc: stamp.iso, activityIds: [activityId] },
      ];
  return { ...state, practice };
}

function withMilestones(state: AppState, stamp: Stamp): AppState {
  const m = { ...state.milestones };
  const earn = (id: string, cond: boolean) => {
    if (cond && !m[id]) m[id] = stamp.iso;
  };
  earn('first-lesson', Object.values(state.lessons).some((l) => l.state === 'completed'));
  earn('seven-days', state.practice.length >= 7);
  earn('first-saved', state.saved.some((s) => s.type === 'shlok'));
  earn(
    'first-theme',
    collections.some((c) => c.episodeIds.every((id) => state.episodes[id]?.completed)),
  );
  return Object.keys(m).length === Object.keys(state.milestones).length ? state : { ...state, milestones: m };
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'HYDRATE': {
      const s = action.state;
      if (!s) return { ...state, hydrated: true };
      return {
        ...state,
        ...s,
        prefs: { ...state.prefs, ...s.prefs, reminder: { ...state.prefs.reminder, ...s.prefs?.reminder } },
        hydrated: true,
      };
    }
    case 'SET_PREFS':
      return {
        ...state,
        prefs: {
          ...state.prefs,
          ...action.prefs,
          reminder: { ...state.prefs.reminder, ...action.prefs.reminder },
        },
      };
    case 'COMPLETE_ONBOARDING':
      return { ...state, onboarded: true, startedOn: state.startedOn ?? action.stamp.date };
    case 'LESSON_POSITION': {
      const cur = state.lessons[action.lessonId];
      if (cur?.state === 'completed') return state; // replays never regress a completed lesson
      return {
        ...state,
        lessons: {
          ...state.lessons,
          [action.lessonId]: { ...cur, state: 'in-progress', position: action.position },
        },
      };
    }
    case 'LESSON_EXERCISE': {
      const cur = state.lessons[action.lessonId] ?? { state: 'in-progress' as const, position: 0 };
      return {
        ...state,
        lessons: { ...state.lessons, [action.lessonId]: { ...cur, exercise: { choiceId: action.choiceId } } },
      };
    }
    case 'COMPLETE_LESSON': {
      const cur = state.lessons[action.lessonId];
      if (cur?.state === 'completed') return state; // idempotent: no double reward or streak day
      const lesson = getLesson(action.lessonId);
      if (!lesson) return state;
      let next: AppState = {
        ...state,
        lessons: {
          ...state.lessons,
          [action.lessonId]: {
            ...cur,
            state: 'completed',
            position: lesson.durationSeconds,
            completedAt: action.stamp.iso,
            completionMode: action.mode,
            completionKey: `lesson:${action.lessonId}`,
          },
        },
        badges: state.badges[lesson.badge] ? state.badges : { ...state.badges, [lesson.badge]: action.stamp.iso },
      };
      next = withPractice(next, `lesson:${action.lessonId}`, action.stamp);
      return withMilestones(next, action.stamp);
    }
    case 'EPISODE_POSITION': {
      const cur = state.episodes[action.episodeId];
      if (cur?.completed) return state;
      return {
        ...state,
        episodes: { ...state.episodes, [action.episodeId]: { completed: false, position: action.position } },
      };
    }
    case 'COMPLETE_EPISODE': {
      if (state.episodes[action.episodeId]?.completed) return state;
      const next: AppState = {
        ...state,
        episodes: { ...state.episodes, [action.episodeId]: { completed: true, position: 0 } },
      };
      return withMilestones(next, action.stamp);
    }
    case 'TOGGLE_SAVED': {
      const exists = state.saved.some((s) => s.id === action.item.id && s.type === action.item.type);
      const saved = exists
        ? state.saved.filter((s) => !(s.id === action.item.id && s.type === action.item.type))
        : [{ ...action.item, createdAt: action.stamp.iso }, ...state.saved];
      return withMilestones({ ...state, saved }, action.stamp);
    }
    case 'SAVE_REFLECTION': {
      const text = action.text.trim();
      const reflections = { ...state.reflections };
      if (text) reflections[action.lessonId] = { text, updatedAt: action.stamp.iso };
      else delete reflections[action.lessonId];
      return { ...state, reflections };
    }
    case 'RECORD_PRACTICE':
      return withMilestones(withPractice(state, action.activityId, action.stamp), action.stamp);
    case 'MARK_REVIEWED':
      return { ...state, reviewed: { ...state.reviewed, [action.lessonId]: action.stamp.iso } };
    case 'SET_SUBSCRIPTION':
      return { ...state, subscription: action.subscription };
    case 'SEEN_LESSON5_PAYWALL':
      return { ...state, seenPaywallForLesson5: true };
    case 'ADD_REPORT':
      return { ...state, reports: [action.report, ...state.reports] };
    case 'RESET_ALL':
      return { ...initialState, hydrated: true };
    default:
      return state;
  }
}
