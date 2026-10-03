import NetInfo from '@react-native-community/netinfo';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, useTr } from './hooks';
import { T } from './kit';

/** Slim banner shown while offline. Lessons stay readable because transcripts are bundled. */
export function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  const c = useTheme();
  const tr = useTr();
  const insets = useSafeAreaInsets();
  useEffect(() => NetInfo.addEventListener((s) => setOffline(s.isConnected === false)), []);
  if (!offline) return null;
  return (
    <View accessibilityRole="alert" style={{ backgroundColor: c.warn, paddingTop: insets.top + 4, paddingBottom: 6, paddingHorizontal: 16 }}>
      <T v="caption" color="#fff" center>
        {tr('You’re offline. Lesson text and saved items still work.', 'आप ऑफ़लाइन हैं। पाठ और सहेजी गई सामग्री उपलब्ध है।')}
      </T>
    </View>
  );
}
