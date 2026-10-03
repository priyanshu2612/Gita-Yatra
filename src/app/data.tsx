import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Share, View } from 'react-native';
import { track } from '../analytics';
import { deleteCloudData } from '../sync';
import { cancelDailyReminder } from '../notifications';
import { STORAGE_KEYS, useStore } from '../state/store';
import { space } from '../theme';
import { useTr } from '../ui/hooks';
import { BackBar, Banner, Button, Card, Screen, T } from '../ui/kit';

/** Lets the user inspect, export and delete everything stored on this device. */
export default function DataScreen() {
  const router = useRouter();
  const tr = useTr();
  const { state, dispatch } = useStore();
  const [confirming, setConfirming] = useState(false);

  const { hydrated, ...exportable } = state;
  const rows: [string, number][] = [
    [tr('Lessons with progress', 'प्रगति वाले पाठ'), Object.keys(state.lessons).length],
    [tr('Episodes with progress', 'प्रगति वाले एपिसोड'), Object.keys(state.episodes).length],
    [tr('Saved items', 'सहेजी सामग्री'), state.saved.length],
    [tr('Private reflections', 'निजी चिंतन'), Object.keys(state.reflections).length],
    [tr('Practice days', 'अभ्यास-दिन'), state.practice.length],
    [tr('Content reports', 'सामग्री रिपोर्ट'), state.reports.length],
  ];

  const exportData = async () => {
    try {
      await Share.share({ message: JSON.stringify(exportable, null, 2), title: 'Gita Yatra data' });
      track('account_data_exported');
    } catch {
      /* dismissed */
    }
  };

  const del = async () => {
    await deleteCloudData();
    await cancelDailyReminder();
    await AsyncStorage.removeItem(STORAGE_KEYS.state).catch(() => {});
    track('account_data_deleted');
    dispatch({ type: 'RESET_ALL' });
    router.replace('/onboarding');
  };

  return (
    <Screen>
      <BackBar title={tr('Your data', 'आपका डेटा')} />
      <T v="body" soft style={{ marginTop: space.md }}>
        {state.prefs.cloudSyncOptIn
          ? tr('Everything below is stored on this device. Progress and saved items are also backed up to the cloud (never reflections). There is no account.', 'नीचे सब कुछ इसी डिवाइस पर संग्रहीत है। प्रगति और सहेजी सामग्री का क्लाउड बैकअप भी है (चिंतन कभी नहीं)। कोई खाता नहीं है।')
          : tr('Everything below is stored only on this device. There is no account.', 'नीचे सब कुछ केवल इसी डिवाइस पर संग्रहीत है। कोई खाता नहीं है।')}
      </T>
      <Card style={{ marginTop: space.lg, gap: space.sm }}>
        {rows.map(([label, n]) => (
          <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="body">{label}</T>
            <T v="body" style={{ fontWeight: '700' }}>{n}</T>
          </View>
        ))}
      </Card>
      <Button kind="secondary" icon="download-outline" label={tr('Export my data', 'मेरा डेटा निर्यात करें')} onPress={exportData} style={{ marginTop: space.lg }} />
      <View style={{ marginTop: space.xl }}>
        {!confirming ? (
          <Button kind="danger" icon="trash-outline" label={tr('Delete all my data', 'मेरा सारा डेटा हटाएँ')} onPress={() => setConfirming(true)} />
        ) : (
          <View style={{ gap: space.sm }}>
            <Banner tone="danger">
              {tr('This permanently removes your progress, saved items, reflections and settings from this device, and cancels reminders. It can’t be undone. Subscriptions are managed in your store settings.', 'यह इस डिवाइस से आपकी प्रगति, सहेजी सामग्री, चिंतन और सेटिंग स्थायी रूप से हटा देगा, और अनुस्मारक रद्द करेगा। इसे पूर्ववत नहीं किया जा सकता। सदस्यताएँ आपकी स्टोर सेटिंग में प्रबंधित होती हैं।')}
            </Banner>
            <Button kind="danger" label={tr('Yes, delete everything', 'हाँ, सब कुछ हटाएँ')} onPress={del} />
            <Button kind="ghost" label={tr('Cancel', 'रद्द करें')} onPress={() => setConfirming(false)} />
          </View>
        )}
      </View>
    </Screen>
  );
}
