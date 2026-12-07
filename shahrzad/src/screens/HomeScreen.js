import React, { useEffect } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme, ALL_STORIES, GENRES, GENRES_MAP, FEATURED } from './constants';
import { useUser } from '../context/UserContext';
import { useAudio } from '../context/AudioContext';
import { UserAvatar, DiamondIcon, GameButton, StoryRow, GENRE_ICONS } from './components';

export default function HomeScreen() {
  const { user } = useUser();
  const { ready, play, pause } = useAudio();
  const t = useTheme();
  const navigation = useNavigation();

  const byGenre = (genreId) => ALL_STORIES.filter((s) => s.genreId === genreId);
  const suggested = ALL_STORIES.slice(0, 6);
  const openStory = (s) => navigation.navigate('StoryDetail', { storyId: s.id });
  const openList = (title, stories) => navigation.navigate('StoryList', { title, stories });

  const finishedCount = (user?.finishedStoryIds || []).length;
  const playerRank = finishedCount >= 5 ? 'قصه‌گوی ارشد' : finishedCount >= 2 ? 'ماجراجو' : 'تازه‌وارد';

  useEffect(() => {
    if (!ready) return;
    user?.settings?.music !== false ? play() : pause();
    return () => { pause(); };
  }, [ready, user?.settings?.music, play, pause]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.bg }]} edges={['top']}>
      <StatusBar style="light" />
      <View style={[styles.hudHeader, { backgroundColor: t.surface, borderBottomColor: t.border }]}>
        <View style={styles.userInfo}>
          <View style={[styles.avatarFrame, { borderColor: t.accent }]}>
            <UserAvatar size={42} uri={user?.avatarUri} />
          </View>
          <View style={{ alignItems: 'flex-start' }}>
            <Text style={[styles.userName, { color: t.text }]}>{user?.displayName || user?.username || 'بازیکن'}</Text>
            <View style={[styles.rankBadge, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}>
              <Text style={[styles.rankText, { color: t.gold }]}>{playerRank}</Text>
            </View>
          </View>
        </View>
        <View style={[styles.currencyHud, { backgroundColor: t.bg, borderColor: t.borderHighlight }]}>
          <DiamondIcon size={18} color={t.chipText} />
          <Text style={[styles.diamondText, { color: t.text }]}>{(user?.diamonds || 0).toLocaleString('fa-IR')}</Text>
          <TouchableOpacity style={[styles.hudAddBtn, { backgroundColor: t.primary, borderColor: t.primaryDark }]} activeOpacity={0.7}>
            <Ionicons name="add" size={15} color="#FFF" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <TouchableOpacity activeOpacity={0.9} style={[styles.bannerContainer, { borderColor: t.accent }]}
          onPress={() => openStory(ALL_STORIES[0])}>
          <Image source={{ uri: FEATURED.cover }} style={styles.bannerImage} />
          <LinearGradient colors={['transparent', 'rgba(11,13,18,0.55)', 'rgba(11,13,18,0.92)', '#0B0D12']}
            locations={[0, 0.4, 0.72, 1]} style={styles.bannerGradient} />
          <View style={[styles.bannerRibbon, { backgroundColor: t.accent, borderColor: t.accentDark }]}>
            <Text style={styles.bannerRibbonText}>داستان ویژه</Text>
          </View>
          <View style={styles.bannerContent}>
            <View style={styles.bannerFooterRow}>
              <View style={{ flex: 1, alignItems: 'flex-start' }}>
                <Text style={styles.bannerTitle} numberOfLines={1}>{FEATURED.title}</Text>
                <Text style={styles.bannerSubtitle} numberOfLines={1}>{FEATURED.subtitle}</Text>
                <View style={styles.bannerMeta}>
                  <Ionicons name="star" size={13} color={t.gold} />
                  <Text style={[styles.bannerMetaText, { color: t.gold }]}>{FEATURED.rating}</Text>
                </View>
              </View>
              <View style={[styles.playPill, { backgroundColor: t.primary, borderColor: t.primaryDark }]}>
                <Ionicons name="play" size={13} color="#FFF" />
                <Text style={styles.playPillText}>ورود به داستان</Text>
              </View>
            </View>
          </View>
        </TouchableOpacity>

        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleWrap}>
            <View style={[styles.sectionIndicator, { backgroundColor: t.primary }]} />
            <Text style={[styles.sectionTitle, { color: t.text }]}>دنیاهای داستانی</Text>
          </View>
          <TouchableOpacity onPress={() => openList('همه داستان‌ها', ALL_STORIES)} activeOpacity={0.7}>
            <Text style={[styles.sectionMore, { color: t.accent }]}>مشاهده همه</Text>
          </TouchableOpacity>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.genreList}>
          {GENRES.map((g) => {
            const Icon = GENRE_ICONS[g.id];
            return (
              <TouchableOpacity key={g.id} style={[styles.genreTile, { backgroundColor: t.surface, borderColor: t.borderHighlight }]}
                activeOpacity={0.75} onPress={() => openList(`داستان‌های ${g.name}`, byGenre(g.id))}>
                <View style={[styles.genreIconBox, { backgroundColor: t.bg, borderColor: g.color }]}>
                  <Icon size={24} color={g.color} />
                </View>
                <Text style={[styles.genreName, { color: t.text }]}>{g.name}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <StoryRow title="برگزیده شهرزاد" stories={suggested} onStoryPress={openStory}
          onSeeAll={() => openList('برگزیده شهرزاد', suggested)} />
        {GENRES.map((g) => (
          <StoryRow key={g.id} title={g.name} stories={byGenre(g.id)} onStoryPress={openStory}
            onSeeAll={() => openList(`داستان‌های ${g.name}`, byGenre(g.id))} />
        ))}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  hudHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 2, zIndex: 10 },
  userInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  avatarFrame: { width: 46, height: 46, borderRadius: 12, borderWidth: 2, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  userName: { fontSize: 15, fontFamily: 'Vazirmatn-Bold', flexShrink: 1 },
  rankBadge: { marginTop: 3, paddingHorizontal: 8, paddingVertical: 1, borderRadius: 4, borderWidth: 1 },
  rankText: { fontSize: 10, fontFamily: 'Vazirmatn-Bold' },
  currencyHud: { flexDirection: 'row', alignItems: 'center', paddingRight: 10, paddingLeft: 4, paddingVertical: 4, borderRadius: 8, gap: 8, borderWidth: 1.5 },
  diamondText: { fontFamily: 'Vazirmatn-Bold', fontSize: 14, minWidth: 28, textAlign: 'center' },
  hudAddBtn: { width: 26, height: 26, borderRadius: 6, justifyContent: 'center', alignItems: 'center', borderBottomWidth: 2 },
  bannerContainer: { marginHorizontal: 16, marginTop: 16, height: 215, borderRadius: 12, overflow: 'hidden', marginBottom: 22, borderWidth: 2 },
  bannerImage: { width: '100%', height: '100%' },
  bannerGradient: { ...StyleSheet.absoluteFillObject },
  bannerRibbon: { position: 'absolute', top: 12, right: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderBottomWidth: 2 },
  bannerRibbonText: { color: '#FFF', fontSize: 11, fontFamily: 'Vazirmatn-Bold' },
  bannerContent: { position: 'absolute', bottom: 14, right: 14, left: 14 },
  bannerFooterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 10 },
  bannerTitle: { color: '#F5EFE6', fontSize: 20, fontFamily: 'Vazirmatn-Bold', textAlign: 'right' },
  bannerSubtitle: { color: '#B0A699', fontSize: 12, fontFamily: 'Vazirmatn', marginTop: 2, textAlign: 'right' },
  bannerMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  bannerMetaText: { fontSize: 13, fontFamily: 'Vazirmatn-Bold' },
  playPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 8, borderBottomWidth: 3 },
  playPillText: { color: '#FFF', fontSize: 12, fontFamily: 'Vazirmatn-Bold' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginBottom: 12, marginTop: 6 },
  sectionTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionIndicator: { width: 4, height: 18, borderRadius: 2 },
  sectionTitle: { fontSize: 16, fontFamily: 'Vazirmatn-Bold' },
  sectionMore: { fontSize: 12, fontFamily: 'Vazirmatn-Bold' },
  genreList: { paddingHorizontal: 14, gap: 10, paddingBottom: 6 },
  genreTile: { width: 82, paddingVertical: 12, borderRadius: 10, alignItems: 'center', borderWidth: 1.5, borderBottomWidth: 3 },
  genreIconBox: { width: 44, height: 44, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginBottom: 8, borderWidth: 1.5 },
  genreName: { fontSize: 11, fontFamily: 'Vazirmatn-Bold' },
});