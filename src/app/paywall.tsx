import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { track } from '../analytics';
import { billing, formatINR, mockBilling, MockOutcome, Plan, PLANS } from '../billing';
import { getLesson, getShlok, loc } from '../content';
import { stampNow, useStore } from '../state/store';
import { radius, space } from '../theme';
import { useTheme, useTr, useUiLang } from '../ui/hooks';
import { Artwork, BackBar, Banner, Button, Card, Icon, Pill, Row, Screen, T } from '../ui/kit';

const store = Platform.OS === 'ios' ? 'app_store' : Platform.OS === 'android' ? 'play_store' : 'web';

export default function Paywall() {
  const { trigger = 'profile', preview } = useLocalSearchParams<{ trigger?: string; preview?: string }>();
  const router = useRouter();
  const c = useTheme();
  const tr = useTr();
  const lang = useUiLang();
  const { state, dispatch, entitlement } = useStore();
  const [selected, setSelected] = useState<Plan['id'] | null>(null); // no default: both billing periods are equally visible
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [message, setMessage] = useState<{ tone: 'info' | 'warn' | 'danger'; text: string } | null>(null);
  const [outcome, setOutcome] = useState<MockOutcome>('success');
  const sub = state.subscription;
  const inFlight = useRef(false);

  useEffect(() => {
    track('paywall_viewed', { trigger: String(trigger), entitlement_state: sub.status, store });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const previewLesson = preview ? getLesson(String(preview)) : undefined;
  const previewShlok = previewLesson ? getShlok(previewLesson.verseId) : undefined;
  const plan = PLANS.find((p) => p.id === selected);

  const dismiss = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const buy = async () => {
    if (!plan || inFlight.current) return; // duplicate-tap guard
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    mockBilling.setOutcome(outcome);
    track('purchase_started', { trigger: String(trigger), plan_id: plan.id, price_local: plan.priceINR, store, entitlement_state: sub.status });
    try {
      const res = await billing.purchase(plan.productId);
      if (res.status === 'success') {
        dispatch({
          type: 'SET_SUBSCRIPTION',
          subscription: { status: 'active', productId: plan.productId, transactionId: res.transactionId, startAt: stampNow().iso },
        });
        track('purchase_completed', { plan_id: plan.id, price_local: plan.priceINR, store, entitlement_state: 'active' });
      } else if (res.status === 'pending') {
        dispatch({ type: 'SET_SUBSCRIPTION', subscription: { status: 'pending', productId: plan.productId } });
        setMessage({ tone: 'info', text: tr('Your purchase is waiting for approval. You’ll get access as soon as it completes. Your progress is safe.', 'आपकी खरीद अनुमोदन की प्रतीक्षा में है। पूरी होते ही आपको एक्सेस मिल जाएगा। आपकी प्रगति सुरक्षित है।') });
      } else if (res.status === 'cancelled') {
        setMessage({ tone: 'info', text: tr('Purchase cancelled. You haven’t been charged.', 'खरीद रद्द की गई। आपसे कोई शुल्क नहीं लिया गया।') });
      } else {
        dispatch({ type: 'SET_SUBSCRIPTION', subscription: { status: 'failed', productId: plan.productId, lastError: res.reason } });
        track('purchase_failed', { plan_id: plan.id, store, entitlement_state: 'failed' });
        setMessage({ tone: 'danger', text: tr('That payment didn’t go through. You haven’t been charged, and your progress is safe. You can try again.', 'वह भुगतान पूरा नहीं हुआ। आपसे शुल्क नहीं लिया गया, और आपकी प्रगति सुरक्षित है। आप फिर कोशिश कर सकते हैं।') });
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const restore = async () => {
    if (restoring) return;
    setRestoring(true);
    setMessage(null);
    const res = await billing.restore();
    setRestoring(false);
    if (res.status === 'restored') {
      dispatch({ type: 'SET_SUBSCRIPTION', subscription: { status: 'active', productId: res.productId, transactionId: res.transactionId, startAt: stampNow().iso } });
      track('purchase_restored', { store, entitlement_state: 'active' });
      setMessage({ tone: 'info', text: tr('Your purchase has been restored.', 'आपकी खरीद बहाल कर दी गई है।') });
    } else if (res.status === 'nothing') {
      setMessage({ tone: 'info', text: tr('We couldn’t find a previous purchase for this account.', 'इस खाते के लिए कोई पिछली खरीद नहीं मिली।') });
    } else {
      setMessage({ tone: 'danger', text: tr('Restore didn’t work. Please try again in a moment.', 'बहाली नहीं हो सकी। कृपया थोड़ी देर में फिर कोशिश करें।') });
    }
  };

  const planTitle = (p: Plan) => (p.id === 'monthly' ? tr('Sadhana Monthly', 'साधना मासिक') : tr('Sadhana Annual', 'साधना वार्षिक'));
  const planPrice = (p: Plan) => `${formatINR(p.priceINR)} / ${p.period === 'month' ? tr('month', 'माह') : tr('year', 'वर्ष')}`;
  const planNote = (p: Plan) =>
    p.id === 'annual'
      ? tr(`About ${formatINR(Math.round(p.priceINR / 12))} a month. Billed ${formatINR(p.priceINR)} once a year.`, `लगभग ${formatINR(Math.round(p.priceINR / 12))} प्रति माह। साल में एक बार ${formatINR(p.priceINR)} बिल।`)
      : tr(`Billed ${formatINR(p.priceINR)} every month.`, `हर माह ${formatINR(p.priceINR)} बिल।`);

  // Already subscribed
  if (entitlement.subscribed) {
    return (
      <Screen>
        <BackBar title={tr('Plus', 'प्लस')} onBack={dismiss} />
        <Artwork kind="gold" height={150} radiusSize={radius.lg} style={{ marginTop: space.md }}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="sparkles" size={30} color="#fff" />
            <T v="title" onPrimary center>{tr('Thank you for continuing your Yatra', 'अपनी यात्रा जारी रखने के लिए धन्यवाद')}</T>
          </View>
        </Artwork>
        <T v="body" soft style={{ marginTop: space.lg }}>
          {tr('Every lesson and every Bhakti Gyan collection is open. Your progress and saved items are all here.', 'हर पाठ और हर भक्ति ज्ञान संग्रह खुला है। आपकी प्रगति और सहेजी सामग्री यहीं है।')}
        </T>
        <Button label={tr('Continue', 'आगे बढ़ें')} onPress={() => router.replace('/')} style={{ marginTop: space.xl }} />
        <T v="caption" soft center style={{ marginTop: space.md }}>
          {tr('Manage or cancel any time in your App Store subscription settings.', 'App Store की सदस्यता सेटिंग में कभी भी प्रबंधित या रद्द करें।')}
        </T>
      </Screen>
    );
  }

  return (
    <Screen bottomSpace={40}>
      <BackBar onBack={dismiss} />

      <T v="display" accessibilityRole="header">
        {tr('Continue your Gita Yatra', 'अपनी गीता यात्रा जारी रखें')}
      </T>

      {previewLesson ? (
        <Card style={{ marginTop: space.lg, padding: 0, overflow: 'hidden' }}>
          <Artwork kind={previewLesson.artwork} height={96} radiusSize={0}>
            <View style={{ position: 'absolute', left: space.lg, bottom: space.md, right: space.lg }}>
              <T v="caption" onPrimary>{tr('Preview · Lesson', 'पूर्वावलोकन · पाठ')} {previewLesson.sequenceIndex} · {previewShlok?.canonicalReference}</T>
              <T v="heading" onPrimary>{loc(previewLesson.title, lang)}</T>
            </View>
          </Artwork>
          <View style={{ padding: space.lg }}>
            <T v="small" soft>{loc(previewLesson.lifeQuestion, lang)}</T>
          </View>
        </Card>
      ) : null}

      <View style={{ marginTop: space.xl, gap: space.sm }}>
        <T v="heading">{tr('Plus includes', 'प्लस में शामिल')}</T>
        {[
          tr('All 10 Yatra lessons', 'सभी 10 यात्रा पाठ'),
          tr('Full Bhakti Gyan library', 'पूरी भक्ति ज्ञान लाइब्रेरी'),
          tr('Audio, bookmarks and sync', 'ऑडियो, बुकमार्क और सिंक'),
        ].map((t) => (
          <Bullet key={t} text={t} icon="star-outline" />
        ))}
        <T v="caption" soft>{tr('Your first 5 lessons, 5 episodes, saved items and replays stay free.', 'पहले 5 पाठ, 5 एपिसोड, सहेजी सामग्री और दोबारा देखना निःशुल्क रहते हैं।')}</T>
      </View>

      <T v="heading" style={{ marginTop: space.xl }}>{tr('Choose a plan', 'एक योजना चुनें')}</T>
      <View style={styles.plans}>
        {PLANS.map((p) => {
          const isSel = selected === p.id;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSel }}
              accessibilityLabel={`${planTitle(p)}, ${planPrice(p)}. ${planNote(p)}`}
              onPress={() => setSelected(p.id)}
              style={[styles.plan, { borderColor: isSel ? c.primary : c.line, backgroundColor: isSel ? c.surfaceAlt : c.surface, borderWidth: isSel ? 2 : 1 }]}
            >
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="heading">{planTitle(p)}</T>
                <Icon name={isSel ? 'radio-button-on' : 'radio-button-off'} color={isSel ? c.primary : c.inkSoft} />
              </Row>
              <T v="title" style={{ marginTop: space.xs }}>{planPrice(p)}</T>
              <T v="caption" soft style={{ marginTop: space.xs }}>{planNote(p)}</T>
            </Pressable>
          );
        })}
      </View>

      {message ? (
        <View style={{ marginTop: space.md }}>
          <Banner tone={message.tone === 'info' ? 'info' : message.tone === 'warn' ? 'warn' : 'danger'}>{message.text}</Banner>
        </View>
      ) : null}
      {sub.status === 'pending' ? (
        <View style={{ marginTop: space.md }}>
          <Pill tone="warn" icon="time-outline" label={tr('Purchase pending', 'खरीद लंबित')} />
        </View>
      ) : null}

      <Button
        style={{ marginTop: space.lg }}
        label={busy ? tr('Processing…', 'प्रोसेस हो रहा है…') : plan ? `${tr('Subscribe', 'सदस्यता लें')} · ${planTitle(plan)} · ${formatINR(plan.priceINR)}` : tr('Choose a plan to continue', 'आगे बढ़ने के लिए योजना चुनें')}
        disabled={!plan || busy || sub.status === 'pending'}
        onPress={buy}
      />
      <Button kind="secondary" label={restoring ? tr('Restoring…', 'बहाल हो रहा है…') : tr('Restore purchases', 'खरीद बहाल करें')} onPress={restore} disabled={restoring || busy} style={{ marginTop: space.sm }} />
      <Button kind="ghost" label={tr('Continue with free content', 'निःशुल्क सामग्री के साथ जारी रखें')} onPress={dismiss} style={{ marginTop: space.xs }} />

      <T v="caption" soft style={{ marginTop: space.md }}>
        {plan
          ? tr(
              `${formatINR(plan.priceINR)} charged now, then every ${plan.period}. Auto-renews until cancelled in your ${Platform.OS === 'android' ? 'Google Play' : 'App Store'} settings. No free trial.`,
              `अभी ${formatINR(plan.priceINR)}, फिर हर ${plan.period === 'month' ? 'माह' : 'वर्ष'}। ${Platform.OS === 'android' ? 'Google Play' : 'App Store'} सेटिंग में रद्द करने तक अपने-आप नवीनीकृत। कोई निःशुल्क परीक्षण नहीं।`,
            )
          : tr(
              'Auto-renews until cancelled in your store settings. No free trial.',
              'स्टोर सेटिंग में रद्द करने तक अपने-आप नवीनीकृत। कोई निःशुल्क परीक्षण नहीं।',
            )}
      </T>

      {__DEV__ ? (
        <Card style={{ marginTop: space.xl }}>
          <T v="caption" soft>Dev sandbox: next purchase outcome</T>
          <Row style={{ gap: 6, flexWrap: 'wrap', marginTop: space.sm }}>
            {(['success', 'pending', 'failed', 'cancelled'] as MockOutcome[]).map((o) => (
              <Button key={o} small kind={outcome === o ? 'primary' : 'secondary'} label={o} onPress={() => setOutcome(o)} />
            ))}
          </Row>
        </Card>
      ) : null}
    </Screen>
  );
}

function Bullet({ text, icon = 'checkmark-circle-outline' }: { text: string; icon?: React.ComponentProps<typeof Icon>['name'] }) {
  const c = useTheme();
  return (
    <Row style={{ alignItems: 'flex-start' }}>
      <Icon name={icon} size={18} color={c.success} />
      <T v="body" style={{ marginLeft: space.sm, flex: 1 }}>{text}</T>
    </Row>
  );
}

const styles = StyleSheet.create({
  plans: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  plan: { flex: 1, borderRadius: radius.md, padding: space.md },
});
