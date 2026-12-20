import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, TextInput, Switch, Alert, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { api, resolveUrl } from './StoryApi';
import { useTheme, GENRES_MAP } from './constants';
import { useUser } from '../context/UserContext';
import { useAudio } from '../context/AudioContext';
import { UserAvatar, DiamondIcon, GameButton } from './components';

// ---------- LibraryScreen ----------
export function LibraryScreen() {
  const { user, setUser } = useUser();
  const t = useTheme();
  const navigation = useNavigation();
  const savedIds = user?.savedStoryIds || [];
  const readingIds = user?.readingStoryIds || [];
  const finishedIds = user?.finishedStoryIds || [];
  const [stories, setStories] = useState([]);
  const [archiveError, setArchiveError] = useState('');
  useFocusEffect(useCallback(() => {
    let active=true;
    api('/api/public/stories').then(items => { if (active) { setStories(items.map(s => ({...s, id:String(s.id), cover:resolveUrl(s.cover)}))); setArchiveError(''); } })
      .catch(e => {if (active) setArchiveError(e.message);});
    return () => { active=false; };
  }, []));
  const saved = stories.filter(s => savedIds.includes(s.id));

  const removeSaved = async (id) => {
    await setUser({ ...user, savedStoryIds: savedIds.filter((x) => x !== id) });
  };

  const toggleFinished = async (id) => {
    const isFinished = finishedIds.includes(id);
    const newFinished = isFinished ? finishedIds.filter((x) => x !== id) : [...finishedIds, id];
    const newReading = isFinished ? [...new Set([...readingIds, id])] : readingIds.filter((x) => x !== id);
    await setUser({ ...user, finishedStoryIds: newFinished, readingStoryIds: newReading });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.bg }]} edges={['top']}>
      <StatusBar style="light" />
      <View style={[styles.simpleHeader, { backgroundColor: t.surface, borderBottomColor: t.border }]}>
        <Text style={[styles.simpleHeaderTitle, { color: t.text }]}>آرشیو من</Text>
        <Ionicons name="albums" size={22} color={t.accent} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: t.surface, borderColor: t.borderHighlight }]}>
            <Text style={[styles.statNumber, { color: t.gold }]}>{saved.length}</Text>
            <Text style={[styles.statLabel, { color: t.textSub }]}>نشان‌شده</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: t.surface, borderColor: t.borderHighlight }]}>
            <Text style={[styles.statNumber, { color: t.chipText }]}>{readingIds.length}</Text>
            <Text style={[styles.statLabel, { color: t.textSub }]}>در جریان</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: t.surface, borderColor: t.borderHighlight }]}>
            <Text style={[styles.statNumber, { color: t.accent }]}>{finishedIds.length}</Text>
            <Text style={[styles.statLabel, { color: t.textSub }]}>تکمیل‌شده</Text>
          </View>
        </View>
        <Text style={[styles.listSectionTitle, { color: t.text }]}>داستان‌های ذخیره‌شده</Text>
        {saved.map((s) => {
          const g = GENRES_MAP[s.genreId] || {color:t.accent, name:'داستان'};
          const isFinished = finishedIds.includes(s.id);
          return (
            <View key={s.id} style={[styles.listItem, { backgroundColor: t.surface, borderColor: t.border }]}>
              <TouchableOpacity
                onPress={() => navigation.navigate('StoryDetail', { storyId: s.id })}
                style={styles.listItemImageWrap}
              >
                {s.cover ? <Image source={{ uri: s.cover }} style={styles.listItemImage} /> : <View style={[styles.listItemImage,{backgroundColor:t.surfaceAlt}]} />}
              </TouchableOpacity>
              <View style={styles.listItemContent}>
                <Text style={[styles.listItemTitle, { color: t.text }]} numberOfLines={1}>{s.title}</Text>
                <Text style={[styles.listItemGenre, { color: g.color }]}>{g.name}</Text>
                <View style={styles.listItemActions}>
                  <TouchableOpacity onPress={() => toggleFinished(s.id)} style={[styles.miniBtn, { backgroundColor: t.bg, borderColor: t.border }]}>
                    <Ionicons name={isFinished ? 'checkmark-circle' : 'ellipse-outline'} size={15} color={isFinished ? t.chipText : t.textSub} />
                    <Text style={[styles.miniBtnText, { color: isFinished ? t.chipText : t.textSub }]}>{isFinished ? 'تکمیل شد' : 'اتمام'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => removeSaved(s.id)} style={[styles.miniBtn, { backgroundColor: t.bg, borderColor: t.border }]}>
                    <Ionicons name="trash-outline" size={15} color={t.danger} />
                    <Text style={[styles.miniBtnText, { color: t.danger }]}>حذف</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })}
        {!!archiveError && <Text style={{color:t.gold,textAlign:'center'}}>{archiveError}</Text>}
        {saved.length === 0 && !archiveError && (
          <View style={{ alignItems: 'center', marginTop: 60 }}>
            <Ionicons name="folder-open-outline" size={48} color={t.borderHighlight} />
            <Text style={{ color: t.textSub, marginTop: 12, fontFamily: 'Vazirmatn' }}>آرشیو شما خالی است.</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------- ProfileScreen ----------
export function ProfileScreen() {
  const { user, setUser, logout } = useUser();
  const t = useTheme();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [avatarUri, setAvatarUri] = useState(user?.avatarUri || null);
  const [picking, setPicking] = useState(false);

  const pickImage = async () => {
    try {
      setPicking(true);
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { setPicking(false); return Alert.alert('دسترسی رد شد', 'اجازه دسترسی به گالری داده نشد.'); }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true, aspect: [1, 1], quality: 0.5, base64: true,
      });
      if (!result.canceled && result.assets?.[0]?.base64) {
        setAvatarUri(`data:image/jpeg;base64,${result.assets[0].base64}`);
      }
    } catch (e) { Alert.alert('خطا', 'انتخاب تصویر ناموفق بود.'); }
    setPicking(false);
  };

  const save = async () => {
    if (!displayName.trim()) return Alert.alert('خطا', 'نام بازیکن نمی‌تواند خالی باشد.');
    await setUser({ ...user, displayName: displayName.trim(), avatarUri });
    Alert.alert('ذخیره شد', 'اطلاعات بازیکن به‌روزرسانی شد.');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.bg }]} edges={['top']}>
      <StatusBar style="light" />
      <View style={[styles.simpleHeader, { backgroundColor: t.surface, borderBottomColor: t.border }]}>
        <Text style={[styles.simpleHeaderTitle, { color: t.text }]}>کارت بازیکن</Text>
        <Ionicons name="shield" size={22} color={t.accent} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <View style={[styles.playerCard, { backgroundColor: t.surface, borderColor: t.accent }]}>
          <TouchableOpacity onPress={pickImage} activeOpacity={0.85} style={[styles.profileAvatarWrap, { borderColor: t.gold }]}>
            <UserAvatar size={96} uri={avatarUri} />
            <View style={[styles.profileAvatarEditBadge, { backgroundColor: t.accent }]}>
              <Ionicons name="camera" size={15} color="#FFF" />
            </View>
          </TouchableOpacity>
          <Text style={[styles.profileChangePhotoHint, { color: t.textSub }]}>{picking ? 'در حال بارگذاری...' : 'تغییر آواتار'}</Text>
          <Text style={[styles.profileName, { color: t.text }]}>{displayName || user?.username}</Text>
          <Text style={[styles.profileHandle, { color: t.textSub }]}>@{user?.username}</Text>
          <View style={[styles.profileDiamonds, { backgroundColor: t.bg, borderColor: t.borderHighlight }]}>
            <DiamondIcon size={16} color={t.chipText} />
            <Text style={[styles.profileDiamondsText, { color: t.gold }]}>{(user?.diamonds || 0).toLocaleString('fa-IR')} الماس</Text>
          </View>
        </View>
        <Text style={[styles.listSectionTitle, { color: t.text }]}>نام نمایشی در بازی</Text>
        <View style={[styles.authField, { backgroundColor: t.inputBg, borderColor: t.border }]}>
          <Ionicons name="pencil" size={18} color={t.accent} />
          <TextInput style={[styles.authInput, { color: t.text }]} value={displayName}
            onChangeText={setDisplayName} placeholder="نام نمایشی..." placeholderTextColor={t.textFaint} />
        </View>
        <GameButton title="ثبت تغییرات" variant="primary" onPress={save} style={{ marginTop: 8 }} />
        <GameButton title="خروج از حساب کاربری" icon={<Ionicons name="log-out-outline" size={18} color="#FFF" />}
          variant="danger" onPress={logout} style={{ marginTop: 16 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------- SettingsScreen ----------
export function SettingsScreen() {
  const { user, setUser } = useUser();
  const { play, pause } = useAudio();
  const t = useTheme();
  const s = user?.settings || { notifications: true, darkMode: false, music: true };

  const update = async (key, value) => {
    await setUser({ ...user, settings: { ...s, [key]: value } });
    if (key === 'music') value ? play() : pause();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.bg }]} edges={['top']}>
      <StatusBar style="light" />
      <View style={[styles.simpleHeader, { backgroundColor: t.surface, borderBottomColor: t.border }]}>
        <Text style={[styles.simpleHeaderTitle, { color: t.text }]}>تنظیمات بازی</Text>
        <Ionicons name="options" size={22} color={t.accent} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Text style={[styles.listSectionTitle, { color: t.accent }]}>صدا و تصویر</Text>
        <View style={[styles.settingRow, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Switch value={s.music} onValueChange={(v) => update('music', v)}
            trackColor={{ false: t.bg, true: t.primary }} thumbColor={s.music ? t.gold : t.textSub} />
          <View style={{ flex: 1, marginRight: 12, alignItems: 'flex-start' }}>
            <Text style={[styles.settingTitle, { color: t.text }]}>موسیقی متن</Text>
            <Text style={[styles.settingSubtitle, { color: t.textSub }]}>پخش موسیقی در منوی اصلی</Text>
          </View>
          <Ionicons name="musical-notes" size={20} color={t.primary} />
        </View>
        <View style={[styles.settingRow, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Switch value={s.darkMode} onValueChange={(v) => update('darkMode', v)}
            trackColor={{ false: t.bg, true: t.accent }} thumbColor={s.darkMode ? t.gold : t.textSub} />
          <View style={{ flex: 1, marginRight: 12, alignItems: 'flex-start' }}>
            <Text style={[styles.settingTitle, { color: t.text }]}>پوسته کهربایی</Text>
            <Text style={[styles.settingSubtitle, { color: t.textSub }]}>تغییر رنگ‌بندی رابط کاربری بازی</Text>
          </View>
          <Ionicons name="color-palette" size={20} color={t.accent} />
        </View>
        <Text style={[styles.listSectionTitle, { color: t.accent }]}>سیستم</Text>
        <View style={[styles.settingRow, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Switch value={false} disabled
            trackColor={{ false: t.bg, true: t.primary }} thumbColor={s.notifications ? t.gold : t.textSub} />
          <View style={{ flex: 1, marginRight: 12, alignItems: 'flex-start' }}>
            <Text style={[styles.settingTitle, { color: t.text }]}>اعلان فصل‌های جدید</Text>
            <Text style={[styles.settingSubtitle, { color: t.textSub }]}>این قابلیت هنوز فعال نشده است</Text>
          </View>
          <Ionicons name="notifications" size={20} color={t.primary} />
        </View>
        <View style={[styles.settingRow, { backgroundColor: t.surface, borderColor: t.border }]}>
          <View style={{ flex: 1, marginRight: 12, alignItems: 'flex-start' }}>
            <Text style={[styles.settingTitle, { color: t.text }]}>نسخه بازی</Text>
            <Text style={[styles.settingSubtitle, { color: t.textSub }]}>۱.۱.۰</Text>
          </View>
          <Ionicons name="game-controller" size={20} color={t.textSub} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  simpleHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 15, borderBottomWidth: 2 },
  simpleHeaderTitle: { fontSize: 18, fontFamily: 'Vazirmatn-Bold' },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statCard: { flex: 1, borderRadius: 10, padding: 12, alignItems: 'center', borderWidth: 1.5, borderBottomWidth: 3 },
  statNumber: { fontSize: 20, fontFamily: 'Vazirmatn-Bold' },
  statLabel: { fontSize: 11, fontFamily: 'Vazirmatn', marginTop: 2 },
  listSectionTitle: { fontSize: 15, fontFamily: 'Vazirmatn-Bold', marginTop: 10, marginBottom: 12, textAlign: 'right' },

  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1.5,
    borderBottomWidth: 3,
  },
  listItemImageWrap: {},
  listItemImage: {
    width: 58,
    height: 78,
    borderRadius: 6,
  },
  listItemContent: {
    flex: 1,
    alignItems: 'flex-start',
    marginHorizontal: 14,
  },
  listItemTitle: {
    fontSize: 14,
    fontFamily: 'Vazirmatn-Bold',
    textAlign: 'right',
  },
  listItemGenre: {
    fontSize: 11,
    fontFamily: 'Vazirmatn-Bold',
    marginTop: 4,
  },
  listItemActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  miniBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, borderWidth: 1 },
  miniBtnText: { fontSize: 11, fontFamily: 'Vazirmatn-Bold' },

  playerCard: { alignItems: 'center', padding: 20, borderRadius: 12, borderWidth: 2, borderBottomWidth: 4, marginBottom: 16 },
  profileAvatarWrap: { borderRadius: 14, overflow: 'hidden', borderWidth: 3, width: 100, height: 100, justifyContent: 'center', alignItems: 'center' },
  profileAvatarEditBadge: { position: 'absolute', bottom: 0, left: 0, width: 28, height: 28, borderTopRightRadius: 8, justifyContent: 'center', alignItems: 'center' },
  profileChangePhotoHint: { fontSize: 11, fontFamily: 'Vazirmatn', marginTop: 8 },
  profileName: { fontSize: 19, fontFamily: 'Vazirmatn-Bold', marginTop: 10 },
  profileHandle: { fontSize: 12, fontFamily: 'Vazirmatn', marginTop: 2 },
  profileDiamonds: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, borderWidth: 1.5 },
  profileDiamondsText: { fontFamily: 'Vazirmatn-Bold', fontSize: 13 },

  authField: { flexDirection: 'row', alignItems: 'center', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 4, marginBottom: 14, gap: 10, borderWidth: 1.5 },
  authInput: { flex: 1, fontSize: 14, fontFamily: 'Vazirmatn', textAlign: 'right', paddingVertical: 10 },

  settingRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, padding: 14, marginBottom: 12, borderWidth: 1.5 },
  settingTitle: { fontSize: 14, fontFamily: 'Vazirmatn-Bold', textAlign: 'right' },
  settingSubtitle: { fontSize: 11, fontFamily: 'Vazirmatn', marginTop: 2, textAlign: 'right' },
});