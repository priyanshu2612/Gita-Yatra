import React from 'react';
import { Share, View } from 'react-native';
import { track } from '../analytics';
import type { Shlok } from '../content/types';
import { space } from '../theme';
import { useTr, useUiStyle } from './hooks';
import { Artwork, Button, T } from './kit';

/**
 * A shareable card that is useful on its own: shlok, exact citation and one takeaway. It carries
 * no referral pressure and no user data. Sharing is always an explicit action.
 */
export function ShareCard({ shlok, takeaway, artwork, contentId, contentType }: { shlok?: Shlok; takeaway: string; artwork: string; contentId: string; contentType: 'lesson' | 'episode' }) {
  const tr = useTr();
  const pocket = useUiStyle() === 'POCKET_UI';
  const share = async () => {
    const message = [shlok ? `${shlok.devanagari}\n— ${shlok.canonicalReference}` : '', takeaway, tr('From Gita Yatra. Translations and readings vary by tradition.', 'गीता यात्रा से। अनुवाद और व्याख्याएँ परंपरा के अनुसार भिन्न होती हैं।')]
      .filter(Boolean)
      .join('\n\n');
    try {
      const res = await Share.share({ message });
      track('content_shared', { content_id: contentId, content_type: contentType, channel: res.action === Share.sharedAction ? 'share_sheet' : 'dismissed', share_sheet_opened: true });
    } catch {
      /* user dismissed or share unavailable */
    }
  };
  return (
    <View>
      <Artwork
        kind={artwork}
        height={pocket ? 300 : 200}
        radiusSize={pocket ? 12 : 20}
        image={pocket ? require('../../assets/bg-share.png') : undefined}
        imagePosition="bottom"
        scrim={!pocket}
      >
        <View style={{ flex: 1, padding: space.lg, justifyContent: pocket ? 'flex-start' : 'center', paddingTop: pocket ? space.xl : space.lg }}>
          {shlok ? (
            <T v="sanskrit" onPrimary={!pocket} color={pocket ? '#14100A' : undefined} center style={{ fontSize: 19, lineHeight: 30 }}>
              {shlok.devanagari}
            </T>
          ) : null}
          <T v="small" onPrimary={!pocket} color={pocket ? 'rgba(20,16,10,0.55)' : undefined} center style={{ marginTop: space.sm, opacity: pocket ? 1 : 0.9 }}>
            {shlok?.canonicalReference}
          </T>
          <T v="body" onPrimary={!pocket} color={pocket ? 'rgba(20,16,10,0.7)' : undefined} center style={{ marginTop: space.sm, fontWeight: pocket ? '400' : '600' }}>
            {takeaway}
          </T>
        </View>
      </Artwork>
      <Button kind="secondary" icon="share-outline" label={tr('Share this card', 'यह कार्ड साझा करें')} onPress={share} style={{ marginTop: pocket ? 12 : space.sm }} />
    </View>
  );
}
