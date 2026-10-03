import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { track } from '../../analytics';
import { getLesson, getShlok, loc } from '../../content';
import { stampNow, useStore } from '../../state/store';
import { space } from '../../theme';
import { useTr, useUiLang } from '../../ui/hooks';
import { BackBar, Button, Card, EmptyState, Screen, T } from '../../ui/kit';

/** Optional 30-second spaced-review card. Self-rated, unscored, and never a gate. */
export default function Recall() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const tr = useTr();
  const lang = useUiLang();
  const { dispatch } = useStore();
  const lesson = getLesson(String(id));
  const [revealed, setRevealed] = useState(false);

  if (!lesson) {
    return (
      <Screen>
        <BackBar />
        <EmptyState icon="help-circle-outline" title={tr('Nothing to revisit', 'दोहराने को कुछ नहीं')} body="" />
      </Screen>
    );
  }
  const shlok = getShlok(lesson.verseId);
  const done = () => {
    dispatch({ type: 'MARK_REVIEWED', lessonId: lesson.id, stamp: stampNow() });
    track('recall_completed', { lesson_id: lesson.id });
    router.replace('/');
  };

  return (
    <Screen>
      <BackBar title={tr('30-second recall', '30 सेकंड का स्मरण')} />
      <T v="caption" soft style={{ marginTop: space.md }}>{tr('Optional, and not a test.', 'वैकल्पिक, और कोई परीक्षा नहीं।')}</T>
      <T v="title" style={{ marginTop: space.xs }}>{loc(lesson.title, lang)}</T>
      <T v="body" soft style={{ marginTop: space.sm }}>{loc(lesson.lifeQuestion, lang)}</T>
      <Card style={{ marginTop: space.lg }}>
        <T v="heading">{tr('Take a moment. What do you remember about this idea?', 'एक पल ठहरें। इस विचार के बारे में आपको क्या याद है?')}</T>
        {shlok ? <T v="caption" soft style={{ marginTop: space.sm }}>{shlok.canonicalReference}</T> : null}
      </Card>
      {revealed ? (
        <Card style={{ marginTop: space.md }}>
          <T v="caption" soft>{tr('The takeaway', 'सार')}</T>
          <T v="heading" style={{ marginTop: 2 }}>{loc(lesson.takeaway, lang)}</T>
          {shlok ? <T v="small" soft style={{ marginTop: space.sm }}>{shlok.translation}</T> : null}
        </Card>
      ) : (
        <Button kind="secondary" label={tr('Show the takeaway', 'सार दिखाएँ')} onPress={() => setRevealed(true)} style={{ marginTop: space.md }} />
      )}
      <View style={{ marginTop: space.xl }}>
        <Button label={tr('Done', 'हो गया')} onPress={done} />
        <Button kind="ghost" label={tr('Not now', 'अभी नहीं')} onPress={() => router.back()} style={{ marginTop: space.xs }} />
      </View>
    </Screen>
  );
}
