import { addDays, dayDiff, weekKey } from './dates';

export interface StreakSummary {
  /** Consecutive practice days, bridging at most one missed day per calendar week. */
  current: number;
  best: number;
  /** Distinct practice days ever. Never reduced by a missed day. */
  totalDays: number;
  practicedToday: boolean;
  /** True when a missed day could still be bridged this week. */
  graceAvailable: boolean;
  /** Streak is alive only because a rest day is being used; practising today keeps it. */
  usingRestDay: boolean;
}

/**
 * Practice days are local dates on which a lesson or 60s+ practice was completed.
 * Rule: a gap of exactly one missing day is forgiven once per Monday-based week (a "rest day").
 * Any longer gap, or a second gap in the same week, starts a new chain.
 * Total practice days and best streak are preserved across breaks.
 */
export function computeStreaks(practiceDates: string[], today: string): StreakSummary {
  const days = Array.from(new Set(practiceDates)).sort();
  if (days.length === 0) {
    return { current: 0, best: 0, totalDays: 0, practicedToday: false, graceAvailable: true, usingRestDay: false };
  }

  let run = 0;
  let best = 0;
  let graceWeeks = new Set<string>();
  let prev: string | null = null;
  for (const d of days) {
    if (prev === null) {
      run = 1;
    } else {
      const gap = dayDiff(prev, d);
      if (gap === 1) {
        run += 1;
      } else if (gap === 2 && !graceWeeks.has(weekKey(addDays(prev, 1)))) {
        graceWeeks.add(weekKey(addDays(prev, 1)));
        run += 1;
      } else {
        run = 1;
        graceWeeks = new Set();
      }
    }
    best = Math.max(best, run);
    prev = d;
  }

  const last = days[days.length - 1];
  const sinceLast = dayDiff(last, today);
  const missedDay = addDays(last, 1);
  const graceFree = !graceWeeks.has(weekKey(missedDay));

  let alive = sinceLast <= 1;
  let usingRestDay = false;
  if (sinceLast === 2 && graceFree) {
    alive = true;
    usingRestDay = true;
  }
  const graceAvailable = !graceWeeks.has(weekKey(today));

  return {
    current: alive ? run : 0,
    best,
    totalDays: days.length,
    practicedToday: last === today,
    graceAvailable,
    usingRestDay,
  };
}
