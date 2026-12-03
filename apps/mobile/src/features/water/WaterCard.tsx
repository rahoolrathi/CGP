import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { ProgressRing } from '../../shared/ui/ProgressRing';
import { totalMl } from './data';
import { waterActions, useWaterState } from './data/waterStore';

/** Home card: today's water with a one-tap +250 ml. */
export function WaterCard({ style }: { style: ViewStyle }) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const { data } = useWaterState();

  useEffect(() => {
    void waterActions.load();
  }, []);

  const drank = data ? totalMl(data.entries) : 0;
  const goal = data?.settings.goalMl ?? 2_500;
  const format = (n: number) => n.toLocaleString(i18n.language);

  return (
    <PressableScale
      onPress={() => router.push('/water')}
      accessibilityRole="button"
      accessibilityLabel={`${t('water.title')}: ${t('water.a11y', { ml: format(drank), goal: format(goal), percent: Math.round((drank / goal) * 100) })}`}
      pressedScale={0.98}
      style={[styles.card, style]}
    >
      <ProgressRing
        size={56}
        stroke={5}
        progress={drank / goal}
        track={scheme === 'dark' ? colors.surfaceMuted : palette.water100}
        color={palette.water500}
      >
        <Icon name="droplet" color={palette.water500} size={22} />
      </ProgressRing>
      <View style={styles.text}>
        <Text style={[styles.title, { color: colors.textSecondary }]}>{t('water.title')}</Text>
        <View style={styles.row}>
          <Text style={[styles.value, { color: colors.textPrimary }]}>{format(drank)}</Text>
          <Text
            style={[styles.goal, { color: colors.textSecondary }]}
          >{`/ ${format(goal)} ${t('water.ml')}`}</Text>
        </View>
      </View>
      <PressableScale
        onPress={() => void waterActions.add(250)}
        disabled={!data}
        accessibilityRole="button"
        accessibilityLabel={t('water.addAmount', { ml: 250 })}
        style={[styles.add, { backgroundColor: palette.water500 }]}
      >
        <Icon name="plus" color="#FFFFFF" size={18} strokeWidth={2.8} />
        <Text style={styles.addText}>250</Text>
      </PressableScale>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    borderRadius: radius.xl,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 13, fontWeight: typography.weight.bold, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  value: { fontSize: 22, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  goal: { fontSize: 13, fontWeight: typography.weight.semibold },
  add: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addText: { color: '#FFFFFF', fontSize: 15, fontWeight: typography.weight.heavy },
});
