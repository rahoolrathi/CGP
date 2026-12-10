import { palette, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { DEFAULT_GOAL_KCAL, totalKcal } from '../../calories/data';
import { caloriesActions, useCaloriesState } from '../../calories/data/caloriesStore';
import { tourRef } from '../../tour/tourStore';
import { totalMl } from '../../water/data';
import { waterActions, useWaterState } from '../../water/data/waterStore';
import { CARD_RADIUS, cardSurface } from './tileStyle';

const QUICK_ML = 250;
const SEGMENTS = 10;

interface Palette {
  main: string;
  soft: string;
  track: string;
}

function useWaterColors(): Palette {
  const { scheme } = useTheme();
  return scheme === 'dark'
    ? { main: palette.water400, soft: '#1B2A38', track: '#24384A' }
    : { main: palette.water500, soft: palette.water100, track: '#D6E7F6' };
}

function useFoodColors(): Palette {
  const { colors, scheme } = useTheme();
  return scheme === 'dark'
    ? { main: colors.success, soft: '#1E2E24', track: '#28402F' }
    : { main: colors.success, soft: '#E8F3EC', track: '#D2E8DA' };
}

/** Water so far in litres, 10 segments to the goal, and + for 250 ml. */
export function WaterCard() {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const tint = useWaterColors();
  const { data } = useWaterState();

  useEffect(() => {
    void waterActions.load();
  }, []);

  const drank = data ? totalMl(data.entries) : 0;
  const goal = data?.settings.goalMl ?? 2_500;
  const litres = (ml: number) =>
    (ml / 1000).toLocaleString(i18n.language, { maximumFractionDigits: 2 });
  const filled = Math.min(SEGMENTS, Math.floor((drank / goal) * SEGMENTS + 1e-9));

  return (
    <Card
      icon="droplet"
      tint={tint}
      value={litres(drank)}
      of={`/ ${litres(goal)} ${t('home.units.l')}`}
      a11y={`${t('water.title')}: ${t('water.a11y', { ml: drank.toLocaleString(i18n.language), goal: goal.toLocaleString(i18n.language), percent: Math.round((drank / goal) * 100) })}`}
      onOpen={() => router.push('/water')}
      addLabel={t('home.a11y.addWater')}
      onAdd={() => void waterActions.add(QUICK_ML)}
      addDisabled={!data}
      addRef={tourRef('home.water')}
      surface={cardSurface(colors, scheme)}
    >
      <View style={styles.segments}>
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <View
            key={i}
            style={[styles.segment, { backgroundColor: i < filled ? tint.main : tint.track }]}
          />
        ))}
      </View>
    </Card>
  );
}

/** Calories eaten so far, a bar to the goal, and + to log food. */
export function FoodCard() {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const tint = useFoodColors();
  const { data } = useCaloriesState();

  useEffect(() => {
    void caloriesActions.load();
  }, []);

  const eaten = data ? totalKcal(data.entries) : 0;
  const goal = data?.settings.goalKcal ?? DEFAULT_GOAL_KCAL;
  const format = (n: number) => n.toLocaleString(i18n.language);
  const share = Math.min(eaten / goal, 1);

  return (
    <Card
      icon="utensils"
      tint={tint}
      value={format(eaten)}
      of={`/ ${format(goal)} ${t('home.units.kcal')}`}
      a11y={`${t('calories.title')}: ${t('calories.a11y', { kcal: format(eaten), goal: format(goal), percent: Math.round((eaten / goal) * 100) })}`}
      onOpen={() => router.push('/calories')}
      addLabel={t('home.a11y.logFood')}
      onAdd={() => router.push({ pathname: '/calories', params: { add: '1' } })}
      surface={cardSurface(colors, scheme)}
    >
      <View style={[styles.bar, { backgroundColor: tint.track }]}>
        <View style={[styles.barFill, { width: `${share * 100}%`, backgroundColor: tint.main }]} />
      </View>
    </Card>
  );
}

function Card({
  icon,
  tint,
  value,
  of,
  a11y,
  onOpen,
  addLabel,
  onAdd,
  addDisabled = false,
  addRef,
  surface,
  children,
}: {
  icon: IconName;
  tint: Palette;
  value: string;
  of: string;
  a11y: string;
  onOpen: () => void;
  addLabel: string;
  onAdd: () => void;
  addDisabled?: boolean;
  addRef?: ReturnType<typeof tourRef>;
  surface: object;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onOpen}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={[styles.card, surface]}
    >
      <View style={styles.top}>
        <View style={[styles.iconBubble, { backgroundColor: tint.soft }]}>
          <Icon name={icon} size={18} color={tint.main} />
        </View>
        <PressableScale
          ref={addRef}
          onPress={onAdd}
          disabled={addDisabled}
          pressedScale={0.9}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={addLabel}
          style={[styles.add, { backgroundColor: tint.main, opacity: addDisabled ? 0.5 : 1 }]}
        >
          <Icon name="plus" size={18} color={palette.neutral0} strokeWidth={3} />
        </PressableScale>
      </View>
      <View style={styles.valueRow}>
        <Text style={[styles.value, { color: colors.textPrimary }]} numberOfLines={1}>
          {value}
        </Text>
        <Text style={[styles.of, { color: colors.textMuted }]} numberOfLines={1}>
          {of}
        </Text>
      </View>
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    height: 120,
    borderRadius: CARD_RADIUS,
    padding: 14,
    justifyContent: 'space-between',
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  value: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: typography.weight.heavy,
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  of: { fontSize: 12, flexShrink: 1, fontVariant: ['tabular-nums'] },
  segments: { flexDirection: 'row', gap: 3 },
  segment: { flex: 1, height: 6, borderRadius: 3 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
});
