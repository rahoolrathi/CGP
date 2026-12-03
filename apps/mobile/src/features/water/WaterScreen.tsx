import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../shared/ui/BottomSheet';
import { Confetti } from '../../shared/ui/Confetti';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { PrimaryButton } from '../auth/ui/PrimaryButton';
import { suggestedWaterMl } from '../profile/data';
import { profileActions, useProfileState } from '../profile/data/profileStore';
import { Section, Stepper, Toggle, Row } from '../profile/ui/controls';
import { AMOUNT_RANGE, GOAL_RANGE, QUICK_AMOUNTS, totalMl, type WaterEntry } from './data';
import { waterActions, useWaterState } from './data/waterStore';
import { Bottle } from './ui/Bottle';

const iconFor = (ml: number): IconName => (ml <= 150 ? 'cup' : ml <= 300 ? 'glass' : 'bottle');

interface Notice {
  text: string;
  undo?: () => void;
  key: number;
}

export function WaterScreen() {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { data, status } = useWaterState();
  const { profile } = useProfileState();
  const [drop, setDrop] = useState(0);
  const [burst, setBurst] = useState(0);
  const [sheet, setSheet] = useState<'amount' | 'goal' | null>(null);
  const [sheetValue, setSheetValue] = useState(0);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    void waterActions.load();
    void profileActions.load();
  }, []);

  const format = (n: number) => n.toLocaleString(i18n.language);
  const shadow = scheme === 'dark' ? undefined : '0 6px 20px rgba(31, 78, 121, 0.08)';
  const header = (
    <ScreenHeader
      title={t('water.title')}
      end={
        <PressableScale
          onPress={() => {
            if (!data) return;
            setSheetValue(data.settings.goalMl);
            setSheet('goal');
          }}
          accessibilityRole="button"
          accessibilityLabel={t('water.goal')}
          style={[styles.headerButton, { backgroundColor: colors.surfaceMuted }]}
        >
          <Icon name="sliders" color={colors.primary} size={20} />
        </PressableScale>
      }
    />
  );

  const showNotice = useCallback((text: string, undo?: () => void) => {
    setNotice({ text, undo, key: Date.now() });
  }, []);

  if (!data) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {header}
        <View style={styles.skeletonWrap}>
          {[290, 92, 200].map((h, i) => (
            <View
              key={i}
              style={[styles.skeleton, { height: h, backgroundColor: colors.surfaceMuted }]}
            />
          ))}
          {status === 'error' ? (
            <PressableScale
              onPress={() => void waterActions.load(true)}
              accessibilityRole="button"
              style={styles.retry}
            >
              <Text style={{ color: colors.primary, fontWeight: typography.weight.bold }}>
                {t('common.retry')}
              </Text>
            </PressableScale>
          ) : null}
        </View>
      </View>
    );
  }

  const goal = data.settings.goalMl;
  const drank = totalMl(data.entries);
  const left = Math.max(goal - drank, 0);
  const reached = drank >= goal;
  const weekHit = data.week.filter((d) => d.ml >= d.goalMl).length;
  const suggested = suggestedWaterMl(profile?.details.weightKg ?? null);

  const add = async (ml: number) => {
    const before = drank;
    setDrop((n) => n + 1);
    const saved = await waterActions.add(ml);
    if (!saved) {
      showNotice(t('auth.errors.network'));
      return;
    }
    const hit = before < goal && before + ml >= goal;
    if (hit) setBurst((n) => n + 1);
    showNotice(hit ? t('water.goalReached') : t('water.added', { ml: format(ml) }), () => {
      void waterActions.remove(saved.id);
      setNotice(null);
    });
  };

  const remove = async (entry: WaterEntry) => {
    const ok = await waterActions.remove(entry.id);
    showNotice(ok ? t('water.removed', { ml: format(entry.ml) }) : t('auth.errors.network'));
  };

  const entries = [...data.entries].reverse();
  const maxWeek = Math.max(goal * 1.2, ...data.week.map((d) => d.ml));
  const isGoalSheet = sheet === 'goal';
  const range = isGoalSheet ? GOAL_RANGE : AMOUNT_RANGE;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {header}
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.hero, { backgroundColor: colors.surface, boxShadow: shadow }]}>
          <Bottle
            fill={drank / goal}
            drop={drop}
            background={colors.surface}
            label={t('water.a11y', {
              ml: format(drank),
              goal: format(goal),
              percent: Math.round((drank / goal) * 100),
            })}
          />
          <View style={styles.numbers}>
            <View>
              <View style={styles.bigRow}>
                <Text style={[styles.big, { color: colors.textPrimary }]}>{format(drank)}</Text>
                <Text style={[styles.unit, { color: colors.textSecondary }]}>{t('water.ml')}</Text>
              </View>
              <Text style={[styles.of, { color: colors.textSecondary }]}>
                {t('water.ofGoal', { goal: format(goal) })}
              </Text>
            </View>
            {reached ? (
              <View
                style={[
                  styles.doneChip,
                  { backgroundColor: scheme === 'dark' ? 'rgba(95,179,131,0.14)' : '#E3F1E8' },
                ]}
              >
                <Icon name="tick" color={colors.success} size={18} strokeWidth={2.8} />
                <Text style={[styles.doneText, { color: colors.success }]}>
                  {t('water.goalReached')}
                </Text>
              </View>
            ) : (
              <View
                style={[
                  styles.toGo,
                  { backgroundColor: scheme === 'dark' ? colors.surfaceMuted : palette.water100 },
                ]}
              >
                <Text
                  style={[
                    styles.toGoLabel,
                    { color: scheme === 'dark' ? palette.water300 : palette.water700 },
                  ]}
                >
                  {t('water.toGo')}
                </Text>
                <Text
                  style={[
                    styles.toGoValue,
                    { color: scheme === 'dark' ? palette.water300 : palette.water700 },
                  ]}
                >
                  {`${format(left)} ${t('water.ml')}`}
                </Text>
                <Text
                  style={[
                    styles.toGoSub,
                    { color: scheme === 'dark' ? colors.textSecondary : palette.water500 },
                  ]}
                >
                  {t('water.glasses', { count: Math.ceil(left / 250) })}
                </Text>
              </View>
            )}
            {data.streak > 0 ? (
              <View style={styles.streak}>
                <Icon name="flame" color="#B4500A" size={16} />
                <Text style={[styles.streakText, { color: colors.textSecondary }]}>
                  {t('water.streak', { count: data.streak })}
                </Text>
              </View>
            ) : null}
          </View>
          <Confetti
            burst={burst}
            originX={90}
            originY={130}
            colors={[palette.water400, palette.water500, palette.gold300, palette.maroon500]}
          />
        </View>

        <View style={styles.quick}>
          {QUICK_AMOUNTS.map((ml) => (
            <QuickButton
              key={ml}
              icon={iconFor(ml)}
              label={`${ml} ${t('water.ml')}`}
              a11y={t('water.addAmount', { ml })}
              onPress={() => void add(ml)}
            />
          ))}
          <QuickButton
            icon="plus"
            label={t('water.other')}
            a11y={t('water.addOther')}
            dashed
            onPress={() => {
              setSheetValue(330);
              setSheet('amount');
            }}
          />
        </View>

        <Section
          title={t('water.today')}
          aside={
            <Text style={[styles.count, { color: colors.textSecondary }]}>
              {format(entries.length)}
            </Text>
          }
        >
          {entries.length === 0 ? (
            <View style={styles.empty}>
              <Icon name="droplet" color={colors.textSecondary} size={18} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {t('water.empty')}
              </Text>
            </View>
          ) : (
            entries.map((entry, i) => (
              <View
                key={entry.id}
                style={[
                  styles.entry,
                  i > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: colors.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.entryIcon,
                    { backgroundColor: scheme === 'dark' ? colors.surfaceMuted : palette.water100 },
                  ]}
                >
                  <Icon name={iconFor(entry.ml)} color={palette.water500} size={18} />
                </View>
                <Text
                  style={[styles.entryMl, { color: colors.textPrimary }]}
                >{`${format(entry.ml)} ${t('water.ml')}`}</Text>
                <Text style={[styles.entryTime, { color: colors.textSecondary }]}>
                  {new Date(entry.at).toLocaleTimeString(i18n.language, {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
                <PressableScale
                  onPress={() => void remove(entry)}
                  accessibilityRole="button"
                  accessibilityLabel={t('water.remove', { ml: entry.ml })}
                  style={styles.entryRemove}
                >
                  <Icon name="close" color={colors.textSecondary} size={16} strokeWidth={2.4} />
                </PressableScale>
              </View>
            ))
          )}
        </Section>

        <Section
          title={t('water.week')}
          aside={<Text style={[styles.count, { color: colors.success }]}>{`${weekHit}/7`}</Text>}
        >
          <View
            style={styles.chart}
            accessible
            accessibilityLabel={t('water.weekA11y', { count: weekHit })}
          >
            <View
              style={[
                styles.goalLine,
                { bottom: (goal / maxWeek) * 84, borderColor: palette.water300 },
              ]}
            />
            {data.week.map((d) => {
              const today = d.date === data.date;
              return (
                <View key={d.date} style={styles.barCol}>
                  <View
                    style={[
                      styles.weekBar,
                      {
                        height: Math.max((d.ml / maxWeek) * 84, 6),
                        backgroundColor: today
                          ? palette.water500
                          : d.ml >= d.goalMl
                            ? palette.water400
                            : scheme === 'dark'
                              ? colors.surfaceMuted
                              : '#C9DFF3',
                      },
                    ]}
                  />
                </View>
              );
            })}
          </View>
          <View style={styles.days}>
            {data.week.map((d) => (
              <Text
                key={d.date}
                style={[
                  styles.day,
                  {
                    color: d.date === data.date ? colors.textPrimary : colors.textSecondary,
                    fontWeight:
                      d.date === data.date ? typography.weight.heavy : typography.weight.semibold,
                  },
                ]}
              >
                {new Date(`${d.date}T00:00:00Z`).toLocaleDateString(i18n.language, {
                  weekday: 'narrow',
                  timeZone: 'UTC',
                })}
              </Text>
            ))}
          </View>
        </Section>

        <Section>
          <Row
            icon="bell"
            label={t('water.reminders')}
            value={data.settings.reminders ? t('water.remindersOn') : t('water.remindersOff')}
            end={
              <Toggle
                value={data.settings.reminders}
                label={t('water.reminders')}
                onChange={(reminders) => void waterActions.saveSettings({ reminders })}
              />
            }
          />
        </Section>
      </ScrollView>

      <BottomSheet
        visible={sheet !== null}
        onClose={() => setSheet(null)}
        title={isGoalSheet ? t('water.goal') : t('water.addWater')}
      >
        <View style={styles.sheet}>
          <Stepper
            value={format(sheetValue)}
            unit={t('water.ml')}
            onMinus={() => setSheetValue((v) => Math.max(v - range.step, range.min))}
            onPlus={() => setSheetValue((v) => Math.min(v + range.step, range.max))}
            canMinus={sheetValue > range.min}
            canPlus={sheetValue < range.max}
            minusLabel={t('profile.less')}
            plusLabel={t('profile.more')}
          />
          {isGoalSheet ? (
            <PressableScale
              onPress={() => setSheetValue(suggested)}
              accessibilityRole="button"
              style={[styles.suggest, { borderColor: palette.water300 }]}
            >
              <Icon name="zap" color={palette.water500} size={16} />
              <Text
                style={[
                  styles.suggestText,
                  { color: scheme === 'dark' ? palette.water300 : palette.water700 },
                ]}
              >
                {profile?.details.weightKg
                  ? t('water.suggestedFor', {
                      ml: format(suggested),
                      kg: format(profile.details.weightKg),
                    })
                  : t('water.suggested', { ml: format(suggested) })}
              </Text>
            </PressableScale>
          ) : null}
          <PrimaryButton
            label={isGoalSheet ? t('water.saveGoal') : t('water.add')}
            onPress={() => {
              setSheet(null);
              if (isGoalSheet) {
                void waterActions
                  .saveSettings({ goalMl: sheetValue })
                  .then((ok) => showNotice(t(ok ? 'water.goalSaved' : 'auth.errors.network')));
              } else {
                void add(sheetValue);
              }
            }}
          />
        </View>
      </BottomSheet>

      <UndoBar notice={notice} bottom={insets.bottom + 20} onHide={() => setNotice(null)} />
    </View>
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
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={[
        styles.quickButton,
        dashed
          ? {
              backgroundColor: scheme === 'dark' ? colors.surfaceMuted : palette.water100,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: palette.water300,
            }
          : {
              backgroundColor: colors.surface,
              boxShadow: scheme === 'dark' ? undefined : '0 4px 14px rgba(31, 78, 121, 0.06)',
            },
      ]}
    >
      <Icon name={icon} color={palette.water500} size={26} />
      <Text
        style={[
          styles.quickLabel,
          { color: scheme === 'dark' ? palette.water300 : palette.water700 },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </PressableScale>
  );
}

/** Dark bar at the bottom with an optional Undo, hidden after 3 seconds. */
function UndoBar({
  notice,
  bottom,
  onHide,
}: {
  notice: Notice | null;
  bottom: number;
  onHide: () => void;
}) {
  const { t } = useTranslation();
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!notice) return;
    Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    timer.current = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(
        ({ finished }) => finished && onHide(),
      );
    }, 3000);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [notice, opacity, onHide]);

  if (!notice) return null;
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[
        styles.undoBar,
        {
          bottom,
          opacity,
          transform: [
            { translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
          ],
        },
      ]}
    >
      <Icon name="droplet" color={palette.water400} size={18} />
      <Text style={styles.undoText}>{notice.text}</Text>
      {notice.undo ? (
        <PressableScale onPress={notice.undo} accessibilityRole="button" style={styles.undoButton}>
          <Text style={styles.undoButtonText}>{t('water.undo')}</Text>
        </PressableScale>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  headerButton: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skeletonWrap: { padding: spacing.lg, gap: spacing.md },
  skeleton: { borderRadius: radius.lg, opacity: 0.6 },
  retry: { alignSelf: 'center', padding: spacing.md },
  hero: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    overflow: 'hidden',
  },
  numbers: { flex: 1, gap: 14 },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  big: {
    fontSize: 32,
    fontWeight: typography.weight.heavy,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  unit: { fontSize: 14, fontWeight: typography.weight.bold },
  of: { fontSize: 13, fontWeight: typography.weight.bold, textAlign: 'left' },
  toGo: { borderRadius: radius.md + 4, padding: 12, gap: 2 },
  toGoLabel: { fontSize: 12, fontWeight: typography.weight.bold, textAlign: 'left' },
  toGoValue: {
    fontSize: 18,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  toGoSub: { fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'left' },
  doneChip: {
    borderRadius: radius.md + 4,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  doneText: { fontSize: 14, fontWeight: typography.weight.heavy },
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
  quickLabel: { fontSize: 14, fontWeight: typography.weight.heavy },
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
  entryMl: {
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
  chart: { height: 84, flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  goalLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed' },
  barCol: { flex: 1, alignItems: 'center' },
  weekBar: { width: '100%', maxWidth: 26, borderRadius: 8 },
  days: { flexDirection: 'row', gap: 10 },
  day: { flex: 1, textAlign: 'center', fontSize: 12 },
  sheet: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, gap: spacing.lg },
  suggest: {
    alignSelf: 'center',
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  suggestText: { fontSize: 13, fontWeight: typography.weight.heavy },
  undoBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingStart: spacing.lg,
    paddingEnd: spacing.sm,
    minHeight: 52,
    borderRadius: radius.md + 4,
    backgroundColor: palette.neutral900,
    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.25)',
  },
  undoText: {
    flex: 1,
    color: palette.neutral0,
    fontSize: 14,
    fontWeight: typography.weight.semibold,
  },
  undoButton: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.12)',
    justifyContent: 'center',
  },
  undoButtonText: { color: palette.gold300, fontSize: 14, fontWeight: typography.weight.heavy },
});
