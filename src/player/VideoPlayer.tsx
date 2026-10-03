import { Ionicons } from '@expo/vector-icons';
import NetInfo from '@react-native-community/netinfo';
import React, { useEffect, useMemo, useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { activeCaption } from '../content/narration';
import type { Caption } from '../content/types';
import { formatClock } from '../logic/dates';
import { radius, space } from '../theme';
import { useTr, useUiStyle } from '../ui/hooks';
import { Artwork, Button, Pill, T } from '../ui/kit';
import { PlaybackAdapter, PlaybackSnapshot, PlaybackSource, usePlayback } from './adapter';

const RATES = [1, 1.25, 1.5, 2];

interface Props {
  source: PlaybackSource;
  startAt: number;
  artwork: string;
  image?: import('react-native').ImageSourcePropType;
  title: string;
  captions: Caption[];
  captionsOn: boolean;
  onToggleCaptions: () => void;
  /** Shown when approved captions for the chosen language do not exist yet. */
  captionNotice?: string;
  onSnapshot: (s: PlaybackSnapshot) => void;
  onOpenTranscript: () => void;
  onBack: () => void;
  reducedMotion?: boolean;
}

export function VideoPlayer({ source, startAt, artwork, image, title, captions, captionsOn, onToggleCaptions, captionNotice, onSnapshot, onOpenTranscript, onBack }: Props) {
  const tr = useTr();
  const pocket = useUiStyle() === 'POCKET_UI';
  const win = useWindowDimensions();
  // POCKET_UI videos are portrait (9:16), capped so the controls stay on screen.
  const portraitH = Math.min(((win.width - 2 * space.lg) * 16) / 9, win.height * 0.5);
  const { adapter, snap } = usePlayback(source, startAt);
  const lastReported = useRef(0);

  useEffect(() => {
    onSnapshot(snap);
    lastReported.current = snap.position;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap]);

  // Pause when connectivity drops (remote sources); position is preserved by the adapter.
  useEffect(() => {
    const unsub = NetInfo.addEventListener((s) => adapter.setNetworkAvailable(s.isConnected !== false));
    return () => unsub();
  }, [adapter]);

  const caption = useMemo(() => activeCaption(captions, snap.position), [captions, snap.position]);
  const playing = snap.status === 'playing';
  const busy = snap.status === 'loading';

  const toggle = () => (playing ? adapter.pause() : adapter.play());
  const nextRate = () => adapter.setRate(RATES[(RATES.indexOf(snap.rate) + 1) % RATES.length]);

  return (
    <View>
      <Artwork kind={artwork} image={image} height={pocket ? portraitH : 230} radiusSize={pocket ? 12 : radius.lg} style={pocket ? { width: (portraitH * 9) / 16, alignSelf: 'center' } : undefined}>
        <View style={styles.topRow}>
          <Pill tone="neutral" icon="film-outline" label={tr('Preview narration', 'पूर्वावलोकन वाचन')} />
        </View>

        {busy ? (
          <View style={styles.center} accessibilityLiveRegion="polite" accessibilityLabel={tr('Loading', 'लोड हो रहा है')}>
            <ActivityIndicator color="#fff" />
            <T v="small" onPrimary style={{ marginTop: 8 }}>
              {title}
            </T>
            <Button kind="ghost" small label={tr('Cancel', 'रद्द करें')} onPress={onBack} style={{ marginTop: 8 }} />
          </View>
        ) : snap.status === 'error' ? (
          <View style={styles.center} accessibilityLiveRegion="assertive">
            <Ionicons name="alert-circle-outline" size={30} color="#fff" />
            <T v="body" onPrimary center style={{ marginTop: 6 }}>
              {tr('We couldn’t play this video.', 'यह वीडियो चल नहीं सका।')}
            </T>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Button small kind="secondary" label={tr('Retry', 'फिर कोशिश करें')} onPress={() => adapter.load(source, snap.position)} />
              {pocket ? null : <Button small kind="secondary" label={tr('Read transcript', 'ट्रांसक्रिप्ट पढ़ें')} onPress={onOpenTranscript} />}
            </View>
          </View>
        ) : snap.status === 'offline' ? (
          <View style={styles.center} accessibilityLiveRegion="assertive">
            <Ionicons name="cloud-offline-outline" size={30} color="#fff" />
            <T v="body" onPrimary center style={{ marginTop: 6 }}>
              {tr('You’re offline. Your place is saved.', 'आप ऑफ़लाइन हैं। आपकी जगह सुरक्षित है।')}
            </T>
            {pocket ? null : <Button small kind="secondary" label={tr('Read transcript', 'ट्रांसक्रिप्ट पढ़ें')} onPress={onOpenTranscript} style={{ marginTop: 10 }} />}
          </View>
        ) : (
          <Pressable
            onPress={toggle}
            accessibilityRole="button"
            accessibilityLabel={playing ? tr('Pause', 'रोकें') : tr('Play', 'चलाएँ')}
            style={styles.center}
          >
            {!playing ? (
              <View style={styles.playDisc}>
                <Ionicons name="play" size={30} color="#fff" style={{ marginLeft: 3 }} />
              </View>
            ) : null}
          </Pressable>
        )}

        {captionsOn && caption && snap.status !== 'error' && snap.status !== 'offline' && snap.status !== 'loading' ? (
          <View style={styles.captionWrap} pointerEvents="none">
            <View style={styles.captionBox} accessibilityLabel={tr('Caption', 'कैप्शन') + ': ' + caption.text}>
              <T v="small" onPrimary center style={caption.kind === 'shlok' ? { fontStyle: 'italic' } : undefined}>
                {caption.text}
              </T>
            </View>
          </View>
        ) : null}
      </Artwork>

      {captionsOn && captionNotice ? (
        <T v="caption" soft style={{ marginTop: space.sm }}>
          {captionNotice}
        </T>
      ) : null}

      <View style={{ marginTop: space.md }}>
        <Scrubber snap={snap} adapter={adapter} />
        <View style={styles.timeRow}>
          <T v="caption" soft>{formatClock(snap.position)}</T>
          <T v="caption" soft>{formatClock(snap.duration)}</T>
        </View>
      </View>

      <View style={styles.controls}>
        <Ctl icon="refresh-outline" label={tr('Replay 10 seconds', '10 सेकंड पीछे')} onPress={() => adapter.seek(snap.position - 10)} flip />
        <Ctl icon={playing ? 'pause' : 'play'} label={playing ? tr('Pause', 'रोकें') : tr('Play', 'चलाएँ')} onPress={toggle} big />
        <Ctl icon={snap.muted ? 'volume-mute' : 'volume-high'} label={snap.muted ? tr('Unmute', 'आवाज़ चालू करें') : tr('Mute', 'म्यूट करें')} onPress={() => adapter.setMuted(!snap.muted)} />
        <Pressable accessibilityRole="button" accessibilityLabel={tr(`Speed ${snap.rate}x`, `गति ${snap.rate}x`)} onPress={nextRate} style={styles.textCtl}>
          <T v="small" style={{ fontWeight: '700' }}>{snap.rate}x</T>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: captionsOn }}
          accessibilityLabel={captionsOn ? tr('Turn captions off', 'कैप्शन बंद करें') : tr('Turn captions on', 'कैप्शन चालू करें')}
          onPress={onToggleCaptions}
          style={styles.textCtl}
        >
          <Ionicons name={captionsOn ? 'chatbox-ellipses' : 'chatbox-ellipses-outline'} size={22} color="#888" />
        </Pressable>
      </View>

      {__DEV__ && !pocket ? (
        <View style={styles.devRow}>
          <T v="caption" soft>Dev:</T>
          <Button small kind="ghost" label="Simulate error" onPress={() => adapter.simulate('error')} />
          <Button small kind="ghost" label="Recover" onPress={() => adapter.simulate('recover')} />
        </View>
      ) : null}
    </View>
  );
}

function Ctl({ icon, label, onPress, big, flip }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void; big?: boolean; flip?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.textCtl, big && styles.bigCtl]}>
      <Ionicons name={icon} size={big ? 28 : 22} color={big ? '#fff' : '#888'} style={flip ? { transform: [{ scaleX: -1 }] } : undefined} />
    </Pressable>
  );
}

function Scrubber({ snap, adapter }: { snap: PlaybackSnapshot; adapter: PlaybackAdapter }) {
  const tr = useTr();
  const width = useRef(1);
  const pct = snap.duration ? snap.position / snap.duration : 0;
  return (
    <Pressable
      accessibilityRole="adjustable"
      accessibilityLabel={tr('Playback position', 'प्लेबैक स्थिति')}
      accessibilityValue={{ min: 0, max: Math.round(snap.duration), now: Math.round(snap.position) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => adapter.seek(snap.position + (e.nativeEvent.actionName === 'increment' ? 10 : -10))}
      onLayout={(e) => (width.current = e.nativeEvent.layout.width)}
      onPress={(e) => adapter.seek((e.nativeEvent.locationX / width.current) * snap.duration)}
      style={styles.scrub}
    >
      <View style={styles.scrubTrack}>
        <View style={[styles.scrubFill, { width: `${pct * 100}%` }]} />
      </View>
      <View style={[styles.scrubKnob, { left: `${pct * 100}%` }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topRow: { position: 'absolute', top: 10, left: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12 },
  playDisc: { width: 68, height: 68, borderRadius: 34, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  captionWrap: { position: 'absolute', left: 10, right: 10, bottom: 10 },
  captionBox: { backgroundColor: 'rgba(0,0,0,0.62)', borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 10 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm },
  textCtl: { minWidth: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 23 },
  bigCtl: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#B15A17' },
  scrub: { height: 28, justifyContent: 'center' },
  scrubTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(128,128,128,0.3)', overflow: 'hidden' },
  scrubFill: { height: '100%', backgroundColor: '#B15A17' },
  scrubKnob: { position: 'absolute', width: 16, height: 16, borderRadius: 8, marginLeft: -8, backgroundColor: '#B15A17' },
  devRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
});
