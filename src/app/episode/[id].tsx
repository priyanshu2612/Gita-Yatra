import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { track } from '../../analytics';
import { getCollection, getEpisode, getShlok, loc } from '../../content';
import { activeCaption, buildCaptions } from '../../content/narration';
import { episodeArt } from '../../content/episodeArt';
import type { Episode } from '../../content/types';
import { freeEpisodesRemaining } from '../../logic/entitlement';
import type { PlaybackSnapshot } from '../../player/adapter';
import { PocketPlayer } from '../../player/PocketPlayer';
import { VideoPlayer } from '../../player/VideoPlayer';
import { stampNow, useStore } from '../../state/store';
import { pocketTokens, radius, space } from '../../theme';
import { durationLabel } from '../../ui/EpisodeCard';
import { useTr, useUiLang, useUiStyle } from '../../ui/hooks';
import { Artwork, BackBar, Banner, Button, Card, EmptyState, Pill, ProgressBar, Row, Screen, T, UnreviewedChip } from '../../ui/kit';
import { ShareCard } from '../../ui/ShareCard';
import { StudyPanel } from '../../ui/StudyPanel';

export default function EpisodeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ep = getEpisode(String(id));
  if (!ep) {
    return (
      <Screen>
        <BackBar />
        <EmptyState icon="help-circle-outline" title="Episode not found" body="This episode isn’t available." />
      </Screen>
    );
  }
  return <EpisodeFlow episode={ep} />;
}

function EpisodeFlow({ episode }: { episode: Episode }) {
  const router = useRouter();
  const tr = useTr();
  const pocket = useUiStyle() === 'POCKET_UI';
  const insets = useSafeAreaInsets();
  const lang = useUiLang();
  const { state, dispatch, canOpenEpisode, completedEpisodes, entitlement, toggleSaved, isSaved } = useStore();
  const [playing, setPlaying] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [maxPos, setMaxPos] = useState(state.episodes[episode.id]?.position ?? 0);
  const [done, setDone] = useState(!!state.episodes[episode.id]?.completed);
  const position = useRef(state.episodes[episode.id]?.position ?? 0);
  const lastSaved = useRef(0);
  const completedOnce = useRef(false);

  const access = canOpenEpisode(episode.id);
  const col = getCollection(episode.collectionId);
  const shlok = getShlok(episode.verseId);
  const captions = useMemo(() => buildCaptions(episode.narration, shlok, episode.previewSeconds), [episode, shlok]);
  const prog = state.episodes[episode.id];
  const hasCaptions = episode.captionLanguages.includes(state.prefs.captionLang);
  const captionNotice = hasCaptions ? undefined : tr('Hindi captions aren’t ready yet. Showing English.', 'हिन्दी कैप्शन अभी तैयार नहीं हैं। अंग्रेज़ी दिखाई जा रही है।');
  const watchedEnough = maxPos >= episode.previewSeconds * 0.8;

  useEffect(
    () => () => {
      if (position.current > 0 && !completedOnce.current) dispatch({ type: 'EPISODE_POSITION', episodeId: episode.id, position: position.current });
    },
    [dispatch, episode.id],
  );

  const complete = useCallback(() => {
    if (completedOnce.current) return;
    completedOnce.current = true;
    dispatch({ type: 'COMPLETE_EPISODE', episodeId: episode.id, stamp: stampNow() });
    track('episode_completed', { content_id: episode.id, collection_id: episode.collectionId });
    setDone(true);
  }, [dispatch, episode.id, episode.collectionId]);

  const onSnapshot = useCallback(
    (s: PlaybackSnapshot) => {
      position.current = s.position;
      setMaxPos((m) => Math.max(m, s.position));
      if (Math.abs(s.position - lastSaved.current) >= 5) {
        lastSaved.current = s.position;
        dispatch({ type: 'EPISODE_POSITION', episodeId: episode.id, position: s.position });
      }
      if (s.duration && s.position >= s.duration * 0.8) complete();
    },
    [dispatch, episode.id, complete],
  );

  const title = loc(episode.title, lang);

  if (!access.allowed) {
    return (
      <Screen>
        <BackBar title={title} />
        <Artwork kind={episode.artwork} image={episodeArt[episode.id]} height={200} radiusSize={radius.lg} style={{ marginTop: space.md }} />
        <T v="display" style={{ marginTop: space.lg }}>{title}</T>
        <T v="body" soft style={{ marginTop: space.sm }}>{episode.synopsis}</T>
        <View style={{ marginTop: space.lg }}>
          <Banner icon="lock-closed-outline">
            {tr('This episode is part of Plus. The five free episodes stay free, and you can save this one for later.', 'यह एपिसोड प्लस का हिस्सा है। पाँच निःशुल्क एपिसोड निःशुल्क रहते हैं, और आप इसे बाद के लिए सहेज सकते हैं।')}
          </Banner>
        </View>
        <Button label={tr('See plans', 'योजनाएँ देखें')} onPress={() => router.push({ pathname: '/paywall', params: { trigger: 'locked_episode' } })} style={{ marginTop: space.lg }} />
        <Button kind="secondary" icon={isSaved('episode', episode.id) ? 'bookmark' : 'bookmark-outline'} label={isSaved('episode', episode.id) ? tr('Saved', 'सहेजा गया') : tr('Save for later', 'बाद के लिए सहेजें')} onPress={() => toggleSaved('episode', episode.id)} style={{ marginTop: space.sm }} />
      </Screen>
    );
  }

  // POCKET_UI: full-screen portrait player. The tick marks the episode complete and returns to the details.
  if (pocket && playing) {
    return (
      <PocketPlayer
        source={{ kind: 'narration', durationSeconds: episode.previewSeconds }}
        startAt={done ? 0 : prog?.position ?? 0}
        artwork={episode.artwork}
        image={episodeArt[episode.id]}
        title={title}
        onSnapshot={onSnapshot}
        onClose={() => setPlaying(false)}
        onComplete={() => {
          complete();
          setPlaying(false);
        }}
      />
    );
  }

  const actions = (
    <>
          <Button
            style={pocket ? undefined : { marginTop: space.lg }}
            icon="play"
            label={prog && !prog.completed && prog.position > 0 ? tr('Resume', 'जारी रखें') : done ? tr('Watch again', 'फिर से देखें') : tr('Play', 'चलाएँ')}
            onPress={() => {
              if (!prog?.position) track('episode_started', { content_id: episode.id, collection_id: episode.collectionId, free_entitlement: episode.free });
              setPlaying(true);
            }}
          />
          <Button
            kind="secondary"
            icon={isSaved('episode', episode.id) ? 'bookmark' : 'bookmark-outline'}
            label={isSaved('episode', episode.id) ? tr('Saved', 'सहेजा गया') : tr('Save', 'सहेजें')}
            onPress={() => toggleSaved('episode', episode.id)}
            style={{ marginTop: pocket ? 20 : space.sm }}
          />
          {!entitlement.subscribed && episode.free ? (
            <T v="caption" soft center style={{ marginTop: space.md }}>
              {tr(`${freeEpisodesRemaining(completedEpisodes)} of 5 free episodes left`, `5 में से ${freeEpisodesRemaining(completedEpisodes)} निःशुल्क एपिसोड शेष`)}
            </T>
          ) : null}
    </>
  );

  const screen = (
    <Screen bottomSpace={pocket && !playing ? 220 : 40}>
      <BackBar title={playing ? title : undefined} right={<UnreviewedChip />} />

      {!playing ? (
        <View>
          <Artwork kind={episode.artwork} image={episodeArt[episode.id]} height={210} radiusSize={radius.lg} style={{ marginTop: space.md }}>
            <View style={{ position: 'absolute', left: 12, top: 12 }}>
              <Pill tone={episode.free ? 'success' : 'primary'} label={episode.free ? tr('Free', 'निःशुल्क') : tr('Plus', 'प्लस')} icon={episode.free ? 'gift-outline' : 'star-outline'} />
            </View>
          </Artwork>
          <T v="caption" soft style={{ marginTop: space.lg }}>{col ? loc(col.title, lang) : ''}</T>
          <T v="display" accessibilityRole="header" color={pocket ? pocketTokens.glow : undefined}>{title}</T>
          <Row style={{ gap: 6, flexWrap: 'wrap', marginTop: space.sm }}>
            <Pill icon="time-outline" label={durationLabel(episode.durationSeconds, tr)} />
            <Pill icon="language-outline" label="English" />
            <Pill icon="book-outline" label={episode.sourceVerses.join(' · ')} />
          </Row>
          <T v="body" style={{ marginTop: space.md }}>{episode.synopsis}</T>

          {episode.contentNote && !pocket ? (
            <View style={{ marginTop: space.md }}>
              <Banner tone="warn" icon="heart-outline">{episode.contentNote}</Banner>
            </View>
          ) : null}

          {pocket ? null : <Card style={{ marginTop: space.lg }}>
            <T v="caption" soft>{tr('Credits', 'श्रेय')}</T>
            <T v="small" style={{ marginTop: 2 }}>{episode.credit}</T>
            <T v="caption" soft style={{ marginTop: space.sm }}>
              {tr('Source verses', 'स्रोत श्लोक')}: {episode.sourceVerses.join(', ')}
            </T>
          </Card>}

          {prog && !prog.completed && prog.position > 0 ? (
            <View style={{ marginTop: space.lg }}>
              <ProgressBar value={prog.position / episode.previewSeconds} label={tr('Resume position', 'जारी रखने की स्थिति')} />
              <T v="caption" soft style={{ marginTop: 4 }}>{tr('In progress. We’ll resume where you stopped.', 'जारी है। जहाँ रुके थे वहीं से शुरू होगा।')}</T>
            </View>
          ) : null}
          {done ? <Banner icon="checkmark-circle-outline"><T v="small">{tr('Completed. Replaying is always free for completed episodes.', 'पूरा हुआ। पूरे किए एपिसोड दोबारा देखना हमेशा निःशुल्क है।')}</T></Banner> : null}

          {pocket ? null : actions}
        </View>
      ) : (
        <View style={{ marginTop: space.sm }}>
          <VideoPlayer
            source={{ kind: 'narration', durationSeconds: episode.previewSeconds }}
            startAt={done ? 0 : prog?.position ?? 0}
            artwork={episode.artwork}
            image={episodeArt[episode.id]}
            title={title}
            captions={captions}
            captionsOn={state.prefs.captionsOn}
            onToggleCaptions={() => dispatch({ type: 'SET_PREFS', prefs: { captionsOn: !state.prefs.captionsOn } })}
            captionNotice={captionNotice}
            onSnapshot={onSnapshot}
            onOpenTranscript={() => setTranscriptOpen(true)}
            onBack={() => setPlaying(false)}
          />
          {episode.contentNote && !pocket ? (
            <View style={{ marginTop: space.md }}>
              <Banner tone="warn" icon="heart-outline">{episode.contentNote}</Banner>
            </View>
          ) : null}
          <View style={{ marginTop: space.lg }}>
            <StudyPanel
              narration={episode.narration}
              shlok={shlok}
              credit={episode.credit}
              activeText={activeCaption(captions, position.current).text}
              transcriptOpen={transcriptOpen}
              onTranscriptToggle={setTranscriptOpen}
            />
          </View>
          {!done && !watchedEnough ? (
            <Button kind="ghost" label={tr('I’ve finished', 'मैंने पूरा कर लिया')} onPress={complete} style={{ marginTop: space.lg }} />
          ) : null}
          {done ? (
            <View style={{ marginTop: space.lg, gap: space.sm }}>
              <ShareCard shlok={shlok} takeaway={episode.synopsis} artwork={episode.artwork} contentId={episode.id} contentType="episode" />
              <Button label={tr('Back to Bhakti Gyan', 'भक्ति ज्ञान पर लौटें')} onPress={() => router.replace('/gyan')} />
            </View>
          ) : null}
        </View>
      )}
    </Screen>
  );

  // POCKET_UI pins the actions to the bottom of the screen, 20px apart.
  if (pocket && !playing) {
    return (
      <View style={{ flex: 1 }}>
        {screen}
        <View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: Math.max(insets.bottom, 0) + 16 }}>{actions}</View>
      </View>
    );
  }
  return screen;
}
