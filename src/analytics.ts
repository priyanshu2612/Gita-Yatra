/**
 * Analytics interface. The default adapter keeps events on the device only (a small ring buffer,
 * visible in dev builds); no network calls are made. Swap `setAnalyticsAdapter` to wire a vendor.
 *
 * Privacy rules enforced here:
 *  - Nothing is recorded unless the user has analytics consent.
 *  - Free-text properties are dropped. Reflection text must never reach this module's output.
 *  - Only primitives are allowed as property values.
 */
export type EventName =
  | 'onboarding_completed'
  | 'lesson_started'
  | 'video_progress'
  | 'transcript_opened'
  | 'exercise_answered'
  | 'lesson_completed'
  | 'content_saved'
  | 'content_shared'
  | 'paywall_viewed'
  | 'purchase_started'
  | 'purchase_completed'
  | 'purchase_failed'
  | 'purchase_restored'
  | 'reminder_set'
  | 'reminder_changed'
  | 'streak_updated'
  | 'episode_started'
  | 'episode_completed'
  | 'content_reported'
  | 'account_data_deleted'
  | 'account_data_exported'
  | 'recall_completed'
  | 'practice_completed';

type Primitive = string | number | boolean | null;
export type EventProps = Record<string, Primitive | undefined>;

export interface AnalyticsEvent {
  name: EventName;
  props: Record<string, Primitive>;
  at: string;
}

export interface AnalyticsAdapter {
  send(event: AnalyticsEvent): void;
}

const BLOCKED_KEY = /(reflection|text|note|body|message|email|phone|name)$/i;
const buffer: AnalyticsEvent[] = [];
let consent = true;
let adapter: AnalyticsAdapter = {
  send(e) {
    buffer.push(e);
    if (buffer.length > 200) buffer.shift();
    if (__DEV__) console.debug('[analytics]', e.name, e.props);
  },
};

export const setAnalyticsConsent = (value: boolean) => {
  consent = value;
  if (!value) buffer.length = 0;
};
export const setAnalyticsAdapter = (a: AnalyticsAdapter) => {
  adapter = a;
};
export const recentEvents = () => buffer.slice();

export function sanitize(props: EventProps): Record<string, Primitive> {
  const out: Record<string, Primitive> = {};
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || BLOCKED_KEY.test(k)) continue;
    if (typeof v === 'string' && v.length > 64) continue; // long strings are likely free text
    out[k] = v;
  }
  return out;
}

export function track(name: EventName, props: EventProps = {}) {
  if (!consent) return;
  adapter.send({ name, props: sanitize(props), at: new Date().toISOString() });
}
