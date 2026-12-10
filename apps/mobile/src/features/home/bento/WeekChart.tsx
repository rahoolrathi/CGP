import { palette, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, I18nManager, StyleSheet, Text, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { formatDay } from '../../../shared/dates';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import { CARD_RADIUS, cardSurface } from './tileStyle';

const MAX_BAR = 72;
/** The tallest bar is 125% of the goal, so the goal line sits at 80% of the height. */
const SCALE = 1.25;

export interface ChartDay {
  date: string;
  steps: number;
}

/** The last 7 days ending today: brand bars, today in gold, a dashed goal line. */
export function WeekChart({
  days,
  goal,
  onPress,
}: {
  days: ChartDay[];
  goal: number;
  /** Without it the chart is plain (on History itself). */
  onPress?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  const [grow] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const animation = Animated.timing(grow, {
      toValue: 1,
      duration: 650,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [grow, reduceMotion]);

  const top = goal * SCALE;
  const goalY = MAX_BAR - (goal / top) * MAX_BAR;
  const format = (n: number) => n.toLocaleString(i18n.language);
  const label = days
    .map((d) => `${formatDay(d.date, i18n.language, { weekday: 'long' })} ${format(d.steps)}`)
    .join(', ');

  return (
    <PressableScale
      onPress={onPress}
      disabled={!onPress}
      pressedScale={0.98}
      accessibilityRole={onPress ? 'button' : 'image'}
      accessibilityLabel={`${t('home.lastSevenDays')}: ${label}`}
      style={[styles.card, cardSurface(colors, scheme)]}
    >
      <View style={styles.plot} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <Svg width={width} height={MAX_BAR} style={StyleSheet.absoluteFill}>
            <Line
              x1={I18nManager.isRTL ? 30 : 0}
              x2={I18nManager.isRTL ? width : width - 30}
              y1={goalY}
              y2={goalY}
              stroke={colors.textMuted}
              strokeOpacity={0.5}
              strokeWidth={1}
              strokeDasharray="4 4"
            />
          </Svg>
        )}
        <Text style={[styles.goalLabel, { top: goalY - 7, color: colors.textMuted }]}>
          {t('setup.goal.thousands', { n: format(Math.round(goal / 100) / 10) })}
        </Text>
        <View style={styles.bars}>
          {days.map((day, i) => {
            const today = i === days.length - 1;
            const height = day.steps > 0 ? Math.max(6, Math.min(day.steps / top, 1) * MAX_BAR) : 4;
            return (
              <View key={day.date} style={styles.barSlot}>
                <Animated.View
                  style={[
                    styles.bar,
                    {
                      height,
                      backgroundColor:
                        day.steps === 0 ? colors.track : today ? palette.gold500 : colors.primary,
                      transform: [
                        {
                          translateY: grow.interpolate({
                            inputRange: [0, 1],
                            outputRange: [height / 2, 0],
                          }),
                        },
                        { scaleY: grow },
                      ],
                    },
                  ]}
                />
              </View>
            );
          })}
        </View>
      </View>
      <View style={styles.letters}>
        {days.map((day, i) => (
          <Text
            key={day.date}
            style={[
              styles.letter,
              {
                color: i === days.length - 1 ? colors.textPrimary : colors.textMuted,
                fontWeight: i === days.length - 1 ? '800' : '500',
              },
            ]}
          >
            {formatDay(day.date, i18n.language, { weekday: 'narrow' })}
          </Text>
        ))}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 120,
    borderRadius: CARD_RADIUS,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    justifyContent: 'space-between',
  },
  plot: { height: MAX_BAR },
  goalLabel: {
    position: 'absolute',
    end: 0,
    fontSize: 10,
    lineHeight: 12,
    fontWeight: typography.weight.bold,
  },
  bars: {
    position: 'absolute',
    start: 0,
    end: 30,
    bottom: 0,
    height: MAX_BAR,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  barSlot: { width: 20, height: MAX_BAR, justifyContent: 'flex-end' },
  bar: { width: 20, borderRadius: 6 },
  letters: { flexDirection: 'row', justifyContent: 'space-between', marginEnd: 30 },
  letter: { width: 20, textAlign: 'center', fontSize: 11, lineHeight: 14 },
});
