import { AnalyticsEvent, setAnalyticsAdapter } from './analytics';
import { supabase, getDeviceId } from './supabase';

const FLUSH_MS = 10_000;
const MAX_BATCH = 25;
let queue: AnalyticsEvent[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

async function flush() {
  timer = undefined;
  if (!supabase || !queue.length) return;
  const batch = queue.splice(0, MAX_BATCH);
  try {
    const device_id = await getDeviceId();
    const { error } = await supabase
      .from('analytics_events')
      .insert(batch.map((e) => ({ device_id, name: e.name, props: e.props, at: e.at })));
    if (error) throw error;
  } catch {
    queue = [...batch, ...queue].slice(0, 200); // keep for retry, bounded
  }
  if (queue.length) timer = setTimeout(flush, FLUSH_MS);
}

/** Sends events (already consent-gated and sanitised by analytics.ts) to Supabase in batches. */
export function startRemoteAnalytics() {
  if (!supabase) return;
  setAnalyticsAdapter({
    send(e) {
      queue.push(e);
      if (__DEV__) console.debug('[analytics]', e.name, e.props);
      if (!timer) timer = setTimeout(flush, FLUSH_MS);
    },
  });
}
