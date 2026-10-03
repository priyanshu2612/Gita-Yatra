import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import React from 'react';
import {
  ImageSourcePropType,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { familyFor } from '../fonts';
import { useStore } from '../state/store';
import { artworkPalette, pocketTokens, radius, space } from '../theme';
import { useTheme, useTr, useUiStyle } from './hooks';
import { PocketGlyph } from './lucide';
import { PocketBackdrop, SkyBackdrop } from './sky';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'small' | 'caption' | 'sanskrit';
const sizes: Record<Variant, { fontSize: number; lineHeight: number; fontWeight: TextStyle['fontWeight'] }> = {
  display: { fontSize: 30, lineHeight: 38, fontWeight: '700' },
  title: { fontSize: 22, lineHeight: 29, fontWeight: '700' },
  heading: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  small: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  caption: { fontSize: 12.5, lineHeight: 17, fontWeight: '500' },
  sanskrit: { fontSize: 22, lineHeight: 36, fontWeight: '500' },
};

const tideSizes: Record<Variant, { fontSize: number; lineHeight: number; fontWeight: TextStyle['fontWeight'] }> = {
  display: { fontSize: 38, lineHeight: 46, fontWeight: '300' },
  title: { fontSize: 24, lineHeight: 31, fontWeight: '500' },
  heading: { fontSize: 17, lineHeight: 24, fontWeight: '500' },
  body: { fontSize: 16, lineHeight: 25, fontWeight: '400' },
  small: { fontSize: 14, lineHeight: 21, fontWeight: '400' },
  caption: { fontSize: 12.5, lineHeight: 17, fontWeight: '500' },
  sanskrit: { fontSize: 22, lineHeight: 36, fontWeight: '500' },
};

const pocketSizes: Record<Variant, { fontSize: number; lineHeight: number; fontWeight: TextStyle['fontWeight'] }> = {
  display: { fontSize: 34, lineHeight: 42, fontWeight: '500' },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '500' },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '500' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  small: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  caption: { fontSize: 12.5, lineHeight: 17, fontWeight: '500' },
  sanskrit: { fontSize: 22, lineHeight: 36, fontWeight: '500' },
};

export interface TProps extends TextProps {
  v?: Variant;
  color?: string;
  center?: boolean;
  soft?: boolean;
  onPrimary?: boolean;
}

/** Themed text. Applies the user's text-size preference on top of system Dynamic Type. */
export function T({ v = 'body', color, center, soft, onPrimary, style, ...rest }: TProps) {
  const c = useTheme();
  const { textScale: scale, uiStyle } = useStore().state.prefs;
  const s = (uiStyle === 'POCKET_UI' ? pocketSizes : uiStyle === 'TIDE_UI' ? tideSizes : sizes)[v];
  const flat = StyleSheet.flatten(style) as TextStyle | undefined;
  const family = v === 'sanskrit' ? undefined : familyFor(flat?.fontWeight ?? s.fontWeight, uiStyle);
  // POCKET_UI: the first word of every heading picks up the accent yellow.
  let body = rest.children;
  if (uiStyle === 'POCKET_UI' && rest.accessibilityRole === 'header' && !color && c.ink === '#FFFFFF') {
    const parts = React.Children.toArray(rest.children);
    const text = parts.every((x) => typeof x === 'string' || typeof x === 'number') ? parts.join('') : null;
    const m = text ? /^(\s*\S+)([\s\S]*)$/.exec(text) : null;
    if (m) body = [<Text key="w" style={{ color: pocketTokens.glow }}>{m[1]}</Text>, m[2]];
  }
  return (
    <Text
      maxFontSizeMultiplier={1.6}
      {...rest}
      children={body}
      style={[
        {
          color: color ?? (onPrimary ? '#FFFFFF' : soft ? c.inkSoft : c.ink),
          fontSize: s.fontSize * scale,
          lineHeight: s.lineHeight * scale,
          fontFamily: family,
          fontWeight: v === 'sanskrit' ? s.fontWeight : undefined,
          textAlign: center ? 'center' : undefined,
        },
        style,
        v === 'sanskrit' ? null : { fontWeight: undefined },
      ]}
    />
  );
}

export function Icon({ name, size = 20, color, solid }: { name: React.ComponentProps<typeof Ionicons>['name']; size?: number; color?: string; solid?: boolean }) {
  const c = useTheme();
  if (useUiStyle() === 'POCKET_UI') return <PocketGlyph name={name} size={size} color={color} solid={solid} />;
  return <Ionicons name={name} size={size} color={color ?? c.ink} aria-hidden />;
}

interface ButtonProps {
  label: string;
  onPress?: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  disabled?: boolean;
  hint?: string;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  testID?: string;
}

export function Button({ label, onPress, kind = 'primary', icon, disabled, hint, style, small, testID }: ButtonProps) {
  const c = useTheme();
  const bg = kind === 'primary' ? c.primary : kind === 'danger' ? c.danger : kind === 'secondary' ? c.surfaceAlt : 'transparent';
  const fg = kind === 'primary' ? c.onPrimary : kind === 'danger' ? '#FFFFFF' : kind === 'ghost' ? c.primary : c.ink;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        small && { minHeight: 40, paddingHorizontal: space.lg },
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        kind === 'secondary' && { borderWidth: 1, borderColor: c.line },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} /> : null}
      <T v={small ? 'small' : 'heading'} color={fg} style={{ fontWeight: '600' }}>
        {label}
      </T>
    </Pressable>
  );
}

export function Card({ children, style, onPress, label, hint }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string; hint?: string }) {
  const c = useTheme();
  const base = [styles.card, { backgroundColor: c.surface, borderColor: c.line }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [base, { opacity: pressed ? 0.9 : 1 }]}>
      {children}
    </Pressable>
  );
}

export function Pill({ label, tone = 'neutral', icon }: { label: string; tone?: 'neutral' | 'primary' | 'success' | 'warn'; icon?: React.ComponentProps<typeof Ionicons>['name'] }) {
  const c = useTheme();
  const pocket = useUiStyle() === 'POCKET_UI';
  // POCKET_UI: "Free" is the accent yellow, icons are outlined, and the outline is a hairline.
  const fg = pocket && tone === 'success' ? pocketTokens.glow : tone === 'primary' ? c.primary : tone === 'success' ? c.success : tone === 'warn' ? c.warn : c.inkSoft;
  return (
    <View style={[styles.pill, { borderColor: fg, backgroundColor: c.surface }, pocket && { borderWidth: 0.5 }, pocket && tone === 'neutral' && { borderColor: c.ink === '#FFFFFF' ? 'rgba(255,255,255,0.1)' : 'rgba(20,16,10,0.1)' }]}>
      {icon ? pocket ? <PocketGlyph name={icon} size={12} color={fg} style={{ marginRight: 4 }} /> : <Ionicons name={icon} size={12} color={fg} style={{ marginRight: 4 }} /> : null}
      <T v="caption" color={fg} style={pocket ? { fontWeight: '400' } : undefined}>
        {label}
      </T>
    </View>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const c = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={[styles.bar, { backgroundColor: c.surfaceAlt }]}
    >
      <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: c.primary, borderRadius: radius.pill }} />
    </View>
  );
}

/** Decorative mandala. Purely visual; hidden from screen readers. */
export function Mandala({ size = 160, petals = 12, opacity = 0.18, color = '#FFFFFF' }: { size?: number; petals?: number; opacity?: number; color?: string }) {
  const r = size / 2;
  const items = Array.from({ length: petals }, (_, i) => (360 / petals) * i);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <G opacity={opacity} fill="none" stroke={color} strokeWidth={1.4}>
        <Circle cx={r} cy={r} r={r * 0.96} />
        <Circle cx={r} cy={r} r={r * 0.62} />
        <Circle cx={r} cy={r} r={r * 0.22} />
        {items.map((deg) => (
          <Path
            key={deg}
            d={`M ${r} ${r * 0.12} Q ${r + r * 0.2} ${r * 0.45} ${r} ${r * 0.72} Q ${r - r * 0.2} ${r * 0.45} ${r} ${r * 0.12}`}
            transform={`rotate(${deg} ${r} ${r})`}
          />
        ))}
      </G>
    </Svg>
  );
}

export function Artwork({ kind, height = 120, children, radiusSize = radius.md, style, image, scrim = true, imagePosition = 'center' }: { imagePosition?: 'center' | 'top' | 'bottom'; scrim?: boolean; kind: string; height?: number; children?: React.ReactNode; radiusSize?: number; style?: StyleProp<ViewStyle>; image?: ImageSourcePropType }) {
  const [a, b] = artworkPalette[kind] ?? artworkPalette.saffron;
  return (
    <LinearGradient colors={[a, b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ height, borderRadius: radiusSize, overflow: 'hidden' }, style]}>
      {image ? (
        <>
          <Image source={image} contentFit="cover" contentPosition={imagePosition} style={StyleSheet.absoluteFill} transition={150} aria-hidden />
          {/* scrim keeps badges and captions legible over any part of the picture */}
          {scrim ? <LinearGradient colors={['rgba(0,0,0,0.28)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.5)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} /> : null}
        </>
      ) : (
        <View style={{ position: 'absolute', right: -height * 0.25, top: -height * 0.15 }}>
          <Mandala size={height * 1.4} />
        </View>
      )}
      {children}
    </LinearGradient>
  );
}

export function Screen({ children, scroll = true, padded = true, bottomSpace = 24, contentStyle, tabbed = false }: { children: React.ReactNode; scroll?: boolean; padded?: boolean; bottomSpace?: number; contentStyle?: StyleProp<ViewStyle>; tabbed?: boolean }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const uiStyle = useUiStyle();
  const tideStyle = uiStyle === 'TIDE_UI';
  const pocketStyle = uiStyle === 'POCKET_UI';
  const isDark = c.bg === '#0D0A16' || tideStyle || pocketStyle;
  useFocusEffect(
    React.useCallback(() => {
      setStatusBarStyle(isDark ? 'light' : 'dark');
    }, [isDark]),
  );
  const inner = [padded && { paddingHorizontal: space.lg }, contentStyle];
  if (!scroll)
    return (
      <View style={[{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }, ...inner]}>
        {tideStyle ? <SkyBackdrop /> : pocketStyle ? <PocketBackdrop /> : null}
        {children}
      </View>
    );
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {tideStyle ? <SkyBackdrop /> : pocketStyle ? <PocketBackdrop /> : null}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[{ paddingTop: insets.top + space.sm, paddingBottom: bottomSpace + insets.bottom + ((tideStyle || pocketStyle) && tabbed ? 104 : 0) }, ...inner]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </View>
  );
}

/** Explicit, always-visible route back from media, lesson and detail screens. */
export function BackBar({ title, right, onBack }: { title?: string; right?: React.ReactNode; onBack?: () => void }) {
  const router = useRouter();
  const c = useTheme();
  const tr = useTr();
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  // On the light illustrated pages the translucent button vanishes into the artwork, so give it a solid face.
  const lightPocket = useUiStyle() === 'POCKET_UI' && c.ink !== '#FFFFFF';
  return (
    <View style={styles.backBar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('Go back', 'वापस जाएँ')}
        onPress={back}
        hitSlop={8}
        style={({ pressed }) => [styles.backBtn, { backgroundColor: c.surfaceAlt, opacity: pressed ? 0.8 : 1 }, lightPocket && { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(40,28,12,0.18)' }]}
      >
        <Ionicons name="chevron-back" size={22} color={c.ink} />
      </Pressable>
      {title ? (
        <T v="heading" numberOfLines={1} style={{ flex: 1, marginHorizontal: space.md }} accessibilityRole="header">
          {title}
        </T>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      {right}
    </View>
  );
}

export function SectionTitle({ children, action, onAction }: { children: string; action?: string; onAction?: () => void }) {
  const c = useTheme();
  return (
    <View style={styles.sectionRow}>
      <T v="title" accessibilityRole="header">
        {children}
      </T>
      {action ? (
        <Pressable accessibilityRole="button" accessibilityLabel={action} onPress={onAction} hitSlop={8}>
          <T v="small" color={c.primary} style={{ fontWeight: '600' }}>
            {action}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

export function Divider() {
  const c = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.line, marginVertical: space.md }} />;
}

export function Banner({ tone = 'info', children, icon }: { tone?: 'info' | 'warn' | 'danger'; children: React.ReactNode; icon?: React.ComponentProps<typeof Ionicons>['name'] }) {
  const c = useTheme();
  const fg = tone === 'warn' ? c.warn : tone === 'danger' ? c.danger : c.accent;
  return (
    <View style={[styles.banner, { borderColor: fg, backgroundColor: c.surface }]} accessibilityRole="alert">
      <Ionicons name={icon ?? 'information-circle-outline'} size={18} color={fg} style={{ marginTop: 2, marginRight: 8 }} />
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <T v="small">{children}</T> : children}</View>
    </View>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; body: string; action?: React.ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xxl, paddingHorizontal: space.lg }}>
      <Ionicons name={icon} size={40} color={c.inkSoft} />
      <T v="heading" center style={{ marginTop: space.md }}>
        {title}
      </T>
      <T v="small" soft center style={{ marginTop: space.xs, marginBottom: space.lg }}>
        {body}
      </T>
      {action}
    </View>
  );
}

/** Small chip flagging placeholder content in development builds only. */
export function UnreviewedChip() {
  const tr = useTr();
  const pocket = useUiStyle() === 'POCKET_UI';
  if (!__DEV__ || pocket) return null;
  return <Pill tone="warn" icon="alert-circle-outline" label={tr('Unreviewed draft', 'अनसमीक्षित मसौदा')} />;
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 50,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { borderRadius: radius.md, borderWidth: 1, padding: space.lg },
  pill: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' },
  bar: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  backBar: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 56, marginBottom: space.lg },
  banner: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.md, padding: space.md },
});

export const isWeb = Platform.OS === 'web';
