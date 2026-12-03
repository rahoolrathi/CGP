import { palette, radius, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { CoinIcon } from '../../../shared/ui/CoinIcon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import type { ChallengeSummary, CoinReward } from '../data';
import { GradientFill } from './Graphics';

/** Gold, silver and bronze, light to dark. */
const BRONZE = ['#E2B48C', '#A8693D'] as const;
const METAL: Record<number, readonly [string, string]> = {
  1: [palette.gold300, palette.gold500],
  2: ['#E4E4E4', '#9C9C9C'],
  3: BRONZE,
};
const STEP_HEIGHT: Record<number, number> = { 1: 92, 2: 68, 3: 52 };
/** Podium order: second, first, third. */
const ORDER = [2, 1, 3];

/** Grows from zero once, unless reduce motion is on. */
function useGrow(delay: number) {
  const reduceMotion = useReduceMotion();
  const [value] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(value, {
      toValue: 1,
      duration: 520,
      delay,
      easing: Easing.out(Easing.back(1.4)),
      useNativeDriver: false,
    }).start();
  }, [delay, reduceMotion, value]);
  return value;
}

/**
 * Coins on offer. Places are drawn as a podium that rises in; tapping a step explains it.
 * A goal reward is a single row with how close the employee is. `highlight` is the place
 * the employee's department holds now; `share` is progress toward the goal, 0 to 1.
 */
export function RewardPodium({
  challenge,
  highlight,
  share,
}: {
  challenge: ChallengeSummary;
  highlight: number | null;
  share: number | null;
}) {
  const places = challenge.rewards.filter(
    (r): r is CoinReward & { place: number } => r.place !== null,
  );
  const goal = challenge.rewards.find((r) => r.place === null) ?? null;
  return (
    <View style={styles.wrap}>
      {places.length > 0 && <Podium places={places} highlight={highlight} />}
      {goal && <GoalReward coins={goal.coins} share={share} />}
    </View>
  );
}

function Podium({
  places,
  highlight,
}: {
  places: (CoinReward & { place: number })[];
  highlight: number | null;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const [selected, setSelected] = useState<number | null>(highlight ?? 1);
  const byPlace = new Map(places.map((p) => [p.place, p]));
  const picked = selected !== null ? byPlace.get(selected) : undefined;

  return (
    <View>
      <View style={styles.podium} accessibilityRole="tablist">
        {ORDER.map((place, i) => {
          const reward = byPlace.get(place);
          if (!reward) return <View key={place} style={styles.column} />;
          return (
            <Step
              key={place}
              place={place}
              coins={reward.coins}
              mine={place === highlight}
              selected={place === selected}
              delay={i * 90}
              label={t(`challenges.rewards.place${place}`)}
              onPress={() => setSelected(place)}
            />
          );
        })}
      </View>
      <View style={[styles.base, { backgroundColor: colors.surfaceMuted }]} />
      {picked && (
        <Text
          style={[styles.caption, { color: colors.textSecondary }]}
          accessibilityLiveRegion="polite"
        >
          {picked.place === highlight
            ? t('challenges.rewards.captionMine', {
                coins: picked.coins.toLocaleString(i18n.language),
              })
            : t('challenges.rewards.caption', {
                place: t(`challenges.rewards.place${picked.place}`),
                coins: picked.coins.toLocaleString(i18n.language),
              })}
        </Text>
      )}
    </View>
  );
}

function Step({
  place,
  coins,
  mine,
  selected,
  delay,
  label,
  onPress,
}: {
  place: number;
  coins: number;
  mine: boolean;
  selected: boolean;
  delay: number;
  label: string;
  onPress: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const grow = useGrow(delay);
  const height = STEP_HEIGHT[place] ?? 52;
  const metal = METAL[place] ?? BRONZE;

  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.97}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label}, ${t('challenges.rewards.coinsA11y', { count: coins })}${mine ? `, ${t('challenges.rewards.youAreHere')}` : ''}`}
      style={styles.column}
    >
      {mine ? (
        <View style={[styles.you, { backgroundColor: colors.primary }]}>
          <Text style={[styles.youText, { color: colors.onPrimary }]}>
            {t('challenges.rewards.you')}
          </Text>
        </View>
      ) : (
        <View style={styles.youSpace} />
      )}
      <View
        style={[
          styles.amount,
          {
            backgroundColor: selected ? colors.coinMuted : 'transparent',
            borderColor: selected ? colors.coin : 'transparent',
          },
        ]}
      >
        <CoinIcon size={16} />
        <Text style={[styles.amountText, { color: colors.textPrimary }]}>
          {coins.toLocaleString(i18n.language)}
        </Text>
      </View>
      <Animated.View
        style={[
          styles.step,
          {
            height: grow.interpolate({ inputRange: [0, 1], outputRange: [8, height] }),
            opacity: selected ? 1 : 0.88,
          },
          mine && { borderWidth: 2, borderColor: colors.primary },
        ]}
      >
        <GradientFill colors={metal} />
        <Text
          allowFontScaling={false}
          style={[styles.stepNumber, { color: place === 1 ? palette.gold700 : palette.neutral0 }]}
        >
          {place.toLocaleString(i18n.language)}
        </Text>
      </Animated.View>
    </PressableScale>
  );
}

/** "Reach the goal: +150" with a bar that fills to where the employee is now. */
function GoalReward({ coins, share }: { coins: number; share: number | null }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const grow = useGrow(120);
  const lang = i18n.language;
  const percent = share === null ? null : Math.round(Math.min(Math.max(share, 0), 1) * 100);

  return (
    <View
      style={[styles.goal, { backgroundColor: colors.surfaceMuted }]}
      accessible
      accessibilityLabel={`${t('challenges.rewards.goal')}: ${coins}${percent !== null ? `, ${t('challenges.rewards.progress', { percent })}` : ''}`}
    >
      <View style={[styles.goalCoin, { backgroundColor: colors.coinMuted }]}>
        <CoinIcon size={26} />
      </View>
      <View style={styles.grow}>
        <View style={styles.goalTop}>
          <Text style={[styles.goalLabel, { color: colors.textPrimary }]} numberOfLines={1}>
            {t('challenges.rewards.goal')}
          </Text>
          <Text style={[styles.goalCoins, { color: colors.coin }]}>
            +{coins.toLocaleString(lang)}
          </Text>
        </View>
        {percent !== null && (
          <>
            <View style={[styles.track, { backgroundColor: colors.background }]}>
              <Animated.View
                style={[
                  styles.fill,
                  {
                    backgroundColor: colors.coin,
                    width: grow.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0%', `${Math.max(percent, 3)}%`],
                    }),
                  },
                ]}
              />
            </View>
            <Text style={[styles.goalSub, { color: colors.textSecondary }]}>
              {t('challenges.rewards.progress', { percent: percent.toLocaleString(lang) })}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  grow: { flex: 1 },
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 4 },
  column: { flex: 1, alignItems: 'center', gap: 6 },
  you: { paddingHorizontal: 10, height: 22, borderRadius: radius.pill, justifyContent: 'center' },
  youText: { fontSize: 11, fontWeight: typography.weight.heavy, letterSpacing: 0.4 },
  youSpace: { height: 22 },
  amount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 30,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  amountText: { fontSize: 15, fontWeight: typography.weight.heavy },
  step: {
    alignSelf: 'stretch',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 8,
  },
  stepNumber: { fontSize: 22, fontWeight: typography.weight.heavy },
  base: { height: 6, borderRadius: 3, marginHorizontal: 0 },
  caption: { marginTop: 10, fontSize: 13, textAlign: 'center' },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16 },
  goalCoin: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  goalLabel: {
    fontSize: 15,
    fontWeight: typography.weight.heavy,
    flexShrink: 1,
    textAlign: 'left',
  },
  goalCoins: { fontSize: 17, fontWeight: typography.weight.heavy },
  track: { height: 8, borderRadius: 4, marginTop: 8, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  goalSub: { fontSize: 12, marginTop: 4, textAlign: 'left' },
});
