import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { collections, getEpisode, getShlok, lessons, loc } from '../../content';
import { dayDiff, localDateStr } from '../../logic/dates';
import { FREE_LESSON_COUNT } from '../../logic/entitlement';
import { useStore } from '../../state/store';
import { pocketTokens, space } from '../../theme';
import { PocketJourneyCard, PocketParchment, PocketPhotoCard } from '../../ui/pocket';
import { BoardFrame, Coin, CoinTrail, PaperCard, StrikerButton } from '../../ui/board';
import { EpisodeCard } from '../../ui/EpisodeCard';
import { useStagePalette, useTr, useUiLang, useUiStyle } from '../../ui/hooks';
import { Banner, Button, Card, Icon, Pill, Row, SectionTitle, T } from '../../ui/kit';
import { LockedSheet } from '../../ui/LockedSheet';
import { WeekStrip } from '../../ui/tide';
import { WoodScreen } from '../../ui/WoodScreen';
import { nodeState, YatraPath } from '../../ui/YatraPath';

/** POCKET_UI shortcut cards sit on a photo; the other looks keep the plain card. */
function NowCard({ bg, children, ...rest }: { bg: number; children: React.ReactNode; onPress: () => void; label: string; style: React.ComponentProps<typeof Card>['style'] }) {
  const pocket = useUiStyle() === 'POCKET_UI';
  return pocket ? <PocketPhotoCard source={bg} {...rest}>{children}</PocketPhotoCard> : <Card {...rest}>{children}</Card>;
}

export default function Home() {
  const router = useRouter();
  const c = useStagePalette(); // Home renders outside its own ThemeScope, so read the stage palette directly
  const isPocket = useUiStyle() === 'POCKET_UI';
  const ShlokCard = isPocket ? PocketParchment : PaperCard;
  const isTide = useUiStyle() !== 'GAME_UI';
  const tr = useTr();
  const lang = useUiLang();
  const { state, streak, today, completedLessons, canOpenLesson, entitlement } = useStore();
  const [sheet, setSheet] = useState<'sequence' | 'paid' | null>(null);

  const dayN = state.startedOn ? Math.max(1, dayDiff(state.startedOn, today) + 1) : 1;
  const doneCount = completedLessons.size;
  const total = lessons.length;

  // The one lesson the main action points at: first incomplete lesson.
  const current = useMemo(() => lessons.find((l) => !completedLessons.has(l.id)), [completedLessons]);
  const currentAccess = current ? canOpenLesson(current.id) : null;
  const inProgress = current ? state.lessons[current.id]?.state === 'in-progress' && state.lessons[current.id].position > 0 : false;
  const shlok = current ? getShlok(current.verseId) : undefined;

  const recall = useMemo(() => {
    for (const l of lessons) {
      const p = state.lessons[l.id];
      if (p?.state !== 'completed' || !p.completedAt) continue;
      const days = dayDiff(localDateStr(new Date(p.completedAt)), today);
      if (days >= 3 && !(state.reviewed[l.id] && state.reviewed[l.id] >= p.completedAt)) return l;
    }
    return null;
  }, [state.lessons, state.reviewed, today]);

  // Suggest a shelf from what the learner said they are seeking.
  const shelf = useMemo(() => {
    const byIntent: Record<string, string> = { understand: 'C6', 'daily-pause': 'C2', bhakti: 'C5', 'life-themes': 'C1' };
    return collections.find((x) => x.id === (state.prefs.intent ? byIntent[state.prefs.intent] : 'C1')) ?? collections[0];
  }, [state.prefs.intent]);

  const dateStr = new Date().toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  const freeLeft = Math.max(0, FREE_LESSON_COUNT - Math.min(FREE_LESSON_COUNT, doneCount));
  const hitFreeEdge = !entitlement.subscribed && doneCount >= FREE_LESSON_COUNT;

  const openLesson = (id: string) => router.push({ pathname: '/lesson/[id]', params: { id } });
  const onNode = (l: (typeof lessons)[number], ns: ReturnType<typeof nodeState>) => {
    if (ns === 'locked-sequence') return setSheet('sequence');
    if (ns === 'locked-paid') return setSheet('paid');
    openLesson(l.id);
  };
  const strike = () => {
    if (!current) return;
    if (currentAccess?.allowed) openLesson(current.id);
    else setSheet(currentAccess?.reason === 'locked-paid' ? 'paid' : 'sequence');
  };

  return (
    <WoodScreen
      tabbed
      footer={
        current && !isPocket ? (
          <StrikerButton
            label={inProgress ? tr('Continue', 'जारी रखें') : tr('Begin today’s shlok', 'आज का श्लोक शुरू करें')}
            sublabel={`${tr('Lesson', 'पाठ')} ${current.sequenceIndex} · ${loc(current.title, lang)}`}
            onPress={strike}
          />
        ) : undefined
      }
    >
      {isTide ? (
        <View style={{ marginTop: space.xl }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1, paddingRight: space.md }}>
              <T v="display" accessibilityRole="header" numberOfLines={1} style={isPocket ? { fontSize: 28 * state.prefs.textScale, lineHeight: 36 * state.prefs.textScale } : undefined}>
                {tr('Jai Shri Krishna', 'जय श्री कृष्ण')}
              </T>
              <T v="body" soft numberOfLines={1}>
                {state.prefs.displayName ? tr(`${state.prefs.displayName} · ${dateStr}`, `${state.prefs.displayName} · ${dateStr}`) : dateStr}
              </T>
            </View>
            <View style={[styles.tidePill, { borderColor: c.line, backgroundColor: c.surface }]}>
              <View accessible accessibilityLabel={tr(`Practice streak: ${streak.current}`, `अभ्यास क्रम: ${streak.current}`)} style={styles.pillItem}>
                <Icon name="flame" size={17} color={streak.current > 0 ? '#FFB27A' : c.locked} />
                <T v="small" style={{ marginLeft: 4, fontWeight: '600' }}>{streak.current}</T>
              </View>
              <View accessible accessibilityLabel={tr(`Lessons completed: ${doneCount}`, `पूरे पाठ: ${doneCount}`)} style={styles.pillItem}>
                <Icon name="sparkles" size={15} color="#FFE7A8" solid />
                <T v="small" style={{ marginLeft: 4, fontWeight: '600' }}>{doneCount}</T>
              </View>
            </View>
          </Row>
          <View style={{ marginTop: space.xxl }}>
            <WeekStrip practiced={new Set(state.practice.map((p) => p.localDate))} today={today} />
          </View>
          <View style={{ marginTop: space.xxl }}>
            <CoinTrail total={total} done={doneCount} label={tr(`${doneCount} of ${total} lessons completed`, `${total} में से ${doneCount} पाठ पूरे`)} />
            <T v="caption" soft style={{ marginTop: space.md }}>
              {tr(`Day ${dayN} · ${doneCount} of ${total} lessons`, `दिन ${dayN} · ${total} में से ${doneCount} पाठ`)}
            </T>
          </View>
        </View>
      ) : (
        <>
          {/* Top bar: who, streak, coins */}
          <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
            <View style={{ flex: 1, paddingRight: space.md }}>
              <T v="caption" soft>{dateStr}</T>
              <T v="title" accessibilityRole="header" numberOfLines={1}>
                {state.prefs.displayName ? tr(`Namaste, ${state.prefs.displayName}`, `नमस्ते, ${state.prefs.displayName}`) : tr('Your Yatra', 'आपकी यात्रा')}
              </T>
            </View>
            <View accessible accessibilityLabel={tr(`Practice streak: ${streak.current}`, `अभ्यास क्रम: ${streak.current}`)} style={[styles.chip, { backgroundColor: c.surface, borderColor: c.line }]}>
              <Icon name="flame" size={18} color={streak.current > 0 ? '#FF8A2B' : c.locked} />
              <T v="small" style={{ marginLeft: 4, fontWeight: '700' }}>{streak.current}</T>
            </View>
            <View accessible accessibilityLabel={tr(`Insight coins: ${doneCount}`, `अंतर्दृष्टि सिक्के: ${doneCount}`)} style={[styles.chip, { backgroundColor: c.surface, borderColor: c.line, marginLeft: space.sm }]}>
              <Coin size={20} kind="gold" />
              <T v="small" style={{ marginLeft: 6, fontWeight: '700' }}>{doneCount}</T>
            </View>
          </Row>

          {/* Day + coin trail */}
          <View style={{ marginTop: space.xl }}>
            <T v="display" accessibilityRole="header">
              {tr(`Day ${dayN}`, `दिन ${dayN}`)}
            </T>
            <T v="small" soft style={{ marginBottom: space.md }}>
              {tr(`${doneCount} of ${total} lessons played`, `${total} में से ${doneCount} पाठ पूरे`)}
            </T>
            <CoinTrail total={total} done={doneCount} label={tr(`${doneCount} of ${total} lessons completed`, `${total} में से ${doneCount} पाठ पूरे`)} />
          </View>
        </>
      )}

      {/* Today's shlok: the verse is the hero, on parchment for easy reading */}
      {current && shlok ? (
        <ShlokCard style={{ marginTop: 48, paddingVertical: 32, paddingHorizontal: 28 }} onPress={strike} label={`${tr('Today’s shlok', 'आज का श्लोक')}, ${shlok.canonicalReference}`}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="caption" soft>{tr('Today’s shlok', 'आज का श्लोक')}</T>
            <T v="caption" soft>{shlok.canonicalReference}</T>
          </Row>
          <T v="sanskrit" style={{ marginTop: space.lg, fontSize: 25, lineHeight: 44 }} accessibilityLanguage="sa">
            {shlok.devanagari}
          </T>
          <T v="small" soft style={{ marginTop: space.lg, fontStyle: 'italic' }}>{shlok.transliteration.split('\n')[0]}</T>
          <Row style={{ marginTop: space.xl, gap: 8, flexWrap: 'wrap' }}>
            <Pill label={tr('2 min', '2 मिनट')} icon="time-outline" />
            <Pill label={loc(current.title, lang)} />
          </Row>
        </ShlokCard>
      ) : null}

      {!entitlement.subscribed ? (
        <View style={{ marginTop: space.lg }}>
          {hitFreeEdge ? (
            <Banner icon="sparkles-outline">
              <T v="small">{tr('Five free lessons done. Plus continues the path.', 'पाँच निःशुल्क पाठ पूरे। प्लस से मार्ग आगे बढ़ता है।')}</T>
              <Button small kind="secondary" label={tr('See plans', 'योजनाएँ देखें')} onPress={() => router.push({ pathname: '/paywall', params: { trigger: 'home' } })} style={{ marginTop: space.sm, alignSelf: 'flex-start' }} />
            </Banner>
          ) : (
            <T v="caption" soft center>{tr(`${freeLeft} of ${FREE_LESSON_COUNT} free lessons left`, `${FREE_LESSON_COUNT} में से ${freeLeft} निःशुल्क पाठ शेष`)}</T>
          )}
        </View>
      ) : null}

      {isTide ? (
        <View style={{ marginTop: 56 }}>
          <Row style={{ marginBottom: space.lg }}>
            <Icon name="sparkles-outline" size={16} color={isPocket ? pocketTokens.glow : c.ink} solid />
            <T v="small" color={isPocket ? pocketTokens.glow : undefined} style={{ marginLeft: 6 }}>{tr('Now for you', 'अभी आपके लिए')}</T>
          </Row>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.lg }}>
            <NowCard bg={require('../../../assets/bg-mountains.png')} onPress={() => router.push('/practice')} label={tr('One-minute pause', 'एक मिनट का ठहराव')} style={styles.nowCard}>
              <Icon name="radio-button-on" size={22} />
              <T v="heading" style={{ marginTop: space.lg }}>{tr('One-minute pause', 'एक मिनट का ठहराव')}</T>
              <T v="caption" soft>{tr('Counts as a practice day', 'अभ्यास-दिन में गिना जाता है')}</T>
            </NowCard>
            {recall ? (
              <Card onPress={() => router.push({ pathname: '/recall/[id]', params: { id: recall.id } })} label={tr('30-second recall', '30 सेकंड का स्मरण')} style={styles.nowCard}>
                <Icon name="refresh-circle-outline" size={24} />
                <T v="heading" style={{ marginTop: space.lg }}>{tr('30-second recall', '30 सेकंड का स्मरण')}</T>
                <T v="caption" soft numberOfLines={1}>{loc(recall.title, lang)}</T>
              </Card>
            ) : null}
            <NowCard bg={require('../../../assets/bg-dusk-sky.png')} onPress={() => router.push('/gyan')} label={tr('Bhakti Gyan', 'भक्ति ज्ञान')} style={styles.nowCard}>
              <Icon name="leaf-outline" size={22} />
              <T v="heading" style={{ marginTop: space.lg }}>{tr('Bhakti Gyan', 'भक्ति ज्ञान')}</T>
              <T v="caption" soft numberOfLines={1}>{loc(shelf.title, lang)}</T>
            </NowCard>
          </ScrollView>
        </View>
      ) : (
        <>
      <View style={{ marginTop: space.xl, gap: space.md }}>
        <Card onPress={() => router.push('/practice')} label={tr('One-minute pause', 'एक मिनट का ठहराव')}>
          <Row>
            <Coin size={44} kind="white"><Icon name="leaf" size={22} color="#166B50" /></Coin>
            <View style={{ flex: 1, marginLeft: space.md }}>
              <T v="heading">{tr('One-minute pause', 'एक मिनट का ठहराव')}</T>
              <T v="small" soft>{tr('Counts as a practice day', 'अभ्यास-दिन में गिना जाता है')}</T>
            </View>
            <Icon name="chevron-forward" color={c.inkSoft} />
          </Row>
        </Card>
        {recall ? (
          <Card onPress={() => router.push({ pathname: '/recall/[id]', params: { id: recall.id } })} label={tr('30-second recall', '30 सेकंड का स्मरण')}>
            <Row>
              <Coin size={44} kind="black"><Icon name="refresh" size={20} color="#FFD98A" /></Coin>
              <View style={{ flex: 1, marginLeft: space.md }}>
                <T v="heading">{tr('30-second recall', '30 सेकंड का स्मरण')}</T>
                <T v="small" soft numberOfLines={1}>{loc(recall.title, lang)}</T>
              </View>
              <Icon name="chevron-forward" color={c.inkSoft} />
            </Row>
          </Card>
        ) : null}
      </View>

        </>
      )}

      {/* The journey across the board */}
      <SectionTitle>{tr('Your journey', 'आपकी यात्रा')}</SectionTitle>
      {isPocket ? (
        <PocketJourneyCard>
          <YatraPath onOpen={onNode} />
        </PocketJourneyCard>
      ) : (
        <BoardFrame>
          <YatraPath onOpen={onNode} />
        </BoardFrame>
      )}

      {/* Bhakti Gyan shelf */}
      <SectionTitle action={tr('Explore all', 'सभी देखें')} onAction={() => router.push('/gyan')}>
        {tr('Bhakti Gyan', 'भक्ति ज्ञान')}
      </SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
        {shelf.episodeIds.map((id) => (
          <EpisodeCard key={id} episode={getEpisode(id)!} width={236} onPress={() => router.push({ pathname: '/episode/[id]', params: { id } })} />
        ))}
      </ScrollView>

      <LockedSheet
        visible={sheet !== null}
        kind={sheet}
        currentTitle={current ? loc(current.title, lang) : undefined}
        onClose={() => setSheet(null)}
        onGoCurrent={() => {
          setSheet(null);
          if (current && currentAccess?.allowed) openLesson(current.id);
        }}
        onSeePlans={() => {
          setSheet(null);
          router.push({ pathname: '/paywall', params: { trigger: 'locked_lesson' } });
        }}
      />
    </WoodScreen>
  );
}

const styles = StyleSheet.create({
  tidePill: { flexDirection: 'row', alignItems: 'center', borderRadius: 24, borderWidth: 1, paddingHorizontal: 12, height: 44 },
  pillItem: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 6 },
  nowCard: { width: 176, minHeight: 156, borderRadius: 28, padding: 20 },
  chip: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, borderWidth: 1.5, paddingHorizontal: 10, height: 40 },
});
