import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../shared/ui/BottomSheet';
import { Confetti } from '../../shared/ui/Confetti';
import { ErrorState } from '../../shared/ui/ErrorState';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { Bone, BoneCard, Skeleton } from '../../shared/ui/Skeleton';
import { UndoBar, type UndoNotice } from '../../shared/ui/UndoBar';
import { useReduceMotion } from '../../shared/useReduceMotion';
import { PrimaryButton } from '../auth/ui/PrimaryButton';
import { Row, Section, Stepper, Toggle } from '../profile/ui/controls';
import {
  AMOUNT_RANGE,
  GOAL_RANGE,
  QUICK_ADDS,
  QUICK_CHIPS,
  totalKcal,
  type CalorieEntry,
  type CalorieKind,
} from './data';
import { caloriesActions, useCaloriesState } from './data/caloriesStore';
import { CalorieRing } from './ui/CalorieRing';
import { FadeUp, GrowBar } from './ui/motion';
import { useCountUp } from './ui/useCountUp';

const ICONS: Record<CalorieKind, IconName> = {
  drink: 'cup',
  snack: 'apple',
  meal: 'utensils',
  other: 'flame',
};
const GOAL_CHIPS = [1_800, 2_000, 2_200, 2_500] as const;
const CHART = 84;

export function CaloriesScreen() {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ add?: string }>();
  const { data, status } = useCaloriesState();
  const [burst, setBurst] = useState(0);
  // Opened from the Home tile's +: start on the add sheet.
  const [sheet, setSheet] = useState<'amount' | 'goal' | null>(
    params.add === '1' ? 'amount' : null,
  );
  const [sheetValue, setSheetValue] = useState(250);
  const [notice, setNotice] = useState<UndoNotice | null>(null);

  useEffect(() => {
    // Always refresh: the day may have rolled over since the Home tile loaded it.
    void caloriesActions.load(true);
  }, []);

  const dark = scheme === 'dark';
  const ink = dark ? palette.ember300 : palette.ember700;
  const soft = dark ? colors.surfaceMuted : palette.ember100;
  const format = (n: number) => n.toLocaleString(i18n.language);
  const eaten = data ? totalKcal(data.entries) : 0;
  const shown = useCountUp(eaten);

  const showNotice = useCallback((text: string, undo?: () => void) => {
    setNotice({ text, undo, key: Date.now() });
  }, []);

  const header = (
    <ScreenHeader
      title={t('calories.title')}
      end={
        <PressableScale
          onPress={() => {
            if (!data) return;
            setSheetValue(data.settings.goalKcal);
            setSheet('goal');
          }}
          accessibilityRole="button"
          accessibilityLabel={t('calories.goal')}
          style={[styles.headerButton, { backgroundColor: colors.surfaceMuted }]}
        >
          <Icon name="sliders" color={colors.primary} size={20} />
        </PressableScale>
      }
    />
  );

  if (!data) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {header}
        <View style={styles.pad}>
          {status === 'error' ? (
            <ErrorState
              message={t('calories.loadError')}
              onRetry={() => void caloriesActions.load(true)}
            />
          ) : (
            <CaloriesSkeleton />
          )}
        </View>
      </View>
    );
  }

  const goal = data.settings.goalKcal;
  const left = Math.max(goal - eaten, 0);
  const reached = eaten >= goal;
  const weekHit = data.week.filter((d) => d.kcal >= d.goalKcal).length;
  const shadow = dark ? undefined : '0 6px 20px rgba(180, 80, 10, 0.08)';
  const a11y = t('calories.a11y', {
    kcal: format(eaten),
    goal: format(goal),
    percent: Math.round((eaten / goal) * 100),
  });

  const add = async (kcal: number, kind: CalorieKind) => {
    const before = eaten;
    const saved = await caloriesActions.add(kcal, kind);
    if (!saved) {
      showNotice(t('auth.errors.network'));
      return;
    }
    const hit = before < goal && before + kcal >= goal;
    if (hit) setBurst((n) => n + 1);
    showNotice(hit ? t('calories.goalReached') : t('calories.added', { kcal: format(kcal) }), () => {
      void caloriesActions.remove(saved.id);
      setNotice(null);
    });
  };

  const remove = async (entry: CalorieEntry) => {
    const ok = await caloriesActions.remove(entry.id);
    showNotice(
      ok ? t('calories.removed', { kcal: format(entry.kcal) }) : t('auth.errors.network'),
    );
  };

  const entries = [...data.entries].reverse();
  const maxWeek = Math.max(goal * 1.2, ...data.week.map((d) => d.kcal));
  const isGoalSheet = sheet === 'goal';
  const range = isGoalSheet ? GOAL_RANGE : AMOUNT_RANGE;
  const chips = isGoalSheet ? GOAL_CHIPS : QUICK_CHIPS;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {header}
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <FadeUp style={[styles.hero, { backgroundColor: colors.surface, boxShadow: shadow }]}>
          <CalorieRing progress={shown / goal} reached={reached} label={a11y}>
            <Text style={[styles.percent, { color: colors.textPrimary }]}>
              {`${format(Math.round((shown / goal) * 100))}%`}
            </Text>
          </CalorieRing>
          <View style={styles.numbers}>
            <View>
              <View style={styles.bigRow}>
                <Text
                  style={[styles.big, { color: colors.textPrimary }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {format(shown)}
                </Text>
                <Text style={[styles.unit, { color: colors.textSecondary }]}>
                  {t('calories.kcal')}
                </Text>
              </View>
              <Text style={[styles.of, { color: colors.textSecondary }]}>
                {t('calories.ofGoal', { goal: format(goal) })}
              </Text>
            </View>
            {reached ? (
              <Pop>
                <View
                  style={[
                    styles.chip,
                    styles.doneChip,
                    { backgroundColor: dark ? 'rgba(95,179,131,0.14)' : '#E3F1E8' },
                  ]}
                >
                  <Icon name="tick" color={colors.success} size={18} strokeWidth={2.8} />
                  <Text style={[styles.doneText, { color: colors.success }]}>
                    {t('calories.goalReached')}
                  </Text>
                </View>
              </Pop>
            ) : (
              <View style={[styles.chip, { backgroundColor: soft }]}>
                <Text style={[styles.toGoLabel, { color: ink }]}>{t('calories.toGo')}</Text>
                <Text
                  style={[styles.toGoValue, { color: ink }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {`${format(left)} ${t('calories.kcal')}`}
                </Text>
              </View>
            )}
            {data.streak > 0 ? (
              <View style={styles.streak}>
                <Icon name="flame" color={palette.ember600} size={16} />
                <Text style={[styles.streakText, { color: colors.textSecondary }]}>
                  {t('calories.streak', { count: data.streak })}
                </Text>
              </View>
            ) : null}
          </View>
          <Confetti
            burst={burst}
            originX={94}
            originY={94}
            colors={[palette.ember400, palette.gold300, palette.maroon500, palette.gold500]}
          />
        </FadeUp>

        <FadeUp delay={80} style={styles.quick}>
          {QUICK_ADDS.map((q) => (
            <QuickButton
              key={q.kind}
              icon={ICONS[q.kind]}
              label={format(q.kcal)}
              a11y={t('calories.addAmount', { kcal: q.kcal })}
              onPress={() => void add(q.kcal, q.kind)}
            />
          ))}
          <QuickButton
            icon="plus"
            label={t('calories.other')}
            a11y={t('calories.addOther')}
            dashed
            onPress={() => {
              setSheetValue(250);
              setSheet('amount');
            }}
          />
        </FadeUp>

        <FadeUp delay={140}>
          <Section
            title={t('calories.today')}
            aside={
              <Text style={[styles.count, { color: colors.textSecondary }]}>
                {format(entries.length)}
              </Text>
            }
          >
            {entries.length === 0 ? (
              <View style={styles.empty}>
                <Icon name="flame" color={colors.textSecondary} size={18} />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  {t('calories.empty')}
                </Text>
              </View>
            ) : (
              entries.map((entry, i) => (
                <EntryRow
                  key={entry.localKey ?? entry.id}
                  entry={entry}
                  divider={i > 0}
                  time={new Date(entry.at).toLocaleTimeString(i18n.language, {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                  label={`${format(entry.kcal)} ${t('calories.kcal')}`}
                  removeLabel={t('calories.remove', { kcal: entry.kcal })}
                  onRemove={() => void remove(entry)}
                />
              ))
            )}
          </Section>
        </FadeUp>

        <FadeUp delay={200}>
          <Section
            title={t('calories.week')}
            aside={<Text style={[styles.count, { color: colors.success }]}>{`${weekHit}/7`}</Text>}
          >
            <View
              style={styles.chart}
              accessible
              accessibilityLabel={t('calories.weekA11y', { count: weekHit })}
            >
              <View
                style={[
                  styles.goalLine,
                  { bottom: (goal / maxWeek) * CHART, borderColor: palette.ember300 },
                ]}
              />
              {data.week.map((d, i) => {
                const today = d.date === data.date;
                return (
                  <View key={d.date} style={styles.barCol}>
                    <GrowBar
                      index={i}
                      style={[
                        styles.weekBar,
                        {
                          height: Math.max((d.kcal / maxWeek) * CHART, 6),
                          backgroundColor: today
                            ? reached
                              ? palette.gold500
                              : palette.ember500
                            : d.kcal >= d.goalKcal
                              ? palette.ember400
                              : dark
                                ? colors.surfaceMuted
                                : palette.ember200,
                        },
                      ]}
                    />
                  </View>
                );
              })}
            </View>
            <View style={styles.days}>
              {data.week.map((d) => {
                const today = d.date === data.date;
                return (
                  <Text
                    key={d.date}
                    style={[
                      styles.day,
                      {
                        color: today ? colors.textPrimary : colors.textSecondary,
                        fontWeight: today ? typography.weight.heavy : typography.weight.semibold,
                      },
                    ]}
                  >
                    {new Date(`${d.date}T00:00:00Z`).toLocaleDateString(i18n.language, {
                      weekday: 'narrow',
                      timeZone: 'UTC',
                    })}
                  </Text>
                );
              })}
            </View>
          </Section>
        </FadeUp>

        <FadeUp delay={260}>
          <Section>
            <Row
              icon="bell"
              label={t('calories.reminders')}
              value={data.settings.reminders ? t('calories.remindersOn') : t('calories.remindersOff')}
              end={
                <Toggle
                  value={data.settings.reminders}
                  label={t('calories.reminders')}
                  onChange={(reminders) => void caloriesActions.saveSettings({ reminders })}
                />
              }
            />
          </Section>
        </FadeUp>
      </ScrollView>

      <BottomSheet
        visible={sheet !== null}
        onClose={() => setSheet(null)}
        title={isGoalSheet ? t('calories.goal') : t('calories.addCalories')}
      >
        <View style={styles.sheet}>
          <Stepper
            value={format(sheetValue)}
            unit={t('calories.kcal')}
            onMinus={() => setSheetValue((v) => Math.max(v - range.step, range.min))}
            onPlus={() => setSheetValue((v) => Math.min(v + range.step, range.max))}
            canMinus={sheetValue > range.min}
            canPlus={sheetValue < range.max}
            minusLabel={t('profile.less')}
            plusLabel={t('profile.more')}
          />
          <View style={styles.chips}>
            {chips.map((v) => {
              const on = sheetValue === v;
              return (
                <PressableScale
                  key={v}
                  onPress={() => setSheetValue(v)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${format(v)} ${t('calories.kcal')}`}
                  style={[
                    styles.pick,
                    {
                      backgroundColor: on ? soft : colors.surface,
                      borderColor: on ? palette.ember300 : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.pickText, { color: on ? ink : colors.textSecondary }]}>
                    {format(v)}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
          <PrimaryButton
            label={isGoalSheet ? t('calories.saveGoal') : t('calories.add')}
            onPress={() => {
              setSheet(null);
              if (isGoalSheet) {
                void caloriesActions
                  .saveSettings({ goalKcal: sheetValue })
                  .then((ok) => showNotice(t(ok ? 'calories.goalSaved' : 'auth.errors.network')));
              } else {
                void add(sheetValue, 'other');
              }
            }}
          />
        </View>
      </BottomSheet>

      <UndoBar
        notice={notice}
        bottom={insets.bottom + 20}
        onHide={() => setNotice(null)}
        icon="flame"
        iconColor={palette.ember300}
      />
    </View>
  );
}

/** Springs its content in when it first appears (the "Goal reached" chip). */
function Pop({ children }: { children: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(reduceMotion ? 1 : 0.7));
  useEffect(() => {
    if (reduceMotion) return;
    const animation = Animated.spring(scale, {
      toValue: 1,
      speed: 18,
      bounciness: 10,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, scale]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}

function EntryRow({
  entry,
  divider,
  time,
  label,
  removeLabel,
  onRemove,
}: {
  entry: CalorieEntry;
  divider: boolean;
  time: string;
  label: string;
  removeLabel: string;
  onRemove: () => void;
}) {
  const { colors, scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  // Only rows added on this screen slide in; the list that loads with the screen stays put.
  const fresh = entry.localKey !== undefined && !reduceMotion;
  const [enter] = useState(() => new Animated.Value(fresh ? 0 : 1));

  useEffect(() => {
    if (!fresh) return;
    const animation = Animated.timing(enter, {
      toValue: 1,
      duration: 600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [fresh, enter]);

  return (
    <Animated.View
      style={[
        styles.entry,
        divider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
        {
          opacity: enter,
          transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }],
        },
      ]}
    >
      <View
        style={[
          styles.entryIcon,
          { backgroundColor: scheme === 'dark' ? colors.surfaceMuted : palette.ember100 },
        ]}
      >
        <Icon name={ICONS[entry.kind]} color={palette.ember500} size={18} />
      </View>
      <Text style={[styles.entryKcal, { color: colors.textPrimary }]}>{label}</Text>
      <Text style={[styles.entryTime, { color: colors.textSecondary }]}>{time}</Text>
      <PressableScale
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={removeLabel}
        style={styles.entryRemove}
      >
        <Icon name="close" color={colors.textSecondary} size={16} strokeWidth={2.4} />
      </PressableScale>
    </Animated.View>
  );
}

function QuickButton({
  icon,
  label,
  a11y,
  onPress,
  dashed,
}: {
  icon: IconName;
  label: string;
  a11y: string;
  onPress: () => void;
  dashed?: boolean;
}) {
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={[
        styles.quickButton,
        dashed
          ? {
              backgroundColor: dark ? colors.surfaceMuted : palette.ember100,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: palette.ember300,
            }
          : {
              backgroundColor: colors.surface,
              boxShadow: dark ? undefined : '0 4px 14px rgba(180, 80, 10, 0.07)',
            },
      ]}
    >
      <Icon name={icon} color={palette.ember500} size={26} />
      <Text
        style={[styles.quickLabel, { color: dark ? palette.ember300 : palette.ember700 }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </PressableScale>
  );
}

/** Calories while it loads: ring and totals, the quick-add buttons, then today's log. */
function CaloriesSkeleton() {
  return (
    <Skeleton style={styles.skWrap}>
      <BoneCard style={styles.skHero}>
        <Bone w={156} h={156} r={78} />
        <View style={styles.skLines}>
          <Bone w="75%" h={34} />
          <Bone w="50%" h={12} />
          <Bone w="80%" h={56} r={16} />
        </View>
      </BoneCard>
      <View style={styles.quick}>
        {[0, 1, 2, 3].map((i) => (
          <Bone key={i} h={92} r={20} style={styles.skLines} />
        ))}
      </View>
      <BoneCard>
        <Bone w="35%" h={14} />
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.skEntry}>
            <Bone w={36} h={36} r={12} />
            <Bone w="30%" h={13} style={styles.skLines} />
            <Bone w={48} h={11} />
          </View>
        ))}
      </BoneCard>
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.lg },
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
  headerButton: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skWrap: { gap: spacing.md },
  skHero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  skLines: { flex: 1, gap: 10 },
  skEntry: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hero: {
    borderRadius: radius.xl,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    overflow: 'hidden',
  },
  percent: {
    fontSize: 22,
    fontWeight: typography.weight.heavy,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  numbers: { flex: 1, minWidth: 0, gap: 12 },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  big: {
    flexShrink: 1,
    fontSize: 32,
    fontWeight: typography.weight.heavy,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  unit: { fontSize: 14, fontWeight: typography.weight.bold },
  of: { fontSize: 13, fontWeight: typography.weight.bold, textAlign: 'left' },
  chip: { borderRadius: radius.md + 4, padding: 12, gap: 2 },
  doneChip: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  doneText: { fontSize: 14, fontWeight: typography.weight.heavy },
  toGoLabel: { fontSize: 12, fontWeight: typography.weight.bold, textAlign: 'left' },
  toGoValue: {
    fontSize: 18,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  streakText: { fontSize: 12, fontWeight: typography.weight.bold },
  quick: { flexDirection: 'row', gap: spacing.sm },
  quickButton: {
    flex: 1,
    height: 92,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  quickLabel: { fontSize: 14, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  count: { fontSize: 13, fontWeight: typography.weight.heavy },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: spacing.md,
  },
  emptyText: { fontSize: 14, fontWeight: typography.weight.semibold },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  entryIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryKcal: {
    flex: 1,
    fontSize: 15,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  entryTime: {
    fontSize: 13,
    fontWeight: typography.weight.semibold,
    fontVariant: ['tabular-nums'],
  },
  entryRemove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chart: { height: CHART, flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  goalLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed' },
  barCol: { flex: 1, alignItems: 'center' },
  weekBar: { width: '100%', maxWidth: 26, borderRadius: 8 },
  days: { flexDirection: 'row', gap: 10 },
  day: { flex: 1, textAlign: 'center', fontSize: 12 },
  sheet: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, gap: spacing.lg },
  chips: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  pick: {
    minWidth: 56,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickText: { fontSize: 13, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
});
