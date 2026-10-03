import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import type { ColorValue } from 'react-native';
import { FONT, POCKET_FONT, TIDE_FONT } from '../../fonts';
import { BlurView } from 'expo-blur';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTr, useUiStyle } from '../../ui/hooks';
import { PocketTabGlow, PocketTabIcon, PocketTabName } from '../../ui/pocketTabIcons';

type TabButtonProps = {
  children?: React.ReactNode;
  onPress?: (e: never) => void;
  onLongPress?: (e: never) => void;
  accessibilityState?: { selected?: boolean };
  'aria-selected'?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

/** POCKET_UI tab: flat, with a soft yellow glow at the top edge behind the active tab. */
function PocketTab({ children, onPress, onLongPress, accessibilityState, accessibilityLabel, testID, ...rest }: TabButtonProps) {
  const selected = !!(accessibilityState?.selected ?? rest['aria-selected']);
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={accessibilityLabel} testID={testID} onPress={onPress as never} onLongPress={onLongPress as never} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 10 }}>
      {selected ? <PocketTabGlow /> : null}
      {children}
    </Pressable>
  );
}

const POCKET_TAB: Record<string, PocketTabName> = { home: 'home', 'play-circle': 'gyan', bookmark: 'saved', person: 'profile' };

export default function TabsLayout() {
  const tr = useTr();
  const uiStyle = useUiStyle();
  const isPocket = uiStyle === 'POCKET_UI';
  const isTide = uiStyle === 'TIDE_UI';
  const insets = useSafeAreaInsets();
  const icon = (name: React.ComponentProps<typeof Ionicons>['name'], focused: string) => ({ color, focused: f, size }: { color: ColorValue; focused: boolean; size: number }) => (
    isPocket ? <PocketTabIcon name={POCKET_TAB[focused]} size={size} active={f} /> : <Ionicons name={(f ? focused : name) as never} size={size} color={color} />
  );
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: isPocket || isTide ? '#FFFFFF' : '#F5B82E',
        tabBarInactiveTintColor: isPocket ? 'rgba(255,255,255,0.4)' : isTide ? 'rgba(255,255,255,0.68)' : '#C2A583',
        tabBarButton: isPocket ? (p) => <PocketTab {...(p as TabButtonProps)} /> : undefined,
        tabBarStyle: isPocket
          ? { backgroundColor: '#0A0A0B', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.1)', height: 64 + insets.bottom, paddingBottom: insets.bottom, paddingTop: 0, elevation: 0 }
          : isTide
          ? {
              position: 'absolute',
              left: 16,
              right: 16,
              bottom: Math.max(insets.bottom, 12),
              height: 68,
              borderRadius: 34,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.32)',
              borderTopWidth: 1,
              backgroundColor: Platform.OS === 'web' ? 'rgba(28,23,34,0.78)' : 'transparent',
              overflow: 'hidden',
              paddingBottom: 8,
              paddingTop: 8,
            }
          : { backgroundColor: '#1B0E08', borderTopColor: '#E9A820', borderTopWidth: 2 },
        tabBarBackground: isTide
          ? () => (
              <View style={StyleSheet.absoluteFill}>
                <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
                <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(28,23,34,0.6)' }]} />
              </View>
            )
          : undefined,
        tabBarIconStyle: isPocket ? { marginBottom: 0 } : undefined,
        tabBarLabelStyle: { ...(isPocket ? { marginTop: 2.5 } : null), fontSize: 11, fontFamily: isPocket ? POCKET_FONT.regular : isTide ? TIDE_FONT.medium : FONT.medium },
        sceneStyle: { backgroundColor: isPocket ? '#0A0A0B' : isTide ? '#3B3643' : '#24140C' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: tr('Home', 'होम'), tabBarIcon: icon('home-outline', 'home'), tabBarAccessibilityLabel: tr('Home', 'होम') }} />
      <Tabs.Screen name="gyan" options={{ title: tr('Bhakti Gyan', 'भक्ति ज्ञान'), tabBarIcon: icon('play-circle-outline', 'play-circle') }} />
      <Tabs.Screen name="saved" options={{ title: tr('Saved', 'सहेजा'), tabBarIcon: icon('bookmark-outline', 'bookmark') }} />
      <Tabs.Screen name="profile" options={{ title: tr('Profile', 'प्रोफ़ाइल'), tabBarIcon: icon('person-outline', 'person') }} />
    </Tabs>
  );
}
