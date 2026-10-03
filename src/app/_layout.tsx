import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fontAssets } from '../fonts';
import { StoreProvider, useStore } from '../state/store';
import { useTheme } from '../ui/hooks';
import { OfflineBanner } from '../ui/OfflineBanner';

function Gate({ children }: { children: React.ReactNode }) {
  const { state } = useStore();
  const c = useTheme();
  const router = useRouter();
  const segments = useSegments();
  const inOnboarding = segments[0] === 'onboarding';
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  useEffect(() => {
    if (!state.hydrated) return;
    if (!state.onboarded && !inOnboarding) router.replace('/onboarding');
  }, [state.hydrated, state.onboarded, inOnboarding, router]);

  if (!state.hydrated || (!fontsLoaded && !fontError)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }
  return <>{children}</>;
}

function Shell() {
  const c = useTheme();
  return (
    <>
      <StatusBar style="light" />
      <Gate>
        <View style={{ flex: 1, backgroundColor: c.bg }}>
          <OfflineBanner />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
            <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
          </Stack>
        </View>
      </Gate>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Shell />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
