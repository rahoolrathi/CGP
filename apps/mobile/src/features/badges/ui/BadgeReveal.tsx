import { palette, radius, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { CoinIcon } from '../../../shared/ui/CoinIcon';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import { Confetti } from '../../challenges/ui/Graphics';
import type { Badge } from '../data';
import { MedalArt } from './MedalArt';
import { TierChip } from './TierChip';

const RAYS = 18;
const RAY_PATH = Array.from({ length: RAYS }, (_, i) => {
  const a = (i / RAYS) * Math.PI * 2;
  const b = a + Math.PI / RAYS / 1.6;
  const r = 300;
  return `M150 150 L${150 + r * Math.cos(a)} ${150 + r * Math.sin(a)} L${150 + r * Math.cos(b)} ${150 + r * Math.sin(b)} Z`;
}).join(' ');

/**
 * Full-screen unlock for a newly earned badge: the medal flips in over turning gold rays,
 * confetti bursts, then the name, tier and coins appear. Reduce motion shows it still.
 */
export function BadgeReveal({
  badge,
  onShare,
  onClose,
}: {
  badge: Badge | null;
  onShare: (badge: Badge) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [flip] = useState(() => new Animated.Value(0));
  const [after] = useState(() => new Animated.Value(0));
  const [spin] = useState(() => new Animated.Value(0));
  const [burst, setBurst] = useState(0);
  const visible = badge !== null;

  useEffect(() => {
    if (!visible) return;
    if (reduceMotion) {
      flip.setValue(1);
      after.setValue(1);
      return;
    }
    flip.setValue(0);
    after.setValue(0);
    spin.setValue(0);
    const turning = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 14000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    turning.start();
    Animated.sequence([
      Animated.spring(flip, { toValue: 1, damping: 11, stiffness: 90, useNativeDriver: true }),
      Animated.timing(after, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
    const timer = setTimeout(() => setBurst((n) => n + 1), 350);
    return () => {
      clearTimeout(timer);
      turning.stop();
    };
  }, [visible, reduceMotion, flip, after, spin]);

  const medalStyle = {
    opacity: flip.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
    transform: [
      { perspective: 800 },
      { scale: flip.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) },
      { rotateY: flip.interpolate({ inputRange: [0, 1], outputRange: ['540deg', '0deg'] }) },
    ],
  };
  const afterStyle = {
    opacity: after,
    transform: [{ translateY: after.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {badge && (
        <View
          style={styles.root}
          accessibilityViewIsModal
          accessibilityLabel={t('badges.unlockedA11y', {
            name: t(`badges.items.${badge.id}.name`),
          })}
        >
          <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id="revealBg" cx="50%" cy="38%" r="75%">
                <Stop offset="0" stopColor={palette.maroon700} />
                <Stop offset="0.6" stopColor="#2A0611" />
                <Stop offset="1" stopColor="#14060B" />
              </RadialGradient>
            </Defs>
            <Rect width="100" height="100" fill="url(#revealBg)" />
          </Svg>

          <View style={styles.center}>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.rays,
                {
                  transform: [
                    {
                      rotate: spin.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', '360deg'],
                      }),
                    },
                  ],
                },
              ]}
            >
              <Svg width={300} height={300} viewBox="0 0 300 300">
                <Defs>
                  <RadialGradient id="rayFade" cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor={palette.gold300} stopOpacity={0.35} />
                    <Stop offset="1" stopColor={palette.gold300} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Path d={RAY_PATH} fill="url(#rayFade)" />
              </Svg>
            </Animated.View>
            <Animated.View style={medalStyle}>
              <MedalArt
                category={badge.category}
                tier={badge.tier}
                icon={badge.icon}
                locked={false}
                size={180}
              />
            </Animated.View>
            <Animated.View style={[styles.text, afterStyle]}>
              <Text style={styles.name} accessibilityRole="header">
                {t(`badges.items.${badge.id}.name`)}
              </Text>
              <View style={styles.chips}>
                <TierChip tier={badge.tier} onDark />
                <View
                  style={styles.coins}
                  accessible
                  accessibilityLabel={t('badges.coinsA11y', { count: badge.coins })}
                >
                  <CoinIcon size={16} />
                  <Text style={styles.coinsText}>+{badge.coins.toLocaleString(i18n.language)}</Text>
                </View>
              </View>
            </Animated.View>
          </View>

          <Animated.View style={[styles.actions, { bottom: insets.bottom + 28 }, afterStyle]}>
            <PressableScale
              onPress={() => onShare(badge)}
              accessibilityRole="button"
              accessibilityLabel={t('badges.share')}
              style={styles.shareButton}
            >
              <Icon name="heart" color={palette.neutral0} size={22} strokeWidth={2.2} />
            </PressableScale>
            <PressableScale onPress={onClose} accessibilityRole="button" style={styles.done}>
              <Text style={styles.doneText}>{t('badges.done')}</Text>
            </PressableScale>
          </Animated.View>
          <Confetti playKey={burst} />
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22 },
  rays: { position: 'absolute', width: 300, height: 300, top: '50%', marginTop: -230 },
  text: { alignItems: 'center', gap: 10 },
  name: {
    color: palette.neutral0,
    fontSize: 28,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  chips: { flexDirection: 'row', gap: 8 },
  coins: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 28,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(241, 213, 138, 0.18)',
  },
  coinsText: { color: palette.gold300, fontSize: 14, fontWeight: typography.weight.heavy },
  actions: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', gap: 10 },
  shareButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  done: {
    flex: 1,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: palette.gold300,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: { color: palette.maroon900, fontSize: 16, fontWeight: typography.weight.heavy },
});
