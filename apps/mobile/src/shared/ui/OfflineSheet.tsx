import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../features/auth/ui/PrimaryButton';
import { useOnline } from '../network/connectivity';
import { offlineNotice, useOfflineNotice } from '../network/offlineNotice';
import { useTheme } from '../theme/ThemeProvider';
import { useReduceMotion } from '../useReduceMotion';
import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

const BADGE = 84;
const CLOSE_AFTER_BACK_MS = 1300;
const RETRY_HOLD_MS = 900;

/**
 * Opens from the bottom when the person taps something while offline. Rings pulse out from
 * the icon while it waits; when the connection returns it turns green and closes itself.
 */
export function OfflineSheet() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const visible = useOfflineNotice();
  const online = useOnline();
  const reduceMotion = useReduceMotion();
  const [checking, setChecking] = useState(false);
  const [pulse] = useState(() => new Animated.Value(0));
  const [shake] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(1));
  const back = visible && online;

  useEffect(() => {
    if (!visible || back || reduceMotion) return;
    pulse.setValue(0);
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1800,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [visible, back, reduceMotion, pulse]);

  useEffect(() => {
    if (!back) return;
    if (!reduceMotion) {
      pop.setValue(0.6);
      Animated.spring(pop, {
        toValue: 1,
        useNativeDriver: true,
        speed: 16,
        bounciness: 14,
      }).start();
    }
    const timer = setTimeout(offlineNotice.hide, CLOSE_AFTER_BACK_MS);
    return () => clearTimeout(timer);
  }, [back, reduceMotion, pop]);

  const retry = () => {
    setChecking(true);
    setTimeout(() => {
      setChecking(false);
      if (reduceMotion) return;
      shake.setValue(0);
      Animated.sequence(
        [10, -8, 6, -4, 0].map((toValue) =>
          Animated.timing(shake, { toValue, duration: 55, useNativeDriver: true }),
        ),
      ).start();
    }, RETRY_HOLD_MS);
  };

  const ring = (offset: number) => {
    const phase = Animated.modulo(Animated.add(pulse, offset), 1);
    return {
      opacity: phase.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.35, 0] }),
      transform: [{ scale: phase.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
    };
  };

  const tint = back ? colors.success : colors.primary;
  const badgeBg = back ? 'rgba(46,125,79,0.12)' : colors.primaryMuted;

  return (
    <BottomSheet visible={visible} onClose={offlineNotice.hide}>
      <View style={styles.body} accessibilityLiveRegion="polite">
        <Animated.View style={[styles.badgeWrap, { transform: [{ translateX: shake }] }]}>
          {back ? null : (
            <>
              <Animated.View style={[styles.ring, { borderColor: tint }, ring(0)]} />
              <Animated.View style={[styles.ring, { borderColor: tint }, ring(0.5)]} />
            </>
          )}
          <Animated.View
            style={[styles.badge, { backgroundColor: badgeBg, transform: [{ scale: pop }] }]}
          >
            <Icon name={back ? 'check' : 'wifiOff'} color={tint} size={38} strokeWidth={2.2} />
          </Animated.View>
        </Animated.View>

        <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
          {t(back ? 'network.back' : 'network.offline')}
        </Text>
        <Text style={[styles.text, { color: colors.textSecondary }]}>
          {t(back ? 'network.backBody' : 'network.sheetBody')}
        </Text>

        {back ? null : (
          <View style={styles.actions}>
            <PrimaryButton label={t('common.retry')} icon="sync" busy={checking} onPress={retry} />
            {Platform.OS === 'android' ? (
              <PressableScale
                onPress={() =>
                  void Linking.sendIntent('android.settings.WIRELESS_SETTINGS').catch(
                    () => undefined,
                  )
                }
                accessibilityRole="button"
                style={styles.link}
              >
                <Icon name="settings" color={colors.primary} size={18} />
                <Text style={[styles.linkText, { color: colors.primary }]}>
                  {t('network.openSettings')}
                </Text>
              </PressableScale>
            ) : null}
          </View>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  badgeWrap: {
    width: BADGE * 1.9,
    height: BADGE * 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    borderWidth: 2,
  },
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  text: { fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 290 },
  actions: { alignSelf: 'stretch', marginTop: spacing.lg, gap: spacing.xs },
  link: {
    height: 48,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  linkText: { fontSize: 15, fontWeight: typography.weight.bold },
});
