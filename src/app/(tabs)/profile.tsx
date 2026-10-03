import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { FONT } from '../../fonts';
import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { track } from '../../analytics';
import { deleteCloudData } from '../../sync';
import { lessons } from '../../content';
import { cancelDailyReminder, scheduleDailyReminder } from '../../notifications';
import { useStore } from '../../state/store';
import type { Lang } from '../../content/types';
import { radius, space } from '../../theme';
import type { UiStyle } from '../../theme';
import { useStagePalette, useTheme, useTr, useUiStyle } from '../../ui/hooks';
import { PocketBadge, PocketMedallion, type BadgeKind } from '../../ui/pocket';
import { BoardFrame, Coin, CoinKind } from '../../ui/board';
import { Banner, Button, Card, Icon, Mandala, Row, SectionTitle, T } from '../../ui/kit';
import { WoodScreen } from '../../ui/WoodScreen';
import { PracticeCalendar } from '../../ui/PracticeCalendar';
import { ReminderPicker, formatTime } from '../../ui/ReminderPicker';

function Stat({ value, label, how, kind }: { value: number; label: string; how: string; kind: CoinKind }) {
  const c = useTheme();
  const pocket = useUiStyle() === 'POCKET_UI';
  const tr = useTr();
  const [open, setOpen] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}. ${open ? how : ''}`}
      accessibilityHint="Shows how this number is calculated"
      onPress={() => setOpen((o) => !o)}
      style={[styles.stat, { backgroundColor: c.surface, borderColor: c.line }]}
    >
      {pocket ? (
        <PocketMedallion value={value} size={88} />
      ) : (
        <Coin size={64} kind={kind}>
          <T v="title" color={kind === 'black' || kind === 'red' ? '#FFF3E0' : '#2A170C'} style={{ fontWeight: '700' }}>{value}</T>
        </Coin>
      )}
      <T v="small" center style={{ marginTop: 8, fontWeight: '600' }}>{label}</T>
      <T v="caption" soft center style={{ marginTop: 2 }}>{open ? how : tr('How counted?', 'कैसे गिना?')}</T>
    </Pressable>
  );
}

function Segment<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  const c = useTheme();
  return (
    <View style={{ marginTop: space.md }}>
      <T v="small" soft>{label}</T>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
        {options.map((o) => {
          const sel = o.id === value;
          return (
            <Pressable
              key={String(o.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={`${label}: ${o.label}`}
              onPress={() => onChange(o.id)}
              style={[styles.seg, { borderColor: sel ? c.primary : c.line, backgroundColor: sel ? c.surfaceAlt : c.surface }]}
            >
              <T v="small" style={{ fontWeight: sel ? '700' : '500' }}>{o.label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Toggle({ label, detail, value, onChange, disabled }: { label: string; detail?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={[styles.toggleRow, { opacity: disabled ? 0.5 : 1 }]}
    >
      <View style={{ flex: 1 }}>
        <T v="body">{label}</T>
        {detail ? <T v="caption" soft>{detail}</T> : null}
      </View>
      <View style={[styles.track, { backgroundColor: value ? c.primary : c.line }]}>
        <View style={[styles.knob, value && { alignSelf: 'flex-end' }]} />
      </View>
    </Pressable>
  );
}

function LinkRow({ icon, label, onPress, detail }: { icon: React.ComponentProps<typeof Icon>['name']; label: string; onPress: () => void; detail?: string }) {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.linkRow}>
      <Icon name={icon} size={20} color={c.primary} />
      <View style={{ flex: 1, marginLeft: space.md }}>
        <T v="body">{label}</T>
        {detail ? <T v="caption" soft>{detail}</T> : null}
      </View>
      <Icon name="chevron-forward" color={c.inkSoft} />
    </Pressable>
  );
}

export default function Profile() {
  const router = useRouter();
  const c = useStagePalette(); // rendered outside WoodScreen's scope
  const tr = useTr();
  const { state, dispatch, streak, today, completedLessons, entitlement } = useStore();
  const prefs = state.prefs;
  const [name, setName] = useState(prefs.displayName);
  const [reminder, setReminder] = useState(prefs.reminder);
  const [reminderMsg, setReminderMsg] = useState<string | null>(null);
  const setPrefs = (p: Partial<typeof prefs>) => dispatch({ type: 'SET_PREFS', prefs: p });
  const practiced = new Set(state.practice.map((p) => p.localDate));
  const reminderDirty = reminder.enabled !== prefs.reminder.enabled || reminder.hour !== prefs.reminder.hour || reminder.minute !== prefs.reminder.minute;

  const saveReminder = async () => {
    setReminderMsg(null);
    if (!reminder.enabled) {
      await cancelDailyReminder();
      setPrefs({ reminder });
      track('reminder_changed', { enabled: false });
      setReminderMsg(tr('Reminders are off.', 'अनुस्मारक बंद हैं।'));
      return;
    }
    const res = await scheduleDailyReminder(reminder.hour, reminder.minute, prefs.uiLang);
    if (res === 'scheduled') {
      setPrefs({ reminder });
      track('reminder_changed', { enabled: true, time_bucket: reminder.hour < 12 ? 'morning' : reminder.hour < 17 ? 'afternoon' : 'evening' });
      setReminderMsg(tr(`Reminder set for ${formatTime(reminder.hour, reminder.minute)}.`, `${formatTime(reminder.hour, reminder.minute)} के लिए अनुस्मारक सेट है।`));
    } else {
      setReminder({ ...reminder, enabled: false });
      setReminderMsg(res === 'denied' ? tr('Notifications are turned off for this app in system settings, so no reminder was set.', 'सिस्टम सेटिंग में इस ऐप के नोटिफ़िकेशन बंद हैं, इसलिए अनुस्मारक सेट नहीं हुआ।') : tr('Reminders aren’t available on this device.', 'इस डिवाइस पर अनुस्मारक उपलब्ध नहीं हैं।'));
    }
  };

  const milestones = [
    { id: 'first-lesson', label: tr('First lesson', 'पहला पाठ'), petals: 6, badge: 'peacock' as BadgeKind },
    { id: 'seven-days', label: tr('7 practice days', '7 अभ्यास-दिन'), petals: 8, badge: 'lotus' as BadgeKind },
    { id: 'first-saved', label: tr('First saved shlok', 'पहला सहेजा श्लोक'), petals: 10, badge: 'bow' as BadgeKind },
    { id: 'first-theme', label: tr('First theme completed', 'पहला विषय पूरा'), petals: 12 },
  ];
  const badges = Object.keys(state.badges);
  const pocket = useUiStyle() === 'POCKET_UI';

  return (
    <WoodScreen tabbed>
      <T v="display" style={{ marginTop: space.md }} accessibilityRole="header">{tr('Profile', 'प्रोफ़ाइल')}</T>

      <View style={{ marginTop: space.md }}>
        <T v="small" soft>{tr('Display name (optional)', 'प्रदर्शित नाम (वैकल्पिक)')}</T>
        <TextInput
          value={name}
          onChangeText={setName}
          onBlur={() => setPrefs({ displayName: name.trim() })}
          placeholder={tr('What should we call you?', 'हम आपको क्या कहें?')}
          placeholderTextColor={c.inkSoft}
          accessibilityLabel={tr('Display name', 'प्रदर्शित नाम')}
          maxLength={40}
          style={[styles.input, { color: c.ink, borderColor: c.line, backgroundColor: c.surface }]}
        />
      </View>

      {/* Practice dashboard */}
      <SectionTitle>{tr('Your practice', 'आपका अभ्यास')}</SectionTitle>
      <View style={styles.statGrid}>
        <Stat kind="red" value={streak.current} label={tr('Current streak', 'वर्तमान क्रम')} how={tr('Days in a row with a lesson or 1-minute practice. One rest day a week is forgiven.', 'लगातार दिन जिनमें पाठ या 1 मिनट का अभ्यास हुआ। हर सप्ताह एक विश्राम-दिन माफ़।')} />
        <Stat kind="gold" value={streak.best} label={tr('Best streak', 'सर्वश्रेष्ठ क्रम')} how={tr('Your longest run. Never lowered.', 'आपका सबसे लंबा क्रम। कभी घटता नहीं।')} />
        <Stat kind="white" value={completedLessons.size} label={tr('Lessons completed', 'पूरे किए पाठ')} how={tr(`Out of ${lessons.length}.`, `${lessons.length} में से।`)} />
        <Stat kind="black" value={streak.totalDays} label={tr('Practice days', 'अभ्यास-दिन')} how={tr('All days you’ve practised.', 'कुल अभ्यास के दिन।')} />
      </View>
      <T v="caption" soft style={{ marginTop: space.md }}>
        {tr('Days reset at local midnight.', 'दिन स्थानीय आधी रात को बदलते हैं।')}{' '}
        {streak.usingRestDay ? tr('You’re on a rest day. Practising today keeps your streak.', 'आज विश्राम-दिन है। आज अभ्यास करने से आपका क्रम बना रहेगा।') : streak.current === 0 && streak.totalDays > 0 ? tr('Your journey is still here. Begin again today.', 'आपकी यात्रा यहीं है। आज फिर शुरू करें।') : ''}
      </T>
      <BoardFrame style={{ marginTop: space.md }}>
        <PracticeCalendar practiced={practiced} today={today} />
      </BoardFrame>

      {/* Milestones */}
      <SectionTitle>{tr('Milestones', 'पड़ाव')}</SectionTitle>
      <View style={styles.milestones}>
        {milestones.map((m) => {
          const earned = !!state.milestones[m.id];
          return (
            <View key={m.id} accessible accessibilityLabel={`${m.label}: ${earned ? tr('earned', 'प्राप्त') : tr('not yet', 'अभी नहीं')}`} style={[styles.milestone, { borderColor: c.line, backgroundColor: c.surface }]}>
              {pocket && 'badge' in m && m.badge ? (
                <PocketBadge kind={m.badge} size={76} earned={earned} />
              ) : (
                <Coin size={76} kind={earned ? 'gold' : 'black'} style={{ opacity: earned ? 1 : 0.6 }}>
                  <Mandala size={52} petals={m.petals} opacity={earned ? 0.85 : 0.5} color={earned ? '#5A3204' : '#D9BFA0'} />
                </Coin>
              )}
              <T v="small" center style={{ marginTop: 8, fontWeight: '600' }}>{m.label}</T>
              <T v="caption" color={earned ? c.primary : c.inkSoft} center style={{ fontWeight: '700' }}>{earned ? tr('Earned', 'प्राप्त') : tr('Not yet', 'अभी नहीं')}</T>
            </View>
          );
        })}
      </View>
      {badges.length > 0 ? (
        <View style={{ marginTop: space.md }}>
          <T v="small" soft>{tr('Insight badges', 'अंतर्दृष्टि बैज')}</T>
          {pocket ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: space.sm }}>
              {badges.map((b) => (
                <View key={b} style={{ alignItems: 'center', width: 88 }}>
                  <PocketBadge kind="conch" size={64} />
                  <T v="caption" center numberOfLines={2} style={{ marginTop: 4 }}>{b}</T>
                </View>
              ))}
            </View>
          ) : (
            <T v="body" style={{ marginTop: 2 }}>{badges.join(' · ')}</T>
          )}
        </View>
      ) : null}

      {/* Preferences */}
      <SectionTitle>{tr('Preferences', 'प्राथमिकताएँ')}</SectionTitle>
      <Card>
        <Segment<UiStyle> label={tr('Look', 'रूप')} value={prefs.uiStyle} options={[{ id: 'POCKET_UI', label: 'Pocket' }, { id: 'TIDE_UI', label: 'Tide' }, { id: 'GAME_UI', label: 'Game' }]} onChange={(v) => setPrefs({ uiStyle: v })} />
        <Segment<Lang> label={tr('App language', 'ऐप की भाषा')} value={prefs.uiLang} options={[{ id: 'en', label: 'English' }, { id: 'hi', label: 'हिन्दी' }]} onChange={(v) => setPrefs({ uiLang: v })} />
        <Segment<Lang> label={tr('Audio and captions language', 'ऑडियो और कैप्शन की भाषा')} value={prefs.audioLang} options={[{ id: 'en', label: 'English' }, { id: 'hi', label: 'हिन्दी' }]} onChange={(v) => setPrefs({ audioLang: v, captionLang: v })} />
        <Toggle label={tr('Captions on by default', 'कैप्शन डिफ़ॉल्ट रूप से चालू')} value={prefs.captionsOn} onChange={(v) => setPrefs({ captionsOn: v })} />
        <Segment<number> label={tr('Text size', 'टेक्स्ट का आकार')} value={prefs.textScale} options={[{ id: 1, label: tr('Standard', 'सामान्य') }, { id: 1.15, label: tr('Large', 'बड़ा') }, { id: 1.3, label: tr('Larger', 'और बड़ा') }]} onChange={(v) => setPrefs({ textScale: v as 1 | 1.15 | 1.3 })} />
        <Toggle label={tr('Reduce motion', 'गति कम करें')} value={prefs.reducedMotion} onChange={(v) => setPrefs({ reducedMotion: v })}  />
      </Card>

      <SectionTitle>{tr('Daily reminder', 'दैनिक अनुस्मारक')}</SectionTitle>
      <ReminderPicker {...reminder} onChange={setReminder} />
      {reminderDirty ? <Button label={tr('Save reminder', 'अनुस्मारक सहेजें')} onPress={saveReminder} style={{ marginTop: space.md }} /> : null}
      {reminderMsg ? <View style={{ marginTop: space.sm }}><Banner>{reminderMsg}</Banner></View> : null}

      <SectionTitle>{tr('Offline and data', 'ऑफ़लाइन और डेटा')}</SectionTitle>
      <Card>
        <T v="small" soft>{tr('Text and saved items work offline.', 'पाठ और सहेजी सामग्री ऑफ़लाइन चलते हैं।')}</T>
      </Card>

      {/* Subscription */}
      <SectionTitle>{tr('Subscription', 'सदस्यता')}</SectionTitle>
      <Card>
        <Row>
          <Icon name={entitlement.subscribed ? 'sparkles' : 'sparkles-outline'} size={22} color={c.primary} />
          <View style={{ flex: 1, marginLeft: space.md }}>
            <T v="heading">{entitlement.subscribed ? tr('Plus is active', 'प्लस सक्रिय है') : state.subscription.status === 'pending' ? tr('Purchase pending', 'खरीद लंबित') : tr('Free plan', 'निःशुल्क योजना')}</T>
            <T v="small" soft>
              {entitlement.subscribed ? tr('Manage in store settings.', 'स्टोर सेटिंग में प्रबंधित करें।') : tr('5 lessons and 5 episodes free.', '5 पाठ और 5 एपिसोड निःशुल्क।')}
            </T>
          </View>
        </Row>
        <Row style={{ gap: space.sm, marginTop: space.md }}>
          <Button small label={entitlement.subscribed ? tr('View Plus', 'प्लस देखें') : tr('See plans', 'योजनाएँ देखें')} onPress={() => router.push({ pathname: '/paywall', params: { trigger: 'profile' } })} />
          <Button small kind="secondary" label={tr('Restore purchases', 'खरीद बहाल करें')} onPress={() => router.push({ pathname: '/paywall', params: { trigger: 'restore' } })} />
        </Row>
      </Card>

      {/* Account, privacy, help */}
      <SectionTitle>{tr('Privacy and account', 'गोपनीयता और खाता')}</SectionTitle>
      <Card>
        <Toggle
          label={tr('Share anonymous usage analytics', 'अनाम उपयोग एनालिटिक्स साझा करें')}
          detail={tr('Never your reflections. Kept on this phone.', 'आपके चिंतन कभी नहीं। इसी फ़ोन पर रखा जाता है।')}
          value={prefs.analyticsConsent}
          onChange={(v) => setPrefs({ analyticsConsent: v })}
        />
        <Toggle
          label={tr('Cloud sync', 'क्लाउड सिंक')}
          detail={tr('Backs up progress and saved items. Never your reflections.', 'प्रगति और सहेजी सामग्री का बैकअप। आपके चिंतन कभी नहीं।')}
          value={prefs.cloudSyncOptIn}
          onChange={(v) => {
            setPrefs({ cloudSyncOptIn: v });
            if (!v) deleteCloudData();
          }}
        />
        <LinkRow icon="download-outline" label={tr('Your data: view, export or delete', 'आपका डेटा: देखें, निर्यात करें या हटाएँ')} onPress={() => router.push('/data')} />
      </Card>

      <SectionTitle>{tr('Help and policies', 'सहायता और नीतियाँ')}</SectionTitle>
      <Card>
        <LinkRow icon="library-outline" label={tr('Sources and interpretation', 'स्रोत और व्याख्या')} onPress={() => router.push({ pathname: '/info/[page]', params: { page: 'sources' } })} />
        <LinkRow icon="shield-checkmark-outline" label={tr('Privacy notice', 'गोपनीयता सूचना')} onPress={() => router.push({ pathname: '/info/[page]', params: { page: 'privacy' } })} />
        <LinkRow icon="flag-outline" label={tr('Report a content issue', 'सामग्री की समस्या बताएँ')} onPress={() => router.push({ pathname: '/info/[page]', params: { page: 'report' } })} />
        <LinkRow icon="heart-outline" label={tr('Support and about', 'सहायता और जानकारी')} onPress={() => router.push({ pathname: '/info/[page]', params: { page: 'about' } })} />
      </Card>
      <T v="caption" soft center style={{ marginTop: space.lg }}>
        Gita Yatra · {tr('version', 'संस्करण')} {Constants.expoConfig?.version ?? '0.1.0'}
      </T>
    </WoodScreen>
  );
}

const styles = StyleSheet.create({
  input: { fontFamily: FONT.regular, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16, marginTop: 6 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  stat: { width: '47.5%', borderWidth: 1.5, borderRadius: radius.md, padding: space.md, alignItems: 'center' },
  milestones: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  milestone: { width: '47.5%', borderWidth: 1.5, borderRadius: radius.md, padding: space.md, alignItems: 'center' },
  seg: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, minHeight: 38, justifyContent: 'center' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md },
  track: { width: 50, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center', marginLeft: space.md },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', alignSelf: 'flex-start' },
  linkRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, minHeight: 52 },
});
