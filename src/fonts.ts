import {
  Lexend_400Regular,
  Lexend_500Medium,
  Lexend_600SemiBold,
  Lexend_700Bold,
} from '@expo-google-fonts/lexend';

import { Figtree_300Light, Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold } from '@expo-google-fonts/figtree';
import { Outfit_300Light, Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold } from '@expo-google-fonts/outfit';
import type { UiStyle } from './theme';

/**
 * TIDE_UI wants Proxima Nova, which is a licensed font. Figtree is the free close match; to use
 * Proxima Nova, add its files, load them here and point TIDE_FONT at their family names.
 */
export const fontAssets = {
  Lexend_400Regular, Lexend_500Medium, Lexend_600SemiBold, Lexend_700Bold,
  Figtree_300Light, Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold,
  Outfit_300Light, Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold,
};

/** POCKET_UI: Outfit, the closest free match to the geometric sans in the reference screens. */
export const POCKET_FONT = {
  light: 'Outfit_300Light',
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
};

export const TIDE_FONT = {
  light: 'Figtree_300Light',
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
};

export const FONT = {
  regular: 'Lexend_400Regular',
  medium: 'Lexend_500Medium',
  semibold: 'Lexend_600SemiBold',
  bold: 'Lexend_700Bold',
};

/** Lexend ships one file per weight, so map a CSS-style weight to the right family. */
export function familyFor(weight: string | number | undefined, style: UiStyle = 'GAME_UI'): string {
  const w = Number(weight ?? 400);
  if (style === 'POCKET_UI') {
    if (w <= 300) return POCKET_FONT.light;
    if (w >= 700) return POCKET_FONT.bold;
    if (w >= 600) return POCKET_FONT.semibold;
    if (w >= 500) return POCKET_FONT.medium;
    return POCKET_FONT.regular;
  }
  if (style === 'TIDE_UI') {
    if (w <= 300) return TIDE_FONT.light;
    if (w >= 600) return TIDE_FONT.semibold;
    if (w >= 500) return TIDE_FONT.medium;
    return TIDE_FONT.regular;
  }
  if (w >= 700) return FONT.bold;
  if (w >= 600) return FONT.semibold;
  if (w >= 500) return FONT.medium;
  return FONT.regular;
}
