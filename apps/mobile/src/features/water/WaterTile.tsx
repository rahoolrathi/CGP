import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { tourRef } from '../tour/tourStore';
import { totalMl } from './data';
import { waterActions, useWaterState } from './data/waterStore';

const QUICK_ML = 250;

/** Home "Today" tile: water so far with a thin progress bar and a one-tap +250 ml. */
export function WaterTile({ style }: { style: ViewStyle }) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const { data } = useWaterState();

  useEffect(() => {
    void waterActions.load();
  }, []);

  const drank = data ? totalMl(data.entries) : 0;
  const goal = data?.settings.goalMl ?? 2_500;
  const format = (n: number) => n.toLocaleString(i18n.language);
  const progress = Math.min(drank / goal, 1);
  const track = scheme === 'dark' ? colors.surfaceMuted : palette.water100;

  return (
    <PressableScale
      onPress={() => router.push('/water')}
      accessibilityRole="button"
      accessibilityLabel={`${t('water.title')}: ${t('water.a11y', { ml: format(drank), goal: format(goal), percent: Math.round((drank / goal) * 100) })}`}
      pressedScale={0.97}
      style={[styles.tile, style]}
    >
      <View style={styles.top}>
        <View style={[styles.icon, { backgroundColor: track }]}>
          <Icon name="droplet" color={palette.water500} size={18} />
        </View>
        <PressableScale
          ref={tourRef('home.water')}
          onPress={() => void waterActions.add(QUICK_ML)}
          disabled={!data}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('water.addAmount', { ml: QUICK_ML })}
          style={[styles.add, { backgroundColor: palette.water500 }]}
        >
          <Icon name="plus" color="#FFFFFF" size={16} strokeWidth={3} />
        </PressableScale>
      </View>
      <View style={styles.valueRow}>
        <Text style={[styles.value, { color: colors.textPrimary }]} numberOfLines={1}>
          {format(drank)}
        </Text>
        <Text style={[styles.unit, { color: colors.textSecondary }]}>{t('water.ml')}</Text>
      </View>
      <View style={[styles.bar, { backgroundColor: track }]}>
        <View
          style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: palette.water500 }]}
        />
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
  fill: { height: '100%', borderRadius: 3 },
});
