import { palette, typography } from '@cgb/ui-tokens';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import { tourRef } from '../../tour/tourStore';
import { METRIC_RADIUS, TILE_RADIUS, cardSurface, tintedSurface } from './tileStyle';

const WAVE = 12;

/** Tall maroon tile that fills from the bottom toward the daily goal, with a drifting wave. */
export function StepsTile({
  steps,
  goal,
  shownSteps,
  reached,
  onPress,
}: {
  steps: number;
  goal: number;
  /** The counting-up number on screen. */
  shownSteps: number;
  reached: boolean;
  onPress: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [rise] = useState(() => new Animated.Value(0));
  const [drift] = useState(() => new Animated.Value(0));
  const share = goal > 0 ? Math.min(steps / goal, 1) : 0;

  useEffect(() => {
    if (reduceMotion) {
      rise.setValue(share);
      return;
    }
    const animation = Animated.spring(rise, {
      toValue: share,
      damping: 18,
      stiffness: 90,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [share, reduceMotion, rise]);

  // The wave drifts only while Home is on screen.
  useFocusEffect(
    useCallback(() => {
      if (reduceMotion || share >= 1) return;
      drift.setValue(0);
      const loop = Animated.loop(
        Animated.timing(drift, {
          toValue: 1,
          duration: 6000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );
      loop.start();
      return () => loop.stop();
    }, [drift, reduceMotion, share]),
  );

  const format = (n: number) => n.toLocaleString(i18n.language);
  const base = scheme === 'dark' ? palette.maroon900 : palette.maroon700;
  const fillHeight = size.h + WAVE;
  const translateY = rise.interpolate({
    inputRange: [0, 1],
    outputRange: [size.h, 0],
  });
  const translateX = drift.interpolate({ inputRange: [0, 1], outputRange: [0, -size.w] });
  // Two wave periods across twice the width, so sliding by one width loops seamlessly.
  const w = size.w;
  const wavePath =
    w > 0
      ? `M0 ${WAVE / 2} ` +
        [0, 1, 2, 3]
          .map((i) => {
            const x0 = (i * w) / 2;
            return `Q ${x0 + w / 8} 0 ${x0 + w / 4} ${WAVE / 2} T ${x0 + w / 2} ${WAVE / 2}`;
          })
          .join(' ') +
        ` V ${fillHeight} H 0 Z`
      : '';

  return (
    <PressableScale
      ref={tourRef('home.ring')}
      onPress={onPress}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={t('home.a11y.steps', { steps: format(steps), goal: format(goal) })}
      style={[styles.steps, { backgroundColor: base }]}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      {size.w > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[styles.fill, { height: fillHeight, top: -WAVE, transform: [{ translateY }] }]}
        >
          {/* Pinned to the physical left: in Arabic the row would otherwise anchor this
              double-width strip to the right, leaving a gap as it slides. */}
          <Animated.View
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: w * 2,
              height: fillHeight,
              transform: [{ translateX: reached ? 0 : translateX }],
            }}
          >
            <Svg width={w * 2} height={fillHeight}>
              <Defs>
                <LinearGradient id="stepsFill" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={palette.maroon400} />
                  <Stop offset="1" stopColor={palette.maroon500} />
                </LinearGradient>
              </Defs>
              {reached ? (
                <Rect y={WAVE} width={w * 2} height={size.h} fill="url(#stepsFill)" />
              ) : (
                <Path d={wavePath} fill="url(#stepsFill)" />
              )}
            </Svg>
          </Animated.View>
        </Animated.View>
      )}

      <View style={styles.stepsTop}>
        <View style={styles.footBubble}>
          <Icon name="footprints" size={20} color={palette.neutral0} />
        </View>
        {reached && (
          <View style={styles.reachedBadge}>
            <Icon name="check" size={16} color={palette.maroon900} strokeWidth={3} />
          </View>
        )}
      </View>
      <View>
        <Text
          style={[styles.stepsNumber, { color: reached ? palette.gold300 : palette.neutral0 }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {format(shownSteps)}
        </Text>
        <Text style={styles.stepsGoal} numberOfLines={1}>
          / {format(goal)}
        </Text>
      </View>
    </PressableScale>
  );
}

export interface StreakDot {
  letter: string;
  state: 'done' | 'today' | 'todayDone' | 'missed' | 'future';
}

/** Current streak and this week's days, Sunday to Saturday. */
export function StreakTile({
  count,
  week,
  onPress,
}: {
  count: number | null;
  week: StreakDot[];
  onPress: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const bg = dark ? '#3A2416' : palette.ember100;
  const ink = dark ? palette.ember200 : palette.ember700;
  const future = dark ? '#5A3A26' : palette.ember200;
  const empty = count === 0;

  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={t('home.a11y.streak', { count: count ?? 0 })}
      style={[styles.small, tintedSurface(bg, colors, scheme)]}
    >
      <View style={styles.smallTop}>
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <Path
            d="M12 2c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5.5 1-8.5Z"
            fill={empty ? 'none' : palette.ember400}
            stroke={empty ? colors.textMuted : palette.ember500}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        </Svg>
        <Text style={[styles.hero28, { color: ink }]}>
          {count === null ? '–' : count.toLocaleString(i18n.language)}
        </Text>
      </View>
      <View style={styles.dots}>
        {week.map((day, i) => {
          const filled = day.state === 'done' || day.state === 'todayDone';
          return (
            <View key={i} style={styles.dayCol}>
              <View
                style={[
                  styles.dot,
                  filled
                    ? { backgroundColor: palette.ember400 }
                    : {
                        borderWidth: 2,
                        borderColor: day.state === 'today' ? palette.ember400 : future,
                      },
                ]}
              >
                {filled && (
                  <Icon name="check" size={9} color={palette.neutral0} strokeWidth={3.4} />
                )}
              </View>
              <Text
                style={[
                  styles.dayLetter,
                  {
                    color: ink,
                    fontWeight: day.state === 'today' || day.state === 'todayDone' ? '800' : '500',
                  },
                ]}
              >
                {day.letter}
              </Text>
            </View>
          );
        })}
      </View>
    </PressableScale>
  );
}

/** My rank this week (with how far I moved) and my department's rank. */
export function RankTile({
  initials,
  rank,
  move,
  hidden,
  department,
  departmentRank,
  onPress,
}: {
  initials: string;
  /** null while loading; 0 when not ranked yet. */
  rank: number | null;
  move: number | null;
  hidden: boolean;
  department: string;
  departmentRank: number | null;
  onPress: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const bg = dark ? colors.coinMuted : palette.gold100;
  const ink = dark ? palette.gold300 : palette.gold700;
  const format = (n: number) => n.toLocaleString(i18n.language);

  const label = hidden
    ? t('home.pill.rankHidden')
    : rank
      ? `${t('home.a11y.rank', { rank: format(rank) })}${move && move > 0 ? `, ${t('home.a11y.up', { count: move })}` : ''}`
      : t('home.pill.walkToRank');
  const deptLabel = departmentRank
    ? t('home.a11y.department', { name: department, rank: format(departmentRank) })
    : department;

  return (
    <PressableScale
      ref={tourRef('home.rank')}
      onPress={onPress}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${deptLabel}`}
      style={[styles.small, tintedSurface(bg, colors, scheme)]}
    >
      <View style={styles.smallTop}>
        <View
          style={[styles.avatar, { backgroundColor: dark ? palette.maroon700 : palette.maroon100 }]}
        >
          <Text
            style={[styles.avatarText, { color: dark ? palette.maroon100 : palette.maroon700 }]}
          >
            {initials}
          </Text>
        </View>
        {rank === null && !hidden ? (
          <View style={[styles.rankBone, { backgroundColor: dark ? '#4A3F28' : '#F3E3B5' }]} />
        ) : hidden ? (
          <Icon name="eyeOff" size={22} color={ink} />
        ) : rank ? (
          <Text style={[styles.hero26, { color: ink }]} numberOfLines={1}>
            #{format(rank)}
          </Text>
        ) : (
          <Text style={[styles.walk, { color: ink }]} numberOfLines={2}>
            {t('home.pill.walkToRank')}
          </Text>
        )}
        {!hidden && rank !== null && rank > 0 && move !== null && move > 0 && (
          <View style={styles.move}>
            <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
              <Path
                d="m6 15 6-6 6 6"
                stroke={colors.success}
                strokeWidth={3.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
            <Text style={[styles.moveText, { color: colors.success }]}>{format(move)}</Text>
          </View>
        )}
      </View>
      <View style={styles.deptRow}>
        <Icon name="trophy" size={16} color={ink} />
        <Text style={[styles.dept, { color: ink }]} numberOfLines={1}>
          {department}
        </Text>
        {departmentRank !== null && (
          <Text style={[styles.deptRank, { color: ink }]}>#{format(departmentRank)}</Text>
        )}
      </View>
    </PressableScale>
  );
}

/** Small card: icon, value and unit. */
export function MetricTile({
  icon,
  tint,
  value,
  unit,
  label,
  onPress,
}: {
  icon: IconName;
  tint: string;
  value: string;
  unit: string;
  label: string;
  /** Without it the tile is plain (e.g. on Today, where there is nowhere further to go). */
  onPress?: () => void;
}) {
  const { colors, scheme } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={!onPress}
      pressedScale={0.97}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${label}: ${value} ${unit}`}
      style={[styles.metric, cardSurface(colors, scheme)]}
    >
      <Icon name={icon} size={18} color={tint} />
      <View style={styles.metricValue}>
        <Text style={[styles.metricNumber, { color: colors.textPrimary }]} numberOfLines={1}>
          {value}
        </Text>
        <Text style={[styles.metricUnit, { color: colors.textMuted }]} numberOfLines={1}>
          {unit}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  steps: {
    flex: 1,
    height: 258,
    borderRadius: TILE_RADIUS,
    padding: 16,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  fill: { position: 'absolute', start: 0, end: 0, bottom: 0, overflow: 'hidden' },
  stepsTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  footBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reachedBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: palette.gold300,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepsNumber: {
    fontSize: 38,
    lineHeight: 42,
    fontWeight: typography.weight.heavy,
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  stepsGoal: {
    fontSize: 13,
    lineHeight: 16,
    color: 'rgba(255,255,255,0.78)',
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  small: {
    height: 124,
    borderRadius: TILE_RADIUS,
    padding: 14,
    justifyContent: 'space-between',
  },
  smallTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hero28: {
    fontSize: 28,
    lineHeight: 32,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
  },
  hero26: {
    fontSize: 26,
    lineHeight: 30,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  walk: { fontSize: 13, lineHeight: 16, fontWeight: typography.weight.bold, flexShrink: 1 },
  rankBone: { width: 48, height: 22, borderRadius: 6 },
  dots: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCol: { alignItems: 'center', gap: 3 },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayLetter: { fontSize: 10, lineHeight: 12 },
  avatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 10, fontWeight: typography.weight.bold },
  move: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  moveText: { fontSize: 12, fontWeight: typography.weight.bold },
  deptRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dept: { flex: 1, fontSize: 13, fontWeight: typography.weight.semibold, textAlign: 'left' },
  deptRank: { fontSize: 13, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  metric: {
    flex: 1,
    height: 72,
    borderRadius: METRIC_RADIUS,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'space-between',
  },
  metricValue: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  metricNumber: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: typography.weight.bold,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  metricUnit: { fontSize: 12 },
});
