import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import { track } from '../analytics';
import { stampNow, useStore } from '../state/store';
import { space } from '../theme';
import { useTheme, useTr } from '../ui/hooks';
import { BackBar, Banner, Button, Screen, T } from '../ui/kit';

const TOTAL = 60;

/** One-minute pause. Counts as a practice day only after the full 60 seconds; it never consumes a lesson. */
export default function Practice() {
  const router = useRouter();
  const c = useTheme();
  const tr = useTr();
  const { state, dispatch, streak } = useStore();
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [done, setDone] = useState(false);
  const [sysReduce, setSysReduce] = useState(false);
  const scale = useRef(new Animated.Value(0.7)).current;
  const reduce = state.prefs.reducedMotion || sysReduce;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setSysReduce).catch(() => {});
  }, []);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  useEffect(() => {
    if (elapsed >= TOTAL && running) {
      setRunning(false);
      setDone(true);
      const stamp = stampNow();
      dispatch({ type: 'RECORD_PRACTICE', activityId: `practice:${stamp.date}`, stamp });
      track('practice_completed', { kind: 'one_minute_pause', local_date: stamp.date });
    }
  }, [elapsed, running, dispatch]);

  useEffect(() => {
    if (!running || reduce) {
      scale.setValue(0.85);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 0.7, duration: 6000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [running, reduce, scale]);

  // Breathe in 4s, out 6s.
  const phase = elapsed % 10 < 4 ? tr('Breathe in', 'साँस भरें') : tr('Breathe out', 'साँस छोड़ें');

  return (
    <Screen>
      <BackBar title={tr('One-minute pause', 'एक मिनट का ठहराव')} />
      <View style={{ alignItems: 'center', marginTop: space.xl }}>
        <Animated.View
          aria-hidden
          style={{ width: 200, height: 200, borderRadius: 100, backgroundColor: c.primary, opacity: 0.85, transform: [{ scale }], alignItems: 'center', justifyContent: 'center' }}
        />
        <T v="display" style={{ marginTop: space.xl }} accessibilityLiveRegion="polite">
          {done ? tr('Complete', 'पूर्ण') : running ? phase : tr('Ready when you are', 'जब आप तैयार हों')}
        </T>
        <T v="title" soft style={{ marginTop: space.sm }} accessibilityLabel={tr(`${TOTAL - elapsed} seconds left`, `${TOTAL - elapsed} सेकंड शेष`)}>
          0:{String(Math.max(0, TOTAL - elapsed)).padStart(2, '0')}
        </T>
      </View>

      {done ? (
        <View style={{ marginTop: space.xl }}>
          <Banner icon="checkmark-circle-outline">
            {streak.practicedToday
              ? tr('That counts as a practice day. Well done for pausing.', 'यह अभ्यास-दिन में गिना गया। ठहरने के लिए धन्यवाद।')
              : tr('Nicely done.', 'बहुत अच्छा।')}
          </Banner>
          <Button label={tr('Back to Home', 'होम पर लौटें')} onPress={() => router.replace('/')} style={{ marginTop: space.lg }} />
        </View>
      ) : (
        <View style={{ marginTop: space.xl }}>
          <T v="small" soft center>
            {tr('Sit comfortably. Follow the circle: in for four, out for six. You can stop any time; a practice day counts once the full minute is done.', 'आराम से बैठें। वृत्त का अनुसरण करें: चार गिनती साँस भरें, छह गिनती छोड़ें। आप कभी भी रुक सकते हैं; पूरा एक मिनट होने पर अभ्यास-दिन गिना जाता है।')}
          </T>
          <Button
            style={{ marginTop: space.lg }}
            icon={running ? 'pause' : 'play'}
            label={running ? tr('Pause', 'रोकें') : elapsed > 0 ? tr('Resume', 'जारी रखें') : tr('Begin', 'शुरू करें')}
            onPress={() => setRunning((r) => !r)}
          />
          {elapsed > 0 ? <Button kind="ghost" label={tr('Start over', 'फिर से शुरू करें')} onPress={() => { setRunning(false); setElapsed(0); }} style={{ marginTop: space.xs }} /> : null}
        </View>
      )}
    </Screen>
  );
}
