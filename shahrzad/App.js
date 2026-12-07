import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Vazirmatn_400Regular, Vazirmatn_700Bold } from '@expo-google-fonts/vazirmatn';
import { I18nManager } from 'react-native';

import { UserProvider } from './src/context/UserContext';
import { AudioProvider } from './src/context/AudioContext';
import Root from './src/navigation';

I18nManager.forceRTL(true);

export default function App() {
  const [fontsLoaded] = useFonts({
    Vazirmatn: Vazirmatn_400Regular,
    'Vazirmatn-Bold': Vazirmatn_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0B0D12', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color="#D99B26" size="large" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <UserProvider>
        <AudioProvider>
          <Root />
        </AudioProvider>
      </UserProvider>
    </SafeAreaProvider>
  );
}