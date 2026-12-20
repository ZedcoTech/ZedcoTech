import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Vazirmatn_400Regular, Vazirmatn_700Bold } from '@expo-google-fonts/vazirmatn';
import { UserProvider } from './src/context/UserContext';
import { AudioProvider } from './src/context/AudioContext';
import Navigation from './src/navigation';

export default function App() {
  const [ready, error] = useFonts({ Vazirmatn: Vazirmatn_400Regular, 'Vazirmatn-Bold': Vazirmatn_700Bold });
  if (!ready && !error) return <View style={{flex:1,backgroundColor:'#0B0D12',justifyContent:'center'}}><ActivityIndicator color="#D99B26" /></View>;
  return <SafeAreaProvider><UserProvider><AudioProvider><Navigation /></AudioProvider></UserProvider></SafeAreaProvider>;
}
