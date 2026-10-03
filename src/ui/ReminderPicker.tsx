import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { radius, space } from '../theme';
import { useTheme, useTr } from './hooks';
import { Button, T } from './kit';

export const formatTime = (hour: number, minute: number) => {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
};

interface Props {
  enabled: boolean;
  hour: number;
  minute: number;
  onChange: (next: { enabled: boolean; hour: number; minute: number }) => void;
}

/** Opt-in reminder control. Choosing a time does not request OS permission; the caller does that on save. */
export function ReminderPicker({ enabled, hour, minute, onChange }: Props) {
  const c = useTheme();
  const tr = useTr();
  const presets = [
    { label: tr('Morning', 'सुबह'), hour: 7, minute: 30 },
    { label: tr('Midday', 'दोपहर'), hour: 12, minute: 30 },
    { label: tr('Evening', 'शाम'), hour: 18, minute: 30 },
    { label: tr('Night', 'रात'), hour: 21, minute: 30 },
  ];
  const step = (delta: number) => {
    const total = (hour * 60 + minute + delta + 1440) % 1440;
    onChange({ enabled: true, hour: Math.floor(total / 60), minute: total % 60 });
  };
  return (
    <View>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={tr('Daily reminder', 'दैनिक अनुस्मारक')}
        accessibilityState={{ checked: enabled }}
        onPress={() => onChange({ enabled: !enabled, hour, minute })}
        style={[styles.toggle, { borderColor: c.line, backgroundColor: c.surface }]}
      >
        <View style={{ flex: 1 }}>
          <T v="heading">{tr('Remind me daily', 'रोज़ याद दिलाएँ')}</T>
          <T v="small" soft>
            {enabled ? tr(`At ${formatTime(hour, minute)}`, `${formatTime(hour, minute)} पर`) : tr('Off. You choose if and when.', 'बंद। समय आप तय करें।')}
          </T>
        </View>
        <View style={[styles.switchTrack, { backgroundColor: enabled ? c.primary : c.line }]}>
          <View style={[styles.switchKnob, enabled && { alignSelf: 'flex-end' }]} />
        </View>
      </Pressable>

      {enabled ? (
        <View style={{ marginTop: space.md }}>
          <View style={styles.presets}>
            {presets.map((p) => {
              const selected = p.hour === hour && p.minute === minute;
              return (
                <Pressable
                  key={p.label}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${p.label}, ${formatTime(p.hour, p.minute)}`}
                  onPress={() => onChange({ enabled: true, hour: p.hour, minute: p.minute })}
                  style={[styles.preset, { borderColor: selected ? c.primary : c.line, backgroundColor: selected ? c.surfaceAlt : c.surface }]}
                >
                  <T v="small" style={{ fontWeight: selected ? '700' : '500' }}>
                    {p.label}
                  </T>
                  <T v="caption" soft>
                    {formatTime(p.hour, p.minute)}
                  </T>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.stepper}>
            <Button small kind="secondary" label="−15" onPress={() => step(-15)} hint={tr('Earlier by 15 minutes', '15 मिनट पहले')} />
            <T v="heading" style={{ marginHorizontal: space.lg }}>
              {formatTime(hour, minute)}
            </T>
            <Button small kind="secondary" label="+15" onPress={() => step(15)} hint={tr('Later by 15 minutes', '15 मिनट बाद')} />
          </View>
          <T v="caption" soft center style={{ marginTop: space.sm }}>
            {tr('We ask for notification permission only when you save.', 'सहेजने पर ही हम नोटिफ़िकेशन की अनुमति माँगेंगे।')}
          </T>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, padding: space.lg },
  switchTrack: { width: 50, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center' },
  switchKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', alignSelf: 'flex-start' },
  presets: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  preset: { borderWidth: 1, borderRadius: radius.md, paddingVertical: 8, paddingHorizontal: 12, minWidth: 76, alignItems: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: space.md },
});
