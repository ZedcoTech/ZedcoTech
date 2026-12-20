import React, { useEffect, useRef, useState, useCallback } from 'react';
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
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { Asset } from 'expo-asset';

const DESIGN_W = 1080;
const DESIGN_H = 1920;

function useScale() {
  const { width, height } = Dimensions.get('window');
  return Math.min(width / DESIGN_W, height / DESIGN_H);
}

const MAX_CHARS = 190;
function splitText(text) {
  if (text.length <= MAX_CHARS) return [text];
  const parts = [];
  let rest = text;
  while (rest.length > 0) {
    if (rest.length <= MAX_CHARS) {
      parts.push(rest);
      break;
    }
    const chunk = rest.slice(0, MAX_CHARS);
    let cut = Math.max(
      chunk.lastIndexOf('.'),
      chunk.lastIndexOf('!'),
      chunk.lastIndexOf('؟'),
      chunk.lastIndexOf('?')
    );
    if (cut === -1) {
      cut = chunk.lastIndexOf(' ');
      if (cut < MAX_CHARS * 0.4) cut = MAX_CHARS - 1;
    }
    cut += 1;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  return parts;
}

const STORY = [
  { who: 'female', name: 'نگین', text: 'وای وای وای... سامان! یه نفر دیگه اومد!', emotion: 'surprise' },
  { who: 'male', name: 'سامان', text: 'چی؟ جدی؟ سلام! فکر کردم دیگه کسی نمیاد.', emotion: 'surprise' },
  { who: 'female', name: 'نگین', text: 'من نگینم. این سامان، یه کم خجالتیه، ببخشش.', emotion: 'happy' },
  { who: 'male', name: 'سامان', text: 'هی! من خجالتی نیستم... فقط حواسم پرت بود.', emotion: 'angry' },
  { who: 'female', name: 'نگین', text: 'خب بگذریم. قصه‌ها اینجا یه جورایی زنده‌ان. تو انتخاب می‌کنی، اونا تغییر می‌کنن.', emotion: 'neutral' },
  { who: 'male', name: 'سامان', text: 'و یه چیز دیگه: الماس‌هات رو جمع کن، وگرنه فصل‌های بعدی رو از دست می‌دی!', emotion: 'happy' },
  { who: 'female', name: 'نگین', text: 'خب دیگه، برو ببین چه خبره. ما هم همین‌جاییم.', emotion: 'happy' },
];

const CHATBOX = require('../../assets/chatbox.png');

const ASSETS = {
  female: {
    surprise: {
      character: require('../../assets/fem_suprise.png'),
      frame: require('../../assets/fsuprise.png'),
    },
    happy: {
      character: require('../../assets/fem_happy.png'),
      frame: require('../../assets/fhappy.png'),
    },
    neutral: {
      character: require('../../assets/fem_neutral.png'),
      frame: require('../../assets/fneutral.png'),
    },
    angry: null,
  },
  male: {
    happy: {
      character: require('../../assets/male_happy.png'),
      frame: require('../../assets/fhappy.png'),
    },
    angry: {
      character: require('../../assets/male_angry.png'),
      frame: require('../../assets/fangry.png'),
    },
    surprise: {
      character: require('../../assets/male_suprise.png'),
      frame: require('../../assets/fsuprise.png'),
    },
    neutral: {
      character: require('../../assets/male_neutral.png'),
      frame: require('../../assets/fneutral.png'),
    },
  },
};

const FALLBACK = {
  female: 'neutral',
  male: 'happy',
};

function resolveAssets(who, emotion) {
  const byWho = ASSETS[who] || {};
  if (emotion && byWho[emotion]) return byWho[emotion];
  const fb = FALLBACK[who] || 'neutral';
  if (byWho[fb]) return byWho[fb];
  const firstKey = Object.keys(byWho).find((k) => byWho[k]);
  return firstKey ? byWho[firstKey] : null;
}

const ALL_IMAGES = [
  ...Object.values(ASSETS.female).filter(Boolean).flatMap((v) => [v.character, v.frame]),
  ...Object.values(ASSETS.male).filter(Boolean).flatMap((v) => [v.character, v.frame]),
  CHATBOX,
];

const QUEUE = [];
STORY.forEach((line) => {
  const parts = splitText(line.text);
  parts.forEach((p, i) => {
    QUEUE.push({
      who: line.who,
      name: line.name,
      text: p,
      cont: i > 0,
      emotion: line.emotion || 'neutral',
    });
  });
});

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

export default function IntroDialogue({ onFinish }) {
  const scale = useScale();
  const [index, setIndex] = useState(0);
  const [typing, setTyping] = useState(false);
  const [displayText, setDisplayText] = useState({ female: '', male: '' });
  const [finished, setFinished] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);

  const typingTimer = useRef(null);
  const currentTextRef = useRef('');
  const prefixRef = useRef('');

  const groupAnim = useRef(new Animated.Value(0)).current;
  const textFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let mounted = true;
    const preload = async () => {
      try {
        await Asset.loadAsync(ALL_IMAGES);
      } catch (e) {
        console.log('Preload error:', e);
      }
      if (mounted) setAssetsReady(true);
    };
    preload();
    return () => {
      mounted = false;
    };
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

  const renderLine = useCallback(
    (idx, currentDisplay) => {
      if (idx >= QUEUE.length) {
        setFinished(true);
        return;
      }
      const line = QUEUE[idx];

      let base = currentDisplay;
      if (idx > 0) {
        const prev = QUEUE[idx - 1];
        const sameContinuation = line.cont && line.who === prev.who;
        if (!sameContinuation) {
          base = { female: '', male: '' };
          setDisplayText(base);
          if (line.who !== prev.who) {
            runEnterAnimation();
          }
        }
      } else {
        runEnterAnimation();
      }

      const prefix = line.cont ? (base[line.who] || '') + '\n' : '';
      prefixRef.current = prefix;
      currentTextRef.current = line.text;

      if (typingTimer.current) clearInterval(typingTimer.current);
      setDisplayText((prev) => ({ ...prev, [line.who]: prefix }));
      setTyping(true);

      let i = 0;
      typingTimer.current = setInterval(() => {
        i++;
        const shown = prefix + line.text.slice(0, i);
        setDisplayText((prev) => ({ ...prev, [line.who]: shown }));
        if (i >= line.text.length) {
          clearInterval(typingTimer.current);
          typingTimer.current = null;
          setTyping(false);
        }
      }, 22);
    },
    [runEnterAnimation]
  );

  useEffect(() => {
    if (!assetsReady) return;
    renderLine(index, displayText);
    return () => {
      if (typingTimer.current) clearInterval(typingTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, assetsReady]);

  const advance = () => {
    if (!assetsReady) return;

    if (finished) {
      onFinish?.();
      return;
    }

    if (typing && typingTimer.current) {
      clearInterval(typingTimer.current);
      typingTimer.current = null;
      setTyping(false);
      const line = QUEUE[index];
      setDisplayText((prev) => ({
        ...prev,
        [line.who]: prefixRef.current + currentTextRef.current,
      }));
      return;
    }

    if (index + 1 >= QUEUE.length) {
      setFinished(true);
      setTimeout(() => onFinish?.(), 50);
      return;
    }
    setIndex((i) => i + 1);
  };

  const current = index < QUEUE.length ? QUEUE[index] : null;
  const who = current?.who || 'female';
  const emotion = current?.emotion || 'neutral';
  const assets = resolveAssets(who, emotion);

  const fromX = who === 'female' ? 420 : -420;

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

  if (!assetsReady) {
    return (
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center' },
        ]}
      >
        <ActivityIndicator color="#9D4EDD" size="large" />
      </View>
    );
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={styles.overlay} pointerEvents="none" />

      <TouchableOpacity
        activeOpacity={1}
        style={StyleSheet.absoluteFill}
        onPress={advance}
      >
        <View style={styles.centerWrap}>
          <View style={[styles.canvas, { transform: [{ scale }] }]}>
            {who === 'female' && assets && (
              <Animated.View style={[StyleSheet.absoluteFill, groupStyle]}>
                <ExpoImage
                  source={assets.frame}
                  style={styles.frameFemale}
                  contentFit="fill"
                  transition={0}
                  cachePolicy="memory-disk"
                />
                <ExpoImage
                  source={assets.character}
                  style={styles.female}
                  contentFit="contain"
                  transition={0}
                  cachePolicy="memory-disk"
                />
                <Image
                  source={CHATBOX}
                  style={styles.chatboxFemale}
                  resizeMode="stretch"
                />
                <View style={styles.nameFemale}>
                  <Text style={styles.nameText}>نگین</Text>
                </View>
                <Animated.View
                  style={[styles.textFemale, { opacity: textFade }]}
                >
                  <Text style={styles.dialogueText}>
                    {displayText.female}
                  </Text>
                </Animated.View>
              </Animated.View>
            )}

            {who === 'male' && assets && (
              <Animated.View style={[StyleSheet.absoluteFill, groupStyle]}>
                <ExpoImage
                  source={assets.frame}
                  style={styles.frameMale}
                  contentFit="fill"
                  transition={0}
                  cachePolicy="memory-disk"
                />
                <ExpoImage
                  source={assets.character}
                  style={styles.male}
                  contentFit="contain"
                  transition={0}
                  cachePolicy="memory-disk"
                />
                <Image
                  source={CHATBOX}
                  style={styles.chatboxMale}
                  resizeMode="stretch"
                />
                <View style={styles.nameMale}>
                  <Text style={styles.nameText}>سامان</Text>
                </View>
                <Animated.View
                  style={[styles.textMale, { opacity: textFade }]}
                >
                  <Text style={styles.dialogueText}>
                    {displayText.male}
                  </Text>
                </Animated.View>
              </Animated.View>
            )}

            <View style={styles.hintWrap} pointerEvents="none">
              {finished ? (
                <Text style={styles.hintEnd}>پایان ✦</Text>
              ) : (
                <AnimatedHint text="برای ادامه کلیک کن" />
              )}
            </View>
          </View>
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.skipButton}
        onPress={() => onFinish?.()}
        activeOpacity={0.7}
      >
        <Text style={styles.skipText}>رد کردن ✕</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.82)',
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

  // ===== FEMALE (نگین) - سمت چپ =====
  female: {
    position: 'absolute',
    width: 500,
    height: 613,
    right: 111,
    top: 615,

  },
  frameFemale: {
    position: 'absolute',
    width: 700,
    height: 622,
    right: 34,
    top: 819,
  },
  chatboxFemale: {
    position: 'absolute',
    width: 850,
    height: 266,
    right: 14,
    top: 1228,

  },
  nameFemale: {
    position: 'absolute',
    right: 14,
    top: 1228,
    width: 269,
    height: 73,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textFemale: {
    position: 'absolute',
    right: 14,
    top: 1301,
    width: 850,
    height: 193,
    paddingTop: 14,
    paddingHorizontal: 24,
    paddingBottom: 22,
  },

  // ===== MALE (سامان) - سمت راست =====
  male: {
    position: 'absolute',
    width: 500,
    height: 613,
    right: 469,
    top: 615,
    transform: [{ scaleX: -1 }],
  },
  frameMale: {
    position: 'absolute',
    width: 700,
    height: 622,
    right: 346,
    top: 819,
    transform: [{ scaleX: -1 }],
  },
  chatboxMale: {
    position: 'absolute',
    width: 850,
    height: 266,
    right: 216,
    top: 1228,
    transform: [{ scaleX: -1 }]
  },
  nameMale: {
    position: 'absolute',
    right: 797,
    top: 1228,
    width: 269,
    height: 73,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textMale: {
    position: 'absolute',
    right: 216,
    top: 1301,
    width: 850,
    height: 193,
    paddingTop: 14,
    paddingHorizontal: 24,
    paddingBottom: 22,
  },

  // ===== متن‌ها =====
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

  // ===== راهنما =====
  hintWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 40,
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

  // ===== دکمه Skip =====
  skipButton: {
    position: 'absolute',
    top: 50,
    left: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    zIndex: 100,
  },
  skipText: {
    fontFamily: 'Vazirmatn',
    fontSize: 14,
    color: '#FFF',
    textAlign: 'center',
  },
});