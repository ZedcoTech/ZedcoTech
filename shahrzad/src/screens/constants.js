import React, { createContext, useContext } from 'react';

// ================== THEMES ==================
export const THEMES = {
  dark: {
    key: 'dark', bg: '#0B0D12', surface: '#141822', surfaceAlt: '#1C2230',
    border: '#2B3346', borderHighlight: '#3E4A66', text: '#F0EDE6',
    textSub: '#949EB2', textFaint: '#5A6378', primary: '#1FA293',
    primaryDark: '#12695F', accent: '#D99B26', accentDark: '#8F6210',
    gold: '#F5C451', danger: '#D64545', dangerDark: '#8A2323',
    onPrimary: '#FFFFFF', chipBg: '#122928', chipText: '#4FD1C5',
    tabBg: '#11151E', tabBorder: '#2B3346', statusBar: 'light-content',
    inputBg: '#0E1118', bannerOverlay: 'rgba(11,13,18,0.75)',
  },
  light: {
    key: 'light', bg: '#161412', surface: '#221E1B', surfaceAlt: '#2D2824',
    border: '#453D36', borderHighlight: '#5E534A', text: '#F5EFE6',
    textSub: '#B0A699', textFaint: '#736A60', primary: '#C88A2B',
    primaryDark: '#855814', accent: '#2A9D8F', accentDark: '#19665C',
    gold: '#F5C451', danger: '#D64545', dangerDark: '#8A2323',
    onPrimary: '#FFFFFF', chipBg: '#2E2314', chipText: '#F2B857',
    tabBg: '#1C1916', tabBorder: '#453D36', statusBar: 'light-content',
    inputBg: '#141210', bannerOverlay: 'rgba(20,18,16,0.75)',
  },
};

const ThemeContext = createContext(THEMES.dark);
export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ isAltTheme, children }) {
  const t = isAltTheme ? THEMES.light : THEMES.dark;
  return <ThemeContext.Provider value={t}>{children}</ThemeContext.Provider>;
}

// ================== DATA ==================
export const GENRES = [
  { id: 'romance', name: 'عاشقانه', color: '#E05A47' },
  { id: 'crime', name: 'جنایی', color: '#4EA8DE' },
  { id: 'fantasy', name: 'فانتزی', color: '#4FD1C5' },
  { id: 'horror', name: 'ترسناک', color: '#A0AEC0' },
  { id: 'history', name: 'تاریخی', color: '#D99B26' },
  { id: 'action', name: 'اکشن', color: '#E53E3E' },
];

export const GENRES_MAP = GENRES.reduce((acc, g) => ({ ...acc, [g.id]: g }), {});
