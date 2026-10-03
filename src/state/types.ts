import type { Lang } from '../content/types';
import { DEFAULT_UI_STYLE, UiStyle } from '../theme';

export type Intent = 'understand' | 'daily-pause' | 'bhakti' | 'life-themes';

export type AgeRange = '13-17' | '18-24' | '25-34' | '35-44' | '45-59' | '60+';
export type Profession = 'student' | 'working' | 'self-employed' | 'homemaker' | 'retired' | 'other';
export type Seeking = 'calm' | 'guidance' | 'understand' | 'devotion' | 'habit' | 'purpose';

export interface Prefs {
  uiStyle: UiStyle;
  uiLang: Lang;
  audioLang: Lang;
  captionsOn: boolean;
  captionLang: Lang;
  intent?: Intent;
  ageRange?: AgeRange;
  profession?: Profession;
  seeking: Seeking[];
  reminder: { enabled: boolean; hour: number; minute: number };
  reducedMotion: boolean;
  textScale: 1 | 1.15 | 1.3;
  analyticsConsent: boolean;
  cloudSyncOptIn: boolean;
  displayName: string;
}

export interface LessonProgress {
  state: 'in-progress' | 'completed';
  position: number;
  exercise?: { choiceId: string | 'unsure' | 'skipped' };
  completedAt?: string;
  completionMode?: 'video' | 'manual' | 'transcript';
  /** Idempotency key: the same completion can be replayed without double rewards. */
  completionKey?: string;
}

export interface EpisodeProgress {
  position: number;
  completed: boolean;
}

export interface SavedItem {
  id: string; // content id (shlok id, episode id or lesson id)
  type: 'shlok' | 'episode' | 'lesson';
  createdAt: string;
}

export interface PracticeDay {
  localDate: string;
  tzOffsetMin: number;
  firstAtUtc: string;
  activityIds: string[];
}

export interface Subscription {
  status: 'none' | 'pending' | 'active' | 'failed';
  productId?: string;
  transactionId?: string;
  startAt?: string;
  renewAt?: string;
  lastError?: string;
}

export interface ContentReport {
  id: string;
  contentId: string;
  issue: 'sanskrit' | 'translation' | 'reference' | 'sensitive' | 'audio-video' | 'other';
  note: string;
  at: string;
}

export interface AppState {
  hydrated: boolean;
  onboarded: boolean;
  startedOn?: string; // local date the Yatra began
  prefs: Prefs;
  lessons: Record<string, LessonProgress>;
  episodes: Record<string, EpisodeProgress>;
  saved: SavedItem[];
  reflections: Record<string, { text: string; updatedAt: string }>; // private; never sent to analytics
  practice: PracticeDay[];
  badges: Record<string, string>; // badge name -> earnedAt
  milestones: Record<string, string>; // milestone id -> earnedAt
  reviewed: Record<string, string>; // lessonId -> ISO date of last recall
  subscription: Subscription;
  seenPaywallForLesson5: boolean;
  reports: ContentReport[]; // queued on device until a support backend is connected
}

export const defaultPrefs: Prefs = {
  uiStyle: DEFAULT_UI_STYLE,
  uiLang: 'en',
  audioLang: 'en',
  captionsOn: true,
  captionLang: 'en',
  seeking: [],
  reminder: { enabled: false, hour: 7, minute: 30 },
  reducedMotion: false,
  textScale: 1,
  analyticsConsent: true,
  cloudSyncOptIn: false,
  displayName: '',
};

export const initialState: AppState = {
  hydrated: false,
  onboarded: false,
  prefs: defaultPrefs,
  lessons: {},
  episodes: {},
  saved: [],
  reflections: {},
  practice: [],
  badges: {},
  milestones: {},
  reviewed: {},
  subscription: { status: 'none' },
  seenPaywallForLesson5: false,
  reports: [],
};
