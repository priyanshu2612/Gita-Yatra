import { LinearGradient } from 'expo-linear-gradient';
import { Check, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX, X } from 'lucide-react-native';
import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatClock } from '../logic/dates';
import { pocketTokens as k, space } from '../theme';
import { useTr } from '../ui/hooks';
import { Artwork, Button, T } from '../ui/kit';
import { SoftBlur } from '../ui/pocket';
import { VideoView } from 'expo-video';
import { PlaybackAdapter, PlaybackSnapshot, PlaybackSource } from './adapter';
import { normalizedSnapshot, SHLOKA_VIDEO, useVideoPlayback } from './videoAdapter';

const RATES = [1, 1.25, 1.5, 2];

interface Props {
  source: PlaybackSource;
  startAt: number;
  artwork: string;
  image?: import('react-native').ImageSourcePropType;
  title: string;
  onSnapshot: (s: PlaybackSnapshot) => void;
  onClose: () => void;
  /** The tick in the top-right corner: "I've completed this". */
  onComplete: () => void;
}

/** POCKET_UI full-screen portrait player: video fills the screen, controls float over it. */
export function PocketPlayer({ source, startAt, artwork, image, title, onSnapshot, onClose, onComplete }: Props) {
  const tr = useTr();
  const insets = useSafeAreaInsets();
  const { player, adapter, snap } = useVideoPlayback(SHLOKA_VIDEO, source, startAt);
  const nominal = source.kind === 'narration' ? source.durationSeconds : 0;

  // Progress is reported against the lesson's nominal length, whatever the clip's real length is.
  useEffect(() => {
    onSnapshot(normalizedSnapshot(snap, nominal));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap]);

  const playing = snap.status === 'playing';
  const toggle = () => (playing ? adapter.pause() : adapter.play());
  const nextRate = () => adapter.setRate(RATES[(RATES.indexOf(snap.rate) + 1) % RATES.length]);

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <Artwork kind={artwork} image={image} height={0} radiusSize={0} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, height: '100%' }} />
      <VideoView player={player} contentFit="cover" nativeControls={false} style={StyleSheet.absoluteFill} />

      <Pressable accessibilityRole="button" accessibilityLabel={playing ? tr('Pause', 'रोकें') : tr('Play', 'चलाएँ')} onPress={toggle} style={StyleSheet.absoluteFill}>
        {!playing && snap.status !== 'loading' && snap.status !== 'error' && snap.status !== 'offline' ? (
          <View style={styles.centerWrap} pointerEvents="none">
            <View style={styles.playDisc}>
              <SoftBlur intensity={30} style={StyleSheet.absoluteFill} />
              <View style={{ zIndex: 1 }}>
                <Play size={30} color="#FFFFFF" fill="#FFFFFF" strokeWidth={1.8} strokeLinejoin="round" />
              </View>
            </View>
          </View>
        ) : null}
      </Pressable>

      {snap.status === 'loading' ? (
        <View style={styles.centerWrap} pointerEvents="none" accessibilityLiveRegion="polite" accessibilityLabel={tr('Loading', 'लोड हो रहा है')}>
          <ActivityIndicator color="#fff" />
        </View>
      ) : null}
      {snap.status === 'error' || snap.status === 'offline' ? (
        <View style={styles.centerWrap} accessibilityLiveRegion="assertive">
          <T v="body" onPrimary center>
            {snap.status === 'error' ? tr('We couldn’t play this video.', 'यह वीडियो चल नहीं सका।') : tr('You’re offline. Your place is saved.', 'आप ऑफ़लाइन हैं। आपकी जगह सुरक्षित है।')}
          </T>
          {snap.status === 'error' ? <Button small kind="secondary" label={tr('Retry', 'फिर कोशिश करें')} onPress={() => adapter.load(source, snap.position)} style={{ marginTop: 12 }} /> : null}
        </View>
      ) : null}

      {/* Top bar */}
      <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} style={[styles.top, { height: insets.top + 96 }]} pointerEvents="none" />
      <View style={[styles.topBar, { top: insets.top + 12 }]}>
        <BarButton label={tr('Close', 'बंद करें')} onPress={onClose}>
          <X size={22} color="#FFFFFF" strokeWidth={2} />
        </BarButton>
        <View style={[styles.barBox, { flex: 1, marginHorizontal: 12, paddingHorizontal: 12 }]}>
          <SoftBlur intensity={30} style={StyleSheet.absoluteFill} />
          <T v="heading" color="#FFFFFF" numberOfLines={1} center>
            {title}
          </T>
        </View>
        <BarButton label={tr('Mark as completed', 'पूरा हुआ चिह्नित करें')} onPress={onComplete}>
          <Check size={22} color={k.glow} strokeWidth={2.4} />
        </BarButton>
      </View>

      {/* Bottom controls */}
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.78)']} style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
        <View style={styles.scrubRow}>
          <T v="caption" color="rgba(255,255,255,0.85)">{formatClock(snap.position)}</T>
          <Scrubber snap={snap} adapter={adapter} />
          <T v="caption" color="rgba(255,255,255,0.85)">{formatClock(snap.duration)}</T>
        </View>

        <View style={styles.controls}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr(`Speed ${snap.rate}x`, `गति ${snap.rate}x`)} onPress={nextRate} style={styles.ctl}>
            <T v="small" color="#FFFFFF" style={{ fontWeight: '500' }}>{snap.rate}x</T>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Replay 10 seconds', '10 सेकंड पीछे')} onPress={() => adapter.seek(snap.position - 10)} style={styles.ctl}>
            <RotateCcw size={26} color="#FFFFFF" strokeWidth={1.8} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={playing ? tr('Pause', 'रोकें') : tr('Play', 'चलाएँ')} onPress={toggle} style={[styles.ctl, { width: 64 }]}>
            {playing ? <Pause size={38} color="#FFFFFF" fill="#FFFFFF" strokeWidth={1.8} strokeLinejoin="round" /> : <Play size={38} color="#FFFFFF" fill="#FFFFFF" strokeWidth={1.8} strokeLinejoin="round" />}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Forward 10 seconds', '10 सेकंड आगे')} onPress={() => adapter.seek(snap.position + 10)} style={styles.ctl}>
            <RotateCw size={26} color="#FFFFFF" strokeWidth={1.8} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={snap.muted ? tr('Unmute', 'आवाज़ चालू करें') : tr('Mute', 'म्यूट करें')} onPress={() => adapter.setMuted(!snap.muted)} style={styles.ctl}>
            {snap.muted ? <VolumeX size={24} color="#FFFFFF" strokeWidth={1.8} /> : <Volume2 size={24} color="#FFFFFF" strokeWidth={1.8} />}
          </Pressable>
        </View>
      </LinearGradient>
    </View>
  );
}

function BarButton({ children, onPress, label }: { children: React.ReactNode; onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={({ pressed }) => [styles.barBox, styles.barBtn, { opacity: pressed ? 0.75 : 1 }]}>
      <SoftBlur intensity={30} style={StyleSheet.absoluteFill} />
      <View style={{ zIndex: 1 }}>{children}</View>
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
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct * 100}%` }]} />
      </View>
      <View style={[styles.knob, { left: `${pct * 100}%` }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  centerWrap: { ...({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const), alignItems: 'center', justifyContent: 'center', padding: space.xl },
  playDisc: { width: 76, height: 76, borderRadius: 38, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', paddingLeft: 4 },
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center' },
  barBox: { height: 48, borderRadius: 12, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center' },
  barBtn: { width: 48, alignItems: 'center' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 80, paddingHorizontal: 16 },
  captionBox: { alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 14, marginBottom: 14 },
  scrubRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  scrub: { flex: 1, height: 28, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#FFFFFF' },
  knob: { position: 'absolute', width: 14, height: 14, borderRadius: 7, marginLeft: -7, backgroundColor: '#FFFFFF' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  ctl: { minWidth: 44, height: 52, alignItems: 'center', justifyContent: 'center' },
});
