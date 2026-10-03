import { useLocalSearchParams } from 'expo-router';
import { FONT } from '../../fonts';
import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { track } from '../../analytics';
import { episodes, lessons, loc } from '../../content';
import { stampNow, useStore } from '../../state/store';
import type { ContentReport } from '../../state/types';
import { radius, space } from '../../theme';
import { useTheme, useTr, useUiLang } from '../../ui/hooks';
import { BackBar, Banner, Button, Screen, T } from '../../ui/kit';

function Para({ children }: { children: string }) {
  return <T v="body" style={{ marginTop: space.md }}>{children}</T>;
}

export default function Info() {
  const { page } = useLocalSearchParams<{ page: string }>();
  const tr = useTr();
  if (page === 'report') return <Report />;

  const pages: Record<string, { title: string; body: string[] }> = {
    sources: {
      title: tr('Sources and interpretation', 'स्रोत और व्याख्या'),
      body: [
        tr('The Sanskrit verses are the traditional text. Every lesson shows its verse reference so you can find it in any edition.', 'संस्कृत श्लोक पारंपरिक पाठ हैं। हर पाठ में श्लोक संदर्भ दिखता है ताकि आप उसे किसी भी संस्करण में खोज सकें।'),
        tr('Translations and readings differ across traditions and teachers. Where we offer a plain-language explanation, we say so, and we label practical examples as applications, not the only meaning.', 'अनुवाद और व्याख्याएँ परंपराओं और गुरुओं में भिन्न होती हैं। जहाँ हम सरल व्याख्या देते हैं, वहाँ बताते हैं, और व्यावहारिक उदाहरणों को अनुप्रयोग कहते हैं, एकमात्र अर्थ नहीं।'),
        tr('Every published item will carry its source edition, translator, rights status and review date, and is reviewed by a person before release. Items still in draft are marked in development builds.', 'हर प्रकाशित सामग्री में स्रोत संस्करण, अनुवादक, अधिकार स्थिति और समीक्षा तिथि होगी, और रिलीज़ से पहले किसी व्यक्ति द्वारा जाँची जाएगी। मसौदा सामग्री डेवलपमेंट बिल्ड में चिह्नित है।'),
        tr('This app offers educational and devotional content. It is not medical, mental-health, legal or financial advice, and it is not crisis support.', 'यह ऐप शैक्षिक और भक्ति सामग्री देता है। यह चिकित्सा, मानसिक-स्वास्थ्य, कानूनी या वित्तीय सलाह नहीं है, और संकट-सहायता भी नहीं।'),
      ],
    },
    privacy: {
      title: tr('Privacy notice', 'गोपनीयता सूचना'),
      body: [
        tr('You can use the app as a guest. Your progress, saved items and reflections are stored on this device.', 'आप ऐप अतिथि के रूप में उपयोग कर सकते हैं। आपकी प्रगति, सहेजी सामग्री और चिंतन इसी डिवाइस पर संग्रहीत हैं।'),
        tr('Reflections are private. They are never shared, never sent to analytics, and never used for advertising or to infer beliefs.', 'चिंतन निजी हैं। वे कभी साझा नहीं होते, एनालिटिक्स को नहीं भेजे जाते, और विज्ञापन या विश्वास का अनुमान लगाने में उपयोग नहीं होते।'),
        tr('Analytics are minimal and can be turned off in Profile. We do not infer caste, politics or religious identity. Cloud sync, when added, will be opt-in.', 'एनालिटिक्स न्यूनतम हैं और प्रोफ़ाइल में बंद किए जा सकते हैं। हम जाति, राजनीति या धार्मिक पहचान का अनुमान नहीं लगाते। क्लाउड सिंक, जब जुड़ेगा, तो वैकल्पिक होगा।'),
        tr('You can view, export or delete your data at any time from Profile > Your data.', 'आप प्रोफ़ाइल > आपका डेटा से कभी भी अपना डेटा देख, निर्यात या हटा सकते हैं।'),
      ],
    },
    about: {
      title: tr('Support and about', 'सहायता और जानकारी'),
      body: [
        tr('Gita Yatra is a prototype. Names, prices and content are placeholders pending validation.', 'गीता यात्रा एक प्रोटोटाइप है। नाम, कीमतें और सामग्री सत्यापन लंबित प्लेसहोल्डर हैं।'),
        tr('If you are struggling, please reach out to someone you trust or a qualified local support service. This app can’t provide crisis support.', 'यदि आप कठिनाई में हैं, तो कृपया किसी विश्वासपात्र या योग्य स्थानीय सहायता सेवा से संपर्क करें। यह ऐप संकट-सहायता नहीं दे सकता।'),
        tr('To send feedback about a verse, translation or video, use “Report a content issue” in Profile.', 'किसी श्लोक, अनुवाद या वीडियो पर प्रतिक्रिया के लिए प्रोफ़ाइल में “सामग्री की समस्या बताएँ” का उपयोग करें।'),
      ],
    },
  };
  const p = pages[String(page)] ?? pages.about;
  return (
    <Screen>
      <BackBar title={p.title} />
      {p.body.map((t, i) => <Para key={i}>{t}</Para>)}
    </Screen>
  );
}

function Report() {
  const c = useTheme();
  const tr = useTr();
  const lang = useUiLang();
  const { state, dispatch } = useStore();
  const [contentId, setContentId] = useState<string>(lessons[0].id);
  const [issue, setIssue] = useState<ContentReport['issue']>('translation');
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);

  const issues: { id: ContentReport['issue']; label: string }[] = [
    { id: 'sanskrit', label: tr('Sanskrit or transliteration', 'संस्कृत या लिप्यंतरण') },
    { id: 'translation', label: tr('Translation or explanation', 'अनुवाद या व्याख्या') },
    { id: 'reference', label: tr('Verse reference', 'श्लोक संदर्भ') },
    { id: 'sensitive', label: tr('Sensitive or harmful wording', 'संवेदनशील या हानिकारक शब्दावली') },
    { id: 'audio-video', label: tr('Audio, video or captions', 'ऑडियो, वीडियो या कैप्शन') },
    { id: 'other', label: tr('Something else', 'कुछ और') },
  ];
  const items = [
    ...lessons.map((l) => ({ id: l.id, label: `${tr('Lesson', 'पाठ')} ${l.sequenceIndex}: ${loc(l.title, lang)}` })),
    ...episodes.map((e) => ({ id: e.id, label: `${tr('Episode', 'एपिसोड')}: ${loc(e.title, lang)}` })),
  ];

  const Option = ({ selected, label, onPress }: { selected: boolean; label: string; onPress: () => void }) => (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={label} onPress={onPress}
      style={[styles.opt, { borderColor: selected ? c.primary : c.line, backgroundColor: selected ? c.surfaceAlt : c.surface }]}>
      <T v="small" style={{ fontWeight: selected ? '700' : '400' }}>{label}</T>
    </Pressable>
  );

  if (sent) {
    return (
      <Screen>
        <BackBar title={tr('Report a content issue', 'सामग्री की समस्या बताएँ')} />
        <View style={{ marginTop: space.lg }}>
          <Banner icon="checkmark-circle-outline">
            {tr('Thank you. Your report is saved on this device and will go to our editorial team once a support service is connected. For safety-critical issues we will pause the item while it is reviewed.', 'धन्यवाद। आपकी रिपोर्ट इस डिवाइस पर सहेजी गई है और सहायता सेवा जुड़ने पर हमारी संपादकीय टीम को जाएगी। सुरक्षा-संबंधी समस्याओं में समीक्षा के दौरान हम सामग्री रोक देंगे।')}
          </Banner>
        </View>
      </Screen>
    );
  }

  return (
    <Screen bottomSpace={40}>
      <BackBar title={tr('Report a content issue', 'सामग्री की समस्या बताएँ')} />
      <T v="heading" style={{ marginTop: space.md }}>{tr('Which item?', 'कौन सी सामग्री?')}</T>
      <View style={{ gap: 6, marginTop: space.sm }}>
        {items.map((i) => <Option key={i.id} selected={contentId === i.id} label={i.label} onPress={() => setContentId(i.id)} />)}
      </View>
      <T v="heading" style={{ marginTop: space.lg }}>{tr('What’s the issue?', 'समस्या क्या है?')}</T>
      <View style={{ gap: 6, marginTop: space.sm }}>
        {issues.map((i) => <Option key={i.id} selected={issue === i.id} label={i.label} onPress={() => setIssue(i.id)} />)}
      </View>
      <T v="heading" style={{ marginTop: space.lg }}>{tr('Details (optional)', 'विवरण (वैकल्पिक)')}</T>
      <TextInput value={note} onChangeText={setNote} multiline accessibilityLabel={tr('Details', 'विवरण')} placeholderTextColor={c.inkSoft}
        style={[styles.input, { color: c.ink, borderColor: c.line, backgroundColor: c.surface }]} />
      <Button style={{ marginTop: space.lg }} label={tr('Submit report', 'रिपोर्ट भेजें')} onPress={() => {
        const stamp = stampNow();
        dispatch({ type: 'ADD_REPORT', report: { id: `r-${stamp.iso}`, contentId, issue, note: note.trim(), at: stamp.iso } });
        track('content_reported', { content_id: contentId, issue_type: issue });
        setSent(true);
      }} />
      <T v="caption" soft style={{ marginTop: space.sm }}>{tr(`${state.reports.length} report(s) saved on this device.`, `इस डिवाइस पर ${state.reports.length} रिपोर्ट सहेजी हैं।`)}</T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  opt: { borderWidth: 1, borderRadius: radius.md, padding: space.md, minHeight: 44, justifyContent: 'center' },
  input: { fontFamily: FONT.regular, minHeight: 90, borderWidth: 1, borderRadius: radius.md, padding: space.md, marginTop: space.sm, textAlignVertical: 'top', fontSize: 16 },
});
