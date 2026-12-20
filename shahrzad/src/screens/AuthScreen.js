import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, KeyboardAvoidingView, Platform, Alert, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { useTheme } from './constants';
import { useUser } from '../context/UserContext';
import { GameButton, DiamondIcon } from './components';

const hashPassword = (salt, password) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${password}`);
const newSalt = () => Array.from(Crypto.getRandomBytes(16)).map(b => b.toString(16).padStart(2, '0')).join('');

export default function AuthScreen({ onAuthSuccess }) {
  const { setUser } = useUser();
  const t = useTheme();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const handleUsernameChange = (text) => setUsername(text.replace(/[^a-zA-Z0-9]/g, ''));

  const submit = async () => {
    const u = username.trim();
    const p = password.trim();
    if (u.length < 3) return Alert.alert('خطا', 'نام بازیکن باید حداقل ۳ کاراکتر باشد.');
    if (!/^[a-zA-Z0-9]+$/.test(u)) return Alert.alert('خطا', 'فقط حروف انگلیسی و عدد مجاز است.');
    if (p.length < 4) return Alert.alert('خطا', 'رمز عبور باید حداقل ۴ کاراکتر باشد.');

    setBusy(true);
    try {
      const key = `@shahrzad_account_${u.toLowerCase()}`;
      const existing = await AsyncStorage.getItem(key);
      if (existing) {
        const account = JSON.parse(existing);
        const valid = account.passwordHash && account.passwordSalt
          ? account.passwordHash === await hashPassword(account.passwordSalt, p)
          : account.password === p;
        if (!valid) { setBusy(false); return Alert.alert('خطا', 'رمز عبور اشتباه است.'); }
        if (!account.passwordHash) {
          account.passwordSalt = newSalt(); account.passwordHash = await hashPassword(account.passwordSalt, p);
          delete account.password;
          await AsyncStorage.setItem(key, JSON.stringify(account));
        }
        await setUser(account);
      } else {
        const salt = newSalt();
        const account = {
          username: u, passwordSalt: salt, passwordHash: await hashPassword(salt, p), displayName: u, avatarUri: null,
          diamonds: 50, joinedAt: Date.now(),
          savedStoryIds: [], readingStoryIds: [], finishedStoryIds: [],
          settings: { notifications: true, darkMode: false, music: true },
        };
        await AsyncStorage.setItem(key, JSON.stringify(account));
        await setUser(account);
      }
      onAuthSuccess?.();
    } catch (e) { Alert.alert('خطا', 'مشکلی پیش آمد.'); }
    setBusy(false);
  };

  return (
    <SafeAreaView style={[styles.authContainer, { backgroundColor: t.bg }]} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 24, flexGrow: 1, justifyContent: 'center', paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled">
          <View style={[styles.authFrame, { backgroundColor: t.surface, borderColor: t.borderHighlight }]}>
            <View style={{ alignItems: 'center', marginBottom: 24 }}>
              <View style={[styles.emblemBox, { borderColor: t.accent, backgroundColor: t.bg }]}>
                <DiamondIcon size={32} color={t.gold} />
              </View>
              <Text style={[styles.authTitle, { color: t.text }]}>شهرزاد قصه‌دان</Text>
              <Text style={[styles.authSubtitle, { color: t.accent }]}>جهان قصه‌های تعاملی</Text>
            </View>
            <Text style={[styles.authHint, { color: t.textSub }]}>شناسه بازیکن و رمز عبور را وارد کن تا وارد بازی شوی.</Text>
            <View style={[styles.authField, { backgroundColor: t.inputBg, borderColor: t.border }]}>
              <Ionicons name="person" size={18} color={t.accent} />
              <TextInput style={[styles.authInput, { color: t.text }]} placeholder="شناسه بازیکن (انگلیسی)"
                placeholderTextColor={t.textFaint} value={username} onChangeText={handleUsernameChange}
                autoCapitalize="none" autoCorrect={false} />
            </View>
            <View style={[styles.authField, { backgroundColor: t.inputBg, borderColor: t.border }]}>
              <Ionicons name="key" size={18} color={t.accent} />
              <TextInput style={[styles.authInput, { color: t.text }]} placeholder="رمز عبور"
                placeholderTextColor={t.textFaint} value={password} onChangeText={setPassword} secureTextEntry />
            </View>
            <GameButton title={busy ? 'در حال ورود...' : 'شروع بازی'} variant="gold"
              disabled={busy} onPress={submit} style={{ marginTop: 10 }} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  authContainer: { flex: 1 },
  authFrame: { padding: 22, borderRadius: 14, borderWidth: 2, borderBottomWidth: 5 },
  emblemBox: { width: 64, height: 64, borderRadius: 14, borderWidth: 2, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  authTitle: { fontSize: 24, fontFamily: 'Vazirmatn-Bold' },
  authSubtitle: { fontSize: 13, fontFamily: 'Vazirmatn-Bold', marginTop: 4 },
  authHint: { fontSize: 12, fontFamily: 'Vazirmatn', textAlign: 'center', marginBottom: 18, lineHeight: 20 },
  authField: { flexDirection: 'row', alignItems: 'center', borderRadius: 8, paddingHorizontal: 14, paddingVertical: Platform.OS === 'ios' ? 12 : 4, marginBottom: 14, gap: 10, borderWidth: 1.5 },
  authInput: { flex: 1, fontSize: 14, fontFamily: 'Vazirmatn', textAlign: 'right', paddingVertical: 10 },
});