import { palette, radius, typography } from '@cgb/ui-tokens';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { CoinIcon } from '../../../shared/ui/CoinIcon';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import type { ChallengeSummary, CoinReward } from '../data';

const MEDAL: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

/** The most coins one person can earn in a challenge. */
export const topReward = (c: ChallengeSummary) =>
  c.rewards.reduce((best, r) => Math.max(best, r.coins), 0);

/** Entry price: a gold coin and the amount, or "Free". */
export function EntryChip({ coins, onDark = false }: { coins: number; onDark?: boolean }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const free = coins === 0;
  return (
    <View
      style={[
        styles.entry,
        free
          ? { backgroundColor: onDark ? 'rgba(255,255,255,0.18)' : colors.surfaceMuted }
          : { backgroundColor: onDark ? 'rgba(0,0,0,0.25)' : colors.coinMuted },
      ]}
      accessible
      accessibilityLabel={
        free ? t('challenges.coins.free') : t('challenges.coins.entryA11y', { count: coins })
      }
    >
      {!free && <CoinIcon size={15} />}
      <Text
        style={[
          styles.entryText,
          {
            color: onDark ? palette.neutral0 : free ? colors.textSecondary : colors.textPrimary,
          },
        ]}
      >
        {free ? t('challenges.coins.free') : coins.toLocaleString(i18n.language)}
      </Text>
    </View>
  );
}

/** "Earn up to 300" with a coin, for cards. */
export function EarnLine({ challenge }: { challenge: ChallengeSummary }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const top = topReward(challenge);
  if (!top) return null;
  return (
    <View style={styles.earn}>
      <CoinIcon size={16} />
      <Text style={[styles.earnText, { color: colors.coin }]} numberOfLines={1}>
        {t('challenges.coins.earnUpTo', { coins: top.toLocaleString(i18n.language) })}
      </Text>
    </View>
  );
}

function rewardLabel(reward: CoinReward, t: (key: string) => string) {
  return reward.place === null
    ? t('challenges.rewards.goal')
    : t(`challenges.rewards.place${reward.place}`);
}

/**
 * The coins on offer, one tile per place or one for reaching the goal. `highlight` marks
 * the place the employee's department holds right now.
 */
export function RewardTiles({
  challenge,
  highlight,
}: {
  challenge: ChallengeSummary;
  highlight: number | null;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const [glow] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (highlight === null || reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [glow, highlight, reduceMotion]);

  return (
    <View style={styles.tiles}>
      {challenge.rewards.map((reward) => {
        const mine = reward.place !== null && reward.place === highlight;
        const label = rewardLabel(reward, t);
        return (
          <Animated.View
            key={reward.place ?? 'goal'}
            style={[
              styles.tile,
              {
                backgroundColor: mine ? colors.coinMuted : colors.surfaceMuted,
                borderColor: mine ? colors.coin : 'transparent',
              },
              mine && {
                transform: [
                  { scale: glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) },
                ],
              },
            ]}
            accessible
            accessibilityLabel={`${label}: ${t('challenges.coins.entryA11y', { count: reward.coins })}${mine ? `, ${t('challenges.rewards.youAreHere')}` : ''}`}
          >
            <Text style={styles.tileMedal} allowFontScaling={false}>
              {reward.place !== null ? MEDAL[reward.place] : '🎯'}
            </Text>
            <View style={styles.tileAmount}>
              <CoinIcon size={16} />
              <Text style={[styles.tileCoins, { color: colors.textPrimary }]}>
                {reward.coins.toLocaleString(i18n.language)}
              </Text>
            </View>
            <Text style={[styles.tileLabel, { color: colors.textSecondary }]} numberOfLines={1}>
              {mine ? t('challenges.rewards.youAreHere') : label}
            </Text>
          </Animated.View>
        );
      })}
    </View>
  );
}

/**
 * Coin balance pill. When the balance changes it bounces and a "+50" or "−50" floats up,
 * so the employee sees where the coins went.
 */
export function CoinBalancePill({ balance }: { balance: number | null }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const previous = useRef(balance);
  const [bounce] = useState(() => new Animated.Value(1));
  const [float] = useState(() => new Animated.Value(0));
  const [delta, setDelta] = useState<number | null>(null);

  useEffect(() => {
    const before = previous.current;
    previous.current = balance;
    if (before === null || balance === null || before === balance) return;
    // A real balance change from the server or an optimistic join: show it once.
    setDelta(balance - before);
    if (reduceMotion) return;
    bounce.setValue(0.82);
    float.setValue(0);
    Animated.parallel([
      Animated.spring(bounce, { toValue: 1, useNativeDriver: true, damping: 8, stiffness: 220 }),
      Animated.timing(float, {
        toValue: 1,
        duration: 1100,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => setDelta(null));
  }, [balance, bounce, float, reduceMotion]);

  if (balance === null) return null;
  const lang = i18n.language;
  return (
    <View>
      <Animated.View
        style={[styles.pill, { backgroundColor: colors.coinMuted, transform: [{ scale: bounce }] }]}
        accessible
        accessibilityRole="text"
        accessibilityLabel={t('challenges.coins.balanceA11y', { count: balance })}
      >
        <CoinIcon size={16} />
        <Text style={[styles.pillText, { color: colors.textPrimary }]}>
          {balance.toLocaleString(lang)}
        </Text>
      </Animated.View>
      {delta !== null && !reduceMotion && (
        <Animated.Text
          pointerEvents="none"
          style={[
            styles.delta,
            {
              color: delta > 0 ? colors.success : colors.danger,
              opacity: float.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [6, 30] }) },
              ],
            },
          ]}
        >
          {delta > 0 ? '+' : '−'}
          {Math.abs(delta).toLocaleString(lang)}
        </Animated.Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: radius.pill,
  },
  entryText: { fontSize: 13, fontWeight: typography.weight.heavy },
  earn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  earnText: { fontSize: 13, fontWeight: typography.weight.bold, flexShrink: 1 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  tileMedal: { fontSize: 22 },
  tileAmount: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tileCoins: { fontSize: 16, fontWeight: typography.weight.heavy },
  tileLabel: { fontSize: 11, fontWeight: typography.weight.semibold },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
  pillText: { fontSize: 14, fontWeight: typography.weight.heavy },
  delta: {
    position: 'absolute',
    top: 0,
    end: 8,
    fontSize: 14,
    fontWeight: typography.weight.heavy,
  },
});
