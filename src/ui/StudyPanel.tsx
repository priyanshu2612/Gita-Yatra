import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { transcriptText } from '../content/narration';
import type { NarrationBeats, Shlok } from '../content/types';
import { radius, space } from '../theme';
import { useTheme, useTr, useUiStyle } from './hooks';
import { PocketParchment } from './pocket';
import { PaperCard } from './board';
import { Icon, T } from './kit';

interface Props {
  narration: NarrationBeats;
  shlok?: Shlok;
  contextNote?: string;
  keyTerms?: { term: string; meaning: string }[];
  credit?: string;
  activeText?: string;
  transcriptOpen: boolean;
  onTranscriptToggle: (open: boolean) => void;
  showTranscriptFirst?: boolean;
}

function Section({ title, open, onToggle, children, icon }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode; icon: React.ComponentProps<typeof Icon>['name'] }) {
  const c = useTheme();
  return (
    <View style={[styles.section, { borderColor: c.line, backgroundColor: c.surface }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={title} onPress={onToggle} style={styles.head}>
        <Icon name={icon} size={20} color={c.primary} />
        <T v="heading" style={{ flex: 1, marginLeft: space.md }}>
          {title}
        </T>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={c.inkSoft} />
      </Pressable>
      {open ? <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>{children}</View> : null}
    </View>
  );
}

/** Transcript, shlok text, context, key terms and source credits. Always readable without video. */
export function StudyPanel({ narration, shlok, contextNote, keyTerms, credit, activeText, transcriptOpen, onTranscriptToggle }: Props) {
  const c = useTheme();
  const tr = useTr();
  const pocket = useUiStyle() === 'POCKET_UI';
  const [open, setOpen] = useState<Record<string, boolean>>({ shlok: true });
  const toggle = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const lines = transcriptText(narration);

  // POCKET_UI: just the verse on parchment, like Home. No transcript, sources or credits.
  if (pocket) {
    if (!shlok) return null;
    return (
      <PocketParchment style={{ paddingVertical: 32, paddingHorizontal: 28 }}>
        <T v="caption" soft>{shlok.canonicalReference}</T>
        <T v="sanskrit" style={{ marginTop: space.lg, fontSize: 25, lineHeight: 44 }} accessibilityLanguage="sa">
          {shlok.devanagari}
        </T>
        <T v="small" soft style={{ marginTop: space.lg, fontStyle: 'italic' }}>{shlok.transliteration}</T>
        <T v="body" soft style={{ marginTop: space.md }}>{shlok.translation}</T>
      </PocketParchment>
    );
  }

  return (
    <View style={{ gap: space.md }}>
      <Section title={tr('Transcript', 'ट्रांसक्रिप्ट')} icon="document-text-outline" open={transcriptOpen} onToggle={() => onTranscriptToggle(!transcriptOpen)}>
        {lines.map((line, i) => {
          const active = line === activeText;
          return (
            <T key={i} v="body" style={[styles.line, active && { backgroundColor: c.surfaceAlt, borderRadius: radius.sm }]} accessibilityState={{ selected: active }}>
              {line}
            </T>
          );
        })}
      </Section>

      {shlok ? (
        <Section title={tr('The shlok', 'श्लोक')} icon="book-outline" open={!!open.shlok} onToggle={() => toggle('shlok')}>
        <PaperCard>
          <T v="caption" soft>
              {shlok.canonicalReference}
            </T>
            <T v="sanskrit" style={{ marginTop: space.sm }} accessibilityLanguage="sa">
              {shlok.devanagari}
            </T>
            <T v="small" soft style={{ marginTop: space.sm, fontStyle: 'italic' }}>
              {shlok.transliteration}
            </T>
            <T v="body" style={{ marginTop: space.md }}>
              {shlok.translation}
            </T>
            <T v="caption" soft style={{ marginTop: space.md }}>
              {tr('Translation', 'अनुवाद')}: {shlok.translator}. {tr('Source', 'स्रोत')}: {shlok.sourceEdition}
            </T>
        </PaperCard>
        </Section>
      ) : null}

      {contextNote ? (
        <Section title={tr('Context', 'संदर्भ')} icon="compass-outline" open={!!open.context} onToggle={() => toggle('context')}>
          <T v="body">{contextNote}</T>
        </Section>
      ) : null}

      {keyTerms && keyTerms.length ? (
        <Section title={tr('Key terms', 'मुख्य शब्द')} icon="key-outline" open={!!open.terms} onToggle={() => toggle('terms')}>
          {keyTerms.map((k) => (
            <T key={k.term} v="body" style={{ marginBottom: space.xs }}>
              <T v="body" style={{ fontWeight: '700' }}>
                {k.term}
              </T>
              {' · '}
              {k.meaning}
            </T>
          ))}
        </Section>
      ) : null}

      <Section title={tr('Sources and credits', 'स्रोत और श्रेय')} icon="information-circle-outline" open={!!open.credits} onToggle={() => toggle('credits')}>
        {credit ? <T v="small">{credit}</T> : null}
        <T v="small" soft style={{ marginTop: space.sm }}>
          {tr(
            'Translations and readings vary across traditions. The Sanskrit is the traditional text; the plain-language gloss is an editorial draft awaiting review. Practical examples are applications, not the only meaning of a verse.',
            'अनुवाद और व्याख्याएँ परंपराओं में भिन्न होती हैं। संस्कृत पाठ पारंपरिक है; सरल भाषा का अर्थ समीक्षा के लिए लंबित एक संपादकीय मसौदा है। व्यावहारिक उदाहरण अनुप्रयोग हैं, श्लोक का एकमात्र अर्थ नहीं।',
          )}
        </T>
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', padding: space.lg, minHeight: 52 },
  line: { paddingVertical: 6, paddingHorizontal: 6 },
});
