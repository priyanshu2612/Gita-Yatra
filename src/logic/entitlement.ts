import { episodes, getEpisode, getLesson, lessons } from '../content';

export const FREE_LESSON_COUNT = 5;

export type Entitlement = { subscribed: boolean };

export type Access =
  | { allowed: true; reason: 'free' | 'subscribed' }
  | { allowed: false; reason: 'locked-paid' | 'locked-sequence' };

/**
 * Single source of truth for access. UI locks are derived from these functions, and screens
 * re-check on entry, so a stale list can never open paid content. A backend must repeat these
 * checks against validated store transactions.
 */
export function lessonAccess(lessonId: string, ent: Entitlement, completed: ReadonlySet<string>): Access {
  const lesson = getLesson(lessonId);
  if (!lesson) return { allowed: false, reason: 'locked-paid' };
  const isFree = lesson.sequenceIndex <= FREE_LESSON_COUNT;
  if (!isFree && !ent.subscribed) return { allowed: false, reason: 'locked-paid' };
  // Lessons are sequential: every earlier lesson must be completed first.
  const prev = getLessonBySequence(lesson.sequenceIndex - 1);
  if (prev && !completed.has(prev.id)) return { allowed: false, reason: 'locked-sequence' };
  return { allowed: true, reason: isFree ? 'free' : 'subscribed' };
}

const getLessonBySequence = (i: number) => lessons.find((l) => l.sequenceIndex === i);

export function episodeAccess(episodeId: string, ent: Entitlement): Access {
  const ep = getEpisode(episodeId);
  if (!ep) return { allowed: false, reason: 'locked-paid' };
  if (ep.free) return { allowed: true, reason: 'free' };
  return ent.subscribed ? { allowed: true, reason: 'subscribed' } : { allowed: false, reason: 'locked-paid' };
}

export const FREE_EPISODE_COUNT = episodes.filter((e) => e.free).length;

/** Free episodes are a fixed curated set, so "remaining" is the free ones not yet completed. */
export function freeEpisodesRemaining(completedEpisodeIds: ReadonlySet<string>) {
  return episodes.filter((e) => e.free && !completedEpisodeIds.has(e.id)).length;
}
