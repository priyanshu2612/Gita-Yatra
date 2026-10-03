import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { track } from '../analytics';
import type { Lang } from '../content/types';
import { FONT } from '../fonts';
import { stampNow, useStore } from '../state/store';
import type { AgeRange, Intent, Profession, Seeking } from '../state/types';
import { radius, space } from '../theme';
import { useTheme, useTr } from '../ui/hooks';
import { Artwork, Button, Icon, Mandala, Screen, T } from '../ui/kit';

const STEPS = 4;
const LOADER_MS = 3600;

const AGES: AgeRange[] = ['13-17', '18-24', '25-34', '35-44', '45-59', '60+'];
const JOBS: { id: Profession; en: string; hi: string }[] = [
  { id: 'student', en: 'Student', hi: 'विद्यार्थी' },
  { id: 'working', en: 'Working professional', hi: 'नौकरीपेशा' },
  { id: 'self-employed', en: 'Self-employed', hi: 'स्वरोज़गार' },
  { id: 'homemaker', en: 'Homemaker', hi: 'गृहिणी/गृहस्थ' },
  { id: 'retired', en: 'Retired', hi: 'सेवानिवृत्त' },
  { id: 'other', en: 'Other', hi: 'अन्य' },
];
const SEEKS: { id: Seeking; en: string; hi: string; intent: Intent }[] = [
  { id: 'calm', en: 'Calm and steadiness', hi: 'शांति और स्थिरता', intent: 'daily-pause' },
  { id: 'guidance', en: 'Guidance for life choices', hi: 'जीवन के निर्णयों में मार्गदर्शन', intent: 'life-themes' },
  { id: 'understand', en: 'Understand the Gita', hi: 'गीता को समझना', intent: 'understand' },
  { id: 'devotion', en: 'Deepen my devotion', hi: 'भक्ति गहरी करना', intent: 'bhakti' },
  { id: 'habit', en: 'A daily habit', hi: 'रोज़ की एक आदत', intent: 'daily-pause' },
  { id: 'purpose', en: 'Purpose and meaning', hi: 'उद्देश्य और अर्थ', intent: 'understand' },
];

function Chip({ label, selected, onPress, multi }: { label: string; selected: boolean; onPress: () => void; multi?: boolean }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.chip, { borderColor: selected ? c.primary : c.line, backgroundColor: selected ? c.primary : c.surface }]}
    >
      {selected ? <Icon name="checkmark" size={16} color={c.onPrimary} /> : null}
      <T v="small" color={selected ? c.onPrimary : c.ink} style={{ fontWeight: '500', marginLeft: selected ? 6 : 0 }}>
        {label}
      </T>
    </Pressable>
  );
}

export default function Onboarding() {
  const { state, dispatch } = useStore();
  const router = useRouter();
  const tr = useTr();
  const c = useTheme();
  const prefs = state.prefs;
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState(prefs.displayName);
  const [age, setAge] = useState<AgeRange | undefined>(prefs.ageRange);
  const [job, setJob] = useState<Profession | undefined>(prefs.profession);
  const [seeking, setSeeking] = useState<Seeking[]>(prefs.seeking);

  const setLang = (key: 'uiLang' | 'audioLang', lang: Lang) =>
    dispatch({ type: 'SET_PREFS', prefs: { [key]: lang, ...(key === 'audioLang' ? { captionLang: lang } : {}) } });
  const toggleSeek = (id: Seeking) => setSeeking((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const start = () => {
    setLoading(true);
    // Derive the suggested starting shelf from what the user is seeking (first choice wins).
    const intent = SEEKS.find((s) => s.id === seeking[0])?.intent;
    dispatch({ type: 'SET_PREFS', prefs: { displayName: name.trim(), ageRange: age, profession: job, seeking, intent } });
  };

  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => {
      dispatch({ type: 'COMPLETE_ONBOARDING', stamp: stampNow() });
      track('onboarding_completed', {
        language_ui: prefs.uiLang,
        audio_language: prefs.audioLang,
        intent_optional: state.prefs.intent ?? null,
        reminder_opt_in: false,
        account_state: 'guest',
      });
      router.replace('/');
    }, LOADER_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  if (loading) return <Loader name={name.trim()} />;

  const next = () => setStep((s) => s + 1);
  const back = () => setStep((s) => s - 1);

  return (
    <Screen bottomSpace={32}>
      <View style={styles.dots} accessibilityRole="progressbar" accessibilityLabel={tr(`Step ${step + 1} of ${STEPS}`, `चरण ${step + 1} / ${STEPS}`)}>
        {Array.from({ length: STEPS }, (_, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: i <= step ? c.primary : c.line }]} />
        ))}
      </View>

      {step === 0 && (
        <View>
          <Artwork kind="saffron" height={230} radiusSize={radius.lg} style={{ marginTop: space.lg }} />
          <T v="display" style={{ marginTop: space.xl }} accessibilityRole="header">
            {tr('One shlok a day.', 'रोज़ एक श्लोक।')}
          </T>
          <T v="body" soft style={{ marginTop: space.sm }}>
            {tr('Five minutes. No Sanskrit needed.', 'पाँच मिनट। संस्कृत ज़रूरी नहीं।')}
          </T>
          <Button label={tr('Get started', 'शुरू करें')} onPress={next} style={{ marginTop: space.xl }} />
        </View>
      )}

      {step === 1 && (
        <View>
          <T v="title" style={{ marginTop: space.xl }} accessibilityRole="header">
            {tr('About you', 'आपके बारे में')}
          </T>
          <T v="small" soft style={{ marginTop: 2 }}>
            {tr('Optional. Stays on your phone.', 'वैकल्पिक। आपके फ़ोन में ही रहता है।')}
          </T>

          <T v="small" soft style={{ marginTop: space.lg }}>{tr('Your name', 'आपका नाम')}</T>
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={40}
            placeholder={tr('What should we call you?', 'हम आपको क्या कहें?')}
            placeholderTextColor={c.inkSoft}
            accessibilityLabel={tr('Your name', 'आपका नाम')}
            style={[styles.input, { color: c.ink, borderColor: c.line, backgroundColor: c.surface }]}
          />

          <T v="small" soft style={{ marginTop: space.lg }}>{tr('Age range', 'आयु वर्ग')}</T>
          <View style={styles.wrap}>
            {AGES.map((a) => (
              <Chip key={a} label={a} selected={age === a} onPress={() => setAge(age === a ? undefined : a)} />
            ))}
          </View>

          <T v="small" soft style={{ marginTop: space.lg }}>{tr('What do you do?', 'आप क्या करते हैं?')}</T>
          <View style={styles.wrap}>
            {JOBS.map((j) => (
              <Chip key={j.id} label={prefs.uiLang === 'hi' ? j.hi : j.en} selected={job === j.id} onPress={() => setJob(job === j.id ? undefined : j.id)} />
            ))}
          </View>

          <Nav onBack={back} onNext={next} nextLabel={name.trim() || age || job ? undefined : tr('Skip', 'छोड़ें')} />
        </View>
      )}

      {step === 2 && (
        <View>
          <T v="title" style={{ marginTop: space.xl }} accessibilityRole="header">
            {tr('What are you seeking?', 'आप क्या खोज रहे हैं?')}
          </T>
          <T v="small" soft style={{ marginTop: 2 }}>
            {tr('Pick any that fit.', 'जो ठीक लगे चुनें।')}
          </T>
          <View style={[styles.wrap, { marginTop: space.lg }]}>
            {SEEKS.map((s) => (
              <Chip key={s.id} multi label={prefs.uiLang === 'hi' ? s.hi : s.en} selected={seeking.includes(s.id)} onPress={() => toggleSeek(s.id)} />
            ))}
          </View>
          <Nav onBack={back} onNext={next} nextLabel={seeking.length ? undefined : tr('Skip', 'छोड़ें')} />
        </View>
      )}

      {step === 3 && (
        <View>
          <T v="title" style={{ marginTop: space.xl }} accessibilityRole="header">
            {tr('Your language', 'आपकी भाषा')}
          </T>
          <LangGroup title={tr('App', 'ऐप')} value={prefs.uiLang} onChange={(l) => setLang('uiLang', l)} />
          <LangGroup title={tr('Audio and captions', 'ऑडियो और कैप्शन')} value={prefs.audioLang} onChange={(l) => setLang('audioLang', l)} />
          {prefs.audioLang === 'hi' ? (
            <T v="caption" soft style={{ marginTop: space.md }}>
              {tr('Hindi captions are coming. English shows for now.', 'हिन्दी कैप्शन जल्द आएँगे। फ़िलहाल अंग्रेज़ी दिखेगी।')}
            </T>
          ) : null}
          <Nav onBack={back} onNext={start} nextLabel={tr('Continue', 'आगे बढ़ें')} />
        </View>
      )}
    </Screen>
  );

  function Nav({ onBack, onNext, nextLabel }: { onBack: () => void; onNext: () => void; nextLabel?: string }) {
    return (
      <View style={{ marginTop: space.xl }}>
        <Button label={nextLabel ?? tr('Continue', 'आगे बढ़ें')} onPress={onNext} />
        <Button kind="ghost" label={tr('Back', 'पीछे')} onPress={onBack} style={{ marginTop: space.xs }} />
      </View>
    );
  }
}

/** Short "preparing" screen between onboarding and Home. */
function Loader({ name }: { name: string }) {
  const c = useTheme();
  const tr = useTr();
  const { state } = useStore();
  const [phase, setPhase] = useState(0);
  const spin = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const reduce = state.prefs.reducedMotion;

  const messages = [
    tr('Understanding your context…', 'आपका संदर्भ समझ रहे हैं…'),
    tr('Choosing where to begin…', 'शुरुआत चुन रहे हैं…'),
    tr('Preparing the app for you…', 'आपके लिए ऐप तैयार कर रहे हैं…'),
  ];

  useEffect(() => {
    if (!reduce) Animated.loop(Animated.timing(spin, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true })).start();
    const step = LOADER_MS / messages.length;
    const timers = [1, 2].map((i) =>
      setTimeout(() => {
        if (reduce) return setPhase(i);
        Animated.timing(fade, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => {
          setPhase(i);
          Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: true }).start();
        });
      }, step * i),
    );
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <Screen scroll={false} padded>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ transform: [{ rotate }] }}>
          <Mandala size={150} petals={12} opacity={0.95} color={c.primary} />
        </Animated.View>
        {name ? (
          <T v="heading" soft style={{ marginTop: space.xl }}>
            {tr(`Namaste, ${name}`, `नमस्ते, ${name}`)}
          </T>
        ) : null}
        <Animated.View style={{ opacity: fade, marginTop: space.md }} accessibilityLiveRegion="polite">
          <T v="title" center>
            {messages[phase]}
          </T>
        </Animated.View>
        <ActivityIndicator color={c.primary} style={{ marginTop: space.xl }} />
      </View>
    </Screen>
  );
}

function LangGroup({ title, value, onChange }: { title: string; value: Lang; onChange: (l: Lang) => void }) {
  const c = useTheme();
  const options: { id: Lang; label: string }[] = [
    { id: 'en', label: 'English' },
    { id: 'hi', label: 'हिन्दी' },
  ];
  return (
    <View style={{ marginTop: space.lg }}>
      <T v="small" soft>{title}</T>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
        {options.map((o) => {
          const selected = value === o.id;
          return (
            <Pressable
              key={o.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${title}: ${o.label}`}
              onPress={() => onChange(o.id)}
              style={[styles.langBtn, { borderColor: selected ? c.primary : c.line, backgroundColor: selected ? c.primary : c.surface }]}
            >
              <T v="body" color={selected ? c.onPrimary : c.ink} style={{ fontWeight: '600' }}>{o.label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 6, marginTop: space.lg },
  dot: { flex: 1, height: 5, borderRadius: 3 },
  input: { fontFamily: FONT.regular, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 14, fontSize: 16, marginTop: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10, minHeight: 44 },
  langBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderRadius: radius.md, paddingVertical: 14 },
});
