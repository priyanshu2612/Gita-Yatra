import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import React, { useCallback } from 'react';
import { ScrollView, StyleProp, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pocket, space, tide, wood } from '../theme';
import { WoodBackdrop } from './board';
import { ThemeScope, useUiStyle } from './hooks';
import { PocketBackdrop, SkyBackdrop } from './sky';
import { lightPageInk, PocketPageBackground } from './pocket';

/** Screen on the walnut stage. `footer` is pinned above the tab bar for one-handed primary actions. */
export function WoodScreen({ photo = false, children, footer, scroll = true, bottomSpace = 24, scrollRef, contentStyle, onLayoutContent, tabbed = false }: {
  tabbed?: boolean;
  /** POCKET_UI only: lay the page on the illustrated light background with dark ink. */
  photo?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
  bottomSpace?: number;
  scrollRef?: React.RefObject<ScrollView | null>;
  contentStyle?: StyleProp<ViewStyle>;
  onLayoutContent?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const uiStyle = useUiStyle();
  const isPocket = uiStyle === 'POCKET_UI';
  const isTide = uiStyle === 'TIDE_UI' || isPocket; // both float the tab bar over content
  const lightPage = isPocket && photo;
  const palette = lightPage ? lightPageInk : isPocket ? pocket : isTide ? tide : wood;
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(lightPage ? 'dark' : 'light');
    }, [lightPage]),
  );
  return (
    <ThemeScope palette={palette}>
      <View style={{ flex: 1, backgroundColor: palette.bg }}>
        {lightPage && !scroll ? <PocketPageBackground /> : lightPage ? null : isPocket ? <PocketBackdrop /> : isTide ? <SkyBackdrop /> : <WoodBackdrop />}
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            onContentSizeChange={onLayoutContent}
            contentContainerStyle={[{ paddingTop: insets.top + space.sm, paddingHorizontal: lightPage ? 0 : space.lg, paddingBottom: bottomSpace + (footer ? 96 : 0) + (isTide && tabbed ? 104 : 0) }, contentStyle]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {lightPage ? <PocketPageBackground scrolling /> : null}
            {lightPage ? <View style={{ paddingHorizontal: space.lg }}>{children}</View> : children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1, paddingTop: insets.top, paddingHorizontal: space.lg }, contentStyle]}>{children}</View>
        )}
        {footer ? <View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: isTide && tabbed ? 104 : space.md + (lightPage ? insets.bottom : 0) }}>{footer}</View> : null}
      </View>
    </ThemeScope>
  );
}
