import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { AppText } from '../../shared/ui/AppText';
import { useReduceMotion } from '../../shared/useReduceMotion';

const CHART_HEIGHT = 132;
const BAR_WIDTH = 24;
/** Space under the bars for the weekday labels. */
const LABEL_SPACE = 24;

export interface WeekDay {
  date: string;
  steps: number;
}

/** Last 7 days as rounded bars with a dashed goal line. Gold bars reached the goal; today is highlighted. */
export function WeekBars({ days, goal }: { days: WeekDay[]; goal: number }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const [grow] = useState(() => new Animated.Value(0));

  const max = Math.max(goal * 1.15, ...days.map((d) => d.steps));
  const total = days.reduce((sum, d) => sum + d.steps, 0);
  const average = days.length ? Math.round(total / days.length) : 0;
  const goalOffset = (goal / max) * CHART_HEIGHT;
  const format = (n: number) => n.toLocaleString(i18n.language);

  useEffect(() => {
    if (reduceMotion) {
      grow.setValue(1);
      return;
    }
    grow.setValue(0);
    Animated.timing(grow, {
      toValue: 1,
      duration: 700,
      delay: 150,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [days, reduceMotion, grow]);

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <AppText variant="title" style={styles.title}>
          {t('home.week.title')}
        </AppText>
        <View style={styles.summary}>
          <AppText variant="caption" tone="secondary">
            {t('home.week.average')}
          </AppText>
          <AppText style={styles.summaryValue}>{format(average)}</AppText>
        </View>
      </View>

      <View style={styles.chart}>
        <View
          style={[styles.goalLine, { bottom: goalOffset + LABEL_SPACE, borderColor: colors.coin }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
        {days.map((day, index) => {
          const isToday = index === days.length - 1;
          const reached = day.steps >= goal;
          const height = Math.max(BAR_WIDTH / 2, (day.steps / max) * CHART_HEIGHT);
          const weekday = new Date(`${day.date}T12:00:00Z`).toLocaleDateString(i18n.language, {
            weekday: 'short',
            timeZone: 'Asia/Qatar',
          });
          const fill = reached ? colors.coin : isToday ? colors.primary : colors.primaryMuted;

          return (
            <View
              key={day.date}
              style={styles.column}
              accessible
              accessibilityLabel={`${weekday}: ${format(day.steps)}`}
            >
              <View style={styles.barArea}>
                <Animated.View
                  style={[
                    styles.bar,
                    {
                      height,
                      backgroundColor: fill,
                      transform: [{ scaleY: grow }],
                    },
                  ]}
                />
              </View>
              <AppText
                variant="caption"
                tone={isToday ? 'brand' : 'secondary'}
                style={isToday ? styles.todayLabel : undefined}
              >
                {weekday}
              </AppText>
            </View>
          );
        })}
      </View>

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <AppText variant="caption" tone="secondary">
          {t('home.week.total')}
        </AppText>
        <AppText style={styles.footerValue}>
          {t('home.week.steps', { count: total, formatted: format(total) })}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  title: { fontWeight: typography.weight.bold },
  summary: { alignItems: 'flex-end' },
  summaryValue: {
    fontSize: 17,
    fontWeight: typography.weight.bold,
    fontVariant: ['tabular-nums'],
  },
  chart: {
    height: CHART_HEIGHT + LABEL_SPACE,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  goalLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    opacity: 0.8,
  },
  column: { flex: 1, alignItems: 'center', gap: spacing.xs },
  barArea: { height: CHART_HEIGHT, justifyContent: 'flex-end' },
  bar: {
    width: BAR_WIDTH,
    borderRadius: radius.sm,
    transformOrigin: 'bottom',
  },
  todayLabel: { fontWeight: typography.weight.bold },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerValue: { fontWeight: typography.weight.semibold, fontVariant: ['tabular-nums'] },
});
