import { useRouter } from 'expo-router';
import { FONT } from '../../fonts';
import React, { useMemo, useState } from 'react';
import { Pressable, Share, StyleSheet, TextInput, View } from 'react-native';
import { track } from '../../analytics';
import { getEpisode, getLesson, getShlok, loc } from '../../content';
import { stampNow, useStore } from '../../state/store';
import { radius, space } from '../../theme';
import { useTheme, useTr, useUiLang } from '../../ui/hooks';
import { Button, Card, EmptyState, Icon, Row, Screen, SectionTitle, T } from '../../ui/kit';

export default function Saved() {
  const router = useRouter();
  const c = useTheme();
  const tr = useTr();
  const lang = useUiLang();
  const { state, toggleSaved, dispatch } = useStore();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const shloks = useMemo(
    () =>
      state.saved
        .filter((s) => s.type === 'shlok')
        .map((s) => getShlok(s.id))
        .filter((s): s is NonNullable<typeof s> => !!s)
        .filter((s) => !q || `${s.canonicalReference} ${s.transliteration} ${s.translation}`.toLowerCase().includes(q)),
    [state.saved, q],
  );
  const videos = useMemo(
    () =>
      state.saved
        .filter((s) => s.type === 'episode' || s.type === 'lesson')
        .map((s) => ({ s, item: s.type === 'episode' ? getEpisode(s.id) : getLesson(s.id) }))
        .filter((x) => x.item)
        .filter((x) => !q || loc(x.item!.title, lang).toLowerCase().includes(q) || loc(x.item!.title, 'en').toLowerCase().includes(q)),
    [state.saved, q, lang],
  );
  const reflections = useMemo(
    () =>
      Object.entries(state.reflections)
        .map(([lessonId, r]) => ({ lessonId, r, lesson: getLesson(lessonId) }))
        .filter((x) => x.lesson)
        .filter((x) => !q || x.r.text.toLowerCase().includes(q) || loc(x.lesson!.title, 'en').toLowerCase().includes(q))
        .sort((a, b) => (a.r.updatedAt < b.r.updatedAt ? 1 : -1)),
    [state.reflections, q],
  );

  const nothingSaved = state.saved.length === 0 && Object.keys(state.reflections).length === 0;
  const nothingFound = !nothingSaved && shloks.length + videos.length + reflections.length === 0;

  const shareShlok = async (id: string) => {
    const s = getShlok(id);
    if (!s) return;
    try {
      const res = await Share.share({ message: `${s.devanagari}\n— ${s.canonicalReference}\n\n${tr('From Gita Yatra. Translations and readings vary by tradition.', 'गीता यात्रा से। अनुवाद और व्याख्याएँ परंपरा के अनुसार भिन्न होती हैं।')}` });
      track('content_shared', { content_id: id, content_type: 'shlok', channel: res.action === Share.sharedAction ? 'share_sheet' : 'dismissed', share_sheet_opened: true });
    } catch {
      /* dismissed */
    }
  };

  return (
    <Screen tabbed>
      <T v="display" style={{ marginTop: space.md }} accessibilityRole="header">
        {tr('Saved', 'सहेजा')}
      </T>
      <T v="body" soft style={{ marginTop: 2 }}>
        {tr('Your shloks, videos and private reflections.', 'आपके श्लोक, वीडियो और निजी चिंतन।')}
      </T>

      {nothingSaved ? (
        <EmptyState
          icon="bookmark-outline"
          title={tr('Nothing saved yet', 'अभी कुछ सहेजा नहीं गया')}
          body={tr('Save a shlok after a lesson, or a Bhakti Gyan episode, and it will live here.', 'किसी पाठ के बाद श्लोक, या भक्ति ज्ञान का एपिसोड सहेजें, वह यहाँ रहेगा।')}
          action={<Button label={tr('Go to your Yatra', 'अपनी यात्रा पर जाएँ')} onPress={() => router.push('/')} />}
        />
      ) : (
        <>
          <View style={[styles.search, { borderColor: c.line, backgroundColor: c.surface }]}>
            <Icon name="search" size={18} color={c.inkSoft} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={tr('Search saved items', 'सहेजी सामग्री खोजें')}
              placeholderTextColor={c.inkSoft}
              accessibilityLabel={tr('Search saved items', 'सहेजी सामग्री खोजें')}
              style={{ flex: 1, marginLeft: 8, color: c.ink, fontSize: 16, fontFamily: FONT.regular, paddingVertical: 10 }}
              returnKeyType="search"
            />
          </View>

          {nothingFound ? (
            <EmptyState icon="search-outline" title={tr('No matches', 'कोई मिलान नहीं')} body={tr('Try different words.', 'अलग शब्द आज़माएँ।')} />
          ) : null}

          {shloks.length > 0 ? (
            <>
              <SectionTitle>{tr('Shloks', 'श्लोक')}</SectionTitle>
              <View style={{ gap: space.md }}>
                {shloks.map((s) => (
                  <Card key={s.id}>
                    <T v="caption" soft>{s.canonicalReference}</T>
                    <T v="sanskrit" style={{ marginTop: 4 }} accessibilityLanguage="sa">{s.devanagari}</T>
                    <T v="small" soft style={{ marginTop: space.sm }}>{s.translation}</T>
                    <Row style={{ gap: space.sm, marginTop: space.md }}>
                      <Button small kind="secondary" icon="share-outline" label={tr('Share', 'साझा करें')} onPress={() => shareShlok(s.id)} />
                      <Button small kind="ghost" icon="trash-outline" label={tr('Remove', 'हटाएँ')} onPress={() => toggleSaved('shlok', s.id)} />
                    </Row>
                  </Card>
                ))}
              </View>
            </>
          ) : null}

          {videos.length > 0 ? (
            <>
              <SectionTitle>{tr('Videos', 'वीडियो')}</SectionTitle>
              <View style={{ gap: space.md }}>
                {videos.map(({ s, item }) => (
                  <Card
                    key={`${s.type}-${s.id}`}
                    label={loc(item!.title, lang)}
                    onPress={() => router.push(s.type === 'episode' ? { pathname: '/episode/[id]', params: { id: s.id } } : { pathname: '/lesson/[id]', params: { id: s.id } })}
                  >
                    <Row>
                      <Icon name="play-circle-outline" size={26} color={c.primary} />
                      <View style={{ flex: 1, marginLeft: space.md }}>
                        <T v="heading">{loc(item!.title, lang)}</T>
                        <T v="caption" soft>{s.type === 'episode' ? tr('Bhakti Gyan', 'भक्ति ज्ञान') : tr('Yatra lesson', 'यात्रा पाठ')}</T>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={tr('Remove from saved', 'सहेजे से हटाएँ')}
                        hitSlop={10}
                        onPress={() => toggleSaved(s.type, s.id)}
                      >
                        <Icon name="trash-outline" color={c.inkSoft} />
                      </Pressable>
                    </Row>
                  </Card>
                ))}
              </View>
            </>
          ) : null}

          {reflections.length > 0 ? (
            <>
              <SectionTitle>{tr('Private reflections', 'निजी चिंतन')}</SectionTitle>
              <T v="caption" soft style={{ marginTop: -space.sm, marginBottom: space.md }}>
                {tr('Stored only on this device. Never shared or sent to analytics.', 'केवल इस डिवाइस पर संग्रहीत। कभी साझा नहीं होते और न ही एनालिटिक्स को भेजे जाते।')}
              </T>
              <View style={{ gap: space.md }}>
                {reflections.map(({ lessonId, r, lesson }) => (
                  <Card key={lessonId}>
                    <T v="caption" soft>{loc(lesson!.title, lang)}</T>
                    <T v="body" style={{ marginTop: 4 }}>{r.text}</T>
                    <Button small kind="ghost" icon="trash-outline" label={tr('Delete reflection', 'चिंतन हटाएँ')} onPress={() => dispatch({ type: 'SAVE_REFLECTION', lessonId, text: '', stamp: stampNow() })} style={{ alignSelf: 'flex-start', marginTop: space.sm }} />
                  </Card>
                ))}
              </View>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space.lg, marginTop: space.lg },
});
