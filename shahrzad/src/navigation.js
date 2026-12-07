import React, { useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { ThemeProvider, THEMES, useTheme } from './screens/constants';
import { useUser } from './context/UserContext';
import {
  AuthScreen,
  HomeScreen,
  StoryListScreen,
  StoryDetailScreen,
  StoryReaderScreen,
  LibraryScreen,
  ProfileScreen,
  SettingsScreen,
} from './screens';

import IntroDialogue from '../IntroDialogue';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function MainTabs() {
  const t = useTheme();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: t.tabBg,
          borderTopColor: t.tabBorder,
          borderTopWidth: 2,
          height: 68,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarActiveTintColor: t.gold,
        tabBarInactiveTintColor: t.textFaint,
        tabBarLabelStyle: { fontSize: 11, fontFamily: 'Vazirmatn-Bold' },
        tabBarIcon: ({ color, focused }) => {
          let iconName;
          if (route.name === 'Home') iconName = focused ? 'compass' : 'compass-outline';
          else if (route.name === 'Library') iconName = focused ? 'albums' : 'albums-outline';
          else if (route.name === 'Profile') iconName = focused ? 'shield' : 'shield-outline';
          else iconName = focused ? 'options' : 'options-outline';
          return <Ionicons name={iconName} size={22} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'ماجراها' }} />
      <Tab.Screen name="Library" component={LibraryScreen} options={{ title: 'آرشیو' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'بازیکن' }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: 'تنظیمات' }} />
    </Tab.Navigator>
  );
}

export default function Root() {
  const { user, loading } = useUser();
  const [showIntro, setShowIntro] = useState(false);
  const isAltTheme = !!user?.settings?.darkMode;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#D99B26" size="large" />
      </View>
    );
  }

  if (!user) {
    return (
      <ThemeProvider isAltTheme={false}>
        <AuthScreen onAuthSuccess={() => setShowIntro(true)} />
      </ThemeProvider>
    );
  }

  const activeTheme = isAltTheme ? THEMES.light : THEMES.dark;

  const navTheme = {
    ...DefaultTheme,
    dark: true,
    colors: {
      ...DefaultTheme.colors,
      background: activeTheme.bg,
      card: activeTheme.surface,
      text: activeTheme.text,
      border: activeTheme.border,
      primary: activeTheme.primary,
    },
  };

  return (
    <ThemeProvider isAltTheme={isAltTheme}>
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1 }} pointerEvents={showIntro ? 'none' : 'auto'}>
          <NavigationContainer theme={navTheme}>
            <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_left' }}>
              <Stack.Screen name="MainTabs" component={MainTabs} />
              <Stack.Screen name="StoryList" component={StoryListScreen} />
              <Stack.Screen name="StoryDetail" component={StoryDetailScreen} />
              <Stack.Screen
                name="StoryReader"
                component={StoryReaderScreen}
                options={{ presentation: 'fullScreenModal', animation: 'fade' }}
              />
            </Stack.Navigator>
          </NavigationContainer>
        </View>

        {showIntro && (
          <View style={StyleSheet.absoluteFill}>
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.88)' }]}
              pointerEvents="none"
            />
            <IntroDialogue onFinish={() => setShowIntro(false)} />
          </View>
        )}
      </View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: '#0B0D12', justifyContent: 'center', alignItems: 'center' },
});