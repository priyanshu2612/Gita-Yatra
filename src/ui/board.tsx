import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useStore } from '../state/store';
import { board, paper, radius, space } from '../theme';
import { ThemeScope, useTheme, useUiStyle } from './hooks';
import { Icon, T } from './kit';
import { PocketBloom, PocketButton, PocketCard, PocketCoin, PocketPulse, PocketSheet, PocketTrail } from './pocket';
import { GlassSheet, TideBloom, TideButton, TideOrb, TidePaper, TidePulse, TideTrail } from './tide';

export type CoinKind = 'white' | 'black' | 'red' | 'gold';

const COIN: Record<CoinKind, { fill: [string, string]; ring: string; inner: string }> = {
  white: { fill: ['#FFFDF5', '#E8DAB9'], ring: '#B8A176', inner: 'rgba(120,90,40,0.35)' },
  black: { fill: ['#45322A', '#140A06'], ring: '#7A604D', inner: 'rgba(255,220,180,0.22)' },
  red: { fill: ['#EC5347', '#9A1D17'], ring: '#FFC2B8', inner: 'rgba(255,230,220,0.45)' },
  gold: { fill: ['#FFDD6A', '#D9901A'], ring: '#8A5607', inner: 'rgba(120,70,0,0.4)' },
};

const lift: ViewStyle = Platform.select({
  web: { boxShadow: '0px 3px 5px rgba(0,0,0,0.35)' } as ViewStyle,
  default: { shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 4, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
}) as ViewStyle;

/** A carrom coin: turned-wood disc with a rim and an inner ring. Children sit in the centre. */
function GameCoin({ size = 56, kind = 'white', children, style }: { size?: number; kind?: CoinKind; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const k = COIN[kind];
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: Math.max(2, size * 0.05), borderColor: k.ring, overflow: 'hidden' }, lift, style]}>
      <LinearGradient colors={k.fill} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
      <View
        style={{
          position: 'absolute',
          top: size * 0.13,
          left: size * 0.13,
          right: size * 0.13,
          bottom: size * 0.13,
          borderRadius: size,
          borderWidth: 1.5,
          borderColor: k.inner,
        }}
      />
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{children}</View>
    </View>
  );
}

/** Dark walnut stage with faint grain. Sits behind wood-scoped screens. */
export function WoodBackdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={[board.walnutTop, board.walnutBottom]} style={StyleSheet.absoluteFill} />
      {Array.from({ length: 26 }, (_, i) => (
        <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: `${(i / 26) * 100}%`, height: 1 + (i % 3), backgroundColor: 'rgba(255,190,120,0.035)' }} />
      ))}
    </View>
  );
}

/** The maple playing surface with a marigold frame and four pockets. Content sits inside the frame. */
function GameBoardFrame({ children, style, padded = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  const pocket = (pos: ViewStyle) => <View pointerEvents="none" style={[styles.pocket, pos]} />;
  return (
    <ThemeScope palette={{ ...paper, bg: board.mapleBottom, ink: board.boardInk, inkSoft: board.boardSoft, line: board.line, primary: '#8F2B0C' }}>
      <View style={[styles.frame, lift, style]}>
        <LinearGradient colors={[board.mapleTop, board.mapleBottom]} style={[StyleSheet.absoluteFill, { borderRadius: 20 }]} />
        <View pointerEvents="none" style={styles.baseline} />
        {pocket({ top: 6, left: 6 })}
        {pocket({ top: 6, right: 6 })}
        {pocket({ bottom: 6, left: 6 })}
        {pocket({ bottom: 6, right: 6 })}
        <View style={padded ? { padding: space.lg, paddingVertical: space.xl } : undefined}>{children}</View>
      </View>
    </ThemeScope>
  );
}

/** Parchment card for text that must be read closely (shloks, stats, calendar). */
function GamePaperCard({ children, style, onPress, label }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const body = (
    <ThemeScope palette={paper}>
      <View style={[styles.paper, style]}>{children}</View>
    </ThemeScope>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}>
      {body}
    </Pressable>
  );
}

/** Primary thumb-zone action: a marigold striker that presses down with a spring. */
function GameStrikerButton({ label, onPress, icon = 'play', disabled, sublabel }: { label: string; onPress: () => void; icon?: React.ComponentProps<typeof Icon>['name']; disabled?: boolean; sublabel?: string }) {
  const { state } = useStore();
  const scale = useRef(new Animated.Value(1)).current;
  const reduce = state.prefs.reducedMotion;
  const to = (v: number) => !reduce && Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 8 }).start();
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={sublabel ? `${label}. ${sublabel}` : label}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPressIn={() => to(0.96)}
        onPressOut={() => to(1)}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          onPress();
        }}
      >
        <LinearGradient colors={['#FFD25A', '#F0A020']} style={[styles.striker, lift, { opacity: disabled ? 0.5 : 1 }]}>
          <GameCoin size={44} kind="red">
            <Icon name={icon} size={20} color="#fff" />
          </GameCoin>
          <View style={{ flex: 1, marginLeft: space.md }}>
            <T v="heading" color="#2A1405" style={{ fontWeight: '700' }} numberOfLines={1}>
              {label}
            </T>
            {sublabel ? (
              <T v="caption" color="#4A2A0C" numberOfLines={1}>
                {sublabel}
              </T>
            ) : null}
          </View>
          <Icon name="chevron-forward" size={22} color="#2A1405" />
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

/** Pulsing ring drawn around the coin the learner should play next. Motion is used once, to point. */
function GamePulseRing({ size }: { size: number }) {
  const { state } = useStore();
  const t = useRef(new Animated.Value(0)).current;
  const reduce = state.prefs.reducedMotion;
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 1800, easing: Easing.out(Easing.ease), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduce, t]);
  const c = useTheme();
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 3,
        borderColor: '#C8322B',
        opacity: reduce ? 0.5 : t.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
        transform: [{ scale: reduce ? 1.15 : t.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }],
        backgroundColor: 'transparent',
        shadowColor: c.primary,
      }}
    />
  );
}

/** Row of small coins showing progress through the path (filled = completed). */
function GameCoinTrail({ total, done, label }: { total: number; done: number; label: string }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: total, now: done }} style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
      {Array.from({ length: total }, (_, i) => (
        <GameCoin key={i} size={22} kind={i < done ? 'gold' : 'black'} style={{ opacity: i < done ? 1 : 0.55 }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 26, borderWidth: 7, borderColor: board.frame },
  baseline: { position: 'absolute', top: 12, left: 12, right: 12, bottom: 12, borderRadius: 16, borderWidth: 1.5, borderColor: board.line },
  pocket: { position: 'absolute', width: 22, height: 22, borderRadius: 11, backgroundColor: board.pocket },
  paper: { backgroundColor: paper.bg, borderRadius: radius.md, padding: space.lg, borderWidth: 1.5, borderColor: '#D8BE93' },
  striker: { flexDirection: 'row', alignItems: 'center', minHeight: 72, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 2, borderColor: '#9C5D08' },
});

/** Reward coin that drops onto the board once on completion. Static when motion is reduced. */
function GameCoinDrop({ size = 120, children }: { size?: number; children?: React.ReactNode }) {
  const { state } = useStore();
  const drop = useRef(new Animated.Value(state.prefs.reducedMotion ? 1 : 0)).current;
  useEffect(() => {
    if (state.prefs.reducedMotion) return;
    Animated.spring(drop, { toValue: 1, useNativeDriver: true, speed: 6, bounciness: 14 }).start();
  }, [drop, state.prefs.reducedMotion]);
  return (
    <Animated.View
      style={{
        alignSelf: 'center',
        opacity: drop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
        transform: [
          { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-120, 0] }) },
          { rotate: drop.interpolate({ inputRange: [0, 1], outputRange: ['-200deg', '0deg'] }) },
        ],
      }}
    >
      <GameCoin size={size} kind="gold">
        {children}
      </GameCoin>
    </Animated.View>
  );
}

/* Style switch: every screen imports these, and the active UI style picks the look. */

export function Coin(p: React.ComponentProps<typeof GameCoin>) {
  const s = useUiStyle();
  return s === 'POCKET_UI' ? <PocketCoin {...p} /> : s === 'TIDE_UI' ? <TideOrb {...p} /> : <GameCoin {...p} />;
}
export function BoardFrame(p: React.ComponentProps<typeof GameBoardFrame>) {
  const s = useUiStyle();
  return s === 'POCKET_UI' ? <PocketSheet {...p} /> : s === 'TIDE_UI' ? <GlassSheet {...p} /> : <GameBoardFrame {...p} />;
}
export function PaperCard(p: React.ComponentProps<typeof GamePaperCard>) {
  const s = useUiStyle();
  return s === 'POCKET_UI' ? <PocketCard {...p} /> : s === 'TIDE_UI' ? <TidePaper {...p} /> : <GamePaperCard {...p} />;
}
export function StrikerButton(p: React.ComponentProps<typeof GameStrikerButton>) {
  const s = useUiStyle();
  return s === 'POCKET_UI' ? <PocketButton {...p} /> : s === 'TIDE_UI' ? <TideButton {...p} /> : <GameStrikerButton {...p} />;
}
export function PulseRing(p: React.ComponentProps<typeof GamePulseRing>) {
  const s = useUiStyle();
  return s === 'POCKET_UI' ? <PocketPulse {...p} /> : s === 'TIDE_UI' ? <TidePulse {...p} /> : <GamePulseRing {...p} />;
}
export function CoinTrail(p: React.ComponentProps<typeof GameCoinTrail>) {
  const s = useUiStyle();
  return s === 'POCKET_UI' ? <PocketTrail {...p} /> : s === 'TIDE_UI' ? <TideTrail {...p} /> : <GameCoinTrail {...p} />;
}
export function CoinDrop(p: React.ComponentProps<typeof GameCoinDrop>) {
  const s = useUiStyle();
  return s === 'POCKET_UI' ? <PocketBloom {...p} /> : s === 'TIDE_UI' ? <TideBloom {...p} /> : <GameCoinDrop {...p} />;
}
