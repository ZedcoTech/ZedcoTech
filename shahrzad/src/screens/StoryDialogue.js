import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Animated,
  Easing,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image as ExpoImage } from 'expo-image';
import { Asset } from 'expo-asset';
import { LinearGradient } from 'expo-linear-gradient';

const DESIGN_W = 1080;
const DESIGN_H = 1920;

const CHATBOX = require('../../assets/chatbox.png');
const CHATBOX_CENTER = require('../../assets/chatbox_center.png');

function useScale() {
  const { width, height } = Dimensions.get('window');
  return Math.min(width / DESIGN_W, height / DESIGN_H);
}

const MAX_CHARS = 190;
function splitText(text, limit = MAX_CHARS) {
  if (!text) return [''];
  if (text.length <= limit) return [text];
  const parts = [];
  let rest = text;
  while (rest.length > 0) {
    if (rest.length <= limit) {
      parts.push(rest);
      break;
    }
    const chunk = rest.slice(0, limit);
    let cut = Math.max(
      chunk.lastIndexOf('.'),
      chunk.lastIndexOf('!'),
      chunk.lastIndexOf('؟'),
      chunk.lastIndexOf('?')
    );
    if (cut === -1) {
      cut = chunk.lastIndexOf(' ');
      if (cut < limit * 0.4) cut = limit - 1;
    }
    cut += 1;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  return parts;
}

const MOOD_PALETTES = {
  mystery:   ['#1B2A2E', '#0B1214'],
  romance:   ['#4A1F24', '#1C0B0E'],
  dark:      ['#141A1C', '#05080A'],
  warm:      ['#3E2410', '#170C05'],
  adventure: ['#14324A', '#071420'],
  default:   ['#173A38', '#081514'],
};

function AnimatedHint({ text }) {
  const opacity = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.35,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return (
    <Animated.Text style={[styles.hintText, { opacity }]}>
      {text}
    </Animated.Text>
  );
}

export default function StoryDialogue({ packageData, title, onFinish, onChoice }) {
  const scale = useScale();

  const nodes = useMemo(() => packageData?.nodes || [], [packageData]);
  const files = useMemo(() => packageData?.files || {}, [packageData]);
  const initialId = useMemo(
    () => packageData?.startNodeId || nodes.find(n => n.type === 'start')?.id,
    [packageData, nodes]
  );

  const [step, setStep] = useState({ id: initialId, part: 0 });
  const [shown, setShown] = useState('');
  const [busy, setBusy] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);

  const timer = useRef(null);
  const busyRef = useRef(false);
  const groupAnim = useRef(new Animated.Value(0)).current;
  const textFade = useRef(new Animated.Value(0)).current;

  const node = useMemo(() => nodes.find(n => n.id === step.id), [nodes, step.id]);

  const limit = node?.positionMode === 'center' ? 280 : MAX_CHARS;
  const parts = useMemo(() => splitText(node?.text || '', limit), [node?.text, limit]);
  const full = parts[step.part] || '';
  const last = step.part >= parts.length - 1;

  const source = useCallback(
    (category, path) =>
      path && files[`${category}/${path}`]
        ? { uri: files[`${category}/${path}`] }
        : null,
    [files]
  );

  const bg = source('scene_bgs', node?.sceneBgPath);
  const character = source('characters', node?.characterPath);
  const frame = source('char_bgs', node?.charBgPath);

  useEffect(() => {
    let mounted = true;
    const preload = async () => {
      try {
        const uris = [];
        if (bg) uris.push(bg.uri);
        if (character) uris.push(character.uri);
        if (frame) uris.push(frame.uri);
        if (uris.length) await Asset.loadAsync(uris);
      } catch (e) {
        console.log('Preload error:', e);
      }
      if (mounted) setAssetsReady(true);
    };
    preload();
    return () => { mounted = false; };
  }, []);

  const runEnterAnimation = useCallback(() => {
    groupAnim.setValue(0);
    textFade.setValue(0);
    Animated.parallel([
      Animated.spring(groupAnim, {
        toValue: 1,
        friction: 8,
        tension: 50,
        useNativeDriver: true,
      }),
      Animated.timing(textFade, {
        toValue: 1,
        duration: 260,
        delay: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, [groupAnim, textFade]);

  useEffect(() => {
    setShown('');
    if (!full) return;
    runEnterAnimation();
    let i = 0;
    clearInterval(timer.current);
    timer.current = setInterval(() => {
      i++;
      setShown(full.slice(0, i));
      if (i >= full.length) clearInterval(timer.current);
    }, 22);
    return () => clearInterval(timer.current);
  }, [step.id, step.part, full]);

  if (!node) {
    return (
      <SafeAreaView style={styles.errorSafe}>
        <View style={styles.error}>
          <Text style={styles.errorText}>
            گره داستان پیدا نشد؛ لطفاً اتصال صحنه‌ها را در پنل بررسی کنید.
          </Text>
          <TouchableOpacity onPress={onFinish}>
            <Text style={styles.errorText}>بازگشت</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isCenter = node.positionMode === 'center';
  const isRight = node.positionMode === 'right';
  const choices = Array.isArray(node.choices) ? node.choices : [];

  const choicesStyle = isCenter
    ? styles.choicesCenter
    : isRight
      ? styles.choicesRight
      : styles.choicesLeft;

  const advance = () => {
    if (busyRef.current) return;
    if (shown !== full) {
      clearInterval(timer.current);
      setShown(full);
      return;
    }
    if (!last) {
      setStep(s => ({ ...s, part: s.part + 1 }));
      return;
    }
    if (choices.length) return;
    if (node.type === 'end' || !node.nextNodeId) {
      onFinish?.();
      return;
    }
    setStep({ id: node.nextNodeId, part: 0 });
  };

  const choose = async c => {
    if (busyRef.current || shown !== full || !last) return;
    if (!c.targetNodeId || !nodes.some(n => n.id === c.targetNodeId)) return;
    busyRef.current = true;
    setBusy(true);
    try {
      if (onChoice && !(await onChoice(c))) return;
      setStep({ id: c.targetNodeId, part: 0 });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const bgColors = node?.bgColors || MOOD_PALETTES[node?.mood] || MOOD_PALETTES.default;

  const fromX = isRight ? 420 : -420;

  const groupStyle = {
    opacity: groupAnim,
    transform: [
      {
        translateX: groupAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [fromX, 0],
        }),
      },
    ],
  };

  const renderBackground = () => {
    if (bg) {
      return (
        <ExpoImage
          source={bg}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={300}
          cachePolicy="memory-disk"
        />
      );
    }
    return <LinearGradient colors={bgColors} style={StyleSheet.absoluteFill} />;
  };

  if (!assetsReady) {
    return (
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center' },
        ]}
      >
        <ActivityIndicator color="#2A9D8F" size="large" />
      </View>
    );
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {renderBackground()}
      <View style={styles.bgDim} pointerEvents="none" />

      <SafeAreaView style={styles.topSafeOuter} edges={['top']}>
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onFinish}
            activeOpacity={0.7}
          >
            <Text style={styles.backArrow}>‹</Text>
          </TouchableOpacity>
          {!!title && (
            <View style={styles.topBarTitleWrap}>
              <Text style={styles.topBarTitle} numberOfLines={1}>{title}</Text>
            </View>
          )}
        </View>
      </SafeAreaView>

      <TouchableOpacity activeOpacity={1} style={StyleSheet.absoluteFill} onPress={advance}>
        <View style={styles.centerWrap}>
          <View style={[styles.canvas, { transform: [{ scale }] }]}>
            {!isCenter && (
              <Animated.View style={[StyleSheet.absoluteFill, groupStyle]}>
                {frame && (
                  <ExpoImage
                    source={frame}
                    style={isRight ? styles.frameMale : styles.frameFemale}
                    contentFit="fill"
                    transition={0}
                    cachePolicy="memory-disk"
                  />
                )}
                {character && (
                  <ExpoImage
                    source={character}
                    style={isRight ? styles.male : styles.female}
                    contentFit="contain"
                    transition={0}
                    cachePolicy="memory-disk"
                  />
                )}
                <Image
                  source={CHATBOX}
                  style={isRight ? styles.chatboxMale : styles.chatboxFemale}
                  resizeMode="stretch"
                />
                <View style={isRight ? styles.nameMale : styles.nameFemale}>
                  <Text style={styles.nameText}>{node.speakerName || ''}</Text>
                </View>
                <Animated.View
                  style={[isRight ? styles.textMale : styles.textFemale, { opacity: textFade }]}
                >
                  <Text style={styles.dialogueText}>{shown}</Text>
                </Animated.View>
              </Animated.View>
            )}

            {isCenter && (
              <View style={styles.narrator}>
                <Image
                  source={CHATBOX_CENTER}
                  style={styles.chatboxCenter}
                  resizeMode="stretch"
                />
                <View style={styles.narratorTextWrap}>
                  <Text style={styles.narratorText}>
                    {shown}
                  </Text>
                </View>
              </View>
            )}

            {shown === full && last && choices.length > 0 && (
              <ScrollView
                style={choicesStyle}
                contentContainerStyle={{ gap: 12, alignItems: 'center' }}
                nestedScrollEnabled
                showsVerticalScrollIndicator={false}
              >
                {choices.map((c, i) => (
                  <TouchableOpacity
                    disabled={busy}
                    key={c.id || String(i)}
                    style={styles.choice}
                    activeOpacity={0.8}
                    onPress={() => choose(c)}
                  >
                    <Text style={styles.choiceText}>
                      {c.text}
                      {Number(c.diamondCost) > 0 ? `  💎 ${c.diamondCost}` : ''}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <View style={styles.hintWrap} pointerEvents="none">
              {busy ? (
                <Text style={styles.hintEnd}>در حال بررسی...</Text>
              ) : choices.length && last && shown === full ? (
                <AnimatedHint text="انتخاب کن" />
              ) : node.type === 'end' ? (
                <Text style={styles.hintEnd}>پایان فصل ✦</Text>
              ) : (
                <AnimatedHint text="برای ادامه کلیک کن" />
              )}
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  bgDim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  canvas: {
    width: DESIGN_W,
    height: DESIGN_H,
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  female: {
    position: 'absolute',
    width: 500,
    height: 613,
    right: 469,
    top: 615,
    transform: [{ scaleX: -1 }],
  },
  frameFemale: {
    position: 'absolute',
    width: 700,
    height: 622,
    right: 346,
    top: 819,
    transform: [{ scaleX: -1 }],
  },
  chatboxFemale: {
    position: 'absolute',
    width: 850,
    height: 266,
    right: 216,
    top: 1228,
    transform: [{ scaleX: -1 }],
  },
  nameFemale: {
    position: 'absolute',
    right: 797,
    top: 1228,
    width: 269,
    height: 73,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textFemale: {
    position: 'absolute',
    right: 216,
    top: 1301,
    width: 850,
    height: 193,
    paddingTop: 14,
    paddingHorizontal: 24,
    paddingBottom: 22,
  },
  male: {
    position: 'absolute',
    width: 500,
    height: 613,
    right: 111,
    top: 615,
  },
  frameMale: {
    position: 'absolute',
    width: 700,
    height: 622,
    right: 34,
    top: 819,
  },
  chatboxMale: {
    position: 'absolute',
    width: 850,
    height: 266,
    right: 14,
    top: 1228,
  },
  nameMale: {
    position: 'absolute',
    right: 14,
    top: 1228,
    width: 269,
    height: 73,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textMale: {
    position: 'absolute',
    right: 14,
    top: 1301,
    width: 850,
    height: 193,
    paddingTop: 14,
    paddingHorizontal: 24,
    paddingBottom: 22,
  },
  narrator: {
    position: 'absolute',
    top: 350,
    left: 115,
    width: 850,
    minHeight: 280,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chatboxCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  narratorTextWrap: {
  width: '100%',
  height: '100%',
  paddingTop: 30,
  paddingHorizontal: 44,
  paddingBottom: 25,
  justifyContent: 'center',
  alignItems: 'center',
},
narratorText: {
  fontFamily: 'Vazirmatn',
  fontSize: 30,
  lineHeight: 48,
  color: '#111111',
  textAlign: 'center',
  writingDirection: 'rtl',
  width: '100%',
},
  nameText: {
    fontFamily: 'Vazirmatn',
    fontSize: 34,
    fontWeight: '700',
    color: '#ffffff',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  dialogueText: {
    fontFamily: 'Vazirmatn',
    fontSize: 30,
    lineHeight: 48,
    color: '#111111',
    textAlign: 'right',
    writingDirection: 'rtl',
    width: '100%',
    textShadowColor: 'rgba(255,255,255,0.25)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  topSafeOuter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 50,
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  topBar: {
    paddingTop: 12,
    paddingBottom: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    marginRight: 10,
  },
  backArrow: {
    color: '#fff',
    fontSize: 26,
    lineHeight: 28,
    fontFamily: 'Vazirmatn',
    textAlign: 'center',
    marginTop: -2,
  },
  topBarTitleWrap: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  topBarTitle: {
    color: '#fff',
    fontFamily: 'Vazirmatn-Bold',
    fontSize: 18,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  choicesLeft: {
    position: 'absolute',
    top: 1470,
    right: 216,
    width: 850,
    maxHeight: 320,
  },
  choicesRight: {
    position: 'absolute',
    top: 1470,
    right: 14,
    width: 850,
    maxHeight: 320,
  },
  choicesCenter: {
    position: 'absolute',
    top: 1040,
    left: 115,
    width: 850,
    maxHeight: 420,
  },
  choice: {
    backgroundColor: '#3E34A8',
    borderRadius: 14,
    borderWidth: 3,
    borderColor: '#241C6E',
    borderBottomWidth: 6,
    borderBottomColor: '#1A1450',
    paddingVertical: 22,
    paddingHorizontal: 20,
    width: '70%',
    alignSelf: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 4,
  },
  choiceText: {
    color: '#fff',
    fontFamily: 'Vazirmatn-Bold',
    fontSize: 27,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  hintWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 8,
    alignItems: 'center',
  },
  hintText: {
    fontFamily: 'Vazirmatn',
    fontSize: 22,
    color: 'rgba(255,255,255,0.55)',
    textAlign: 'center',
  },
  hintEnd: {
    fontFamily: 'Vazirmatn',
    fontSize: 22,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
  },
  errorSafe: {
    flex: 1,
    backgroundColor: '#101614',
  },
  error: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  errorText: {
    color: '#fff',
    fontFamily: 'Vazirmatn',
    textAlign: 'center',
    padding: 15,
  },
});