import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { getShlok, lessons, loc } from '../content';
import type { Lesson } from '../content/types';
import { Access } from '../logic/entitlement';
import { useStore } from '../state/store';
import { Coin, PulseRing } from './board';
import { PocketCoin } from './pocket';
import { useTheme, useTr, useUiLang, useUiStyle } from './hooks';
import { Icon, T } from './kit';

/** POCKET_UI draws its own coins so it can use a bronze tone for locked lessons. */
function CoinView({ kind, size, children }: { kind: 'white' | 'black' | 'red' | 'gold' | 'bronze'; size: number; children?: React.ReactNode }) {
  return kind === 'bronze' ? <PocketCoin size={size} kind="bronze">{children}</PocketCoin> : <Coin size={size} kind={kind}>{children}</Coin>;
}

const ROW = 116;
const COL = 124;
const NODE = 60;
const CURRENT = 72;
const XS = [62, 92, 62, 32];

export type NodeState = 'completed' | 'in-progress' | 'available' | 'locked-paid' | 'locked-sequence';

export function nodeState(_lesson: Lesson, access: Access, progress: 'in-progress' | 'completed' | undefined, position = 0): NodeState {
  if (progress === 'completed') return 'completed';
  if (!access.allowed) return access.reason === 'locked-paid' ? 'locked-paid' : 'locked-sequence';
  return progress === 'in-progress' && position > 0 ? 'in-progress' : 'available';
}

/** Index of the coin the learner should play next (first lesson that is not completed). */
export function currentIndex(completed: ReadonlySet<string>) {
  const i = lessons.findIndex((l) => !completed.has(l.id));
  return i < 0 ? lessons.length - 1 : i;
}

export const PATH_ROW = ROW;

/**
 * The journey across the board: a strike line winds down the maple surface with one carrom coin per
 * lesson. White = played, red queen = play next, black = not open yet. State is always shown with an
 * icon and a text label as well as colour.
 */
export function YatraPath({ onOpen }: { onOpen: (lesson: Lesson, state: NodeState) => void }) {
  const c = useTheme();
  const tr = useTr();
  const lang = useUiLang();
  const uiStyle = useUiStyle();
  const isTide = uiStyle !== 'GAME_UI';
  const isPocket = uiStyle === 'POCKET_UI';
  const { state, canOpenLesson } = useStore();

  const pts = lessons.map((_, i) => ({ x: XS[i % XS.length], y: ROW / 2 + i * ROW }));
  const curve = (from: number, to: number) => {
    let d = `M ${pts[from].x} ${pts[from].y}`;
    for (let k = from; k < to; k++) {
      d += ` C ${pts[k].x} ${pts[k].y + ROW / 2}, ${pts[k + 1].x} ${pts[k + 1].y - ROW / 2}, ${pts[k + 1].x} ${pts[k + 1].y}`;
    }
    return d;
  };
  const lastDone = lessons.reduce((acc, l, i) => (state.lessons[l.id]?.state === 'completed' ? i : acc), -1);

  return (
    <View style={{ height: ROW * lessons.length }}>
      <Svg width={COL} height={ROW * lessons.length} style={StyleSheet.absoluteFill} aria-hidden>
        <Path d={curve(0, lessons.length - 1)} stroke={isPocket ? '#3A2C1A' : isTide ? '#FFFFFF' : '#8A5A2B'} strokeOpacity={isPocket ? 0.45 : isTide ? 0.4 : 0.55} strokeWidth={4} strokeDasharray="1 10" strokeLinecap="round" fill="none" />
        {lastDone >= 1 ? <Path d={curve(0, lastDone)} stroke={isPocket ? '#1B140C' : isTide ? '#FFFFFF' : '#C8322B'} strokeWidth={isTide ? 3 : 5} strokeLinecap="round" fill="none" /> : null}
      </Svg>

      {lessons.map((lesson, i) => {
        const access = canOpenLesson(lesson.id);
        const prog = state.lessons[lesson.id];
        const ns = nodeState(lesson, access, prog?.state, prog?.position);
        const verse = getShlok(lesson.verseId)?.canonicalReference.replace('Bhagavad Gita', 'BG') ?? '';
        const pct = prog && ns === 'in-progress' ? prog.position / lesson.durationSeconds : 0;
        const isNext = ns === 'available' || ns === 'in-progress';
        // POCKET_UI uses smaller coins (and icons) than the other looks.
        const k = isPocket ? 0.72 : 1;
        const size = Math.round((isNext ? CURRENT : NODE) * k);

        const stateText: Record<NodeState, string> = {
          completed: tr('Played', 'पूरा'),
          'in-progress': tr('Continue', 'जारी'),
          available: tr('Play next', 'अगला'),
          'locked-paid': tr('Plus', 'प्लस'),
          'locked-sequence': tr('Locked', 'बंद'),
        };
        const label = `${tr('Lesson', 'पाठ')} ${lesson.sequenceIndex}, ${loc(lesson.title, lang)}, ${verse}, ${stateText[ns]}`;
        const locked = ns === 'locked-paid' || ns === 'locked-sequence';

        return (
          <Pressable
            key={lesson.id}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityHint={ns === 'locked-paid' ? tr('Shows what Plus unlocks', 'प्लस में क्या मिलता है') : ns === 'locked-sequence' ? tr('Explains how lessons unlock', 'बताता है पाठ कैसे खुलते हैं') : undefined}
            onPress={() => onOpen(lesson, ns)}
            style={[StyleSheet.absoluteFill, { top: pts[i].y - ROW / 2, height: ROW }]}
          >
            <View style={{ position: 'absolute', left: pts[i].x - size / 2, top: ROW / 2 - size / 2, width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
              {isNext ? <PulseRing size={size} /> : null}
              <CoinView size={size} kind={isPocket ? (ns === 'completed' ? 'bronze' : isNext ? 'gold' : 'black') : ns === 'completed' ? 'white' : isNext ? 'red' : 'black'}>
                {ns === 'completed' ? (
                  <Icon name="checkmark" size={Math.round(30 * k)} color={isPocket ? '#FFF3CC' : '#166B50'} />
                ) : isNext ? (
                  <Icon name="play" size={Math.round(28 * k)} color={isPocket ? '#3A2A00' : '#fff'} />
                ) : (
                  <Icon name="lock-closed" size={Math.round(22 * k)} color={isPocket ? '#FFC21A' : '#D9BFA0'} />
                )}
              </CoinView>
              {ns === 'locked-paid' ? (
                <View style={styles.plusBadge}>
                  <Icon name="star" size={11} color="#2A1405" />
                </View>
              ) : null}
            </View>

            <View style={[styles.textCol, { left: COL }]}>
              <T v="caption" soft numberOfLines={1}>
                {`${lesson.sequenceIndex} · ${verse}`}
              </T>
              <T v="heading" numberOfLines={2} color={locked ? c.inkSoft : c.ink} style={{ fontSize: 16 }}>
                {loc(lesson.title, lang)}
              </T>
              <T v="caption" color={ns === 'completed' ? (isPocket ? '#8A5A00' : isTide ? c.success : '#166B50') : isNext ? (isPocket ? '#B36B00' : isTide ? '#FFD2C2' : '#9A1D17') : c.inkSoft} style={{ fontWeight: '700', marginTop: 2 }}>
                {stateText[ns]}
                {ns === 'in-progress' ? ` · ${Math.round(pct * 100)}%` : ''}
              </T>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  textCol: { position: 'absolute', right: 0, top: ROW / 2 - 40, height: 80, justifyContent: 'center' },
  plusBadge: { position: 'absolute', right: -2, top: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: '#F5B82E', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#8A5607' },
});
