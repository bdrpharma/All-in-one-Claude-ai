import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, Image, StyleSheet, ActivityIndicator, ScrollView, Pressable, Animated,
  NativeSyntheticEvent, NativeScrollEvent, LayoutChangeEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CustomButton from '@/src/components/CustomButton';
import { colors, MAX_WIDTH } from '@/src/constants/colors';
import { ONBOARDING_KEY } from '@/src/constants/onboarding';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Slide = {
  key: string;
  title: string;
  text: string;
  main: IconName;
  gradient: [string, string];
  badges: { icon: IconName; color: string; bg: string }[];
};

const SLIDES: Slide[] = [
  {
    key: 'welcome',
    title: 'Welcome to BDR Healthcare',
    text: 'Your trusted healthcare partner for a healthier family.',
    main: 'heart',
    gradient: [colors.primary, '#3A93EE'],
    badges: [
      { icon: 'leaf', color: colors.green, bg: colors.greenLight },
      { icon: 'shield-checkmark', color: colors.primary, bg: colors.primarySoft },
      { icon: 'people', color: colors.purple, bg: colors.purpleSoft },
    ],
  },
  {
    key: 'medicines',
    title: 'Find Medicines & Nearby Medical Stores',
    text: 'Search the medicine catalogue and locate verified medical stores near your PIN code.',
    main: 'medkit',
    gradient: [colors.green, '#4CC583'],
    badges: [
      { icon: 'search', color: colors.primary, bg: colors.primarySoft },
      { icon: 'location', color: colors.danger, bg: colors.dangerSoft },
      { icon: 'storefront', color: colors.orange, bg: colors.orangeSoft },
    ],
  },
  {
    key: 'programs',
    title: 'Explore Health Programs, Blogs & Forms',
    text: 'Join health camps and programs, read trusted health articles and fill forms in a few taps.',
    main: 'calendar',
    gradient: [colors.purple, '#9B82EA'],
    badges: [
      { icon: 'book', color: colors.pink, bg: colors.pinkSoft },
      { icon: 'document-text', color: colors.orange, bg: colors.orangeSoft },
      { icon: 'fitness', color: colors.green, bg: colors.greenLight },
    ],
  },
  {
    key: 'assistant',
    title: 'Your Personal Healthcare Assistant & Support',
    text: 'Get instant help in English, Hindi and Marathi, and reach our support team anytime.',
    main: 'chatbubbles',
    gradient: [colors.teal, '#3DBDBD'],
    badges: [
      { icon: 'headset', color: colors.primary, bg: colors.primarySoft },
      { icon: 'language', color: colors.purple, bg: colors.purpleSoft },
      { icon: 'notifications', color: colors.orange, bg: colors.orangeSoft },
    ],
  },
];

/** Icon illustration, scaled to the space the slide has (`size` = outer box). */
function Illustration({ slide, size }: { slide: Slide; size: number }) {
  const [a, b, c] = slide.badges;
  const k = size / 240;
  const badge = Math.round(48 * k);
  const b0 = { width: badge, height: badge, borderRadius: badge / 2 };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[s.halo, { width: size * 0.95, height: size * 0.95, borderRadius: size, backgroundColor: a.bg }]} />
      <LinearGradient
        colors={slide.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[s.mainCircle, { width: size * 0.62, height: size * 0.62, borderRadius: size }]}
      >
        <Ionicons name={slide.main} size={Math.round(74 * k)} color="#fff" />
      </LinearGradient>
      <View style={[s.badge, b0, { top: 14 * k, left: 10 * k, backgroundColor: a.bg }]}><Ionicons name={a.icon} size={Math.round(23 * k)} color={a.color} /></View>
      <View style={[s.badge, b0, { top: 36 * k, right: 4 * k, backgroundColor: b.bg }]}><Ionicons name={b.icon} size={Math.round(21 * k)} color={b.color} /></View>
      <View style={[s.badge, b0, { bottom: 10 * k, left: 40 * k, backgroundColor: c.bg }]}><Ionicons name={c.icon} size={Math.round(21 * k)} color={c.color} /></View>
    </View>
  );
}

type Mode = 'checking' | 'loading' | 'slides';

export default function Splash() {
  const r = useRouter();
  // 'checking' until we know whether the intro slides were already seen on this device.
  const [mode, setMode] = useState<Mode>('checking');
  const scrollRef = useRef<ScrollView>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [index, setIndex] = useState(0);
  const last = index === SLIDES.length - 1;

  useEffect(() => {
    let alive = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    AsyncStorage.getItem(ONBOARDING_KEY)
      .catch(() => null)
      .then((done) => {
        if (!alive) return;
        if (done) {
          // Returning visitor: the original splash (loader, then role selection).
          setMode('loading');
          t = setTimeout(() => alive && r.replace('/(auth)/role-selection'), 1400);
        } else {
          setMode('slides');
        }
      });
    return () => {
      alive = false;
      if (t) clearTimeout(t);
    };
  }, []);

  const finish = async () => {
    try {
      await AsyncStorage.setItem(ONBOARDING_KEY, '1');
    } catch {
      // storage unavailable: still continue to the app
    }
    r.replace('/(auth)/role-selection');
  };

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(SLIDES.length - 1, i));
    scrollRef.current?.scrollTo({ x: next * width, animated: true });
    setIndex(next);
  };

  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
    useNativeDriver: false,
    listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!width) return;
      const i = Math.round(e.nativeEvent.contentOffset.x / width);
      if (i !== index && i >= 0 && i < SLIDES.length) setIndex(i);
    },
  });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setHeight(h);
    if (w && Math.abs(w - width) > 1) {
      setWidth(w);
      // keep the current slide in view after a resize / rotation
      requestAnimationFrame(() => scrollRef.current?.scrollTo({ x: index * w, animated: false }));
    }
  };

  const slides = mode === 'slides';
  const artSize = Math.max(130, Math.min(230, height - 150));

  return (
    <LinearGradient colors={['#F7FBFF', '#E3F0FF']} style={s.root}>
      <View style={s.column}>
        {slides ? (
          <View style={s.top}>
            {!last ? (
              <Pressable onPress={finish} hitSlop={10} testID="onboarding-skip" accessibilityRole="button">
                <Text style={s.skip}>Skip</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View style={slides ? s.brandCompact : s.center}>
          <View style={[s.logoCard, slides && s.logoCardCompact]}>
            <Image
              source={require('../../assets/images/logo.png')}
              style={slides ? s.logoCompact : s.logo}
              resizeMode="contain"
            />
          </View>
          <Text style={s.tag}>Better Health. Brighter Tomorrow.</Text>
          {!slides ? <Text style={s.trusted}>Your Trusted{'\n'}Healthcare Partner</Text> : null}
        </View>

        {slides ? (
          <View style={{ flex: 1 }} onLayout={onLayout}>
            {width > 0 ? (
              <Animated.ScrollView
                ref={scrollRef as any}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onScroll={onScroll}
                scrollEventThrottle={16}
                decelerationRate="fast"
                testID="onboarding-pager"
              >
                {SLIDES.map((slide, i) => {
                  const range = [(i - 1) * width, i * width, (i + 1) * width];
                  // the slide fades and settles into place as it scrolls in
                  const opacity = scrollX.interpolate({ inputRange: range, outputRange: [0.2, 1, 0.2], extrapolate: 'clamp' });
                  const scale = scrollX.interpolate({ inputRange: range, outputRange: [0.82, 1, 0.82], extrapolate: 'clamp' });
                  const lift = scrollX.interpolate({ inputRange: range, outputRange: [24, 0, 24], extrapolate: 'clamp' });
                  return (
                    <View key={slide.key} style={[s.page, { width, minHeight: height }]} testID={`onboarding-slide-${i + 1}`}>
                      <Animated.View style={{ opacity, transform: [{ scale }] }}>
                        <Illustration slide={slide} size={artSize} />
                      </Animated.View>
                      <Animated.View style={{ opacity, transform: [{ translateY: lift }], alignItems: 'center' }}>
                        <Text style={s.title}>{slide.title}</Text>
                        <Text style={s.text}>{slide.text}</Text>
                      </Animated.View>
                    </View>
                  );
                })}
              </Animated.ScrollView>
            ) : null}
          </View>
        ) : null}

        {/* Footer: the loader on a normal launch; on first launch the 4 dots take its place. */}
        <View style={[s.footer, slides && s.footerSlides]}>
          {slides ? (
            <>
              <View style={s.dots} accessibilityLabel={`Slide ${index + 1} of ${SLIDES.length}`}>
                {SLIDES.map((sl, i) => {
                  const range = [(i - 1) * (width || 1), i * (width || 1), (i + 1) * (width || 1)];
                  const w = scrollX.interpolate({ inputRange: range, outputRange: [8, 26, 8], extrapolate: 'clamp' });
                  const bg = scrollX.interpolate({ inputRange: range, outputRange: ['#C3D3E6', colors.primary, '#C3D3E6'], extrapolate: 'clamp' });
                  return (
                    <Pressable key={sl.key} onPress={() => goTo(i)} hitSlop={6} testID={`onboarding-dot-${i + 1}`}>
                      <Animated.View style={[s.dot, { width: w, backgroundColor: bg }]} />
                    </Pressable>
                  );
                })}
              </View>
              {last ? (
                <View style={s.row}>
                  <CustomButton title="Back" variant="outline" onPress={() => goTo(index - 1)} style={{ flex: 1 }} testID="onboarding-back" />
                  <CustomButton title="Get Started" icon="arrow-forward" onPress={finish} style={{ flex: 1.4 }} testID="onboarding-start" />
                </View>
              ) : (
                <View style={s.row}>
                  {index > 0 ? (
                    <CustomButton title="Back" variant="outline" onPress={() => goTo(index - 1)} style={{ flex: 1 }} testID="onboarding-back" />
                  ) : null}
                  <CustomButton title="Next" onPress={() => goTo(index + 1)} style={{ flex: index > 0 ? 1.4 : 1 }} testID="onboarding-next" />
                </View>
              )}
            </>
          ) : (
            <>
              <ActivityIndicator color={colors.primary} testID="splash-loader" />
              <Text style={s.loading}>Loading...</Text>
            </>
          )}
        </View>
      </View>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  logoCard: { backgroundColor: '#fff', borderRadius: 28, paddingVertical: 22, paddingHorizontal: 26, shadowColor: '#0B6BD3', shadowOpacity: 0.12, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  logo: { width: 190, height: 84 },
  tag: { color: colors.muted, fontSize: 12, marginTop: 16, fontWeight: '600' },
  trusted: { fontSize: 20, color: colors.text, textAlign: 'center', marginTop: 56, fontWeight: '800', lineHeight: 28 },
  footer: { alignItems: 'center', paddingBottom: 48, gap: 8 },
  loading: { color: colors.muted, fontSize: 12 },

  // first-launch intro slides
  top: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 22 },
  skip: { fontSize: 15, fontWeight: '700', color: colors.muted },
  brandCompact: { alignItems: 'center', paddingHorizontal: 24 },
  logoCardCompact: { borderRadius: 22, paddingVertical: 12, paddingHorizontal: 18 },
  logoCompact: { width: 150, height: 62 },
  page: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  halo: { position: 'absolute', opacity: 0.7 },
  mainCircle: { alignItems: 'center', justifyContent: 'center', shadowColor: '#0B6BD3', shadowOpacity: 0.25, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  badge: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8, elevation: 3 },
  title: { fontSize: 22, fontWeight: '900', color: colors.text, textAlign: 'center', lineHeight: 29, marginTop: 14 },
  text: { fontSize: 14.5, color: colors.muted, textAlign: 'center', lineHeight: 21, marginTop: 8, maxWidth: 340 },
  footerSlides: { alignItems: 'stretch', paddingHorizontal: 22, paddingBottom: 28, paddingTop: 4, gap: 0 },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, height: 20, marginBottom: 18 },
  dot: { height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', gap: 12 },
});
