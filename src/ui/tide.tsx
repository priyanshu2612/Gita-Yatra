import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { addDays, localDateStr } from '../logic/dates';
import { useStore } from '../state/store';
import { paper, space, tide, tideSky } from '../theme';
import { ThemeScope, useTr, useUiLang } from './hooks';
import { Icon, T } from './kit';

/* TIDE_UI building blocks: glass sheets, luminous orbs and white pill actions. */

type OrbKind = 'white' | 'black' | 'red' | 'gold';

const ORB: Record<OrbKind, { fill: [string, string]; border: string; glow: string }> = {
  white: { fill: ['rgba(255,255,255,0.97)', 'rgba(226,233,246,0.86)'], border: 'rgba(255,255,255,0.95)', glow: 'rgba(255,255,255,0.55)' },
  black: { fill: ['rgba(40,34,48,0.78)', 'rgba(20,16,26,0.86)'], border: 'rgba(255,255,255,0.28)', glow: 'rgba(0,0,0,0)' },
  red: { fill: ['#F6A98C', '#BE4E78'], border: 'rgba(255,236,226,0.9)', glow: 'rgba(246,140,130,0.6)' },
  gold: { fill: ['#FFE7A8', '#E9B04A'], border: 'rgba(255,244,214,0.95)', glow: 'rgba(255,214,120,0.55)' },
};

const glow = (color: string): ViewStyle =>
  Platform.select({
    web: { boxShadow: `0px 0px 18px ${color}` } as ViewStyle,
    default: { shadowColor: color, shadowOpacity: 1, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 4 },
  }) as ViewStyle;

export function TideOrb({ size = 56, kind = 'white', children, style }: { size?: number; kind?: OrbKind; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const o = ORB[kind];
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: o.border, overflow: 'hidden' }, glow(o.glow), style]}>
      <LinearGradient colors={o.fill} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', top: 2, left: size * 0.16, right: size * 0.16, height: size * 0.3, borderRadius: size, backgroundColor: kind === 'black' ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.22)' }} />
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{children}</View>
    </View>
  );
}

/** Large rounded frosted sheet (the screenshot's detail panel). Content is white-on-glass. */
export function GlassSheet({ children, style, padded = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  return (
    <ThemeScope palette={tide}>
      <View style={[styles.sheet, style]}>
        {/* No BlurView here: backdrop blur on a tall scrolling sheet renders incorrectly on web. */}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: tideSky.glass }]} />
        <LinearGradient colors={['rgba(255,255,255,0.14)', 'rgba(255,255,255,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 80 }} />
        <View style={padded ? { padding: space.lg, paddingVertical: space.xl } : undefined}>{children}</View>
      </View>
    </ThemeScope>
  );
}

const tidePaper = { ...paper, bg: tideSky.paper, ink: tideSky.paperInk, inkSoft: tideSky.paperSoft, line: 'rgba(35,29,43,0.16)', primary: '#3A2F6B', surface: '#FFFFFF' };

/** Frosted white card for text that must be read closely (shloks, calendar, stats). */
export function TidePaper({ children, style, onPress, label }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const body = (
    <ThemeScope palette={tidePaper}>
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

/** Primary action: a white pill with dark text, sized for the thumb. */
export function TideButton({ label, sublabel, onPress, icon = 'play', disabled }: { label: string; sublabel?: string; onPress: () => void; icon?: React.ComponentProps<typeof Icon>['name']; disabled?: boolean }) {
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
        style={[styles.tideBtn, glow('rgba(255,255,255,0.25)'), { opacity: disabled ? 0.5 : 1 }]}
      >
        <View style={styles.tideBtnIcon}>
          <Icon name={icon} size={18} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1, marginLeft: space.md }}>
          <T v="heading" color="#2A2430" numberOfLines={1} style={{ fontWeight: '600' }}>
            {label}
          </T>
          {sublabel ? (
            <T v="caption" color="#5A5264" numberOfLines={1}>
              {sublabel}
            </T>
          ) : null}
        </View>
        <Icon name="arrow-forward" size={20} color="#2A2430" />
      </Pressable>
    </Animated.View>
  );
}

/** Sun-to-Sat strip for this week; practised days are filled, today is ringed. */
export function WeekStrip({ practiced, today }: { practiced: Set<string>; today: string }) {
  const tr = useTr();
  const lang = useUiLang();
  const t = new Date(today + 'T00:00:00');
  const start = addDays(today, -t.getDay()); // Sunday
  const letters = lang === 'hi' ? ['र', 'सो', 'मं', 'बु', 'गु', 'शु', 'श'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const locale = lang === 'hi' ? 'hi-IN' : 'en-IN';
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {letters.map((l, i) => {
        const date = addDays(start, i);
        const did = practiced.has(date);
        const isToday = date === today;
        const future = date > today;
        const label = `${new Date(date + 'T00:00:00').toLocaleDateString(locale, { weekday: 'long' })}${did ? ', ' + tr('practised', 'अभ्यास किया') : ''}${isToday ? ', ' + tr('today', 'आज') : ''}`;
        return (
          <View key={i} accessible accessibilityLabel={label} style={{ alignItems: 'center', width: 40 }}>
            <T v="caption" color={isToday ? '#FFFFFF' : 'rgba(255,255,255,0.72)'} style={{ fontWeight: isToday ? '600' : '500' }}>
              {l}
            </T>
            <View
              style={[
                styles.day,
                did && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
                isToday && !did && { borderColor: '#FFFFFF', borderWidth: 2 },
                future && { opacity: 0.45 },
              ]}
            >
              {did ? <Icon name="checkmark" size={15} color="#2A2430" /> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Segmented progress: one bar per lesson. */
export function TideTrail({ total, done, label }: { total: number; done: number; label: string }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: total, now: done }} style={{ flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < done ? '#FFFFFF' : 'rgba(255,255,255,0.25)' }} />
      ))}
    </View>
  );
}

/** Soft ring that breathes around the next orb. Motion only points at what to do next. */
export function TidePulse({ size }: { size: number }) {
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
        borderColor: 'rgba(255,255,255,0.9)',
        opacity: reduce ? 0.5 : t.interpolate({ inputRange: [0, 1], outputRange: [0.75, 0] }),
        transform: [{ scale: reduce ? 1.2 : t.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }],
      }}
    />
  );
}

/** Completion reward: a warm orb that blooms in once. */
export function TideBloom({ size = 120, children }: { size?: number; children?: React.ReactNode }) {
  const { state } = useStore();
  const v = useRef(new Animated.Value(state.prefs.reducedMotion ? 1 : 0)).current;
  useEffect(() => {
    if (state.prefs.reducedMotion) return;
    Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 5, bounciness: 10 }).start();
  }, [v, state.prefs.reducedMotion]);
  return (
    <Animated.View style={{ alignSelf: 'center', opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
      <View style={{ position: 'absolute', left: -size * 0.35, top: -size * 0.35, width: size * 1.7, height: size * 1.7, borderRadius: size, backgroundColor: 'rgba(255,214,150,0.18)' }} />
      <TideOrb size={size} kind="gold">
        {children}
      </TideOrb>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: { borderRadius: 32, borderWidth: 1, borderColor: tideSky.glassBorder, overflow: 'hidden' },
  paper: { backgroundColor: tideSky.paper, borderRadius: 28, padding: space.xl },
  tideBtn: { flexDirection: 'row', alignItems: 'center', minHeight: 68, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#FFFFFF' },
  tideBtnIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#2A2430', alignItems: 'center', justifyContent: 'center' },
  day: { width: 28, height: 28, borderRadius: 14, marginTop: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', alignItems: 'center', justifyContent: 'center' },
});
