import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../shared/ui/BottomSheet';
import { Confetti } from '../../shared/ui/Confetti';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { UndoBar, type UndoNotice } from '../../shared/ui/UndoBar';
import { PrimaryButton } from '../auth/ui/PrimaryButton';
import { suggestedWaterMl } from '../profile/data';
import { profileActions, useProfileState } from '../profile/data/profileStore';
import { Section, Stepper } from '../profile/ui/controls';
import {
  AMOUNT_RANGE,
  GOAL_RANGE,
  QUICK_AMOUNTS,
  totalMl,
  waterRepository,
  type WaterEntry,
} from './data';
import { waterActions, useWaterState } from './data/waterStore';
import { Bottle } from './ui/Bottle';
import { Bone, BoneCard, Skeleton } from '../../shared/ui/Skeleton';
import { ErrorState } from '../../shared/ui/ErrorState';
import { formatDay } from '../../shared/dates';
import { DayBar } from '../../shared/tracker/DayBar';
import { ReminderCard } from '../../shared/tracker/ReminderCard';
import {
  HistoryCard,
  type TrackedDay,
  type TrackerPalette,
} from '../../shared/tracker/HistoryCard';
import { useCachedLoad, useDayBrowser } from '../../shared/tracker/useDayBrowser';
import { tourRef, tourScrollRef } from '../tour/tourStore';

const iconFor = (ml: number): IconName => (ml <= 150 ? 'cup' : ml <= 300 ? 'glass' : 'bottle');

const loadDay = (date: string) => waterRepository.day(date);
const loadHistory = async (from: string, to: string): Promise<TrackedDay[]> =>
  (await waterRepository.history(from, to)).map((d) => ({
    date: d.date,
    value: d.ml,
    goal: d.goalMl,
  }));
const TINT: TrackerPalette = {
  strong: palette.water500,
  mid: palette.water400,
  soft: '#C9DFF3',
  line: palette.water300,
  ink: palette.water700,
};

export function WaterScreen() {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { data, status } = useWaterState();
  const { profile } = useProfileState();
  const [drop, setDrop] = useState(0);
  const [burst, setBurst] = useState(0);
  const [sheet, setSheet] = useState<'amount' | 'goal' | 'edit' | null>(null);
  const [editing, setEditing] = useState<WaterEntry | null>(null);
  const [sheetValue, setSheetValue] = useState(0);
  const [notice, setNotice] = useState<UndoNotice | null>(null);
  const browser = useDayBrowser(data?.date);
  const past = useCachedLoad(browser.isToday ? null : browser.date, loadDay);

  useEffect(() => {
    void waterActions.load();
    void profileActions.load();
  }, []);

  const format = (n: number) => n.toLocaleString(i18n.language);
  const shadow = scheme === 'dark' ? undefined : '0 6px 20px rgba(31, 78, 121, 0.08)';
  const header = (
    <ScreenHeader
      title={t('water.title')}
      onBack={browser.handleBack}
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
          {status === 'error' ? null : <WaterSkeleton />}
          {status === 'error' ? (
            <ErrorState
              message={t('water.loadError')}
              onRetry={() => void waterActions.load(true)}
            />
          ) : null}
        </View>
      </View>
    );
  }

  const isToday = browser.isToday;
  const date = browser.date ?? data.date;
  const todayMl = totalMl(data.entries);
  const goal = isToday ? data.settings.goalMl : (past.data?.goalMl ?? data.settings.goalMl);
  const drank = isToday ? todayMl : (past.data?.ml ?? 0);
  const left = Math.max(goal - drank, 0);
  const reached = drank >= goal;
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

  const openEdit = (entry: WaterEntry) => {
    setEditing(entry);
    setSheetValue(entry.ml);
    setSheet('edit');
  };

  const entries = [...(isToday ? data.entries : (past.data?.entries ?? []))].reverse();
  const dayTitle = isToday
    ? t('water.today')
    : formatDay(date, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' });
  const isGoalSheet = sheet === 'goal';
  const isEditSheet = sheet === 'edit';
  const range = isGoalSheet ? GOAL_RANGE : AMOUNT_RANGE;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {header}
      <ScrollView
        ref={tourScrollRef('water')}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <DayBar
          date={date}
          today={data.date}
          canGoBack={browser.canGoBack}
          canGoForward={browser.canGoForward}
          onStep={browser.step}
          onToday={browser.backToToday}
          accent={scheme === 'dark' ? palette.water300 : palette.water700}
          accentSoft={scheme === 'dark' ? colors.surfaceMuted : palette.water100}
        />
        <View
          ref={tourRef('water.hero')}
          collapsable={false}
          style={[styles.hero, { backgroundColor: colors.surface, boxShadow: shadow }]}
        >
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
                  {isToday ? t('water.toGo') : t('tracker.shortBy')}
                </Text>
                <Text
                  style={[
                    styles.toGoValue,
                    { color: scheme === 'dark' ? palette.water300 : palette.water700 },
                  ]}
                >
                  {`${format(left)} ${t('water.ml')}`}
                </Text>
                {isToday ? (
                  <Text
                    style={[
                      styles.toGoSub,
                      { color: scheme === 'dark' ? colors.textSecondary : palette.water500 },
                    ]}
                  >
                    {t('water.glasses', { count: Math.ceil(left / 250) })}
                  </Text>
                ) : null}
              </View>
            )}
            {isToday && data.streak > 0 ? (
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

        {isToday ? (
          <View ref={tourRef('water.quick')} collapsable={false} style={styles.quick}>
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
        ) : null}

        <Section
          title={dayTitle}
          aside={
            <Text style={[styles.count, { color: colors.textSecondary }]}>
              {format(entries.length)}
            </Text>
          }
        >
          {!isToday && past.status === 'error' ? (
            <ErrorState compact message={t('tracker.loadError')} onRetry={past.retry} />
          ) : !isToday && past.status === 'loading' ? (
            <Skeleton>
              {[0, 1].map((i) => (
                <View key={i} style={styles.skEntry}>
                  <Bone w={36} h={36} r={12} />
                  <Bone w="30%" h={13} style={styles.skLines} />
                  <Bone w={48} h={11} />
                </View>
              ))}
            </Skeleton>
          ) : entries.length === 0 ? (
            <View style={styles.empty}>
              <Icon name="droplet" color={colors.textSecondary} size={18} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {isToday ? t('water.empty') : t('tracker.nothingLogged')}
              </Text>
            </View>
          ) : (
            <ScrollView
              style={styles.list}
              nestedScrollEnabled
              showsVerticalScrollIndicator={entries.length > 5}
            >
              {entries.map((entry, i) => {
                const canEdit = isToday && !entry.id.startsWith('local-');
                const amount = `${format(entry.ml)} ${t('water.ml')}`;
                const time = new Date(entry.at).toLocaleTimeString(i18n.language, {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <PressableScale
                    key={entry.id}
                    onPress={canEdit ? () => openEdit(entry) : undefined}
                    disabled={!canEdit}
                    pressedScale={0.98}
                    accessibilityRole={canEdit ? 'button' : undefined}
                    accessibilityLabel={`${amount}, ${time}`}
                    accessibilityHint={canEdit ? t('water.edit') : undefined}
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
                        {
                          backgroundColor:
                            scheme === 'dark' ? colors.surfaceMuted : palette.water100,
                        },
                      ]}
                    >
                      <Icon name={iconFor(entry.ml)} color={palette.water500} size={18} />
                    </View>
                    <Text style={[styles.entryMl, { color: colors.textPrimary }]}>{amount}</Text>
                    <Text style={[styles.entryTime, { color: colors.textSecondary }]}>{time}</Text>
                    {canEdit ? (
                      <View style={[styles.editBadge, { backgroundColor: colors.surfaceMuted }]}>
                        <Icon
                          name="pencil"
                          color={colors.textSecondary}
                          size={15}
                          strokeWidth={2.2}
                        />
                      </View>
                    ) : (
                      <View style={styles.entryEnd} />
                    )}
                  </PressableScale>
                );
              })}
            </ScrollView>
          )}
        </Section>

        <HistoryCard
          today={data.date}
          selected={date}
          todayValue={todayMl}
          goal={data.settings.goalMl}
          load={loadHistory}
          onPick={browser.goTo}
          format={format}
          unit={t('water.ml')}
          tint={TINT}
        />

        <ReminderCard
          kind="water"
          enabled={data.settings.reminders}
          times={data.settings.reminderTimes}
          tint={TINT}
          onSave={waterActions.saveSettings}
          onError={showNotice}
        />
      </ScrollView>

      <BottomSheet
        visible={sheet !== null}
        onClose={() => setSheet(null)}
        title={
          isGoalSheet ? t('water.goal') : isEditSheet ? t('water.editEntry') : t('water.addWater')
        }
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
            label={
              isGoalSheet ? t('water.saveGoal') : isEditSheet ? t('water.save') : t('water.add')
            }
            onPress={() => {
              setSheet(null);
              if (isEditSheet) {
                if (editing)
                  void waterActions
                    .edit(editing.id, sheetValue)
                    .then((ok) => showNotice(t(ok ? 'water.updated' : 'auth.errors.network')));
              } else if (isGoalSheet) {
                void waterActions
                  .saveSettings({ goalMl: sheetValue })
                  .then((ok) => showNotice(t(ok ? 'water.goalSaved' : 'auth.errors.network')));
              } else {
                void add(sheetValue);
              }
            }}
          />
          {isEditSheet && editing ? (
            <PressableScale
              onPress={() => {
                setSheet(null);
                void remove(editing);
              }}
              accessibilityRole="button"
              accessibilityLabel={t('water.remove', { ml: editing.ml })}
              style={styles.deleteLink}
            >
              <Icon name="trash" color={colors.danger} size={18} />
              <Text style={[styles.deleteText, { color: colors.danger }]}>{t('water.delete')}</Text>
            </PressableScale>
          ) : null}
        </View>
      </BottomSheet>

      <UndoBar
        notice={notice}
        bottom={insets.bottom + 20}
        onHide={() => setNotice(null)}
        icon="droplet"
        iconColor={palette.water400}
      />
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

/** Water while it loads: bottle and totals, the quick-add buttons, then today's log. */
function WaterSkeleton() {
  return (
    <Skeleton style={styles.skeletonWrap}>
      <BoneCard style={styles.skHero}>
        <Bone w={96} h={200} r={28} />
        <View style={styles.skLines}>
          <Bone w="75%" h={34} />
          <Bone w="50%" h={12} />
          <Bone w="60%" h={44} r={14} />
          <Bone w="40%" h={22} r={11} />
        </View>
      </BoneCard>
      <View style={styles.quick}>
        {[0, 1, 2].map((i) => (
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
  content: { padding: spacing.lg, gap: spacing.md },
  headerButton: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skeletonWrap: { padding: spacing.lg, gap: spacing.md },
  skHero: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  skLines: { flex: 1, gap: 10 },
  skEntry: { flexDirection: 'row', alignItems: 'center', gap: 12 },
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
  editBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { maxHeight: 5.5 * 52 },
  deleteLink: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: -spacing.sm,
  },
  deleteText: { fontSize: 15, fontWeight: typography.weight.bold },
  entryEnd: { width: 4 },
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
});
