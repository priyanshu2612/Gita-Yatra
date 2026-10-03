import { supabase, getDeviceId } from './supabase';
import type { AppState } from './state/types';

/**
 * Cloud backup of progress, keyed by a per-install device id (no account yet, so this is a backup,
 * not cross-device sync). Private reflections and subscription state are never uploaded.
 */
export async function pushState(state: AppState): Promise<void> {
  if (!supabase || !state.hydrated || !state.prefs.cloudSyncOptIn) return;
  const { hydrated, reflections, subscription, ...shareable } = state;
  try {
    await supabase.rpc('upsert_device_state', { p_device_id: await getDeviceId(), p_state: shareable });
  } catch {
    /* offline; the next change retries */
  }
}

export async function deleteCloudData(): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.rpc('delete_device_data', { p_device_id: await getDeviceId() });
  } catch {
    /* best effort */
  }
}
