import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { CoinIcon } from '../../../shared/ui/CoinIcon';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import { formatDay } from '../../../shared/dates';
import type { StreakMilestone, StreakSummary } from '../data/model';
import { ProgressRing } from '../../../shared/ui/ProgressRing';
import { useCoinBalance } from '../../../shared/coins/coinBalance';

const NODE = 28;
const BURST = [-56, -30, -8, 14, 36, 58];

interface StreakCardProps {
  streak: StreakSummary;
  coinBalance: number;
  collecting: boolean;
  onCollect: (milestone: StreakMilestone) => void;
  onOpenDetails: () => void;
  /** Bumps each time coins land, to play the burst. */
  celebrate: number;
}

/** Streak hero: the last 7 days, the milestone track, and the next coin unlock. */
export function StreakCard({
  streak,
  coinBalance,
  collecting,
  onCollect,
  onOpenDetails,
  celebrate,
}: StreakCardProps) {
  const balance = useCoinBalance(coinBalance) ?? coinBalance;
  const { t, i18n } = useTranslation();
  const reduceMotion = useReduceMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const [pulse] = useState(() => new Animated.Value(0));
  const [bump] = useState(() => new Animated.Value(0));
  const [burst] = useState(() => new Animated.Value(0));
  const firstRender = useRef(true);

  const ready = streak.milestones.find((m) => m.status === 'ready');
  const next = streak.milestones.find((m) => m.status === 'locked');
  const top = streak.milestones.at(-1)?.days ?? 30;

  useEffect(() => {
    if (reduceMotion || !ready) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, ready, reduceMotion]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (reduceMotion) return;
    bump.setValue(0);
    burst.setValue(0);
    Animated.parallel([
      Animated.timing(burst, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(450),
        Animated.spring(bump, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 14 }),
      ]),
    ]).start(() => bump.setValue(0));
  }, [celebrate, bump, burst, reduceMotion]);

  const chipScale = bump.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.25, 1] });
  const buttonScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] });
  const fill = Math.min(streak.current / top, 1);

  return (
    <View style={styles.card}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 360 400" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="streak" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={palette.maroon400} />
            <Stop offset="1" stopColor={palette.maroon700} />
          </LinearGradient>
        </Defs>
        <Rect width="360" height="400" fill="url(#streak)" />
      </Svg>
      <View style={styles.glow} />

      <View style={styles.header}>
        <PressableScale
          onPress={onOpenDetails}
          accessibilityRole="button"
          accessibilityLabel={t('history.streak.detailsA11y')}
          style={styles.flame}
        >
          <Icon name="flame" color={palette.gold300} size={26} />
        </PressableScale>
        <View style={styles.titles}>
          <Text
            style={styles.title}
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {t('history.streak.title', { count: streak.current })}
          </Text>
          <Text style={styles.sub}>{t('history.streak.best', { count: streak.best })}</Text>
        </View>
        <Animated.View
          style={[styles.chip, { transform: [{ scale: chipScale }] }]}
          accessible
          accessibilityLabel={t('history.coins.balanceA11y', { count: balance })}
        >
          <CoinIcon size={18} />
          <Text style={styles.chipText}>{balance.toLocaleString(i18n.language)}</Text>
        </Animated.View>
      </View>

      <View style={styles.week} accessibilityRole="list">
        {streak.lastSevenDays.map((day) => (
          <View
            key={day.date}
            style={styles.weekDay}
            accessible
            accessibilityLabel={t(
              day.reached ? 'history.streak.dayReached' : 'history.streak.dayMissed',
              {
                day: formatDay(day.date, i18n.language, { weekday: 'long' }),
              },
            )}
          >
            <View style={[styles.dot, day.reached ? styles.dotOn : styles.dotOff]}>
              {day.reached && (
                <Icon name="check" color={palette.maroon700} size={16} strokeWidth={3} />
              )}
            </View>
            <Text style={styles.dotLabel}>
              {formatDay(day.date, i18n.language, { weekday: 'narrow' })}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.trackWrap} onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}>
        <View style={styles.trackLine} />
        <View style={[styles.trackFill, { width: trackWidth * fill }]} />
        {trackWidth > 0 &&
          streak.milestones.map((m) => {
            const x = (m.days / top) * trackWidth;
            return (
              <View key={m.days} style={[styles.node, { start: x - 40 }]}>
                <View
                  style={[
                    styles.nodeDot,
                    m.status === 'locked' ? styles.nodeLocked : styles.nodeOn,
                  ]}
                >
                  {m.status === 'collected' ? (
                    <Icon name="check" color={palette.maroon700} size={14} strokeWidth={3} />
                  ) : (
                    <View
                      style={[styles.nodeCore, m.status === 'locked' && styles.nodeCoreLocked]}
                    />
                  )}
                </View>
                <Text style={styles.nodeDays}>{t('history.streak.days', { count: m.days })}</Text>
                <Text style={styles.nodeReward}>
                  {t('history.streak.plusCoins', { count: m.reward })}
                </Text>
              </View>
            );
          })}
      </View>

      {ready ? (
        <View style={styles.unlock}>
          <CoinStack />
          <View style={styles.unlockText}>
            <Text style={styles.unlockLabel}>{t('history.streak.unlocked')}</Text>
            <Text style={styles.unlockTitle}>
              {t('history.coins.amount', { count: ready.reward })}
            </Text>
            <Text style={styles.unlockSub}>
              {t('history.streak.rewardFor', { count: ready.days })}
            </Text>
          </View>
          <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
            <PressableScale
              onPress={() => onCollect(ready)}
              disabled={collecting}
              accessibilityRole="button"
              accessibilityState={{ busy: collecting, disabled: collecting }}
              accessibilityLabel={t('history.streak.collectA11y', { count: ready.reward })}
              style={[styles.collect, collecting && styles.collectBusy]}
            >
              <Text style={styles.collectText}>{t('history.streak.collect')}</Text>
            </PressableScale>
          </Animated.View>
        </View>
      ) : (
        <PressableScale
          onPress={onOpenDetails}
          accessibilityRole="button"
          accessibilityLabel={
            next
              ? t('history.streak.nextA11y', {
                  count: next.reward,
                  days: next.days,
                  left: next.days - streak.current,
                })
              : t('history.streak.allDone')
          }
          style={styles.next}
        >
          {next ? (
            <>
              <CoinStack />
              <View style={styles.unlockText}>
                <Text style={styles.unlockLabel}>{t('history.streak.nextUnlock')}</Text>
                <Text style={styles.unlockTitle}>
                  {t('history.coins.amount', { count: next.reward })}
                </Text>
                <Text style={styles.unlockSub}>
                  {t('history.streak.atStreak', { count: next.days })}
                </Text>
              </View>
              <ProgressRing
                size={56}
                stroke={5}
                progress={streak.current / next.days}
                track="rgba(255,255,255,0.18)"
                color={palette.gold300}
              >
                <Text style={styles.leftValue}>{next.days - streak.current}</Text>
                <Text style={styles.leftUnit}>
                  {t('history.streak.daysLeft', { count: next.days - streak.current })}
                </Text>
              </ProgressRing>
            </>
          ) : (
            <View style={styles.unlockText}>
              <Text style={styles.unlockTitle}>{t('history.streak.allDone')}</Text>
              <Text style={styles.unlockSub}>{t('history.streak.allDoneSub')}</Text>
            </View>
          )}
        </PressableScale>
      )}
      {!reduceMotion && <CoinBurst progress={burst} />}
    </View>
  );
}

/** Coins that fly up from the unlock card when a reward is collected. */
function CoinBurst({ progress }: { progress: Animated.Value }) {
  const opacity = progress.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] });
  return (
    <>
      {BURST.map((dx, index) => (
        <Animated.View
          key={dx}
          pointerEvents="none"
          style={[
            styles.burstCoin,
            {
              opacity,
              transform: [
                { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -110 - (index % 3) * 24],
                  }),
                },
              ],
            },
          ]}
        >
          <CoinIcon size={20} />
        </Animated.View>
      ))}
    </>
  );
}

function CoinStack() {
  return (
    <View style={styles.stack}>
      <View style={[styles.stackCoin, { top: 14, start: 0 }]}>
        <CoinIcon size={26} />
      </View>
      <View style={[styles.stackCoin, { top: 14, start: 16 }]}>
        <CoinIcon size={26} />
      </View>
      <View style={[styles.stackCoin, { top: 0, start: 8 }]}>
        <CoinIcon size={30} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    padding: spacing.lg,
    gap: spacing.lg,
    boxShadow: '0 12px 28px rgba(94, 14, 38, 0.28)',
  },
  glow: {
    position: 'absolute',
    top: -70,
    end: -60,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flame: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titles: { flex: 1, gap: 2 },
  title: {
    color: palette.neutral0,
    fontSize: 24,
    fontWeight: typography.weight.heavy,
    textAlign: 'left',
  },
  sub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    fontWeight: typography.weight.medium,
    textAlign: 'left',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  chipText: { color: palette.neutral0, fontSize: 15, fontWeight: typography.weight.heavy },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDay: { alignItems: 'center', gap: 4 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  dotOn: { backgroundColor: palette.gold300 },
  dotOff: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)', borderStyle: 'dashed' },
  dotLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 11,
    fontWeight: typography.weight.semibold,
  },
  trackWrap: { height: 74, marginHorizontal: 30, marginTop: 2 },
  trackLine: {
    position: 'absolute',
    top: NODE / 2 - 3,
    start: 0,
    end: 0,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  trackFill: {
    position: 'absolute',
    top: NODE / 2 - 3,
    start: 0,
    height: 6,
    borderRadius: 3,
    backgroundColor: palette.gold300,
  },
  node: { position: 'absolute', top: 0, width: 80, alignItems: 'center' },
  nodeDot: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  nodeOn: {
    backgroundColor: palette.gold300,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  nodeLocked: {
    backgroundColor: palette.maroon700,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  nodeCore: { width: 9, height: 9, borderRadius: 5, backgroundColor: palette.gold700 },
  nodeCoreLocked: { backgroundColor: 'rgba(255,255,255,0.45)' },
  nodeDays: { color: palette.neutral0, fontSize: 12, fontWeight: typography.weight.heavy },
  nodeReward: { color: palette.gold300, fontSize: 11, fontWeight: typography.weight.semibold },
  unlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(241,213,138,0.55)',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(0,0,0,0.14)',
  },
  stack: { width: 44, height: 42 },
  stackCoin: { position: 'absolute' },
  unlockText: { flex: 1, gap: 1 },
  unlockLabel: {
    color: palette.gold300,
    fontSize: 11,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  unlockTitle: {
    color: palette.neutral0,
    fontSize: 17,
    fontWeight: typography.weight.heavy,
    textAlign: 'left',
  },
  unlockSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, textAlign: 'left' },
  collect: {
    height: 44,
    minWidth: 92,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: palette.gold300,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
  },
  collectBusy: { opacity: 0.6 },
  collectText: { color: palette.maroon700, fontSize: 15, fontWeight: typography.weight.heavy },
  leftValue: {
    color: palette.neutral0,
    fontSize: 17,
    fontWeight: typography.weight.heavy,
    lineHeight: 19,
  },
  leftUnit: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 9,
    fontWeight: typography.weight.semibold,
  },
  burstCoin: { position: 'absolute', bottom: 48, start: '50%', zIndex: 5 },
});
