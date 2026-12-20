import React from 'react';
import { View, Text, Image, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle, Polygon, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
import { useTheme, GENRES_MAP } from './constants';

// ---------- Icons ----------
export function UserAvatar({ size = 44, uri = null }) {
  const t = useTheme();
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: 10 }} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        <SvgGradient id="bgDefault" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={t.primaryDark} />
          <Stop offset="1" stopColor="#0E1118" />
        </SvgGradient>
      </Defs>
      <Path d="M0 0h64v64H0z" fill="url(#bgDefault)" />
      <Circle cx="32" cy="25" r="11" fill={t.gold} />
      <Path d="M12 58c0-11 9-18 20-18s20 7 20 18v6H12v-6z" fill={t.gold} />
    </Svg>
  );
}

export function DiamondIcon({ size = 18, color = '#4FD1C5' }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Polygon points="12,1 21,9 12,23 3,9" fill={color} stroke="#0B0D12" strokeWidth="1.5" strokeLinejoin="round" />
      <Polygon points="12,1 21,9 12,9 3,9" fill="#FFFFFF" opacity="0.45" />
      <Polygon points="12,9 21,9 12,23" fill="#000000" opacity="0.25" />
    </Svg>
  );
}

export function HeartIcon({ size = 26, color = '#E05A47' }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 21s-7-4.5-9.5-9C1 8.5 2.5 5 6 5c2 0 3.5 1 6 4 2.5-3 4-4 6-4 3.5 0 5 3.5 3.5 7-2.5 4.5-9.5 9-9.5 9z" fill={color} stroke="#0B0D12" strokeWidth="1.5" />
    </Svg>
  );
}

export function MysteryIcon({ size = 26, color = '#4EA8DE' }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="10" cy="10" r="6" fill="none" stroke={color} strokeWidth="2.5" />
      <Path d="M14.5 14.5L21 21" stroke={color} strokeWidth="3" strokeLinecap="square" />
    </Svg>
  );
}

export function MagicIcon({ size = 26, color = '#4FD1C5' }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Polygon points="12,2 14.5,9.5 22,12 14.5,14.5 12,22 9.5,14.5 2,12 9.5,9.5" fill={color} />
    </Svg>
  );
}

export function GhostIcon({ size = 26, color = '#A0AEC0' }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 2c-4.5 0-8 3.5-8 8v11l3-2.5 2.5 2.5 2.5-2.5 2.5 2.5 2.5-2.5 3 2.5V10c0-4.5-3.5-8-8-8z" fill={color} />
      <Circle cx="9" cy="10" r="1.5" fill="#0B0D12" />
      <Circle cx="15" cy="10" r="1.5" fill="#0B0D12" />
    </Svg>
  );
}

export function HistoryIcon({ size = 26, color = '#D99B26' }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 3h14v18l-7-4-7 4V3z" fill={color} />
    </Svg>
  );
}

export function DragonIcon({ size = 26, color = '#E53E3E' }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Polygon points="12,2 19,8 16,21 8,21 5,8" fill={color} />
      <Polygon points="12,5 15,9 12,18 9,9" fill="#F5C451" />
    </Svg>
  );
}

export const GENRE_ICONS = {
  romance: HeartIcon, crime: MysteryIcon, fantasy: MagicIcon,
  horror: GhostIcon, history: HistoryIcon, action: DragonIcon,
};

// ---------- GameButton ----------
export function GameButton({ title, icon, onPress, variant = 'primary', disabled = false, style }) {
  const t = useTheme();
  const bg = variant === 'gold' ? t.accent : variant === 'danger' ? t.danger : variant === 'ghost' ? t.surfaceAlt : t.primary;
  const borderBottom = variant === 'gold' ? t.accentDark : variant === 'danger' ? t.dangerDark : variant === 'ghost' ? t.border : t.primaryDark;
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} activeOpacity={0.8}
      style={[styles.gameBtn, { backgroundColor: bg, borderColor: borderBottom, opacity: disabled ? 0.6 : 1 }, style]}>
      {icon}
      <Text style={[styles.gameBtnText, { color: t.onPrimary }]}>{title}</Text>
    </TouchableOpacity>
  );
}

// ---------- StoryCard ----------
export function StoryCard({ story, genre, onPress, customStyle }) {
  const t = useTheme();
  genre = genre || { name: 'داستان', color: t.accent };
  return (
    <TouchableOpacity style={[styles.card, { backgroundColor: t.surface, borderColor: t.borderHighlight }, customStyle]}
      activeOpacity={0.85} onPress={onPress}>
      {story.cover ? <Image source={{ uri: story.cover }} style={styles.cardImage} /> : <View style={[styles.cardImage,{backgroundColor:t.surfaceAlt}]} />}
      <LinearGradient colors={['transparent', 'rgba(11,13,18,0.45)', 'rgba(11,13,18,0.92)', '#0B0D12']}
        locations={[0, 0.42, 0.72, 1]} style={styles.cardGradient} />
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.85)']}
        locations={[0, 0.7, 1]}
        style={styles.cardBottomGradient}
      />
      <View style={[styles.cardGenreTag, { backgroundColor: '#0B0D12D9', borderColor: genre.color }]}>
        <Text style={[styles.cardGenreText, { color: genre.color }]}>{genre.name}</Text>
      </View>
      <View style={styles.cardChapterTag}>
        <Text style={styles.cardChapterTagText}>{story.chapters} فصل</Text>
      </View>
      <View style={styles.cardContent}>
        <Text style={[styles.cardTitle, { color: t.text }]} numberOfLines={1}>{story.title}</Text>
        <View style={styles.cardMeta}>
          <Ionicons name="star" size={12} color={t.gold} />
          <Text style={[styles.cardMetaText, { color: t.gold }]}>{story.rating}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ---------- StoryRow ----------
export function StoryRow({ title, stories, onStoryPress, onSeeAll }) {
  const t = useTheme();
  if (!stories.length) return null;
  return (
    <View style={styles.rowSection}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleWrap}>
          <View style={[styles.sectionIndicator, { backgroundColor: t.accent }]} />
          <Text style={[styles.sectionTitle, { color: t.text }]}>{title}</Text>
        </View>
        <TouchableOpacity onPress={onSeeAll} activeOpacity={0.7}>
          <Text style={[styles.sectionMore, { color: t.accent }]}>مشاهده همه</Text>
        </TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowList}>
        {stories.map((s) => (
          <StoryCard key={s.id} story={s} genre={GENRES_MAP[s.genreId]} onPress={() => onStoryPress(s)} />
        ))}
      </ScrollView>
    </View>
  );
}

// ---------- RatingStars ----------
export function RatingStars({ value, size = 22, editable = false, onChange }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'flex-start' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <TouchableOpacity key={n} activeOpacity={editable ? 0.7 : 1} onPress={() => editable && onChange?.(n)}>
          <Ionicons name={n <= Math.round(value) ? 'star' : 'star-outline'} size={size}
            color={n <= Math.round(value) ? t.gold : t.borderHighlight} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ---------- ChapterItem ----------
export function ChapterItem({ chapter, index, unlocked, onRead }) {
  const t = useTheme();
  return (
    <View style={[styles.chapterItem, { backgroundColor: t.surface, borderColor: unlocked ? t.borderHighlight : t.border }]}>
      <View style={[styles.chapterIndex, { backgroundColor: unlocked ? t.chipBg : t.bg, borderColor: unlocked ? t.primary : t.border }]}>
        <Text style={[styles.chapterIndexText, { color: unlocked ? t.gold : t.textFaint }]}>{(index + 1).toLocaleString('fa-IR')}</Text>
      </View>
      <View style={{ flex: 1, marginRight: 12, alignItems: 'flex-start' }}>
        <Text style={[styles.chapterTitle, { color: unlocked ? t.text : t.textSub }]}>{chapter.title}</Text>
        <Text style={[styles.chapterDesc, { color: t.textSub }]} numberOfLines={2}>{chapter.description}</Text>
      </View>
      {unlocked ? (
        <TouchableOpacity style={[styles.chapterBtn, { backgroundColor: t.primary, borderColor: t.primaryDark }]}
          onPress={onRead} activeOpacity={0.8}>
          <Ionicons name="play" size={14} color="#FFF" />
          <Text style={styles.chapterBtnText}>بازی</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={[styles.chapterBtn, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}
          onPress={onRead} activeOpacity={0.8}>
          <DiamondIcon size={13} color={t.gold} />
          <Text style={[styles.chapterBtnText, { color: t.gold }]}>{chapter.unlockCost || 'قفل'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  gameBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 18, borderRadius: 10, borderWidth: 1, borderBottomWidth: 4 },
  gameBtnText: { fontSize: 15, fontFamily: 'Vazirmatn-Bold' },
  card: { width: 148, height: 215, borderRadius: 10, overflow: 'hidden', borderWidth: 1.5, borderBottomWidth: 4 },
  cardImage: { width: '100%', height: '100%' },
  cardGradient: { ...StyleSheet.absoluteFillObject },
  cardGenreTag: { position: 'absolute', top: 8, right: 8, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
  cardGenreText: { fontSize: 10, fontFamily: 'Vazirmatn-Bold' },
  cardBottomGradient: {
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: 0,
  height: '50%',
},
  cardChapterTag: { position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(11,13,18,0.88)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  cardChapterTagText: { color: '#D0D6E0', fontSize: 9, fontFamily: 'Vazirmatn' },
  cardContent: { position: 'absolute', bottom: 10, right: 10, left: 10, alignItems: 'flex-start' },
  cardTitle: { fontSize: 13, fontFamily: 'Vazirmatn-Bold', textAlign: 'right' },
  cardMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 4 },
  cardMetaText: { fontSize: 11, fontFamily: 'Vazirmatn-Bold' },
  rowSection: { marginTop: 18 },
  rowList: { paddingHorizontal: 16, gap: 12 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginBottom: 12, marginTop: 6 },
  sectionTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionIndicator: { width: 4, height: 18, borderRadius: 2 },
  sectionTitle: { fontSize: 16, fontFamily: 'Vazirmatn-Bold' },
  sectionMore: { fontSize: 12, fontFamily: 'Vazirmatn-Bold' },
  chapterItem: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1.5, borderBottomWidth: 3, width: '100%' },
  chapterIndex: { width: 38, height: 38, borderRadius: 8, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5 },
  chapterIndexText: { fontSize: 15, fontFamily: 'Vazirmatn-Bold' },
  chapterTitle: { fontSize: 14, fontFamily: 'Vazirmatn-Bold', textAlign: 'right' },
  chapterDesc: { fontSize: 11, fontFamily: 'Vazirmatn', marginTop: 3, textAlign: 'right', lineHeight: 18 },
  chapterBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderBottomWidth: 3 },
  chapterBtnText: { color: '#FFF', fontSize: 12, fontFamily: 'Vazirmatn-Bold' },
});