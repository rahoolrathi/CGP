import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { DEFAULT_GOAL_KCAL, totalKcal } from './data';
import { caloriesActions, useCaloriesState } from './data/caloriesStore';

/** Home "Today" tile: calories eaten so far, a thin progress bar, and + to log food. */
export function CaloriesTile({ style }: { style: ViewStyle }) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const { data } = useCaloriesState();

  useEffect(() => {
    void caloriesActions.load();
  }, []);

  const eaten = data ? totalKcal(data.entries) : 0;
  const goal = data?.settings.goalKcal ?? DEFAULT_GOAL_KCAL;
  const format = (n: number) => n.toLocaleString(i18n.language);
  const progress = Math.min(eaten / goal, 1);
  const track = scheme === 'dark' ? colors.surfaceMuted : palette.ember100;

  return (
    <PressableScale
      onPress={() => router.push('/calories')}
      accessibilityRole="button"
      accessibilityLabel={`${t('calories.title')}: ${t('calories.a11y', { kcal: format(eaten), goal: format(goal), percent: Math.round((eaten / goal) * 100) })}`}
      pressedScale={0.97}
      style={[styles.tile, style]}
    >
      <View style={styles.top}>
        <View style={[styles.icon, { backgroundColor: track }]}>
          <Icon name="flame" color={palette.ember500} size={18} />
        </View>
        <PressableScale
          onPress={() => router.push({ pathname: '/calories', params: { add: '1' } })}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('calories.addCalories')}
          style={[styles.add, { backgroundColor: palette.ember500 }]}
        >
          <Icon name="plus" color="#FFFFFF" size={16} strokeWidth={3} />
        </PressableScale>
      </View>
      <View style={styles.valueRow}>
        <Text style={[styles.value, { color: colors.textPrimary }]} numberOfLines={1}>
          {format(eaten)}
        </Text>
        <Text style={[styles.unit, { color: colors.textSecondary }]}>{t('calories.kcal')}</Text>
      </View>
      <View style={[styles.bar, { backgroundColor: track }]}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]}>
          <Svg width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="calTile" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={palette.ember600} />
                <Stop offset="1" stopColor={palette.ember400} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#calTile)" />
          </Svg>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  value: { fontSize: 20, fontWeight: typography.weight.bold, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 12 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 4 },
  fill: { height: '100%', borderRadius: 3, overflow: 'hidden' },
});
