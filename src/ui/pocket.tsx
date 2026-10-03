import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, ImageStyle, Platform, Pressable, StyleProp, StyleSheet, useWindowDimensions, View, ViewStyle } from 'react-native';
import { useStore } from '../state/store';
import { pocket, pocketTokens as k, space } from '../theme';
import { ThemeScope } from './hooks';
import { Icon, T } from './kit';

/* POCKET_UI building blocks: cinematic black canvas, outlined pills, squared tags, gold coins. */

type CoinKind = 'white' | 'black' | 'red' | 'gold' | 'bronze';

const COIN: Record<CoinKind, { fill: [string, string]; ring: string; face: string }> = {
  gold: { fill: ['#FFC043', '#F08A12'], ring: '#FFE08A', face: '#FFB52E' },
  bronze: { fill: ['#D4A21F', '#94680A'], ring: '#EBCB6A', face: '#B98514' },
  white: { fill: ['#FFFFFF', '#D9DCE6'], ring: '#FFFFFF', face: '#F1F2F7' },
  black: { fill: ['#2A2A2F', '#111113'], ring: 'rgba(255,255,255,0.3)', face: '#1B1B1E' },
  red: { fill: ['#FFE066', '#FFB400'], ring: '#FFF1B0', face: '#FFCB2E' },
};

const glow = (color: string, radius = 14): ViewStyle =>
  Platform.select({
    web: { boxShadow: `0px 0px ${radius}px ${color}` } as ViewStyle,
    default: { shadowColor: color, shadowOpacity: 1, shadowRadius: radius * 0.7, shadowOffset: { width: 0, height: 0 }, elevation: 4 },
  }) as ViewStyle;

/** A rimmed coin: bright ring, deeper face and a small embossed dot, like the store's currency mark. */
export function PocketCoin({ size = 56, kind = 'gold', children, style }: { size?: number; kind?: CoinKind; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = COIN[kind];
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }, kind === 'gold' && glow('rgba(245,166,35,0.45)', size * 0.3), style]}>
      <LinearGradient colors={c.fill} start={{ x: 0.15, y: 0 }} end={{ x: 0.85, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', left: size * 0.09, top: size * 0.09, right: size * 0.09, bottom: size * 0.09, borderRadius: size, borderWidth: Math.max(1.5, size * 0.05), borderColor: c.ring, backgroundColor: c.face }} />
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{children}</View>
    </View>
  );
}

/** Raised dark panel with a hairline edge. Content is white-on-charcoal. */
export function PocketSheet({ children, style, padded = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  return (
    <ThemeScope palette={pocket}>
      <View style={[styles.sheet, style]}>
        <LinearGradient colors={['rgba(255,255,255,0.06)', 'rgba(255,255,255,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 72 }} pointerEvents="none" />
        <View style={padded ? { padding: space.lg, paddingVertical: space.xl } : undefined}>{children}</View>
      </View>
    </ThemeScope>
  );
}

/** Reading surface: a slightly lifted charcoal card (the dark stage has no parchment). */
export function PocketCard({ children, style, onPress, label }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const body = (
    <ThemeScope palette={pocket}>
      <View style={[styles.card, style]}>{children}</View>
    </ThemeScope>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}>
      {body}
    </Pressable>
  );
}

/** Ink on parchment: only the verse is solid black, everything else is a faded brown. */
const parchmentInk = { ...pocket, surface: 'transparent', primary: '#14100A', onPrimary: '#FFFFFF', ink: '#14100A', inkSoft: 'rgba(50,34,12,0.5)', line: 'rgba(50,34,12,0.3)', locked: 'rgba(50,34,12,0.4)' };
const photoInk = { ...pocket, surface: 'transparent', ink: '#FFFFFF', inkSoft: 'rgba(255,255,255,0.78)', line: 'rgba(255,255,255,0.3)', locked: 'rgba(255,255,255,0.55)' };

/** Small shortcut card with a soft photographic sky behind white text and a light scrim for contrast. */
export function PocketPhotoCard({ source, children, style, onPress, label }: { source: number; children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const body = (
    <ThemeScope palette={photoInk}>
      <View style={[style, styles.photo]}>
        <Image source={source} contentFit="cover" style={StyleSheet.absoluteFill} aria-hidden />
        <LinearGradient colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.3)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={{ zIndex: 1 }}>{children}</View>
      </View>
    </ThemeScope>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}>
      {body}
    </Pressable>
  );
}

/** A card on aged parchment, for the verse: the one surface in this theme that is light. */
export function PocketParchment({ children, style, onPress, label }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const body = (
    <ThemeScope palette={parchmentInk}>
      <View style={[styles.parchment, style]}>
        <Image source={require('../../assets/parchment.webp')} contentFit="cover" style={StyleSheet.absoluteFill} aria-hidden />
        {children}
      </View>
    </ThemeScope>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}>
      {body}
    </Pressable>
  );
}

/** Lesson pages on the illustrated background: dark ink, translucent white surfaces, dark primary button. */
export const lightPageInk = { ...pocket, bg: '#F6EEDF', surface: 'rgba(255,255,255,0.55)', surfaceAlt: 'rgba(40,28,12,0.08)', ink: '#1B140C', inkSoft: 'rgba(40,28,12,0.58)', line: 'rgba(40,28,12,0.18)', primary: '#1B140C', onPrimary: '#FFFFFF', warn: '#9A6A00', locked: 'rgba(40,28,12,0.45)', accent: '#9A6A00' };

const journeyInk = { ...pocket, surface: 'transparent', ink: '#1B140C', inkSoft: 'rgba(40,28,12,0.58)', line: 'rgba(40,28,12,0.3)', locked: 'rgba(40,28,12,0.45)' };

export type BadgeKind = 'peacock' | 'conch' | 'lotus' | 'bow';
const BADGE_SRC: Record<BadgeKind, number> = {
  peacock: require('../../assets/badge-peacock.png'),
  conch: require('../../assets/badge-conch.webp'),
  lotus: require('../../assets/badge-lotus.png'),
  bow: require('../../assets/badge-bow.png'),
};

/** Illustrated badge. `earned={false}` fades it so it reads as not yet collected. */
export function PocketBadge({ kind, size = 72, earned = true, style }: { kind: BadgeKind; size?: number; earned?: boolean; style?: StyleProp<ImageStyle> }) {
  return <Image source={BADGE_SRC[kind]} contentFit="contain" style={[{ width: size, height: size, opacity: earned ? 1 : 0.28 }, style]} aria-hidden />;
}

/** Empty gold-and-wave medallion with a dark number in its centre, for the practice stats. */
export function PocketMedallion({ value, size = 88 }: { value: number | string; size?: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Image source={require('../../assets/badge-medallion.webp')} contentFit="contain" style={StyleSheet.absoluteFill} aria-hidden />
      <View style={{ zIndex: 1, marginTop: size * 0.02 }}>
        <T v="title" color="#14100A" style={{ fontWeight: '700', fontSize: size * 0.3, lineHeight: size * 0.36 }}>{value}</T>
      </View>
    </View>
  );
}

/** Completion reward: the badge springs in once. */
export function PocketBadgeDrop({ kind, size = 140 }: { kind: BadgeKind; size?: number }) {
  const { state } = useStore();
  const v = useRef(new Animated.Value(state.prefs.reducedMotion ? 1 : 0)).current;
  useEffect(() => {
    if (state.prefs.reducedMotion) return;
    Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 5, bounciness: 10 }).start();
  }, [v, state.prefs.reducedMotion]);
  return (
    <Animated.View style={{ alignSelf: 'center', opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
      <PocketBadge kind={kind} size={size} />
    </Animated.View>
  );
}

/** The journey panel: a light illustrated page (peacock feather, mandala) under dark ink. Anchored to the top so the feather stays in view. */
/** `scrolling`: sits at the top of the scroll content and moves with it; otherwise it fills the screen. */
export function PocketPageBackground({ scrolling = false }: { scrolling?: boolean }) {
  const { width } = useWindowDimensions();
  if (!scrolling) return <Image source={require('../../assets/bg-journey.webp')} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} aria-hidden />;
  const h = (width * 2000) / 989;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width, height: h }}>
      <Image source={require('../../assets/bg-journey.webp')} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} aria-hidden />
      <LinearGradient colors={['rgba(246,238,223,0)', '#F6EEDF']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 160 }} />
    </View>
  );
}

export function PocketJourneyCard({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <ThemeScope palette={journeyInk}>
      <View style={[styles.journey, style]}>
        <Image source={require('../../assets/bg-journey.webp')} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} aria-hidden />
        <View style={{ zIndex: 1, padding: space.lg, paddingVertical: space.xl }}>{children}</View>
      </View>
    </ThemeScope>
  );
}

/** Primary action: a large outlined pill with a soft top sheen. Label centred, optional caption below. */
export function PocketButton({ label, sublabel, onPress, icon = 'play', disabled }: { label: string; sublabel?: string; onPress: () => void; icon?: React.ComponentProps<typeof Icon>['name']; disabled?: boolean }) {
  const { state } = useStore();
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => !state.prefs.reducedMotion && Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={sublabel ? `${label}. ${sublabel}` : label}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPressIn={() => to(0.97)}
        onPressOut={() => to(1)}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onPress();
        }}
        style={[styles.btn, { opacity: disabled ? 0.5 : 1 }]}
      >
        <LinearGradient colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0.02)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={styles.btnIcon}>
          <Icon name={icon} size={17} color={k.canvas} />
        </View>
        <View style={{ flex: 1, marginLeft: space.md }}>
          <T v="heading" color="#FFFFFF" numberOfLines={1}>
            {label}
          </T>
          {sublabel ? (
            <T v="caption" color="rgba(255,255,255,0.62)" numberOfLines={1}>
              {sublabel}
            </T>
          ) : null}
        </View>
        <Icon name="arrow-forward" size={20} color="#FFFFFF" />
      </Pressable>
    </Animated.View>
  );
}

/** Squared uppercase tag ("200% BONUS + NO ADS FOR 2 WEEKS"). */
export function PocketTag({ children, tone = 'plain', style }: { children: string; tone?: 'plain' | 'lime' | 'glow'; style?: StyleProp<ViewStyle> }) {
  const bg = tone === 'lime' ? k.lime : tone === 'glow' ? k.glow : k.tag;
  const fg = tone === 'lime' ? k.limeInk : tone === 'glow' ? k.limeInk : k.tagInk;
  return (
    <View style={[{ alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, backgroundColor: bg }, style]}>
      <T v="caption" color={fg} style={{ fontWeight: '500', letterSpacing: 1.1, textTransform: 'uppercase' }}>
        {children}
      </T>
    </View>
  );
}

/** Dotted rule used between list rows. */
export function PocketDash({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 0, borderTopWidth: 1, borderStyle: 'dashed', borderColor: k.dash }, style]} />;
}

/** Segmented progress: slim bars, the completed run lit yellow-to-amber. */
export function PocketTrail({ total, done, label }: { total: number; done: number; label: string }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: total, now: done }} style={{ flexDirection: 'row', gap: 3 }}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < done ? (i % 2 ? k.ember : k.glow) : 'rgba(255,255,255,0.14)' }} />
      ))}
    </View>
  );
}

/** Ring that breathes around the next item. Motion only points at what to do next. */
export function PocketPulse({ size }: { size: number }) {
  const { state } = useStore();
  const t = useRef(new Animated.Value(0)).current;
  const reduce = state.prefs.reducedMotion;
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 2200, easing: Easing.out(Easing.ease), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduce, t]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor: k.glow,
        opacity: reduce ? 0.5 : t.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
        transform: [{ scale: reduce ? 1.2 : t.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }],
      }}
    />
  );
}

/** Completion reward: a gold coin that springs in once. */
export function PocketBloom({ size = 120, children }: { size?: number; children?: React.ReactNode }) {
  const { state } = useStore();
  const v = useRef(new Animated.Value(state.prefs.reducedMotion ? 1 : 0)).current;
  useEffect(() => {
    if (state.prefs.reducedMotion) return;
    Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 5, bounciness: 10 }).start();
  }, [v, state.prefs.reducedMotion]);
  return (
    <Animated.View style={{ alignSelf: 'center', opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
      <View style={{ position: 'absolute', left: -size * 0.35, top: -size * 0.35, width: size * 1.7, height: size * 1.7, borderRadius: size, backgroundColor: 'rgba(245,166,35,0.12)' }} />
      <PocketCoin size={size} kind="gold">
        {children}
      </PocketCoin>
    </Animated.View>
  );
}

/**
 * Backdrop blur without colour shift. expo-blur's web build adds saturate(180%) to every layer,
 * which turns warm photos red once layers stack, so web uses a plain blur filter instead.
 */
export function SoftBlur({ intensity = 30, style }: { intensity?: number; style?: StyleProp<ViewStyle> }) {
  if (Platform.OS === 'web') {
    const f = `blur(${Math.min(intensity, 100) * 0.2}px)`;
    return <View style={[{ backgroundColor: 'rgba(0,0,0,0.08)' }, { backdropFilter: f, WebkitBackdropFilter: f } as ViewStyle, style]} />;
  }
  return <BlurView intensity={intensity} tint="dark" style={style} />;
}

/**
 * Bottom-up legibility layer for text over a photo: transparent until `start` (where the text
 * begins), then a black gradient that deepens to the bottom, with a blur that strengthens the same way.
 * expo-blur has no mask, so the blur is a stack of bands that each start lower and blur a bit more;
 * on web every band is also feathered with a CSS mask so there are no visible steps.
 */
export function PocketScrim({ start = 0.35, bands = 6 }: { start?: number; bands?: number }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: bands }, (_, i) => {
        const top = start + ((1 - start) * i) / bands;
        const feather = Platform.OS === 'web' ? ({ maskImage: 'linear-gradient(to bottom, transparent, #000 45%)', WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 45%)' } as ViewStyle) : null;
        return <SoftBlur key={i} intensity={6} style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, top: `${top * 100}%` }, feather]} />;
      })}
      <LinearGradient
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.82)']}
        locations={[0, start, 0.7, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { borderRadius: 24, borderWidth: 1, borderColor: k.hairline, backgroundColor: pocket.surface, overflow: 'hidden' },
  card: { backgroundColor: '#17171A', borderRadius: 20, borderWidth: 1, borderColor: k.hairline, padding: space.xl },
  parchment: { backgroundColor: '#EBD9B4', borderRadius: 12, overflow: 'hidden', padding: space.xl },
  journey: { backgroundColor: '#F6EEDF', borderRadius: 12, overflow: 'hidden' },
  photo: { backgroundColor: '#8C7C9A', overflow: 'hidden', borderRadius: 12 },
  btn: { flexDirection: 'row', alignItems: 'center', minHeight: 64, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: '#0E0E10', overflow: 'hidden' },
  btnIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
});
