import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Path, Circle, Polygon, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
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
export const FEATURED = {
  id: 'f1', title: 'رازهای شب مخملی',
  subtitle: 'پرونده ویژه • عاشقانه و معمایی',
  cover: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800',
  rating: 4.8,
};

export const GENRES = [
  { id: 'romance', name: 'عاشقانه', color: '#E05A47' },
  { id: 'crime', name: 'جنایی', color: '#4EA8DE' },
  { id: 'fantasy', name: 'فانتزی', color: '#4FD1C5' },
  { id: 'horror', name: 'ترسناک', color: '#A0AEC0' },
  { id: 'history', name: 'تاریخی', color: '#D99B26' },
  { id: 'action', name: 'اکشن', color: '#E53E3E' },
];

export const ALL_STORIES = [
  { id: '1', title: 'قلب‌های سرد', genreId: 'romance', cover: 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=400', rating: 4.5, chapters: 24 },
  { id: '2', title: 'سایه‌های شهر', genreId: 'crime', cover: 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=400', rating: 4.7, chapters: 18 },
  { id: '3', title: 'ملکه اژدها', genreId: 'fantasy', cover: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=400', rating: 4.9, chapters: 32 },
  { id: '4', title: 'خانه خاموش', genreId: 'horror', cover: 'https://images.unsplash.com/photo-1509248961158-e54f6934749c?w=400', rating: 4.3, chapters: 12 },
  { id: '5', title: 'نفس‌های پاییزی', genreId: 'romance', cover: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=400', rating: 4.6, chapters: 20 },
  { id: '6', title: 'پرونده ساعت ۹', genreId: 'crime', cover: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=400', rating: 4.4, chapters: 15 },
  { id: '7', title: 'جنگل نفرین‌شده', genreId: 'fantasy', cover: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400', rating: 4.8, chapters: 27 },
  { id: '8', title: 'پچ‌پچ در تاریکی', genreId: 'horror', cover: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=400', rating: 4.2, chapters: 10 },
  { id: '9', title: 'کاخ خورشید', genreId: 'history', cover: 'https://images.unsplash.com/photo-1545048702-79362596cdc9?w=400', rating: 4.7, chapters: 40 },
  { id: '10', title: 'شکارچی سایه', genreId: 'action', cover: 'https://images.unsplash.com/photo-1533424227059-5e0a4e71c8e6?w=400', rating: 4.5, chapters: 22 },
  { id: '11', title: 'عطر یاس', genreId: 'romance', cover: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=400', rating: 4.9, chapters: 28 },
  { id: '12', title: 'ردپای خون', genreId: 'crime', cover: 'https://images.unsplash.com/photo-1509248961158-e54f6934749c?w=400', rating: 4.6, chapters: 19 },
];

export const STORIES_MAP = ALL_STORIES.reduce((acc, s) => ({ ...acc, [s.id]: s }), {});
export const GENRES_MAP = GENRES.reduce((acc, g) => ({ ...acc, [g.id]: g }), {});

// ================== STORAGE ==================
export async function loadStoryRatings() {
  try {
    const raw = await AsyncStorage.getItem('@shahrzad_ratings');
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

export async function saveStoryRating(storyId, rating) {
  const all = await loadStoryRatings();
  all[storyId] = rating;
  await AsyncStorage.setItem('@shahrzad_ratings', JSON.stringify(all));
}

export async function loadComments(storyId) {
  try {
    const raw = await AsyncStorage.getItem(`@shahrzad_comments_${storyId}`);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export async function addComment(storyId, comment) {
  const list = await loadComments(storyId);
  const next = [comment, ...list];
  await AsyncStorage.setItem(`@shahrzad_comments_${storyId}`, JSON.stringify(next));
  return next;
}