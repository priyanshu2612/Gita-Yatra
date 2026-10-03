import { Play } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { getCollection, loc } from '../content';
import { episodeArt } from '../content/episodeArt';
import type { Episode } from '../content/types';
import { radius, space } from '../theme';
import { useStore } from '../state/store';
import { useTheme, useTr, useUiLang, useUiStyle } from './hooks';
import { SoftBlur } from './pocket';
import { Artwork, Card, Icon, Pill, ProgressBar, T } from './kit';

export function durationLabel(seconds: number, tr: (en: string, hi: string) => string) {
  const m = Math.max(1, Math.round(seconds / 60));
  return tr(`${m} min`, `${m} मि.`);
}

export function EpisodeCard({ episode, onPress, width }: { episode: Episode; onPress: () => void; width?: number }) {
  const c = useTheme();
  const pocket = useUiStyle() === 'POCKET_UI';
  const tr = useTr();
  const lang = useUiLang();
  const { state, canOpenEpisode } = useStore();
  const access = canOpenEpisode(episode.id);
  const prog = state.episodes[episode.id];
  const theme = getCollection(episode.collectionId);
  const pct = prog ? (prog.completed ? 1 : prog.position / episode.previewSeconds) : 0;
  const free = episode.free;
  const label = [
    loc(episode.title, lang),
    theme ? loc(theme.title, lang) : '',
    durationLabel(episode.durationSeconds, tr),
    free ? tr('Free', 'निःशुल्क') : tr('Plus', 'प्लस'),
    !access.allowed ? tr('Locked', 'बंद') : '',
    prog?.completed ? tr('Completed', 'पूर्ण') : prog ? tr('In progress', 'जारी') : '',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Card onPress={onPress} label={label} style={[{ padding: 0, overflow: 'hidden' }, pocket && { borderRadius: 12 }, width ? { width } : undefined]}>
      <Artwork kind={episode.artwork} image={episodeArt[episode.id]} height={120} radiusSize={0}>
        <View style={styles.badges}>
          <Pill tone={free ? 'success' : 'primary'} label={free ? tr('Free', 'निःशुल्क') : tr('Plus', 'प्लस')} icon={free ? 'gift-outline' : access.allowed ? 'star-outline' : 'lock-closed-outline'} />
        </View>
        {pocket && free ? (
          <View pointerEvents="none" style={styles.playWrap}>
            <View style={styles.play}>
              <Play size={22} color="#FFFFFF" fill="#FFFFFF" strokeWidth={1.8} strokeLinejoin="round" />
            </View>
          </View>
        ) : null}
        <View style={[styles.dur, pocket && { overflow: 'hidden' }]}>
          {pocket ? <SoftBlur intensity={30} style={StyleSheet.absoluteFill} /> : null}
          <T v="caption" onPrimary>
            {durationLabel(episode.durationSeconds, tr)}
          </T>
        </View>
      </Artwork>
      <View style={{ padding: space.md }}>
        <T v="caption" soft numberOfLines={1} style={pocket ? { fontWeight: '400' } : undefined}>
          {theme ? loc(theme.title, lang) : ''}
        </T>
        <T v="heading" numberOfLines={2} style={{ marginTop: 2 }}>
          {loc(episode.title, lang)}
        </T>
        <View style={[styles.meta, pocket && { marginTop: space.xs * 2 }]}>
          <Icon name="book-outline" size={13} color={pocket ? 'rgba(255,255,255,0.42)' : c.inkSoft} />
          <T v="caption" soft numberOfLines={1} color={pocket ? 'rgba(255,255,255,0.45)' : undefined} style={[{ marginLeft: 4, flex: 1 }, pocket && { fontWeight: '400' }]}>
            {episode.sourceVerses[0]}
          </T>
          {pocket ? null : (
            <T v="caption" soft>
              EN
            </T>
          )}
        </View>
        {pct > 0 ? (
          <View style={{ marginTop: space.sm }}>
            <ProgressBar value={pct} label={tr('Progress', 'प्रगति')} />
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  playWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  play: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', paddingLeft: 2 },
  badges: { position: 'absolute', top: 8, left: 8 },
  dur: { position: 'absolute', right: 8, bottom: 8, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', marginTop: space.xs },
});
