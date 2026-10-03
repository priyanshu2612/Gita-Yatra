import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { radius, space } from '../theme';
import { useTheme, useTr } from './hooks';
import { Button, Icon, T } from './kit';

interface Props {
  visible: boolean;
  kind: 'sequence' | 'paid' | null;
  currentTitle?: string;
  onClose: () => void;
  onGoCurrent?: () => void;
  onSeePlans?: () => void;
}

/** Explains why something is locked. Every lock has a next step, never a dead end. */
export function LockedSheet({ visible, kind, currentTitle, onClose, onGoCurrent, onSeePlans }: Props) {
  const c = useTheme();
  const tr = useTr();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.scrim, { backgroundColor: c.overlay }]} onPress={onClose} accessibilityLabel={tr('Close', 'बंद करें')} accessibilityRole="button">
        <Pressable style={[styles.sheet, { backgroundColor: c.surface }]} onPress={() => {}}>
          <Icon name="lock-closed-outline" size={26} color={c.primary} />
          {kind === 'sequence' ? (
            <>
              <T v="title" style={{ marginTop: space.sm }}>
                {tr('Lessons open in order', 'पाठ क्रम से खुलते हैं')}
              </T>
              <T v="body" soft style={{ marginTop: space.sm }}>
                {tr(
                  'Each lesson builds on the one before it. Finish the earlier lesson and this one opens. There’s no timer, so go at your own pace.',
                  'हर पाठ पिछले पाठ पर आधारित है। पहले वाला पूरा करें तो यह खुल जाएगा। कोई समय-सीमा नहीं, अपनी गति से चलें।',
                )}
              </T>
              {onGoCurrent ? (
                <Button
                  label={currentTitle ? tr(`Go to: ${currentTitle}`, `यहाँ जाएँ: ${currentTitle}`) : tr('Go to your current lesson', 'अपने वर्तमान पाठ पर जाएँ')}
                  onPress={onGoCurrent}
                  style={{ marginTop: space.lg }}
                />
              ) : null}
            </>
          ) : (
            <>
              <T v="title" style={{ marginTop: space.sm }}>
                {tr('This is part of Plus', 'यह प्लस का हिस्सा है')}
              </T>
              <T v="body" soft style={{ marginTop: space.sm }}>
                {tr(
                  'The first five lessons and five Bhakti Gyan episodes are free. Plus unlocks every lesson and every life-theme collection. Your saved items and completed lessons stay available either way.',
                  'पहले पाँच पाठ और पाँच भक्ति ज्ञान एपिसोड निःशुल्क हैं। प्लस में सभी पाठ और सभी जीवन-विषय संग्रह खुल जाते हैं। आपकी सहेजी सामग्री और पूरे किए पाठ दोनों स्थितियों में उपलब्ध रहते हैं।',
                )}
              </T>
              <Button label={tr('See plans', 'योजनाएँ देखें')} onPress={onSeePlans} style={{ marginTop: space.lg }} />
            </>
          )}
          <Button kind="ghost" label={tr('Not now', 'अभी नहीं')} onPress={onClose} style={{ marginTop: space.xs }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: space.xl, paddingBottom: space.xxl },
});
