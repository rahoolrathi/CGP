import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type FlatListInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { ProgressRing } from '../../shared/ui/ProgressRing';
import { useReduceMotion } from '../../shared/useReduceMotion';
import { sessionActions } from '../auth/data/session';
import { BrandBackdrop } from '../auth/ui/BrandBackdrop';
import { HeroRing, LanguagePill } from '../auth/ui/parts';
import { PrimaryButton } from '../auth/ui/PrimaryButton';
import { BadgesArt, CompeteArt, KudosArt, StepsArt } from './slides';

interface Slide {
  key: 'steps' | 'badges' | 'kudos' | 'compete';
  Art: ComponentType<{ active: boolean }>;
  stops: readonly [string, string, string];
  lattice: string;
}

const SLIDES: Slide[] = [
  {
    key: 'steps',
    Art: StepsArt,
    stops: ['#B3294F', palette.maroon500, '#3E0818'],
    lattice: 'rgba(241,213,138,0.10)',
  },
  {
    key: 'badges',
    Art: BadgesArt,
    stops: [palette.maroon700, '#2A0611', '#14060B'],
    lattice: 'rgba(241,213,138,0.08)',
  },
  {
    key: 'kudos',
    Art: KudosArt,
    stops: ['#D45A80', '#A8234B', palette.maroon700],
    lattice: 'rgba(255,255,255,0.09)',
  },
  {
    key: 'compete',
    Art: CompeteArt,
    stops: ['#FFF3C4', '#E7C766', palette.gold500],
    lattice: 'rgba(62,8,24,0.08)',
  },
];

const SPLASH_MS = 2200;

/** First launch only: brand splash, then four swipe screens, then Sign in or Create account. */
export function OnboardingScreen() {
  const [phase, setPhase] = useState<'splash' | 'intro'>('splash');
  return phase === 'splash' ? <Splash onDone={() => setPhase('intro')} /> : <Intro />;
}

function Splash({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const [rise] = useState(() => new Animated.Value(0));
  const [dots] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const done = setTimeout(onDone, SPLASH_MS);
    if (!reduceMotion) {
      Animated.timing(rise, {
        toValue: 1,
        duration: 700,
        delay: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      Animated.loop(
        Animated.timing(dots, { toValue: 1, duration: 900, useNativeDriver: true }),
      ).start();
    } else {
      rise.setValue(1);
    }
    return () => clearTimeout(done);
  }, [onDone, rise, dots, reduceMotion]);

  return (
    <Pressable
      style={styles.splash}
      onPress={onDone}
      accessibilityRole="button"
      accessibilityLabel={t('onboarding.skip')}
    >
      <BrandBackdrop id="splash" />
      <HeroRing size={200} />
      <Animated.View
        style={{
          alignItems: 'center',
          gap: 6,
          opacity: rise,
          transform: [
            { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
          ],
        }}
      >
        <Text style={styles.splashTitle}>CGB Steps</Text>
        <Text style={styles.splashSub}>{t('onboarding.tagline')}</Text>
      </Animated.View>
      <View style={styles.dots}>
        {[0, 1, 2].map((i) => (
          <Animated.View
            key={i}
            style={[
              styles.splashDot,
              {
                opacity: reduceMotion
                  ? 0.6
                  : dots.interpolate({
                      inputRange: [0, (i + 0.5) / 3, 1],
                      outputRange: [0.3, 1, 0.3],
                    }),
              },
            ]}
          />
        ))}
      </View>
    </Pressable>
  );
}

function Intro() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [scrollX] = useState(() => new Animated.Value(0));
  const list = useRef<FlatListInstance>(null);
  const last = index === SLIDES.length - 1;
  const stageHeight = Math.min(height * 0.5, 440);

  const goTo = (next: number) => {
    list.current?.scrollToIndex({ index: next, animated: true });
    setIndex(next);
  };

  const finish = (to: '/sign-in' | '/sign-up') => {
    router.replace(to);
    sessionActions.finishOnboarding();
  };

  return (
    <View style={[styles.intro, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <LanguagePillOnLight />
        {!last ? (
          <Pressable
            onPress={() => goTo(SLIDES.length - 1)}
            accessibilityRole="button"
            hitSlop={10}
            style={styles.skip}
          >
            <Text style={[styles.skipText, { color: colors.textSecondary }]}>
              {t('onboarding.skip')}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.skip} />
        )}
      </View>

      <Animated.FlatList
        ref={list}
        data={SLIDES}
        keyExtractor={(slide) => slide.key}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
          useNativeDriver: true,
        })}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) => {
          const range = [(i - 1) * width, i * width, (i + 1) * width];
          const parallax = scrollX.interpolate({
            inputRange: range,
            outputRange: [width * 0.25, 0, -width * 0.25],
            extrapolate: 'clamp',
          });
          const fade = scrollX.interpolate({
            inputRange: range,
            outputRange: [0, 1, 0],
            extrapolate: 'clamp',
          });
          return (
            <View style={{ width, paddingHorizontal: spacing.lg }}>
              <View style={[styles.stage, { height: stageHeight }]}>
                <BrandBackdrop id={`slide-${item.key}`} stops={item.stops} lattice={item.lattice} />
                <Animated.View style={{ flex: 1, transform: [{ translateX: parallax }] }}>
                  <item.Art active={i === index} />
                </Animated.View>
              </View>
              <Animated.View style={[styles.copy, { opacity: fade }]}>
                <Text style={[styles.kicker, { color: colors.primary }]}>
                  {t(`onboarding.slides.${item.key}.kicker`)}
                </Text>
                <Text
                  style={[styles.title, { color: colors.textPrimary }]}
                  accessibilityRole="header"
                >
                  {t(`onboarding.slides.${item.key}.title`)}
                </Text>
                <Text style={[styles.body, { color: colors.textSecondary }]}>
                  {t(`onboarding.slides.${item.key}.body`)}
                </Text>
              </Animated.View>
            </View>
          );
        }}
      />

      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.lg }]}>
        {last ? (
          <View style={styles.finalRow}>
            <PressableScale
              onPress={() => finish('/sign-in')}
              accessibilityRole="button"
              style={[styles.secondary, { borderColor: colors.border }]}
            >
              <Text style={[styles.secondaryText, { color: colors.textPrimary }]}>
                {t('auth.signIn.cta')}
              </Text>
            </PressableScale>
            <View style={{ flex: 1.4 }}>
              <PrimaryButton
                label={t('onboarding.start')}
                icon="arrowRight"
                onPress={() => finish('/sign-up')}
              />
            </View>
          </View>
        ) : (
          <View style={styles.navRow}>
            <View style={styles.pager} accessibilityRole="tablist">
              {SLIDES.map((slide, i) => {
                const w = scrollX.interpolate({
                  inputRange: [(i - 1) * width, i * width, (i + 1) * width],
                  outputRange: [1, 3, 1],
                  extrapolate: 'clamp',
                });
                return (
                  <Pressable
                    key={slide.key}
                    onPress={() => goTo(i)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: i === index }}
                    accessibilityLabel={t('onboarding.slideOf', { n: i + 1, total: SLIDES.length })}
                    hitSlop={8}
                    style={styles.pagerHit}
                  >
                    <Animated.View
                      style={[
                        styles.pagerDot,
                        {
                          backgroundColor: i === index ? colors.primary : colors.border,
                          transform: [{ scaleX: w }],
                        },
                      ]}
                    />
                  </Pressable>
                );
              })}
            </View>
            <PressableScale
              onPress={() => goTo(index + 1)}
              accessibilityRole="button"
              accessibilityLabel={t('common.next')}
            >
              <ProgressRing
                size={68}
                stroke={3}
                progress={(index + 1) / SLIDES.length}
                track={colors.surfaceMuted}
                color={colors.primary}
              >
                <View style={[styles.nextButton, { backgroundColor: colors.primary }]}>
                  <Icon name="arrowRight" color={colors.onPrimary} size={22} strokeWidth={2.4} />
                </View>
              </ProgressRing>
            </PressableScale>
          </View>
        )}
      </View>
    </View>
  );
}

/** Language switch for the light intro screens. */
function LanguagePillOnLight() {
  const { colors } = useTheme();
  return (
    <View style={[styles.langWrap, { backgroundColor: colors.primary }]}>
      <LanguagePill />
    </View>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 26, overflow: 'hidden' },
  splashTitle: {
    color: palette.neutral0,
    fontSize: 30,
    fontWeight: typography.weight.heavy,
    letterSpacing: -0.5,
  },
  splashSub: { color: palette.gold300, fontSize: 15, fontWeight: typography.weight.semibold },
  dots: { position: 'absolute', bottom: 72, flexDirection: 'row', gap: 8 },
  splashDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.neutral0 },
  intro: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  langWrap: { borderRadius: radius.pill },
  skip: { minWidth: 48, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' },
  skipText: { fontSize: 15, fontWeight: typography.weight.bold },
  stage: { borderRadius: radius.xl + 4, overflow: 'hidden' },
  copy: { paddingHorizontal: spacing.sm, paddingTop: spacing.xl, gap: 8 },
  kicker: {
    fontSize: 13,
    fontWeight: typography.weight.heavy,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  title: {
    fontSize: 30,
    fontWeight: typography.weight.heavy,
    letterSpacing: -0.6,
    textAlign: 'left',
  },
  body: { fontSize: 16, lineHeight: 23, textAlign: 'left' },
  bottom: { paddingHorizontal: spacing.lg },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pager: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pagerHit: { width: 30, height: 44, alignItems: 'center', justifyContent: 'center' },
  pagerDot: { width: 8, height: 8, borderRadius: 4 },
  nextButton: {
    width: 54,
    height: 54,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finalRow: { flexDirection: 'row', gap: 10 },
  secondary: {
    flex: 1,
    height: 56,
    borderRadius: radius.lg - 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { fontSize: 16, fontWeight: typography.weight.heavy },
});
