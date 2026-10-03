export interface Palette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  ink: string;
  inkSoft: string;
  line: string;
  primary: string;
  onPrimary: string;
  accent: string;
  success: string;
  warn: string;
  danger: string;
  locked: string;
  overlay: string;
}

export const light: Palette = {
  bg: '#FFF9F0',
  surface: '#FFFFFF',
  surfaceAlt: '#FBEBD3',
  ink: '#140F24',
  inkSoft: '#4E4663',
  line: '#D9CBB4',
  primary: '#C2410C',
  onPrimary: '#FFFFFF',
  accent: '#3730A3',
  success: '#166B50',
  warn: '#8A4B00',
  danger: '#B42318',
  locked: '#6B6380',
  overlay: 'rgba(20,15,36,0.6)',
};

export const dark: Palette = {
  bg: '#0D0A16',
  surface: '#181322',
  surfaceAlt: '#261E38',
  ink: '#FFFFFF',
  inkSoft: '#C9C1DA',
  line: '#453B5E',
  primary: '#FF9A3D',
  onPrimary: '#1A0E00',
  accent: '#B8B6FF',
  success: '#5FDDB0',
  warn: '#FFC266',
  danger: '#FF8F86',
  locked: '#A79FBB',
  overlay: 'rgba(0,0,0,0.7)',
};

/** Gradient pairs for lesson/episode artwork. All keep white text above 4.5:1 at their darker stop. */
export const artworkPalette: Record<string, [string, string]> = {
  saffron: ['#F08A24', '#B23A0B'],
  indigo: ['#5552D9', '#1E1850'],
  teal: ['#1FA58A', '#0F4A50'],
  rose: ['#D9486F', '#7A1F47'],
  gold: ['#D9A21B', '#8A4E0B'],
};

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

/**
 * "Carrom" surface palettes. `wood` is the stage (dark walnut) and `paper` is the parchment used
 * for anything that must be read closely: shloks, stats, the calendar. Screens opt in through
 * ThemeScope so every shared component picks up the right colours automatically.
 */
export const wood: Palette = {
  bg: '#24140C',
  surface: '#3B2214',
  surfaceAlt: '#4C2D1A',
  ink: '#FFF3E0',
  inkSoft: '#DCC3A4',
  line: '#6E4527',
  primary: '#F5B82E',
  onPrimary: '#2A1405',
  accent: '#FFD98A',
  success: '#6FD6A0',
  warn: '#FFC266',
  danger: '#FF9A90',
  locked: '#B89A7C',
  overlay: 'rgba(15,8,4,0.75)',
};

export const paper: Palette = {
  bg: '#FFF6E4',
  surface: '#FFFFFF',
  surfaceAlt: '#F6E6C8',
  ink: '#2A170C',
  inkSoft: '#5E4330',
  line: '#D8BE93',
  primary: '#B4400F',
  onPrimary: '#FFFFFF',
  accent: '#3730A3',
  success: '#166B50',
  warn: '#8A4B00',
  danger: '#B42318',
  locked: '#6E5844',
  overlay: 'rgba(20,10,4,0.6)',
};

export const board = {
  walnutTop: '#3A2114',
  walnutBottom: '#170B06',
  mapleTop: '#F0CE96',
  mapleBottom: '#DDA965',
  frame: '#E9A820',
  frameDark: '#B47410',
  pocket: '#120905',
  boardInk: '#2A170C',
  boardSoft: '#58391F',
  line: 'rgba(110,60,20,0.35)',
};

/** Named visual styles. Both stay in the app; the learner (or a build flag) picks one. */
export type UiStyle = 'GAME_UI' | 'TIDE_UI' | 'POCKET_UI';
export const DEFAULT_UI_STYLE: UiStyle = 'TIDE_UI';

/**
 * TIDE_UI: one dusk-over-the-sea world in glass. Surfaces are translucent dark glass so white text
 * keeps contrast wherever it sits on the sky; the primary action is a white pill with dark text.
 */
export const tide: Palette = {
  bg: '#3B3643',
  surface: 'rgba(24,20,30,0.46)',
  surfaceAlt: 'rgba(255,255,255,0.16)',
  ink: '#FFFFFF',
  inkSoft: 'rgba(255,255,255,0.80)',
  line: 'rgba(255,255,255,0.30)',
  primary: '#FFFFFF',
  onPrimary: '#2A2430',
  accent: '#CFE3FF',
  success: '#8FE3C0',
  warn: '#FFD38A',
  danger: '#FFA39A',
  locked: 'rgba(255,255,255,0.58)',
  overlay: 'rgba(12,10,16,0.72)',
};

export const tideSky = {
  colors: ['#55616F', '#6C6674', '#8C6F6E', '#4F4850', '#262027'] as [string, string, string, string, string],
  stops: [0, 0.42, 0.56, 0.72, 1] as [number, number, number, number, number],
  glass: 'rgba(24,20,30,0.46)',
  glassBorder: 'rgba(255,255,255,0.32)',
  paper: 'rgba(255,255,255,0.94)',
  paperInk: '#231D2B',
  paperSoft: '#5A5264',
  gold: '#F2B544',
};

/**
 * POCKET_UI: a premium cinematic dark theme. Near-black canvas, outlined pill actions, squared
 * uppercase tags, a single golden-yellow glow marking where you are, and gold reserved for coins.
 */
export const pocket: Palette = {
  bg: '#0A0A0B',
  surface: '#141416',
  surfaceAlt: '#1E1E21',
  ink: '#FFFFFF',
  inkSoft: 'rgba(255,255,255,0.68)',
  line: 'rgba(255,255,255,0.1)',
  primary: '#FFFFFF',
  onPrimary: '#0A0A0B',
  accent: '#B58CFF',
  success: '#FFC21A',
  warn: '#F7C948',
  danger: '#FF7A7A',
  locked: 'rgba(255,255,255,0.45)',
  overlay: 'rgba(0,0,0,0.78)',
};

export const pocketTokens = {
  canvas: '#0A0A0B',
  tag: '#1F1F22',
  tagInk: 'rgba(255,255,255,0.72)',
  hairline: 'rgba(255,255,255,0.1)',
  dash: 'rgba(255,255,255,0.12)',
  gold: '#F5A623',
  goldText: '#FFD23F',
  lime: '#C8F31D',
  limeInk: '#0A0A0B',
  glow: '#FFC21A',
  ember: '#FFA300',
  violet: '#B58CFF',
  coin: ['#FFC043', '#F08A12'] as [string, string],
};
