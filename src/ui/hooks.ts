import React, { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { useStore } from '../state/store';
import { dark, light, Palette, pocket, tide, UiStyle, wood } from '../theme';

const ThemeScopeContext = createContext<Palette | null>(null);

/** Forces a palette for a subtree (e.g. wood stage, paper card). Falls back to system light/dark. */
export function ThemeScope({ palette, children }: { palette: Palette; children: React.ReactNode }) {
  return React.createElement(ThemeScopeContext.Provider, { value: palette }, children);
}

export function useUiStyle(): UiStyle {
  return useStore().state.prefs.uiStyle;
}

/** TIDE_UI is a single dark-glass world, so it ignores system light/dark. */
export function useTheme(): Palette {
  const scoped = useContext(ThemeScopeContext);
  const scheme = useColorScheme();
  const style = useUiStyle();
  if (scoped) return scoped;
  if (style === 'TIDE_UI') return tide;
  if (style === 'POCKET_UI') return pocket;
  return scheme === 'dark' ? dark : light;
}

/** Palette of the stage a screen sits on (walnut for GAME_UI, dusk glass for TIDE_UI). */
export function useStagePalette(): Palette {
  const style = useUiStyle();
  return style === 'POCKET_UI' ? pocket : style === 'TIDE_UI' ? tide : wood;
}

/** Inline bilingual strings: tr('English', 'हिन्दी'). Keeps copy next to the screen that uses it. */
export function useTr() {
  const lang = useStore().state.prefs.uiLang;
  return (en: string, hi: string) => (lang === 'hi' ? hi : en);
}

export function useUiLang() {
  return useStore().state.prefs.uiLang;
}
