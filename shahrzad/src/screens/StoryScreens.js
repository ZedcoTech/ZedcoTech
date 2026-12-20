import React from 'react';
import { View, Text, TouchableOpacity, FlatList, useWindowDimensions, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, GENRES_MAP } from './constants';
import { StoryCard } from './components';

export function StoryListScreen({ route, navigation }) {
  const t = useTheme(); const { width } = useWindowDimensions();
  const { title = 'داستان‌ها', stories = [] } = route.params || {};
  const columns = width >= 800 ? 4 : width >= 520 ? 3 : 2;
  const cardWidth = (Math.min(width, 1000) - 32 - (columns - 1) * 12) / columns;
  return <SafeAreaView style={{flex:1, backgroundColor:t.bg}} edges={['top','bottom']}>
    <View style={[styles.header,{backgroundColor:t.surface,borderColor:t.border}]}>
      <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back} accessibilityLabel="بازگشت"><Ionicons name="arrow-forward" size={24} color={t.text}/></TouchableOpacity>
      <Text style={[styles.title,{color:t.text}]}>{title}</Text><View style={{width:40}}/>
    </View>
    <FlatList key={columns} data={stories} numColumns={columns} keyExtractor={item => String(item.id)}
      contentContainerStyle={styles.list} columnWrapperStyle={{gap:12,marginBottom:12}}
      ListEmptyComponent={<Text style={{color:t.textSub,textAlign:'center',marginTop:50,fontFamily:'Vazirmatn'}}>داستانی پیدا نشد.</Text>}
      renderItem={({item}) => <StoryCard story={item} genre={GENRES_MAP[item.genreId]} customStyle={{width:cardWidth,height:230}} onPress={() => navigation.navigate('StoryDetail',{storyId:String(item.id)})}/>}/>
  </SafeAreaView>;
}
const styles=StyleSheet.create({header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:16,borderBottomWidth:1},back:{width:40,padding:4},title:{fontFamily:'Vazirmatn-Bold',fontSize:17,flex:1,textAlign:'center'},list:{padding:16,width:'100%',maxWidth:1000,alignSelf:'center',flexGrow:1}});
