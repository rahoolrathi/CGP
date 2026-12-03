import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../../shared/ui/BottomSheet';
import { CoinIcon } from '../../../shared/ui/CoinIcon';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { formatDay } from '../../../shared/dates';
import { formatMetric, goalShare, metricValue, reachedGoal } from '../data/logic';
import type { Badge, HistoryDay, MetricGoals, StreakSummary } from '../data/model';
import { badgeShare, Medal } from './BadgesSection';
import { ProgressRing } from '../../../shared/ui/ProgressRing';

function SheetButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.button, { backgroundColor: colors.primary }]}
    >
      <Text style={[styles.buttonText, { color: colors.onPrimary }]}>{label}</Text>
    </PressableScale>
  );
}

interface DaySheetProps {
  date: string | null;
  day: HistoryDay | undefined;
  goals: MetricGoals;
  onClose: () => void;
}

/** One day in detail: the step ring and the other metrics. */
export function DaySheet({ date, day, goals, onClose }: DaySheetProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors, scheme } = useTheme();
  const reached = reachedGoal(day, goals);
  const stats: { key: 'distance' | 'active' | 'calories'; icon: IconName }[] = [
    { key: 'distance', icon: 'route' },
    { key: 'active', icon: 'timer' },
    { key: 'calories', icon: 'flame' },
  ];

  return (
    <BottomSheet
      visible={date !== null}
      onClose={onClose}
      title={date ? formatDay(date, lang, { weekday: 'long', day: 'numeric', month: 'long' }) : ''}
    >
      <ScrollView contentContainerStyle={styles.body} bounces={false}>
        <View style={styles.center}>
          <ProgressRing
            size={168}
            stroke={14}
            progress={goalShare(day, goals)}
            track={scheme === 'dark' ? colors.surfaceMuted : palette.maroon50}
            color={reached ? palette.gold500 : colors.primary}
          >
            <Text style={[styles.big, { color: colors.textPrimary }]}>
              {(day?.steps ?? 0).toLocaleString(lang)}
            </Text>
            <Text style={[styles.small, { color: colors.textSecondary }]}>
              {t('history.day.ofGoal', { goal: goals.steps.toLocaleString(lang) })}
            </Text>
          </ProgressRing>
          <View
            style={[
              styles.status,
              { backgroundColor: reached ? colors.coinMuted : colors.surfaceMuted },
            ]}
          >
            <Icon
              name={reached ? 'check' : 'footprints'}
              color={reached ? palette.gold700 : colors.textSecondary}
              size={14}
              strokeWidth={2.6}
            />
            <Text
              style={[
                styles.statusText,
                {
                  color: reached
                    ? scheme === 'dark'
                      ? colors.coin
                      : palette.gold700
                    : colors.textSecondary,
                },
              ]}
            >
              {!day
                ? t('history.day.noData')
                : reached
                  ? t('history.day.reached')
                  : t('history.day.short', {
                      count: Math.max(goals.steps - day.steps, 0),
                      formatted: Math.max(goals.steps - day.steps, 0).toLocaleString(lang),
                    })}
            </Text>
          </View>
        </View>

        <View style={styles.stats}>
          {stats.map(({ key, icon }) => (
            <View key={key} style={[styles.stat, { backgroundColor: colors.background }]}>
              <Icon name={icon} color={colors.primary} size={20} />
              <Text style={[styles.statValue, { color: colors.textPrimary }]}>
                {formatMetric(metricValue(day, key), key, lang)}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                {t(`history.chart.units.${key}`)}
              </Text>
            </View>
          ))}
        </View>

        {day?.isFlagged && (
          <View style={[styles.note, { backgroundColor: colors.coinMuted }]}>
            <Icon name="alert" color={palette.gold700} size={18} />
            <Text style={[styles.noteText, { color: colors.textPrimary }]}>
              {t('history.day.flagged')}
            </Text>
          </View>
        )}
        <SheetButton label={t('history.sheet.done')} onPress={onClose} />
      </ScrollView>
    </BottomSheet>
  );
}

interface StreakSheetProps {
  visible: boolean;
  streak: StreakSummary;
  onClose: () => void;
}

/** How streak rewards work, with every milestone and its state. */
export function StreakSheet({ visible, streak, onClose }: StreakSheetProps) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('history.streak.sheetTitle')}>
      <ScrollView contentContainerStyle={styles.body} bounces={false}>
        <View style={styles.pair}>
          <View style={[styles.stat, { backgroundColor: colors.background }]}>
            <Icon name="flame" color={colors.primary} size={20} />
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>{streak.current}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              {t('history.streak.current')}
            </Text>
          </View>
          <View style={[styles.stat, { backgroundColor: colors.background }]}>
            <Icon name="trophy" color={palette.gold500} size={20} />
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>{streak.best}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              {t('history.streak.bestLabel')}
            </Text>
          </View>
        </View>

        <Text style={[styles.paragraph, { color: colors.textSecondary }]}>
          {t('history.streak.howItWorks')}
        </Text>

        <View style={styles.list}>
          {streak.milestones.map((m) => {
            const left = Math.max(m.days - streak.current, 0);
            return (
              <View key={m.days} style={[styles.row, { borderColor: colors.surfaceMuted }]}>
                <View
                  style={[
                    styles.rowIcon,
                    {
                      backgroundColor:
                        m.status === 'locked' ? colors.surfaceMuted : colors.coinMuted,
                    },
                  ]}
                >
                  {m.status === 'collected' ? (
                    <Icon name="check" color={palette.gold700} size={18} strokeWidth={3} />
                  ) : m.status === 'ready' ? (
                    <CoinIcon size={22} />
                  ) : (
                    <Icon name="lock" color={colors.textSecondary} size={16} />
                  )}
                </View>
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                    {t('history.streak.milestone', { count: m.days })}
                  </Text>
                  <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                    {m.status === 'collected'
                      ? t('history.streak.statusCollected')
                      : m.status === 'ready'
                        ? t('history.streak.statusReady')
                        : t('history.streak.statusLocked', { count: left })}
                  </Text>
                </View>
                <View style={styles.reward}>
                  <CoinIcon size={16} />
                  <Text
                    style={[styles.rewardText, { color: dark ? colors.coin : palette.gold700 }]}
                  >{`+${m.reward}`}</Text>
                </View>
              </View>
            );
          })}
        </View>

        <View style={[styles.note, { backgroundColor: colors.background }]}>
          <Icon name="info" color={colors.textSecondary} size={18} />
          <Text style={[styles.noteText, { color: colors.textSecondary }]}>
            {t('history.coins.noCashValue')}
          </Text>
        </View>
        <SheetButton label={t('history.sheet.gotIt')} onPress={onClose} />
      </ScrollView>
    </BottomSheet>
  );
}

interface BadgeSheetProps {
  badge: Badge | null;
  onClose: () => void;
}

export function BadgeSheet({ badge, onClose }: BadgeSheetProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors, scheme } = useTheme();
  return (
    <BottomSheet visible={badge !== null} onClose={onClose}>
      {badge && (
        <ScrollView contentContainerStyle={[styles.body, styles.center]} bounces={false}>
          <Medal badge={badge} size={112} />
          <Text
            style={[styles.badgeName, { color: colors.textPrimary }]}
            accessibilityRole="header"
          >
            {t(`history.badges.items.${badge.id}.name`)}
          </Text>
          <Text style={[styles.paragraph, styles.centerText, { color: colors.textSecondary }]}>
            {t(`history.badges.items.${badge.id}.description`)}
          </Text>
          {badge.earnedOn ? (
            <View style={[styles.status, { backgroundColor: colors.coinMuted }]}>
              <Text
                style={[
                  styles.statusText,
                  { color: scheme === 'dark' ? colors.coin : palette.gold700 },
                ]}
              >
                {t('history.badges.unlockedOn', {
                  date: formatDay(badge.earnedOn, lang, {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  }),
                })}
              </Text>
            </View>
          ) : (
            <View style={styles.progress}>
              <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
                <View style={[styles.fill, { width: `${Math.round(badgeShare(badge) * 100)}%` }]} />
              </View>
              <Text style={[styles.rowSub, styles.centerText, { color: colors.textSecondary }]}>
                {t('history.badges.progress', {
                  progress: badge.progress.toLocaleString(lang),
                  target: badge.target.toLocaleString(lang),
                  unit: t(`history.units.${badge.unit}`, { count: badge.target }),
                })}
              </Text>
            </View>
          )}
          <View style={styles.full}>
            <SheetButton
              label={t(badge.earnedOn ? 'history.sheet.nice' : 'history.sheet.keepGoing')}
              onPress={onClose}
            />
          </View>
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.xl, paddingBottom: spacing.sm, gap: spacing.lg },
  center: { alignItems: 'center', gap: spacing.md },
  centerText: { textAlign: 'center' },
  big: { fontSize: 30, fontWeight: typography.weight.heavy },
  small: { fontSize: 12, fontWeight: typography.weight.semibold },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  statusText: { fontSize: 13, fontWeight: typography.weight.bold },
  stats: { flexDirection: 'row', gap: spacing.sm },
  pair: { flexDirection: 'row', gap: spacing.sm },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
  },
  statValue: { fontSize: 18, fontWeight: typography.weight.heavy },
  statLabel: { fontSize: 12, fontWeight: typography.weight.medium },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  noteText: { flex: 1, fontSize: 13, lineHeight: 19, textAlign: 'left' },
  paragraph: { fontSize: 14, lineHeight: 20, textAlign: 'left' },
  list: { gap: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: typography.weight.bold, textAlign: 'left' },
  rowSub: { fontSize: 13, textAlign: 'left' },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rewardText: { fontSize: 15, fontWeight: typography.weight.heavy },
  badgeName: { fontSize: 21, fontWeight: typography.weight.heavy, marginTop: spacing.xs },
  progress: { alignSelf: 'stretch', gap: 6 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: palette.gold500 },
  full: { alignSelf: 'stretch' },
  button: { height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: typography.weight.bold },
});
