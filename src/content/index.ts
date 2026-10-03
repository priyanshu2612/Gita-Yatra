import shloksSeed from './seed/shloks.v1.json';
import lessonsSeed from './seed/lessons.v1.json';
import librarySeed from './seed/library.v1.json';
import type { Collection, Episode, Lang, Lesson, Localized, Shlok } from './types';

/** Content is loaded through this module only, so a CMS/API can replace the seed files later. */
export const CONTENT_VERSION = {
  shloks: shloksSeed.version,
  lessons: lessonsSeed.version,
  library: librarySeed.version,
};

export const shloks = shloksSeed.shloks as Shlok[];
export const lessons = (lessonsSeed.lessons as Lesson[]).slice().sort((a, b) => a.sequenceIndex - b.sequenceIndex);
export const collections = librarySeed.collections as Collection[];
export const episodes = librarySeed.episodes as Episode[];

const shlokById = new Map(shloks.map((s) => [s.id, s]));
const lessonById = new Map(lessons.map((l) => [l.id, l]));
const episodeById = new Map(episodes.map((e) => [e.id, e]));
const collectionById = new Map(collections.map((c) => [c.id, c]));

export const getShlok = (id?: string) => (id ? shlokById.get(id) : undefined);
export const getLesson = (id: string) => lessonById.get(id);
export const getEpisode = (id: string) => episodeById.get(id);
export const getCollection = (id: string) => collectionById.get(id);

export const loc = (l: Localized, lang: Lang) => (lang === 'hi' && l.hi ? l.hi : l.en);

export const nextLesson = (id: string) => {
  const i = lessons.findIndex((l) => l.id === id);
  return i >= 0 ? lessons[i + 1] : undefined;
};

/** True for any content still awaiting editorial approval. Shown in dev builds only. */
export const isUnreviewed = (status: string) => status !== 'approved';

type Row = { kind: 'shlok' | 'lesson' | 'collection' | 'episode'; data: unknown; sort_index: number };

/**
 * Replaces seed content in place with rows fetched from Supabase (see remote.ts). Arrays and maps are
 * mutated rather than reassigned so existing imports stay valid. Kinds with no rows keep their seed.
 */
export function applyRemoteContent(rows: Row[]) {
  const pick = <T,>(kind: Row['kind']) =>
    rows.filter((r) => r.kind === kind).sort((a, b) => a.sort_index - b.sort_index).map((r) => r.data as T);
  const swap = <T extends { id: string }>(target: T[], map: Map<string, T>, next: T[]) => {
    if (!next.length) return;
    target.splice(0, target.length, ...next);
    map.clear();
    next.forEach((x) => map.set(x.id, x));
  };
  swap(shloks, shlokById, pick<Shlok>('shlok'));
  swap(lessons, lessonById, pick<Lesson>('lesson').sort((a, b) => a.sequenceIndex - b.sequenceIndex));
  swap(collections, collectionById, pick<Collection>('collection'));
  swap(episodes, episodeById, pick<Episode>('episode'));
}
