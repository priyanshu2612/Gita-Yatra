import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../supabase';
import { applyRemoteContent } from './index';

const CACHE_KEY = 'gy.content.v1';

/**
 * Applies cached remote content immediately (fast, offline-safe), then refreshes the cache from
 * Supabase in the background. Fresh content shows on the next launch, so screens never change
 * under the user mid-session. Any failure silently leaves the bundled seed content in place.
 */
export async function loadContent() {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (raw) applyRemoteContent(JSON.parse(raw));
  } catch {
    /* ignore corrupt cache */
  }
  refreshContentCache();
}

async function refreshContentCache() {
  if (!supabase) return;
  try {
    const { data, error } = await supabase
      .from('content_items')
      .select('kind,id,sort_index,data')
      .eq('published', true)
      .limit(5000);
    if (error || !data?.length) return;
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* offline */
  }
}
