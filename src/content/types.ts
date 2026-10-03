export type Lang = 'en' | 'hi';
export type Localized = { en: string; hi?: string };

export type EditorialStatus = 'draft-unreviewed' | 'in-review' | 'approved';
export type RightsStatus = 'placeholder' | 'cleared' | 'pending';

/** Canonical verse record. Lessons and episodes point at it by id; many items may share one verse. */
export interface Shlok {
  id: string; // e.g. "BG-2-47"
  canonicalReference: string; // "Bhagavad Gita 2.47"
  chapter: number;
  verse: number;
  devanagari: string;
  transliteration: string;
  /** Plain-language gloss. NOT a published translation; replaced once a source edition is chosen. */
  translation: string;
  sourceEdition: string;
  translator: string;
  rightsStatus: RightsStatus;
  editorialStatus: EditorialStatus;
}

/** One narrated unit. Captions are derived from these beats (see narration.ts). */
export interface NarrationBeats {
  coldOpen: string;
  context: string;
  explain: string;
  apply: string;
  practice?: string;
  close: string;
}

export interface ExerciseChoice {
  id: string;
  text: string;
  feedback: string;
  /** Only used for formative feedback; never a score of faith or worth. */
  correct?: boolean;
}

export interface Exercise {
  id: string;
  prompt: string;
  choices: ExerciseChoice[]; // an "I'm not sure" option is always appended by the UI
  reflectionPrompt: string;
  /** Short title for the reflection field in compact layouts. */
  reflectionShort?: string;
}

export interface Lesson {
  id: string;
  sequenceIndex: number; // 1-based
  title: Localized;
  lifeQuestion: Localized;
  verseId: string;
  durationSeconds: number;
  objective: string;
  contextNote: string;
  keyTerms: { term: string; meaning: string }[];
  narration: NarrationBeats;
  takeaway: Localized;
  badge: string;
  exercise: Exercise;
  artwork: string; // key into artwork palette
  editorialStatus: EditorialStatus;
  rightsStatus: RightsStatus;
  /** Languages for which approved captions exist. Primary-language publication needs one. */
  captionLanguages: Lang[];
}

export type EpisodeFormat = 'story' | 'shlok' | 'reflection';

export interface Episode {
  id: string;
  collectionId: string;
  title: Localized;
  synopsis: string;
  format: EpisodeFormat;
  durationSeconds: number; // nominal length of the finished episode
  previewSeconds: number; // length of the placeholder narration we can actually play
  sourceVerses: string[]; // human-readable references
  verseId?: string;
  credit: string;
  contentNote?: string;
  free: boolean;
  narration: NarrationBeats;
  artwork: string;
  editorialStatus: EditorialStatus;
  rightsStatus: RightsStatus;
  captionLanguages: Lang[];
}

export interface Collection {
  id: string;
  title: Localized;
  question: Localized;
  guardrail: string;
  artwork: string;
  episodeIds: string[];
}

export interface Caption {
  start: number;
  end: number;
  text: string;
  kind: 'beat' | 'shlok';
}
