import React, { useId } from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/** Solid tab glyphs (24px grid) with real cut-outs, filled with a soft top-to-bottom gradient. */
export type PocketTabName = 'home' | 'gyan' | 'saved' | 'profile';

const PLAY = 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM10 8.2a.6.6 0 0 1 .9-.5l5.4 3.3a.6.6 0 0 1 0 1l-5.4 3.3a.6.6 0 0 1-.9-.5z';
const HOME = 'M12 2.8 3 10.3V20a1.5 1.5 0 0 0 1.5 1.5H9v-6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v6h4.5A1.5 1.5 0 0 0 21 20v-9.7z';
const SAVED = 'M6.5 3h11A1.5 1.5 0 0 1 19 4.5V21l-7-4.5L5 21V4.5A1.5 1.5 0 0 1 6.5 3z';
const BODY = 'M4 20.5c0-3.6 3.6-6 8-6s8 2.4 8 6c0 .8-.7 1.5-1.5 1.5h-13C4.7 22 4 21.3 4 20.5z';

const TONES = {
  active: ['#F4F4F7', '#9B9BA2'],
  idle: ['#7A7A80', '#4E4E54'],
} as const;

export function PocketTabIcon({ name, size = 24, active }: { name: PocketTabName; size?: number; active: boolean }) {
  const id = useId().replace(/:/g, '');
  const [top, bottom] = active ? TONES.active : TONES.idle;
  const fill = `url(#${id})`;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={bottom} />
        </LinearGradient>
      </Defs>
      {name === 'home' ? <Path d={HOME} fill={fill} strokeLinejoin="round" /> : null}
      {name === 'gyan' ? <Path d={PLAY} fill={fill} fillRule="evenodd" /> : null}
      {name === 'saved' ? <Path d={SAVED} fill={fill} /> : null}
      {name === 'profile' ? (
        <>
          <Circle cx="12" cy="7.5" r="4.2" fill={fill} />
          <Path d={BODY} fill={fill} />
        </>
      ) : null}
    </Svg>
  );
}

/** Wide elliptical glow that falls off downward from the top edge of the active tab. */
export function PocketTabGlow() {
  const id = useId().replace(/:/g, '');
  return (
    <Svg width="100%" height="100%" pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="0%" rx="120%" ry="135%" fx="50%" fy="0%">
          <Stop offset="0" stopColor="#FFC21A" stopOpacity="0.8" />
          <Stop offset="0.5" stopColor="#FFC21A" stopOpacity="0.3" />
          <Stop offset="1" stopColor="#FFC21A" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
