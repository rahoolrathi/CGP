import { palette, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useReduceMotion } from '../../shared/useReduceMotion';
import { BrandBackdrop } from '../auth/ui/BrandBackdrop';
import { HeroRing } from '../auth/ui/parts';

/** Maroon brand splash: the step ring, the app name and the tagline, with loading dots. */
export function BrandSplash({
  onDone,
  duration = 2200,
}: {
  onDone: () => void;
  /** How long it stays before calling `onDone`. A tap ends it early. */
  duration?: number;
}) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const [rise] = useState(() => new Animated.Value(0));
  const [dots] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const done = setTimeout(onDone, duration);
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
  }, [onDone, duration, rise, dots, reduceMotion]);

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
});
