import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, StyleSheet, FlatList, TextInput, Alert, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  useTheme, ALL_STORIES, GENRES, GENRES_MAP, STORIES_MAP, FEATURED,
  loadStoryRatings, saveStoryRating, loadComments, addComment,
} from './constants';
import { useUser } from '../context/UserContext';
import { UserAvatar, GameButton, StoryCard, RatingStars, ChapterItem } from './components';
import { STORY_DETAILS, getChapters } from '../../StoryData';
import StoryDialogue from '../../StoryDialogue';

const { width } = Dimensions.get('window');

// ---------- StoryListScreen ----------
export function StoryListScreen({ route, navigation }) {
  const { title, stories } = route.params;
  const t = useTheme();
  const cardWidth = (width - 44) / 2;
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.bg }]} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <View style={[styles.detailHeader, { backgroundColor: t.surface, borderBottomColor: t.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.backBtn, { backgroundColor: t.bg, borderColor: t.border }]}>
          <Ionicons name="arrow-forward" size={22} color={t.text} />
        </TouchableOpacity>
        <Text style={[styles.detailHeaderTitle, { color: t.text }]} numberOfLines={1}>{title}</Text>
        <View style={{ width: 38 }} />
      </View>
      <FlatList data={stories} keyExtractor={(item) => item.id} numColumns={2}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        columnWrapperStyle={{ justifyContent: 'space-between', marginBottom: 14 }}
        renderItem={({ item }) => (
          <StoryCard story={item} genre={GENRES_MAP[item.genreId]}
            customStyle={{ width: cardWidth, height: 230 }}
            onPress={() => navigation.navigate('StoryDetail', { storyId: item.id })} />
        )} />
    </SafeAreaView>
  );
}

// ---------- StoryDetailScreen ----------
export function StoryDetailScreen({ route, navigation }) {
  const { storyId } = route.params;
  const { user, setUser } = useUser();
  const t = useTheme();
  const story = STORIES_MAP[storyId] || FEATURED;
  const genre = GENRES_MAP[story.genreId] || GENRES[0];
  const detail = STORY_DETAILS[storyId] || null;
  const chapters = getChapters(story);

  const [saved, setSaved] = useState((user?.savedStoryIds || []).includes(storyId));
  const [myRating, setMyRating] = useState(0);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [unlocked, setUnlocked] = useState({});

  useEffect(() => {
    (async () => {
      const ratings = await loadStoryRatings();
      if (ratings[storyId]) setMyRating(ratings[storyId]);
      setComments(await loadComments(storyId));
      const raw = await AsyncStorage.getItem('@shahrzad_unlocked');
      const all = raw ? JSON.parse(raw) : {};
      setUnlocked(all[storyId] || {});
    })();
  }, [storyId]);

  const toggleSave = async () => {
    const list = user?.savedStoryIds || [];
    const next = saved ? list.filter((x) => x !== storyId) : [...new Set([...list, storyId])];
    await setUser({ ...user, savedStoryIds: next });
    setSaved(!saved);
  };

  const rate = async (n) => {
    setMyRating(n);
    await saveStoryRating(storyId, n);
    Alert.alert('ثبت شد', `امتیاز ${n.toLocaleString('fa-IR')} ستاره ثبت شد.`);
  };

  const markUnlocked = async (chapterId) => {
    const next = { ...unlocked, [chapterId]: true };
    setUnlocked(next);
    const raw = await AsyncStorage.getItem('@shahrzad_unlocked');
    const all = raw ? JSON.parse(raw) : {};
    all[storyId] = next;
    await AsyncStorage.setItem('@shahrzad_unlocked', JSON.stringify(all));
  };

  const unlockChapter = async (chapter) => {
    const cost = chapter.unlockCost || 0;
    if (cost === 0 || unlocked[chapter.id]) { markUnlocked(chapter.id); return true; }
    if ((user?.diamonds || 0) < cost) {
      Alert.alert('الماس کافی نیست', `باز کردن این فصل ${cost.toLocaleString('fa-IR')} الماس نیاز دارد.`);
      return false;
    }
    await setUser({ ...user, diamonds: user.diamonds - cost });
    markUnlocked(chapter.id);
    return true;
  };

  const isChapterUnlocked = (ch) => (ch.unlockCost || 0) === 0 || !!unlocked[ch.id];

  const openReader = async (chapter) => {
    if (!(await unlockChapter(chapter))) return;
    const reading = [...new Set([...(user?.readingStoryIds || []), storyId])];
    await setUser({ ...user, readingStoryIds: reading });
    navigation.navigate('StoryReader', {
      storyId, storyTitle: story.title, chapterId: chapter.id,
      chapterTitle: chapter.title, scene: chapter.scene,
    });
  };

  const sendComment = async () => {
    const text = commentText.trim();
    if (!text) return;
    const next = await addComment(storyId, {
      id: `${Date.now()}`, username: user?.displayName || user?.username || 'بازیکن',
      avatarUri: user?.avatarUri || null, text, at: Date.now(),
    });
    setComments(next);
    setCommentText('');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.bg }]} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <View style={[styles.detailHeader, { backgroundColor: t.surface, borderBottomColor: t.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.backBtn, { backgroundColor: t.bg, borderColor: t.border }]}>
          <Ionicons name="arrow-forward" size={22} color={t.text} />
        </TouchableOpacity>
        <Text style={[styles.detailHeaderTitle, { color: t.text }]} numberOfLines={1}>{story.title}</Text>
        <TouchableOpacity onPress={toggleSave} style={[styles.backBtn, { backgroundColor: t.bg, borderColor: saved ? t.gold : t.border }]}>
          <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={20} color={saved ? t.gold : t.textSub} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.detailCoverWrap}>
          <View style={[styles.detailCoverFrame, { borderColor: t.accent }]}>
            <Image source={{ uri: story.cover }} style={styles.detailCover} />
            <LinearGradient colors={['transparent', 'rgba(11,13,18,0.85)']} style={StyleSheet.absoluteFill} />
            <View style={[styles.cardGenreTag, { backgroundColor: '#0B0D12DD', borderColor: genre.color }]}>
              <Text style={[styles.cardGenreText, { color: genre.color }]}>{genre.name}</Text>
            </View>
          </View>
          <View style={{ alignItems: 'flex-start', width: '100%' }}>
            <Text style={[styles.detailTitle, { color: t.text }]}>{story.title}</Text>
            <Text style={[styles.detailAuthor, { color: t.textSub }]}>
              نویسنده: {detail?.author || 'شهرزاد'}  •  {detail?.status || 'در حال انتشار'}
            </Text>
            <View style={styles.detailRatingRow}>
              <RatingStars value={story.rating} size={18} />
              <Text style={[styles.detailRatingText, { color: t.gold }]}>{story.rating} از ۵</Text>
            </View>
          </View>
        </View>

        <View style={[styles.panelBox, { backgroundColor: t.surface, borderColor: t.border, alignItems: 'flex-start' }]}>
          <Text style={[styles.detailSectionTitle, { color: t.accent }]}>خلاصه داستان</Text>
          <Text style={[styles.detailDescription, { color: t.textSub }]}>
            {detail?.description || 'وارد این ماجرا شو و با انتخاب‌های خودت سرنوشت شخصیت‌ها را رقم بزن.'}
          </Text>
        </View>

        <View style={styles.detailButtons}>
          <GameButton title="شروع ماجرا" icon={<Ionicons name="play" size={18} color="#FFF" />}
            onPress={() => openReader(chapters[0])} variant="primary" />
        </View>

        <View style={styles.detailSection}>
          <Text style={[styles.detailSectionTitle, { color: t.text }]}>فصل‌های داستان ({chapters.length})</Text>
          {chapters.map((ch, i) => (
            <ChapterItem key={ch.id} chapter={ch} index={i}
              unlocked={isChapterUnlocked(ch)} onRead={() => openReader(ch)} />
          ))}
        </View>

        <View style={[styles.panelBox, { backgroundColor: t.surface, borderColor: t.border, marginTop: 20, alignItems: 'flex-start' }]}>
          <Text style={[styles.detailSectionTitle, { color: t.text }]}>امتیاز بازیکن</Text>
          <RatingStars value={myRating} size={28} editable onChange={rate} />
        </View>

        <View style={styles.detailSection}>
          <Text style={[styles.detailSectionTitle, { color: t.text }]}>دیدگاه بازیکنان ({comments.length.toLocaleString('fa-IR')})</Text>
          <View style={[styles.commentInputWrap, { backgroundColor: t.inputBg, borderColor: t.border }]}>
            <TextInput style={[styles.commentInput, { color: t.text }]} placeholder="نظر خود را بنویسید..."
              placeholderTextColor={t.textFaint} value={commentText} onChangeText={setCommentText} multiline />
            <TouchableOpacity style={[styles.commentSendBtn, { backgroundColor: t.primary, borderColor: t.primaryDark }]}
              onPress={sendComment} activeOpacity={0.8}>
              <Ionicons name="send" size={16} color="#FFF" style={{ transform: [{ scaleX: -1 }] }} />
            </TouchableOpacity>
          </View>
          {comments.map((c) => (
            <View key={c.id} style={[styles.commentItem, { backgroundColor: t.surface, borderColor: t.border }]}>
              <UserAvatar size={36} uri={c.avatarUri} />
              <View style={{ flex: 1, marginRight: 10, alignItems: 'flex-start' }}>
                <Text style={[styles.commentUsername, { color: t.accent }]}>{c.username}</Text>
                <Text style={[styles.commentText, { color: t.text }]}>{c.text}</Text>
                <Text style={[styles.commentTime, { color: t.textFaint }]}>{new Date(c.at).toLocaleDateString('fa-IR')}</Text>
              </View>
            </View>
          ))}
          {comments.length === 0 && (
            <Text style={[styles.noComments, { color: t.textSub }]}>هنوز دیدگاهی ثبت نشده است.</Text>
          )}
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------- StoryReaderScreen ----------
export function StoryReaderScreen({ route, navigation }) {
  const { chapterTitle, scene } = route.params;
  return (
    <View style={styles.readerContainer}>
      <StatusBar style="light" />
      <StoryDialogue scene={scene} title={chapterTitle} onFinish={() => navigation.goBack()} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  detailHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 2 },
  backBtn: { width: 38, height: 38, borderRadius: 8, borderWidth: 1.5, justifyContent: 'center', alignItems: 'center' },
  detailHeaderTitle: { fontSize: 16, fontFamily: 'Vazirmatn-Bold', flexShrink: 1 },
  detailCoverWrap: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  detailCoverFrame: { borderRadius: 12, borderWidth: 2, overflow: 'hidden', width: '100%' },
  detailCover: { width: '100%', height: 220 },
  cardGenreTag: { position: 'absolute', top: 8, right: 8, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
  cardGenreText: { fontSize: 10, fontFamily: 'Vazirmatn-Bold' },
  detailTitle: { fontSize: 23, fontFamily: 'Vazirmatn-Bold', marginTop: 14, textAlign: 'right' },
  detailAuthor: { fontSize: 12, fontFamily: 'Vazirmatn', marginTop: 4, textAlign: 'right' },
  detailRatingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  detailRatingText: { fontSize: 13, fontFamily: 'Vazirmatn-Bold' },
  panelBox: { marginHorizontal: 16, marginTop: 16, padding: 16, borderRadius: 10, borderWidth: 1.5 },
  detailSection: { paddingHorizontal: 16, marginTop: 22, alignItems: 'flex-start' },
  detailSectionTitle: { fontSize: 16, fontFamily: 'Vazirmatn-Bold', marginBottom: 10, textAlign: 'right' },
  detailDescription: { fontSize: 13, fontFamily: 'Vazirmatn', lineHeight: 24, textAlign: 'right' },
  detailButtons: { paddingHorizontal: 16, marginTop: 18 },
  commentInputWrap: { flexDirection: 'row', alignItems: 'flex-end', borderRadius: 8, borderWidth: 1.5, padding: 8, gap: 8, marginBottom: 14, width: '100%' },
  commentInput: { flex: 1, fontSize: 13, fontFamily: 'Vazirmatn', textAlign: 'right', minHeight: 38, maxHeight: 100 },
  commentSendBtn: { width: 38, height: 38, borderRadius: 8, borderBottomWidth: 3, justifyContent: 'center', alignItems: 'center' },
  commentItem: { flexDirection: 'row', alignItems: 'flex-start', borderRadius: 8, padding: 12, marginBottom: 10, borderWidth: 1.5, width: '100%' },
  commentUsername: { fontSize: 12, fontFamily: 'Vazirmatn-Bold', textAlign: 'right' },
  commentText: { fontSize: 13, fontFamily: 'Vazirmatn', lineHeight: 22, marginTop: 4, textAlign: 'right' },
  commentTime: { fontSize: 10, fontFamily: 'Vazirmatn', marginTop: 6, textAlign: 'right' },
  noComments: { fontSize: 12, fontFamily: 'Vazirmatn', textAlign: 'right', marginTop: 8 },
  readerContainer: { flex: 1, backgroundColor: '#0B0D12' },
});