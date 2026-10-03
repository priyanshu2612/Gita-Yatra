import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { collections, episodes, getEpisode, loc } from '../../content';
import { episodeArt } from '../../content/episodeArt';
import { freeEpisodesRemaining } from '../../logic/entitlement';
import { useStore } from '../../state/store';
import { pocketTokens, radius, space } from '../../theme';
import { EpisodeCard } from '../../ui/EpisodeCard';
import { useTr, useUiLang, useUiStyle } from '../../ui/hooks';
import { PocketScrim, SoftBlur } from '../../ui/pocket';
import { Artwork, Screen, SectionTitle, T } from '../../ui/kit';

export default function BhaktiGyan() {
  const router = useRouter();
  const tr = useTr();
  const lang = useUiLang();
  const pocket = useUiStyle() === 'POCKET_UI';
  const { completedEpisodes, entitlement } = useStore();
  const shelves = collections.map((col) => ({ col, eps: col.episodeIds.map((id) => getEpisode(id)!) }));

  // Featured: the first unfinished free episode, else the first episode.
  const featured = episodes.find((e) => e.free && !completedEpisodes.has(e.id)) ?? episodes[0];
  const remaining = freeEpisodesRemaining(completedEpisodes);
  const open = (id: string) => router.push({ pathname: '/episode/[id]', params: { id } });

  return (
    <Screen tabbed>
      <T v="display" style={{ marginTop: space.md }} accessibilityRole="header">
        {tr('Bhakti Gyan', 'भक्ति ज्ञान')}
      </T>
      {!entitlement.subscribed ? (
        <T v="caption" soft style={{ marginTop: space.sm }}>
          {tr(`${remaining} of 5 free episodes left`, `5 में से ${remaining} निःशुल्क एपिसोड शेष`)}
        </T>
      ) : null}

      {/* Featured */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tr('Featured', 'विशेष')}: ${loc(featured.title, lang)}`}
        onPress={() => open(featured.id)}
        style={[{ marginTop: space.lg }, pocket && { width: '80%', alignSelf: 'center' }]}
      >
        <Artwork kind={featured.artwork} image={episodeArt[featured.id]} height={pocket ? 288 : 200} radiusSize={pocket ? 12 : radius.lg} scrim={!pocket}>
          {pocket ? <PocketScrim /> : null}
          <View style={{ flex: 1, padding: space.lg, justifyContent: 'flex-end', alignItems: pocket ? 'center' : undefined }}>
            {pocket ? (
              <View style={styles.featTag}>
                <SoftBlur intensity={30} style={[StyleSheet.absoluteFill, { borderRadius: 999 }]} />
                <T v="caption" color={pocketTokens.glow} style={{ fontWeight: '500', letterSpacing: 1.4, textTransform: 'uppercase', fontSize: 10.5, lineHeight: 14 }}>
                  {tr('Featured', 'विशेष')}
                </T>
              </View>
            ) : (
              <T v="caption" onPrimary>
                {tr('Featured', 'विशेष')}
              </T>
            )}
            <T v="title" onPrimary center={pocket} style={pocket ? { marginTop: space.sm } : undefined}>
              {loc(featured.title, lang)}
            </T>
            <T v="small" onPrimary={!pocket} color={pocket ? 'rgba(255,255,255,0.6)' : undefined} numberOfLines={2} center={pocket} style={pocket ? { marginTop: 12, fontWeight: '400' } : undefined}>
              {featured.synopsis}
            </T>
          </View>
        </Artwork>
      </Pressable>

      {shelves.map(({ col, eps }) => (
          <View key={col.id}>
            <SectionTitle>{loc(col.title, lang)}</SectionTitle>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
              {eps.map((e) => (
                <EpisodeCard key={e.id} episode={e} width={236} onPress={() => open(e.id)} />
              ))}
            </ScrollView>
          </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  featTag: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', overflow: 'hidden', borderRadius: 999, borderWidth: 0.5, borderColor: pocketTokens.glow, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: 'rgba(0,0,0,0.35)' },
});
