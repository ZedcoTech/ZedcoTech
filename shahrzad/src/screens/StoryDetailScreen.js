import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useUser } from '../context/UserContext';
import { useAudio } from '../context/AudioContext';
import { readWallet, spendDiamonds } from '../context/DiamondWallet';
import { api, postJson, storyPath, resolveUrl } from './StoryApi';
import { downloadChapter } from './StoryCache';
import StoryDialogue from './StoryDialogue';

const confirm = (title, message) => new Promise(resolve => Alert.alert(title, message, [
  { text: 'انصراف', style: 'cancel', onPress: () => resolve(false) },
  { text: 'تأیید', onPress: () => resolve(true) },
], { cancelable: true, onDismiss: () => resolve(false) }));

function ChapterPlayer({ data, title, music, onFinish, onExit, onChoice }) {
  const source = data.audio?.key && data.files[data.audio.key] ? { uri: data.files[data.audio.key] } : null;
  const player = useAudioPlayer(source);
  const status = useAudioPlayerStatus(player);
  useEffect(() => {
    if (!source || !music || !status.isLoaded) return;
    const start = Math.max(0, Number(data.audio.startSec) || 0);
    const end = Number(data.audio.endSec) || 0;
    let active = true;
    player.loop = !(end > start);
    const sub = player.addListener('playbackStatusUpdate', s => {
      if (active && end > start && s.currentTime >= end) { player.seekTo(start); player.play(); }
    });
    Promise.resolve(player.seekTo(start)).then(() => { if (active) player.play(); }).catch(() => {});
    return () => { active = false; sub?.remove(); player.pause(); };
  }, [player, source?.uri, music, status.isLoaded]);
  return (
    <View style={{ flex: 1, backgroundColor: '#0B0D12' }}>
      <StoryDialogue packageData={data} title={title} onFinish={onFinish} onChoice={onChoice} />
    </View>
  );
}

export default function StoryDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const id = String(route.params?.storyId || '');
  const { user, setUser } = useUser();
  const menuAudio = useAudio();

  const [story, setStory] = useState(null);
  const [comments, setComments] = useState([]);
  const [myRating, setMyRating] = useState(0);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [current, setCurrent] = useState(null);
  const [sending, setSending] = useState(false);

  const saved = (user?.savedStoryIds || []).includes(id);
  const userId = String(user?.username || '').toLowerCase();

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [detail, list, rating] = await Promise.all([
        api(storyPath(id)),
        api(`${storyPath(id)}/comments`),
        api(`${storyPath(id)}/rating?userId=${encodeURIComponent(userId)}`),
      ]);
      setStory({ ...detail, cover: resolveUrl(detail.cover) });
      setComments(list);
      setMyRating(rating.myRating || 0);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [id, userId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!current) return;
    menuAudio?.pause();
    return () => { if (user?.settings?.music !== false) menuAudio?.play(); };
  }, [!!current]);

  const rate = async value => {
    if (!userId) return Alert.alert('ورود لازم است', 'برای ثبت امتیاز وارد حساب خود شوید.');
    try {
      const result = await api(`${storyPath(id)}/rating`, postJson({ userId, rating: value }));
      setMyRating(result.myRating);
      setStory(s => ({ ...s, rating: result.rating, ratingCount: result.ratingCount }));
    } catch (e) { Alert.alert('خطا', e.message); }
  };

  const comment = async () => {
    if (!userId) return Alert.alert('ورود لازم است', 'برای ثبت نظر وارد حساب خود شوید.');
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const list = await api(`${storyPath(id)}/comments`, postJson({
        userId,
        displayName: user?.displayName || userId,
        text: text.trim(),
      }));
      setComments(list);
      setText('');
    } catch (e) { Alert.alert('خطا', e.message); }
    finally { setSending(false); }
  };

  const spend = async (cost, entitlement) => {
    const wallet = await readWallet(user);
    if (entitlement && wallet.unlocked.includes(entitlement)) return true;
    if (wallet.balance < cost) {
      Alert.alert('الماس کافی نیست', `موجودی شما ${wallet.balance} الماس است.`);
      return false;
    }
    if (cost && !(await confirm('باز کردن محتوا', `آیا می‌خواهید ${cost} الماس خرج کنید؟`))) return false;
    const updated = await spendDiamonds(user, cost, entitlement);
    await setUser({ ...user, diamonds: updated.balance });
    return true;
  };

  const start = async chapter => {
    if (downloading) return;
    if (!userId) return Alert.alert('ورود لازم است', 'ابتدا وارد حساب شوید.');
    setDownloading(true); setProgress(0);
    try {
      const pkg = await downloadChapter(id, chapter.id, story.version, setProgress);
      if (!(await spend(Number(chapter.unlockCost || 0), `chapter:${id}:${chapter.id}`))) return;
      await setUser({
        ...user,
        readingStoryIds: [...new Set([...(user?.readingStoryIds || []), id])],
      });
      setCurrent({ pkg, chapter });
    } catch (e) {
      Alert.alert('آماده‌سازی ناموفق بود', e.message || 'دوباره تلاش کنید.');
    } finally {
      setDownloading(false);
    }
  };

  const choose = async c => {
    try { return await spend(Number(c.diamondCost || 0), null); }
    catch (e) { Alert.alert('خطا', e.message); return false; }
  };

  const toggleSaved = async () => {
    const list = user?.savedStoryIds || [];
    await setUser({
      ...user,
      savedStoryIds: saved ? list.filter(x => x !== id) : [...list, id],
    });
  };

  const finishChapter = async () => {
    const isLast = story?.chapters?.[story.chapters.length - 1]?.id === current?.chapter?.id;
    if (isLast) {
      await setUser({
        ...user,
        finishedStoryIds: [...new Set([...(user?.finishedStoryIds || []), id])],
        readingStoryIds: (user?.readingStoryIds || []).filter(x => x !== id),
      });
    }
    setCurrent(null);
  };

  if (current) {
    return (
      <ChapterPlayer
        data={current.pkg}
        title={current.chapter.title}
        music={user?.settings?.music !== false}
        onFinish={finishChapter}
        onExit={() => setCurrent(null)}
        onChoice={choose}
      />
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1FA293" />
        <Text style={styles.muted}>در حال آماده‌سازی داستان...</Text>
      </View>
    );
  }

  if (error || !story) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>{error || 'داستان یافت نشد.'}</Text>
        <TouchableOpacity style={styles.button} onPress={load}>
          <Text style={styles.buttonText}>تلاش دوباره</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.button} onPress={() => navigation.goBack()}>
          <Text style={styles.buttonText}>بازگشت</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={[styles.headerBtn, { borderColor: '#2B3346' }]}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={22} color="#F0EDE6" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{story.title}</Text>
        <TouchableOpacity
          onPress={toggleSaved}
          style={[styles.headerBtn, { borderColor: saved ? '#F5C451' : '#2B3346' }]}
          activeOpacity={0.7}
        >
          <Ionicons
            name={saved ? 'bookmark' : 'bookmark-outline'}
            size={20}
            color={saved ? '#F5C451' : '#949EB2'}
          />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.coverWrap}>
          <View style={styles.coverFrame}>
            {!!story.cover && <Image source={{ uri: story.cover }} style={styles.cover} />}
            <LinearGradient
              colors={['transparent', 'rgba(11,13,18,0.85)']}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.genreTag}>
              <Text style={styles.genreText}>{story.genreId || 'داستان'}</Text>
            </View>
          </View>

          <View style={styles.titleWrap}>
            <Text style={styles.title}>{story.title}</Text>
            {!!story.subtitle && (
              <Text style={styles.subtitle}>{story.subtitle}</Text>
            )}
            <Text style={styles.author}>
              نویسنده: {story.author || 'شهرزاد'}
            </Text>
            <View style={styles.ratingRow}>
              <Text style={styles.ratingGold}>★ {Number(story.rating ?? 5).toLocaleString('fa-IR')}</Text>
              <Text style={styles.ratingCount}>({story.ratingCount || 0} رأی)</Text>
            </View>
          </View>
        </View>

        <View style={styles.panelBox}>
          <Text style={styles.sectionTitle}>خلاصه داستان</Text>
          <Text style={styles.description}>
            {story.description || 'وارد این ماجرا شو و با انتخاب‌های خودت سرنوشت شخصیت‌ها را رقم بزن.'}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeading}>
            فصل‌های داستان ({(story.chapters || []).length.toLocaleString('fa-IR')})
          </Text>
          {(story.chapters || []).map((chapter, i) => (
            <View key={chapter.id} style={styles.chapterCard}>
              <View style={styles.chapterHeader}>
                <View style={styles.chapterIndex}>
                  <Text style={styles.chapterIndexText}>{(i + 1).toLocaleString('fa-IR')}</Text>
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end', marginRight: 10 }}>
                  <Text style={styles.cardTitle}>{chapter.title || `فصل ${i + 1}`}</Text>
                  {!!chapter.description && (
                    <Text style={styles.chapterDesc} numberOfLines={2}>{chapter.description}</Text>
                  )}
                </View>
              </View>
              <View style={styles.chapterFooter}>
                <Text style={styles.gold}>
                  {chapter.unlockCost ? `💎 ${chapter.unlockCost.toLocaleString('fa-IR')} الماس` : 'رایگان'}
                </Text>
                <TouchableOpacity
                  style={[styles.chapterBtn, downloading && { opacity: 0.5 }]}
                  disabled={downloading}
                  onPress={() => start(chapter)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="download-outline" size={16} color="#fff" />
                  <Text style={styles.chapterBtnText}>شروع فصل</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
          {!(story.chapters || []).length && (
            <Text style={styles.muted}>هنوز فصلی منتشر نشده است.</Text>
          )}
        </View>

        {downloading && (
          <View style={styles.downloadBox}>
            <ActivityIndicator color="#F5C451" />
            <Text style={styles.muted}>
              در حال دانلود عکس‌ها و موسیقی... {Math.round(progress * 100)}٪
            </Text>
          </View>
        )}

        <View style={styles.panelBox}>
          <Text style={styles.sectionTitle}>امتیاز شما</Text>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map(n => (
              <TouchableOpacity key={n} onPress={() => rate(n)} activeOpacity={0.7}>
                <Text style={[styles.star, { color: n <= myRating ? '#F5C451' : '#53606e' }]}>★</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeading}>
            دیدگاه بازیکنان ({(comments || []).length.toLocaleString('fa-IR')})
          </Text>

          <View style={styles.commentInputWrap}>
            <TextInput
              style={styles.commentInput}
              multiline
              maxLength={1000}
              placeholder="نظر خود را بنویسید..."
              placeholderTextColor="#8794a5"
              value={text}
              onChangeText={setText}
            />
            <TouchableOpacity
              style={[styles.commentSendBtn, sending && { opacity: 0.5 }]}
              onPress={comment}
              disabled={sending}
              activeOpacity={0.8}
            >
              <Ionicons
                name="send"
                size={16}
                color="#FFF"
                style={{ transform: [{ scaleX: -1 }] }}
              />
            </TouchableOpacity>
          </View>

          {comments.map(c => (
            <View key={c.id} style={styles.commentItem}>
              <View style={styles.commentAvatar}>
                <Ionicons name="person" size={18} color="#949EB2" />
              </View>
              <View style={styles.commentBody}>
                <Text style={styles.commentUsername}>{c.displayName || 'بازیکن'}</Text>
                <Text style={styles.commentText}>{c.text}</Text>
              </View>
            </View>
          ))}
          {!comments.length && (
            <Text style={styles.muted}>هنوز دیدگاهی ثبت نشده است.</Text>
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0D12' },
  center: { flex: 1, backgroundColor: '#0B0D12', justifyContent: 'center', alignItems: 'center', gap: 16 },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40, gap: 4 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: '#1C2230',
    backgroundColor: '#141822',
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0B0D12',
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: 'Vazirmatn-Bold',
    color: '#F0EDE6',
    flexShrink: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },

  coverWrap: { paddingTop: 16, paddingBottom: 4 },
  coverFrame: {
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#F5C451',
    overflow: 'hidden',
    width: '100%',
  },
  cover: { width: '100%', height: 240, backgroundColor: '#1C2230' },
  genreTag: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#F5C451',
    backgroundColor: '#0B0D12DD',
  },
  genreText: { fontSize: 10, fontFamily: 'Vazirmatn-Bold', color: '#F5C451' },

  titleWrap: { alignItems: 'flex-end', width: '100%', marginTop: 14 },
  title: { fontSize: 23, fontFamily: 'Vazirmatn-Bold', color: '#F0EDE6', textAlign: 'right' },
  subtitle: {
    fontSize: 13,
    fontFamily: 'Vazirmatn',
    color: '#949EB2',
    textAlign: 'right',
    marginTop: 4,
  },
  author: {
    fontSize: 12,
    fontFamily: 'Vazirmatn',
    color: '#949EB2',
    textAlign: 'right',
    marginTop: 4,
  },
  ratingRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginTop: 10 },
  ratingGold: { fontSize: 15, fontFamily: 'Vazirmatn-Bold', color: '#F5C451' },
  ratingCount: { fontSize: 12, fontFamily: 'Vazirmatn', color: '#949EB2' },

  panelBox: {
    marginTop: 16,
    padding: 16,
    borderRadius: 10,
    borderWidth: 1.5,
    backgroundColor: '#141822',
    borderColor: '#2B3346',
    alignItems: 'flex-end',
  },
  section: { marginTop: 22, alignItems: 'flex-end' },
  sectionTitle: {
    fontSize: 15,
    fontFamily: 'Vazirmatn-Bold',
    color: '#F5C451',
    marginBottom: 10,
    textAlign: 'right',
  },
  sectionHeading: {
    fontSize: 16,
    fontFamily: 'Vazirmatn-Bold',
    color: '#F0EDE6',
    marginBottom: 10,
    textAlign: 'right',
  },
  description: {
    fontSize: 13,
    fontFamily: 'Vazirmatn',
    color: '#F0EDE6',
    lineHeight: 24,
    textAlign: 'right',
  },

  chapterCard: {
    backgroundColor: '#141822',
    borderColor: '#2B3346',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 10,
    marginBottom: 10,
    width: '100%',
  },
  chapterHeader: { flexDirection: 'row-reverse', alignItems: 'center' },
  chapterIndex: {
    width: 38,
    height: 38,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    backgroundColor: '#0B0D12',
    borderColor: '#2B3346',
  },
  chapterIndexText: { fontSize: 15, fontFamily: 'Vazirmatn-Bold', color: '#F5C451' },
  cardTitle: { fontFamily: 'Vazirmatn-Bold', color: '#F0EDE6', fontSize: 15, textAlign: 'right' },
  chapterDesc: { fontSize: 11, fontFamily: 'Vazirmatn', color: '#949EB2', marginTop: 3, textAlign: 'right' },
  chapterFooter: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  gold: { color: '#F5C451', fontFamily: 'Vazirmatn-Bold', fontSize: 12, textAlign: 'right' },
  chapterBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#1FA293',
    borderBottomWidth: 3,
    borderBottomColor: '#0F6B60',
  },
  chapterBtnText: { color: '#FFF', fontSize: 12, fontFamily: 'Vazirmatn-Bold' },

  downloadBox: {
    flexDirection: 'row-reverse',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    marginTop: 12,
    borderRadius: 10,
    backgroundColor: '#141822',
    borderColor: '#2B3346',
    borderWidth: 1,
  },

  starsRow: { flexDirection: 'row-reverse', gap: 8, justifyContent: 'flex-start' },
  star: { fontSize: 32 },

  commentInputWrap: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-end',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#2B3346',
    backgroundColor: '#141822',
    padding: 8,
    gap: 8,
    marginBottom: 14,
    width: '100%',
  },
  commentInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Vazirmatn',
    color: '#fff',
    textAlign: 'right',
    textAlignVertical: 'top',
    minHeight: 40,
    maxHeight: 100,
  },
  commentSendBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    borderBottomWidth: 3,
    backgroundColor: '#1FA293',
    borderColor: '#0F6B60',
    justifyContent: 'center',
    alignItems: 'center',
  },

  commentItem: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1.5,
    backgroundColor: '#141822',
    borderColor: '#2B3346',
    width: '100%',
  },
  commentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#0B0D12',
    borderWidth: 1,
    borderColor: '#2B3346',
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentBody: { flex: 1, marginRight: 10, alignItems: 'flex-end' },
  commentUsername: { fontSize: 12, fontFamily: 'Vazirmatn-Bold', color: '#F5C451', textAlign: 'right' },
  commentText: { fontSize: 13, fontFamily: 'Vazirmatn', color: '#F0EDE6', lineHeight: 22, marginTop: 4, textAlign: 'right' },

  muted: { fontFamily: 'Vazirmatn', color: '#949EB2', textAlign: 'right' },

  button: {
    alignSelf: 'stretch',
    backgroundColor: '#1FA293',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontFamily: 'Vazirmatn-Bold' },
});