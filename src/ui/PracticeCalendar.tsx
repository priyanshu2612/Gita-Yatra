import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { localDateStr } from '../logic/dates';
import { space } from '../theme';
import { useTheme, useTr, useUiLang } from './hooks';
import { Icon, T } from './kit';

/** Month grid. Practised days show a check mark plus an accessibility label, not colour alone. */
export function PracticeCalendar({ practiced, today }: { practiced: Set<string>; today: string }) {
  const c = useTheme();
  const tr = useTr();
  const lang = useUiLang();
  const base = new Date(today + 'T00:00:00');
  const [offset, setOffset] = useState(0);
  const first = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday first
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const locale = lang === 'hi' ? 'hi-IN' : 'en-IN';
  const monthLabel = first.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const weekdays = lang === 'hi' ? ['सो', 'मं', 'बु', 'गु', 'शु', 'श', 'र'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  return (
    <View>
      <View style={styles.head}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Previous month', 'पिछला महीना')} onPress={() => setOffset((o) => o - 1)} hitSlop={10}>
          <Icon name="chevron-back" size={22} color={c.ink} />
        </Pressable>
        <T v="heading" accessibilityRole="header">{monthLabel}</T>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Next month', 'अगला महीना')} onPress={() => setOffset((o) => Math.min(0, o + 1))} hitSlop={10} disabled={offset === 0} style={{ opacity: offset === 0 ? 0.3 : 1 }}>
          <Icon name="chevron-forward" size={22} color={c.ink} />
        </Pressable>
      </View>
      <View style={styles.row}>
        {weekdays.map((w, i) => (
          <View key={i} style={styles.cell}>
            <T v="caption" soft>{w}</T>
          </View>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={styles.row}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
            if (d === null) return <View key={i} style={styles.cell} />;
            const date = localDateStr(new Date(first.getFullYear(), first.getMonth(), d));
            const did = practiced.has(date);
            const isToday = date === today;
            const label = `${new Date(first.getFullYear(), first.getMonth(), d).toLocaleDateString(locale, { day: 'numeric', month: 'long' })}${did ? ', ' + tr('practised', 'अभ्यास किया') : ''}${isToday ? ', ' + tr('today', 'आज') : ''}`;
            return (
              <View key={i} style={styles.cell} accessible accessibilityLabel={label}>
                <View style={[styles.day, did && { backgroundColor: c.success }, isToday && { borderWidth: 2, borderColor: c.primary }]}>
                  {did ? <Icon name="checkmark" size={16} color="#fff" /> : <T v="caption" soft>{d}</T>}
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.sm },
  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 3 },
  day: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
