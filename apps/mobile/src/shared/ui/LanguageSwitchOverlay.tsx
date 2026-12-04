import { palette, typography } from '@cgb/ui-tokens';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { BrandBackdrop } from '../../features/auth/ui/BrandBackdrop';
import { useLanguageSwitch } from '../i18n';
import { useReduceMotion } from '../useReduceMotion';
import { BrandLoader } from './BrandLoader';

/** Branded cover shown while the app restarts into another language direction. */
export function LanguageSwitchOverlay() {
  const target = useLanguageSwitch();
  if (!target) return null;
  return <Cover target={target} />;
}

function Cover({ target }: { target: string }) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const [fade] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(fade, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [fade, reduceMotion]);

  const label = t(`settings.languages.${target}`, { lng: target });

  return (
    <Animated.View
      style={[styles.cover, { opacity: fade }]}
      accessibilityLiveRegion="assertive"
      accessibilityLabel={label}
    >
      <StatusBar style="light" />
      <BrandBackdrop id="language-switch" />
      <Animated.View
        style={[
          styles.content,
          {
            transform: [
              { scale: fade.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
            ],
          },
        ]}
      >
        <BrandLoader size={84} />
        <View style={styles.chip}>
          <Text style={[styles.label, target === 'ar' && styles.labelArabic]}>{label}</Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 4000,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: palette.maroon500,
  },
  content: { alignItems: 'center', gap: 28 },
  chip: {
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(241,213,138,0.5)',
  },
  label: {
    color: palette.neutral0,
    fontSize: 18,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.2,
  },
  labelArabic: { fontSize: 20, lineHeight: 30 },
});
