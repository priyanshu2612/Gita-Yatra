import { useLocalSearchParams, useRouter } from 'expo-router';
import { FONT } from '../../fonts';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { track } from '../../analytics';
import { getLesson, getShlok, isUnreviewed, loc, nextLesson } from '../../content';
import { activeCaption, buildCaptions } from '../../content/narration';
import type { Lesson } from '../../content/types';
import { FREE_LESSON_COUNT } from '../../logic/entitlement';
import type { PlaybackSnapshot } from '../../player/adapter';
import { PocketPlayer } from '../../player/PocketPlayer';
import { VideoPlayer } from '../../player/VideoPlayer';
import { stampNow, useStore } from '../../state/store';
import { radius, space } from '../../theme';
import { useStagePalette, useTheme, useTr, useUiLang, useUiStyle } from '../../ui/hooks';
import { Coin, CoinDrop, PaperCard } from '../../ui/board';
import { lightPageInk, PocketBadgeDrop, PocketParchment, type BadgeKind } from '../../ui/pocket';
import { Artwork, BackBar, Banner, Button, Card, EmptyState, Icon, Pill, Row, T, UnreviewedChip } from '../../ui/kit';
import { WoodScreen } from '../../ui/WoodScreen';
import { ShareCard } from '../../ui/ShareCard';
import { StudyPanel } from '../../ui/StudyPanel';

type Step = 'intro' | 'watch' | 'read' | 'exercise' | 'feedback' | 'complete';

export default function LessonScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const lesson = getLesson(String(id));
  if (!lesson) {
    return (
      <WoodScreen>
        <BackBar />
        <EmptyState icon="help-circle-outline" title="Lesson not found" body="This lesson isn’t available." />
      </WoodScreen>
    );
  }
  return <LessonFlow lesson={lesson} entryPoint={from ?? 'path'} />;
}

function LessonFlow({ lesson, entryPoint }: { lesson: Lesson; entryPoint: string }) {
  const router = useRouter();
  const stage = useStagePalette(); // rendered outside WoodScreen's scope
  const pocket = useUiStyle() === 'POCKET_UI';
  const c = pocket ? lightPageInk : stage;
  const tr = useTr();
  const lang = useUiLang();
  const { state, dispatch, canOpenLesson, completeLesson, entitlement, toggleSaved, isSaved, streak } = useStore();

  const shlok = getShlok(lesson.verseId);
  const prog = state.lessons[lesson.id];
  const alreadyCompleted = prog?.state === 'completed';
  // Completed lessons stay replayable even if a subscription lapses.
  const access = alreadyCompleted ? ({ allowed: true, reason: 'free' } as const) : canOpenLesson(lesson.id);

  const [step, setStep] = useState<Step>('intro');
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [maxPosition, setMaxPosition] = useState(prog?.position ?? 0);
  const [finishedManually, setFinishedManually] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const [reflection, setReflection] = useState(state.reflections[lesson.id]?.text ?? '');
  const [justCompleted, setJustCompleted] = useState(false);
  const [mode, setMode] = useState<'video' | 'manual' | 'transcript'>('video');
  const startedAt = useRef(Date.now());
  const lastSaved = useRef(0);
  const position = useRef(prog?.position ?? 0);
  const milestonesSent = useRef(new Set<number>());

  const captions = useMemo(() => buildCaptions(lesson.narration, shlok, lesson.durationSeconds), [lesson, shlok]);
  const captionLang = state.prefs.captionLang;
  const hasApprovedCaptions = lesson.captionLanguages.includes(captionLang);
  const captionNotice = hasApprovedCaptions
    ? undefined
    : tr('Hindi captions aren’t ready yet. Showing English.', 'हिन्दी कैप्शन अभी तैयार नहीं हैं। अंग्रेज़ी दिखाई जा रही है।');

  const watchedEnough = maxPosition >= lesson.durationSeconds * 0.8;

  // Save position when leaving mid-lesson. This marks in-progress and never completes.
  useEffect(() => {
    track('lesson_started', {
      lesson_id: lesson.id,
      path_position: lesson.sequenceIndex,
      source_verse_id: lesson.verseId,
      entry_point: entryPoint,
      free_entitlement: lesson.sequenceIndex <= FREE_LESSON_COUNT,
    });
    return () => {
      if (position.current > 0) dispatch({ type: 'LESSON_POSITION', lessonId: lesson.id, position: position.current });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id]);

  const onSnapshot = useCallback(
    (s: PlaybackSnapshot) => {
      position.current = s.position;
      setMaxPosition((m) => Math.max(m, s.position));
      if (Math.abs(s.position - lastSaved.current) >= 5) {
        lastSaved.current = s.position;
        dispatch({ type: 'LESSON_POSITION', lessonId: lesson.id, position: s.position });
      }
      const pct = s.duration ? s.position / s.duration : 0;
      for (const m of [25, 50, 75, 100]) {
        if (pct * 100 >= m - 0.5 && !milestonesSent.current.has(m)) {
          milestonesSent.current.add(m);
          track('video_progress', {
            lesson_id: lesson.id,
            seconds_watched: Math.round(s.position),
            duration_seconds: lesson.durationSeconds,
            playback_mode: 'preview_narration',
            caption_language: state.prefs.captionsOn ? captionLang : 'off',
          });
        }
      }
    },
    [dispatch, lesson.id, lesson.durationSeconds, state.prefs.captionsOn, captionLang],
  );

  const openTranscript = useCallback(
    (open: boolean) => {
      setTranscriptOpen(open);
      if (open) track('transcript_opened', { lesson_id: lesson.id, language: 'en', time_from_start: Math.round(position.current) });
    },
    [lesson.id],
  );

  if (!access.allowed) {
    return (
      <WoodScreen>
        <BackBar />
        <EmptyState
          icon="lock-closed-outline"
          title={access.reason === 'locked-paid' ? tr('This lesson is part of Plus', 'यह पाठ प्लस का हिस्सा है') : tr('Finish the earlier lesson first', 'पहले पिछला पाठ पूरा करें')}
          body={
            access.reason === 'locked-paid'
              ? tr('The first five lessons are free. Plus continues the path.', 'पहले पाँच पाठ निःशुल्क हैं। प्लस से मार्ग आगे बढ़ता है।')
              : tr('Lessons open in order, with no timer.', 'पाठ क्रम से खुलते हैं, बिना किसी समय-सीमा के।')
          }
          action={
            access.reason === 'locked-paid' ? (
              <Button label={tr('See plans', 'योजनाएँ देखें')} onPress={() => router.replace({ pathname: '/paywall', params: { trigger: 'locked_lesson' } })} />
            ) : (
              <Button label={tr('Back to your path', 'अपने मार्ग पर लौटें')} onPress={() => router.replace('/')} />
            )
          }
        />
      </WoodScreen>
    );
  }

  const chosen = lesson.exercise.choices.find((x) => x.id === choice);
  const correct = lesson.exercise.choices.find((x) => x.correct);

  const submitExercise = (choiceId: string) => {
    setChoice(choiceId);
    dispatch({ type: 'LESSON_EXERCISE', lessonId: lesson.id, choiceId });
    const picked = lesson.exercise.choices.find((x) => x.id === choiceId);
    track('exercise_answered', {
      lesson_id: lesson.id,
      exercise_id: lesson.exercise.id,
      response_type: choiceId === 'skipped' ? 'skipped' : choiceId === 'unsure' ? 'unsure' : 'choice',
      correctness_if_quiz: picked ? !!picked.correct : null,
    });
    setStep('feedback');
  };

  const finish = (keepReflection: boolean) => {
    if (keepReflection && reflection.trim()) {
      dispatch({ type: 'SAVE_REFLECTION', lessonId: lesson.id, text: reflection, stamp: stampNow() });
    }
    const produced = completeLesson(lesson.id, mode, (Date.now() - startedAt.current) / 1000);
    setJustCompleted(produced);
    setStep('complete');
  };

  const next = nextLesson(lesson.id);
  const isFifth = lesson.sequenceIndex === FREE_LESSON_COUNT;
  const title = loc(lesson.title, lang);
  const goNext = () => {
    if (!next) return router.replace('/');
    if (isFifth && !entitlement.subscribed) {
      dispatch({ type: 'SEEN_LESSON5_PAYWALL' });
      return router.replace({ pathname: '/paywall', params: { trigger: 'lesson5', preview: next.id } });
    }
    router.replace({ pathname: '/lesson/[id]', params: { id: next.id, from: 'next' } });
  };

  // POCKET_UI: the video is a full-screen portrait player; the tick marks the lesson as watched.
  if (pocket && step === 'watch') {
    return (
      <PocketPlayer
        source={{ kind: 'narration', durationSeconds: lesson.durationSeconds }}
        startAt={alreadyCompleted ? 0 : prog?.position ?? 0}
        artwork={lesson.artwork}
        title={title}
        onSnapshot={onSnapshot}
        onClose={() => router.back()}
        onComplete={() => {
          setMode(watchedEnough ? 'video' : 'manual');
          setStep('exercise');
        }}
      />
    );
  }

  const ShlokCard = pocket ? PocketParchment : PaperCard;
  // POCKET_UI badge art: peacock for the very first lesson, lotus on a 7-day run, conch-and-sun otherwise.
  const completedCount = Object.values(state.lessons).filter((l) => l.state === 'completed').length;
  const badgeKind: BadgeKind = justCompleted && completedCount <= 1 ? 'peacock' : justCompleted && streak.current === 7 ? 'lotus' : 'conch';
  const finishButtons = (
    <>
      <Button
        style={pocket ? undefined : { marginTop: space.lg }}
        label={reflection.trim() ? tr('Save privately and finish', 'निजी रूप से सहेजें और समाप्त करें') : tr('Finish lesson', 'पाठ समाप्त करें')}
        onPress={() => finish(true)}
      />
      {reflection.trim() ? <Button kind="ghost" label={tr('Skip reflection', 'चिंतन छोड़ें')} onPress={() => finish(false)} style={{ marginTop: space.xs }} /> : null}
    </>
  );
  const steps: Step[] = ['intro', 'watch', 'exercise', 'feedback', 'complete'];
  const stepIndex = step === 'read' ? 1 : steps.indexOf(step);

  return (
    <WoodScreen bottomSpace={pocket && step === 'feedback' ? 120 : 40} photo footer={pocket && step === 'feedback' ? finishButtons : undefined}>
      <BackBar
        title={step === 'intro' || pocket ? undefined : title}
        right={<UnreviewedChip />}
      />

      {/* Progress through the lesson */}
      <View style={styles.stepper} accessibilityRole="progressbar" accessibilityLabel={tr(`Step ${stepIndex + 1} of 5`, `चरण ${stepIndex + 1} / 5`)}>
        {steps.map((s, i) => (
          <View key={s} style={[styles.stepDot, { backgroundColor: i <= stepIndex ? c.primary : c.line }]} />
        ))}
      </View>

      {step === 'intro' && (
        <View>
          <Artwork
            kind={lesson.artwork}
            image={pocket ? require('../../../assets/bg-hero-green.webp') : undefined}
            scrim={!pocket}
            height={pocket ? 112 : 190}
            radiusSize={pocket ? 12 : radius.lg}
            style={{ marginTop: pocket ? 32 : space.md }}
          >
            {pocket ? (
              <View style={{ flex: 1, padding: space.lg, alignItems: 'flex-start', justifyContent: 'center' }}>
                <T v="caption" color="#FFFFFF" style={{ fontSize: 24, lineHeight: 30, fontWeight: '700' }}>
                  {tr('Lesson', 'पाठ')} {lesson.sequenceIndex}
                </T>
                <T v="caption" color="#FFFFFF" style={{ fontSize: 16, lineHeight: 22, marginTop: 4, fontWeight: '400' }}>
                  {shlok?.canonicalReference}
                </T>
              </View>
            ) : (
              <View style={{ flex: 1, padding: space.lg, justifyContent: 'flex-end' }}>
                <T v="caption" onPrimary>
                  {tr('Lesson', 'पाठ')} {lesson.sequenceIndex} · {shlok?.canonicalReference}
                </T>
              </View>
            )}
          </Artwork>
          <T v="display" style={{ marginTop: space.lg }} accessibilityRole="header">
            {title}
          </T>
          <T v="body" soft style={{ marginTop: space.sm }}>
            {loc(lesson.lifeQuestion, lang)}
          </T>
          <Row style={{ marginTop: space.md, gap: 6, flexWrap: 'wrap' }}>
            <Pill icon="time-outline" label={tr('About 3 min', 'लगभग 3 मिनट')} />
            <Pill icon="book-outline" label={shlok?.canonicalReference ?? ''} />
          </Row>
          {isUnreviewed(lesson.editorialStatus) && __DEV__ && !pocket ? (
            <View style={{ marginTop: space.md }}>
              <Banner tone="warn" icon="alert-circle-outline">
                {tr('Dev build: unreviewed draft text.', 'डेव बिल्ड: अनसमीक्षित मसौदा।')}
              </Banner>
            </View>
          ) : null}
          {shlok ? (
            <ShlokCard style={pocket ? { marginTop: space.lg, paddingVertical: 32, paddingHorizontal: 28 } : { marginTop: space.lg }}>
              {pocket ? <T v="caption" soft style={{ marginBottom: space.lg }}>{shlok.canonicalReference}</T> : null}
              <T v="sanskrit" style={{ fontSize: 25, lineHeight: pocket ? 44 : 42 }} accessibilityLanguage="sa">{shlok.devanagari}</T>
              <T v="small" soft style={{ marginTop: space.sm, fontStyle: 'italic' }}>
                {shlok.transliteration}
              </T>
              <Button
                kind="ghost"
                small
                icon="volume-medium-outline"
                label={tr('Pronunciation audio: pending review', 'उच्चारण ऑडियो: समीक्षा लंबित')}
                disabled
                style={{ alignSelf: 'flex-start', marginTop: space.sm }}
              />
            </ShlokCard>
          ) : null}
          <Button
            style={{ marginTop: space.xl }}
            icon="play"
            label={prog?.position && !alreadyCompleted ? tr('Continue watching', 'देखना जारी रखें') : tr('Watch the lesson', 'पाठ देखें')}
            onPress={() => setStep('watch')}
          />
          <Button
            kind="secondary"
            icon="document-text-outline"
            label={tr('Read instead', 'इसके बजाय पढ़ें')}
            hint={tr('Complete this lesson by reading the transcript', 'ट्रांसक्रिप्ट पढ़कर यह पाठ पूरा करें')}
            onPress={() => {
              setMode('transcript');
              setTranscriptOpen(true);
              track('transcript_opened', { lesson_id: lesson.id, language: 'en', time_from_start: 0 });
              setStep('read');
            }}
            style={{ marginTop: pocket ? 20 : space.sm }}
          />
        </View>
      )}

      {(step === 'watch' || step === 'read') && (
        <View style={{ marginTop: space.sm }}>
          {step === 'watch' ? (
            <VideoPlayer
              source={{ kind: 'narration', durationSeconds: lesson.durationSeconds }}
              startAt={alreadyCompleted ? 0 : prog?.position ?? 0}
              artwork={lesson.artwork}
              title={title}
              captions={captions}
              captionsOn={state.prefs.captionsOn}
              onToggleCaptions={() => dispatch({ type: 'SET_PREFS', prefs: { captionsOn: !state.prefs.captionsOn } })}
              captionNotice={captionNotice}
              onSnapshot={onSnapshot}
              onOpenTranscript={() => openTranscript(true)}
              onBack={() => router.back()}
            />
          ) : (
            <Banner icon="document-text-outline">
              {tr('Read below, then continue.', 'नीचे पढ़ें, फिर आगे बढ़ें।')}
            </Banner>
          )}

          <View style={{ marginTop: space.lg }}>
            <StudyPanel
              narration={lesson.narration}
              shlok={shlok}
              contextNote={lesson.contextNote}
              keyTerms={lesson.keyTerms}
              credit={`${tr('Script', 'स्क्रिप्ट')}: ${tr('editorial draft (placeholder)', 'संपादकीय मसौदा (प्लेसहोल्डर)')}`}
              activeText={step === 'watch' ? activeCaption(captions, position.current).text : undefined}
              transcriptOpen={transcriptOpen}
              onTranscriptToggle={openTranscript}
            />
          </View>

          <View style={{ marginTop: space.xl }}>
            {step === 'watch' && !watchedEnough && !finishedManually ? (
              <T v="caption" soft center style={{ marginBottom: space.sm }}>
                {tr('Unlocks after most of the video.', 'अधिकांश वीडियो के बाद खुलता है।')}
              </T>
            ) : null}
            <Button
              label={tr('Continue', 'आगे बढ़ें')}
              disabled={step === 'watch' && !watchedEnough && !finishedManually}
              onPress={() => {
                if (step === 'watch') setMode(finishedManually && !watchedEnough ? 'manual' : 'video');
                setStep('exercise');
              }}
            />
            {step === 'watch' && !watchedEnough && !finishedManually ? (
              <Button kind="ghost" label={tr('I’ve finished', 'मैंने पूरा कर लिया')} onPress={() => setFinishedManually(true)} style={{ marginTop: space.xs }} />
            ) : null}
          </View>
        </View>
      )}

      {step === 'exercise' && (
        <View style={{ marginTop: pocket ? 20 : space.lg }}>
          <T v="title" style={{ marginTop: pocket ? 0 : space.sm }} accessibilityRole="header">
            {lesson.exercise.prompt}
          </T>
          <View style={{ marginTop: space.lg, gap: space.sm }}>
            {[...lesson.exercise.choices, { id: 'unsure', text: tr('I’m not sure', 'मुझे पक्का नहीं पता'), feedback: '' }].map((ch, idx) => (
              <Pressable
                key={ch.id}
                accessibilityRole="button"
                accessibilityLabel={ch.text}
                onPress={() => submitExercise(ch.id)}
                style={({ pressed }) => [styles.choice, { borderColor: c.line, backgroundColor: pressed ? c.surfaceAlt : c.surface }]}
              >
                <Coin size={38} kind={pocket ? 'white' : ch.id === 'unsure' ? 'black' : idx === 0 ? 'white' : idx === 1 ? 'red' : 'gold'}>
                  <T v="small" color={pocket ? '#14100A' : ch.id === 'unsure' || idx === 1 ? '#FFF3E0' : '#2A170C'} style={{ fontWeight: '700' }}>{ch.id === 'unsure' ? '?' : String.fromCharCode(65 + idx)}</T>
                </Coin>
                <T v="body" style={{ flex: 1, marginLeft: space.md }}>
                  {ch.text}
                </T>
              </Pressable>
            ))}
          </View>
          <Button kind="ghost" label={tr('Skip this question', 'यह प्रश्न छोड़ें')} onPress={() => submitExercise('skipped')} style={{ marginTop: space.md }} />
        </View>
      )}

      {step === 'feedback' && (
        <View style={{ marginTop: pocket ? 20 : space.lg }}>
          {choice !== 'skipped' ? (
            <Card style={pocket ? { backgroundColor: '#FFFDF8' } : undefined}>
              <Row>
                <Icon name={chosen?.correct ? 'checkmark-circle' : 'information-circle'} size={24} color={chosen?.correct ? c.success : c.accent} />
                <T v="heading" style={[{ marginLeft: space.sm }, pocket && { fontSize: 24, lineHeight: 30, fontWeight: '600' }]}>
                  {chosen?.correct ? tr('That fits the verse', 'यह श्लोक के अनुरूप है') : choice === 'unsure' ? tr('That’s a fine place to start', 'यह शुरुआत के लिए ठीक है') : tr('Here’s another way to see it', 'इसे देखने का एक और तरीका')}
                </T>
              </Row>
              <T v="body" style={{ marginTop: space.sm }}>
                {chosen ? chosen.feedback : correct?.feedback}
              </T>
              {chosen && !chosen.correct && correct ? (
                <T v="small" soft style={{ marginTop: space.sm }}>
                  {tr('One reading: ', 'एक दृष्टिकोण: ')}
                  {correct.text}. {correct.feedback}
                </T>
              ) : null}
              <T v="caption" soft style={{ marginTop: space.md }}>{tr('One practical reading, not the only one.', 'एक व्यावहारिक दृष्टि, एकमात्र नहीं।')}</T>
            </Card>
          ) : null}

          <T v="heading" style={[{ marginTop: space.xl }, pocket && { fontSize: 24, lineHeight: 30, fontWeight: '600' }]}>
            {pocket ? lesson.exercise.reflectionShort ?? lesson.exercise.reflectionPrompt : lesson.exercise.reflectionPrompt}
          </T>
          <T v="caption" soft style={{ marginTop: 2 }}>
            {tr('Optional. Private to this phone.', 'वैकल्पिक। केवल इस फ़ोन पर निजी।')}
          </T>
          <TextInput
            value={reflection}
            onChangeText={setReflection}
            multiline
            placeholder={tr('Write here, or skip…', 'यहाँ लिखें, या छोड़ें…')}
            placeholderTextColor={c.inkSoft}
            accessibilityLabel={lesson.exercise.reflectionPrompt}
            style={[styles.input, { color: c.ink, borderColor: c.line, backgroundColor: c.surface, fontSize: 16 * state.prefs.textScale }]}
          />
          {pocket ? null : finishButtons}
        </View>
      )}

      {step === 'complete' && (
        <View style={{ marginTop: space.md }}>
          <View style={{ alignItems: 'center', paddingVertical: space.lg }}>
            {pocket ? (
              <PocketBadgeDrop kind={badgeKind} size={140} />
            ) : (
              <CoinDrop size={120}>
                <Icon name="ribbon" size={48} color="#5A3204" />
              </CoinDrop>
            )}
            <T v="caption" soft center style={{ marginTop: space.md }}>
              {justCompleted ? tr('New insight coin', 'नया अंतर्दृष्टि सिक्का') : tr('Insight coin', 'अंतर्दृष्टि सिक्का')}
            </T>
            <T v="title" center accessibilityRole="header">
              {lesson.badge}
            </T>
          </View>

          <T v="heading" style={{ marginTop: space.lg }}>
            {justCompleted ? tr('Lesson complete', 'पाठ पूरा हुआ') : tr('Lesson replayed', 'पाठ दोबारा देखा')}
          </T>
          <T v="body" style={{ marginTop: space.xs }}>
            {loc(lesson.takeaway, lang)}
          </T>
          {justCompleted ? (
            <T v="small" soft style={{ marginTop: space.sm }}>
              {streak.current <= 1
                ? tr('Nice start.', 'अच्छी शुरुआत।')
                : tr(`${streak.current} practice days in a row.`, `लगातार ${streak.current} अभ्यास-दिन।`)}
            </T>
          ) : (
            <T v="small" soft style={{ marginTop: space.sm }}>
              {tr('Already completed.', 'पहले ही पूरा।')}
            </T>
          )}

          <Row style={{ marginTop: space.lg, gap: pocket ? 12 : space.sm }}>
            <Button
              kind="secondary"
              small
              icon={shlok && isSaved('shlok', shlok.id) ? 'bookmark' : 'bookmark-outline'}
              label={shlok && isSaved('shlok', shlok.id) ? tr('Saved', 'सहेजा गया') : tr('Save shlok', 'श्लोक सहेजें')}
              onPress={() => shlok && toggleSaved('shlok', shlok.id)}
            />
            <Button
              kind="secondary"
              small
              icon="refresh"
              label={tr('Replay', 'दोबारा देखें')}
              onPress={() => {
                setStep('watch');
              }}
            />
          </Row>

          <View style={{ marginTop: space.lg }}>
            <ShareCard shlok={shlok} takeaway={loc(lesson.takeaway, lang)} artwork={lesson.artwork} contentId={lesson.id} contentType="lesson" />
          </View>

          <View style={{ marginTop: space.xl }}>
            {next ? (
              <Button
                label={isFifth && !entitlement.subscribed ? tr('See what’s next', 'आगे क्या है देखें') : tr('Next lesson', 'अगला पाठ')}
                onPress={goNext}
              />
            ) : null}
            <Button kind={next ? 'secondary' : 'primary'} label={tr('Back to Home', 'होम पर लौटें')} onPress={() => router.replace('/')} style={{ marginTop: pocket ? 12 : space.sm }} />
          </View>
        </View>
      )}
    </WoodScreen>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', gap: 5, marginTop: space.xs },
  stepDot: { flex: 1, height: 4, borderRadius: 2 },
  choice: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, padding: space.lg, minHeight: 56 },
  input: { fontFamily: FONT.regular, minHeight: 110, borderWidth: 1, borderRadius: radius.md, padding: space.md, marginTop: space.md, textAlignVertical: 'top' },
});
