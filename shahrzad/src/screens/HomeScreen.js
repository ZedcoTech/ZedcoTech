import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  I18nManager,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { requestRewardedAd, showRewardedAd, CompletionState } from '@react-native-tapsell-mediation/tapsell';

import { useTheme, GENRES } from './constants';
import { API_BASE_URL } from './StoryApi';
import { useUser } from '../context/UserContext';
import { useAudio } from '../context/AudioContext';
import {
  UserAvatar,
  DiamondIcon,
  StoryRow,
  GENRE_ICONS,
} from './components';

const STORIES_ENDPOINT = `${API_BASE_URL}/api/public/stories`;
const TAPSELL_ZONE_ID = '6b1ec509da8c833898316e73';

function normalizeImageUrl(url) {
  if (!url || typeof url !== 'string') return null;
  if (url.startsWith('https://') || url.startsWith('http://')) {
    return url;
  }
  return `${API_BASE_URL}/${url.replace(/^\/+/, '')}`;
}

function normalizeStory(story) {
  const cover = normalizeImageUrl(story.cover || story.coverUrl);
  return {
    ...story,
    id: String(story.id),
    title: story.title || 'داستان بدون عنوان',
    subtitle: story.subtitle || '',
    description: story.description || '',
    genreId: story.genreId || 'fantasy',
    rating: Number(story.rating ?? 5),
    ratingCount: Number(story.ratingCount ?? 0),
    cover,
    coverUrl: cover,
    isFeatured: Boolean(story.isFeatured),
  };
}

export default function HomeScreen() {
  const { user } = useUser();
  const { ready, play, pause } = useAudio();
  const t = useTheme();
  const navigation = useNavigation();

  const [stories, setStories] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoadingAd, setIsLoadingAd] = useState(false);

  // نیازی به initialize دستی نیست، SDK خودکار فعال می‌شود

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      setReloadKey(k => k + 1);
    });
    return unsubscribe;
  }, [navigation]);

  useEffect(() => {
    let isMounted = true;
    const loadStories = async () => {
      try {
        setConnectionStatus('loading');
        setLoadError('');
        if (!API_BASE_URL) {
          throw new Error('آدرس سرور را در فایل .env تنظیم کنید.');
        }
        const response = await fetch(STORIES_ENDPOINT, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) {
          throw new Error(`خطای سرور: ${response.status}`);
        }
        const data = await response.json();
        if (!Array.isArray(data)) {
          throw new Error('ساختار پاسخ سرور معتبر نیست.');
        }
        const onlineStories = data
          .filter(item => item && item.id != null)
          .map(normalizeStory);
        if (!isMounted) return;
        setStories(onlineStories);
        setConnectionStatus('online');
      } catch (error) {
        console.warn('Loading stories failed:', error);
        if (!isMounted) return;
        setConnectionStatus('offline');
        setLoadError(error?.message || 'ارتباط با سرور برقرار نشد.');
        setStories([]);
      }
    };
    loadStories();
    return () => { isMounted = false; };
  }, [reloadKey]);

  const byGenre = genreId => stories.filter(story => story.genreId === genreId);
  const suggested = stories.slice(0, 6);
  const featuredStory = stories.find(story => story.isFeatured) || stories[0] || null;

  const openStory = story => {
    if (story?.id) {
      navigation.navigate('StoryDetail', { storyId: story.id });
    }
  };

  const openList = (title, list) => {
    navigation.navigate('StoryList', { title, stories: list });
  };

  const finishedCount = (user?.finishedStoryIds || []).length;
  const playerRank = finishedCount >= 5 ? 'قصه‌گوی ارشد' : finishedCount >= 2 ? 'ماجراجو' : 'تازه‌وارد';

  useEffect(() => {
    if (!ready) return;
    user?.settings?.music !== false ? play() : pause();
    return () => { pause(); };
  }, [ready, user?.settings?.music, play, pause]);

  const handleWatchAdForDiamonds = async () => {
    if (isLoadingAd) return;
    setIsLoadingAd(true);

    try {
      const adId = await requestRewardedAd(TAPSELL_ZONE_ID);

      showRewardedAd(adId, {
        onAdImpression: () => {},
        onAdClicked: () => {},
        onRewarded: () => {
          if (user && typeof user.updateUser === 'function') {
            user.updateUser({ diamonds: (user.diamonds || 0) + 5 });
          } else {
            Alert.alert('جایزه دریافت شد!', '۵ الماس به حساب شما اضافه شد.');
          }
        },
        onAdClosed: (completionState) => {
          setIsLoadingAd(false);
          // می‌توانید وضعیت را بررسی کنید: CompletionState.COMPLETED یا SKIPPED
        },
        onAdFailed: (error) => {
          console.error('Ad show failed:', error);
          setIsLoadingAd(false);
          Alert.alert('خطا', 'نمایش تبلیغ ناموفق بود.');
        },
      });
    } catch (error) {
      console.error('Ad request failed:', error);
      setIsLoadingAd(false);
      Alert.alert('خطا', 'بارگذاری تبلیغ ناموفق بود.');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.bg }]} edges={['top']}>
      <StatusBar style="light" />
      <View style={[styles.hudHeader, { backgroundColor: t.surface, borderBottomColor: t.border }]}>
        <View style={styles.userInfo}>
          <View style={[styles.avatarFrame, { borderColor: t.accent }]}>
            <UserAvatar size={42} uri={user?.avatarUri} />
          </View>
          <View style={styles.userText}>
            <Text style={[styles.userName, { color: t.text }]}>
              {user?.displayName || user?.username || 'بازیکن'}
            </Text>
            <View style={[styles.rankBadge, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}>
              <Text style={[styles.rankText, { color: t.gold }]}>{playerRank}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.currencyHud, { backgroundColor: t.bg, borderColor: t.borderHighlight }]}>
          <DiamondIcon size={18} color={t.chipText} />
          <Text style={[styles.diamondText, { color: t.text }]}>
            {(user?.diamonds || 0).toLocaleString('fa-IR')}
          </Text>
          <TouchableOpacity
            style={[
              styles.hudAddBtn,
              { backgroundColor: t.primary, borderColor: t.primaryDark },
              isLoadingAd && { opacity: 0.6 },
            ]}
            activeOpacity={0.7}
            onPress={handleWatchAdForDiamonds}
            disabled={isLoadingAd}
          >
            {isLoadingAd ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Ionicons name="add" size={15} color="#FFF" />
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.mainScroll} contentContainerStyle={styles.mainScrollContent} showsVerticalScrollIndicator={false}>
        {connectionStatus === 'offline' && (
          <View style={[styles.connectionNotice, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Ionicons name="cloud-offline-outline" size={18} color={t.gold} />
            <View style={styles.connectionTextWrap}>
              <Text style={[styles.connectionTitle, { color: t.text }]}>ارتباط با سرور برقرار نشد</Text>
              <Text style={[styles.connectionDescription, { color: t.textSub }]}>{loadError}</Text>
            </View>
            <TouchableOpacity
              onPress={() => setReloadKey(v => v + 1)}
              style={[styles.retryButton, { backgroundColor: t.primary }]}
              activeOpacity={0.8}
            >
              <Text style={styles.retryText}>تلاش مجدد</Text>
            </TouchableOpacity>
          </View>
        )}

        {connectionStatus === 'loading' && (
          <View style={styles.loadingNotice}>
            <ActivityIndicator size="small" color={t.accent} />
            <Text style={[styles.loadingText, { color: t.textSub }]}>دریافت داستان‌ها از سرور...</Text>
          </View>
        )}

        {featuredStory && (
          <TouchableOpacity
            activeOpacity={0.9}
            style={[styles.bannerContainer, { borderColor: t.accent }]}
            onPress={() => openStory(featuredStory)}
          >
            {featuredStory.cover ? (
              <Image source={{ uri: featuredStory.cover }} style={styles.bannerImage} resizeMode="cover" />
            ) : (
              <View style={[styles.bannerImage, { backgroundColor: t.surfaceAlt }]} />
            )}

            <LinearGradient
              colors={['transparent', 'rgba(11,13,18,0.55)', 'rgba(11,13,18,0.92)', '#0B0D12']}
              locations={[0, 0.4, 0.72, 1]}
              style={styles.bannerGradient}
            />

            <LinearGradient
              colors={['transparent', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.85)']}
              locations={[0, 0.7, 1]}
              style={styles.bannerBottomGradient}
            />

            <View style={[styles.bannerRibbon, { backgroundColor: t.accent, borderColor: t.accentDark }]}>
              <Text style={styles.bannerRibbonText}>داستان ویژه</Text>
            </View>

            <View style={styles.bannerContent}>
              <View style={styles.bannerFooterRow}>
                <View style={styles.bannerInfo}>
                  <Text style={styles.bannerTitle} numberOfLines={1}>{featuredStory.title}</Text>
                  <Text style={styles.bannerSubtitle} numberOfLines={1}>{featuredStory.subtitle}</Text>
                  <View style={styles.bannerMeta}>
                    <Ionicons name="star" size={13} color={t.gold} />
                    <Text style={[styles.bannerMetaText, { color: t.gold }]}>
                      {Number(featuredStory.rating || 0).toLocaleString('fa-IR')}
                    </Text>
                  </View>
                </View>

                <View style={[styles.playPill, { backgroundColor: t.primary, borderColor: t.primaryDark }]}>
                  <Ionicons name="play" size={13} color="#FFF" />
                  <Text style={styles.playPillText}>ورود به داستان</Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        )}

        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleWrap}>
            <View style={[styles.sectionIndicator, { backgroundColor: t.primary }]} />
            <Text style={[styles.sectionTitle, { color: t.text }]}>دنیاهای داستانی</Text>
          </View>
          <TouchableOpacity onPress={() => openList('همه داستان‌ها', stories)} activeOpacity={0.7}>
            <Text style={[styles.sectionMore, { color: t.accent }]}>مشاهده همه</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          inverted={I18nManager.isRTL}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.genreList}
          style={styles.horizontalScroll}
        >
          {GENRES.map(g => {
            const Icon = GENRE_ICONS[g.id];
            if (!Icon) return null;
            return (
              <TouchableOpacity
                key={g.id}
                style={[styles.genreTile, { backgroundColor: t.surface, borderColor: t.borderHighlight }]}
                activeOpacity={0.75}
                onPress={() => openList(`داستان‌های ${g.name}`, byGenre(g.id))}
              >
                <View style={[styles.genreIconBox, { backgroundColor: t.bg, borderColor: g.color }]}>
                  <Icon size={24} color={g.color} />
                </View>
                <Text style={[styles.genreName, { color: t.text }]}>{g.name}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <StoryRow
          title="برگزیده شهرزاد"
          stories={suggested}
          onStoryPress={openStory}
          onSeeAll={() => openList('برگزیده شهرزاد', suggested)}
        />

        {GENRES.map(g => (
          <StoryRow
            key={g.id}
            title={g.name}
            stories={byGenre(g.id)}
            onStoryPress={openStory}
            onSeeAll={() => openList(`داستان‌های ${g.name}`, byGenre(g.id))}
          />
        ))}

        {connectionStatus === 'online' && stories.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="book-outline" size={34} color={t.textSub} />
            <Text style={[styles.emptyStateText, { color: t.textSub }]}>هنوز داستانی برای نمایش منتشر نشده است.</Text>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    direction: 'rtl',
  },

  mainScroll: {
    flex: 1,
  },

  mainScrollContent: {
    direction: 'rtl',
  },

  hudHeader: {
    flexDirection: 'row',
    direction: 'rtl',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 2,
    zIndex: 10,
  },

  userInfo: {
    flexDirection: 'row',
    direction: 'rtl',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },

  avatarFrame: {
    width: 46,
    height: 46,
    borderRadius: 12,
    borderWidth: 2,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },

  userText: {
    alignItems: 'flex-end',
  },

  userName: {
    fontSize: 15,
    fontFamily: 'Vazirmatn-Bold',
    textAlign: 'left',
    writingDirection: 'rtl',
    alignSelf: 'flex-start',
    flexShrink: 1,
  },

  rankBadge: {
    marginTop: 3,
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },

  rankText: {
    fontSize: 10,
    fontFamily: 'Vazirmatn-Bold',
    textAlign: 'right',
    writingDirection: 'rtl',
  },

  currencyHud: {
    flexDirection: 'row',
    direction: 'rtl',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 8,
    borderWidth: 1.5,
  },

  diamondText: {
    fontFamily: 'Vazirmatn-Bold',
    fontSize: 14,
    minWidth: 28,
    textAlign: 'center',
  },

  hudAddBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 2,
  },

  connectionNotice: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 10,
    borderRadius: 9,
    borderWidth: 1,
    flexDirection: 'row',
    direction: 'rtl',
    alignItems: 'center',
    gap: 9,
  },

  connectionTextWrap: {
    flex: 1,
    alignItems: 'flex-end',
  },

  connectionTitle: {
    fontFamily: 'Vazirmatn-Bold',
    fontSize: 12,
    textAlign: 'right',
    writingDirection: 'rtl',
  },

  connectionDescription: {
    fontFamily: 'Vazirmatn',
    fontSize: 10,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginTop: 2,
  },

  retryButton: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
  },

  retryText: {
    color: '#FFF',
    fontFamily: 'Vazirmatn-Bold',
    fontSize: 10,
    textAlign: 'center',
    writingDirection: 'rtl',
  },

  loadingNotice: {
    flexDirection: 'row',
    direction: 'rtl',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingTop: 12,
  },

  loadingText: {
    fontFamily: 'Vazirmatn',
    fontSize: 11,
    textAlign: 'right',
    writingDirection: 'rtl',
  },

  bannerContainer: {
    marginHorizontal: 16,
    marginTop: 16,
    height: 215,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 22,
    borderWidth: 2,
  },

  bannerImage: {
    width: '100%',
    height: '100%',
  },

  bannerGradient: {
    ...StyleSheet.absoluteFillObject,
  },

  bannerBottomGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '50%',
  },

  bannerRibbon: {
    position: 'absolute',
    top: 12,
    right: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderBottomWidth: 2,
  },

  bannerRibbonText: {
    color: '#FFF',
    fontSize: 11,
    fontFamily: 'Vazirmatn-Bold',
    writingDirection: 'rtl',
    textAlign: 'right',
    alignSelf: 'flex-start',
  },

  bannerContent: {
    position: 'absolute',
    bottom: 14,
    right: 14,
    left: 14,
    alignSelf: 'flex-start',
  },

  bannerFooterRow: {
    flexDirection: 'row',
    direction: 'rtl',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 10,
  },

  bannerInfo: {
    flex: 1,
    alignItems: 'flex-start',
  },

  bannerTitle: {
    color: '#F5EFE6',
    fontSize: 20,
    fontFamily: 'Vazirmatn-Bold',
    writingDirection: 'rtl',
    textAlign: 'right',
  },

  bannerSubtitle: {
    color: '#B0A699',
    fontSize: 12,
    fontFamily: 'Vazirmatn',
    marginTop: 2,
    writingDirection: 'rtl',
    textAlign: 'right',
  },

  bannerMeta: {
    flexDirection: 'row',
    direction: 'rtl',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },

  bannerMetaText: {
    fontSize: 13,
    fontFamily: 'Vazirmatn-Bold',
  },

  playPill: {
    flexDirection: 'row',
    direction: 'rtl',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 8,
    borderBottomWidth: 3,
  },

  playPillText: {
    color: '#FFF',
    fontSize: 12,
    fontFamily: 'Vazirmatn-Bold',
    writingDirection: 'rtl',
    textAlign: 'right',
  },

  sectionHeader: {
    flexDirection: 'row',
    direction: 'rtl',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
    marginTop: 6,
  },

  sectionTitleWrap: {
    flexDirection: 'row',
    direction: 'rtl',
    alignItems: 'center',
    gap: 8,
  },

  sectionIndicator: {
    width: 4,
    height: 18,
    borderRadius: 2,
  },

  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Vazirmatn-Bold',
    textAlign: 'right',
    writingDirection: 'rtl',
  },

  sectionMore: {
    fontSize: 12,
    fontFamily: 'Vazirmatn-Bold',
    textAlign: 'right',
    writingDirection: 'rtl',
  },

  horizontalScroll: {
    direction: 'rtl',
  },

  genreList: {
    paddingHorizontal: 14,
    gap: 10,
    paddingBottom: 6,
    flexDirection: 'row',
    direction: 'rtl',
  },

  genreTile: {
    width: 82,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1.5,
    borderBottomWidth: 3,
  },

  genreIconBox: {
    width: 44,
    height: 44,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1.5,
  },

  genreName: {
    fontSize: 11,
    fontFamily: 'Vazirmatn-Bold',
    textAlign: 'center',
    writingDirection: 'rtl',
  },

  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 35,
    gap: 10,
  },

  emptyStateText: {
    fontFamily: 'Vazirmatn',
    fontSize: 12,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
});