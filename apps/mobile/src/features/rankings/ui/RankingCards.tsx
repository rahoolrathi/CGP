import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { PressableScale } from '../../../shared/ui/PressableScale';
import type {
  DepartmentEntry,
  MyRank,
  PersonEntry,
  RankingPeriod,
  RankingScope,
} from '../data/model';
import { DepartmentTile, EyeOff, Movement, PersonAvatar } from './parts';

/** Gold card with my rank, my movement and the steps to the next place. */
export function MyRankCard({
  me,
  period,
  scope,
  departmentName,
  onPress,
}: {
  me: MyRank | null;
  period: RankingPeriod;
  scope: RankingScope;
  departmentName: string;
  onPress: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const lang = i18n.language;
  const card = [
    styles.card,
    {
      backgroundColor: dark ? colors.surface : '#FDF7E7',
      borderColor: dark ? colors.border : '#F1E3B4',
    },
  ];

  if (!me) {
    return (
      <View style={card} accessible accessibilityLabel={t('rankings.me.notRankedA11y')}>
        <View style={styles.row}>
          <View style={[styles.rankBox, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[styles.rankLabel, { color: colors.textSecondary }]}>
              {t('rankings.me.rank')}
            </Text>
            <Text style={[styles.rankValue, { color: colors.textSecondary }]}>–</Text>
          </View>
          <View style={styles.grow}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {t('rankings.me.notRanked')}
            </Text>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              {t(`rankings.me.walkToJoin.${period}`)}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  const share = me.stepsToNext === null ? 1 : me.steps / (me.steps + me.stepsToNext);
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('rankings.me.a11y', {
        rank: me.rank,
        total: me.total,
        steps: me.steps.toLocaleString(lang),
      })}
      style={card}
    >
      <View style={styles.row}>
        <View style={[styles.rankBox, { backgroundColor: palette.maroon500 }]}>
          <Text style={[styles.rankLabel, { color: palette.gold300 }]}>
            {t('rankings.me.rank')}
          </Text>
          <Text
            style={[styles.rankValue, { color: palette.neutral0 }]}
          >{`#${me.rank.toLocaleString(lang)}`}</Text>
        </View>
        <View style={styles.grow}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {scope === 'all'
              ? t('rankings.me.atCgb')
              : t('rankings.me.inDepartment', { department: departmentName })}
          </Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            {t('rankings.me.ofTotal', {
              total: me.total.toLocaleString(lang),
              period: t(`rankings.periodNoun.${period}`),
            })}
          </Text>
        </View>
        <View style={styles.end}>
          <Text style={[styles.steps, { color: colors.textPrimary }]}>
            {me.steps.toLocaleString(lang)}
          </Text>
          <Movement move={me.move} pill />
        </View>
      </View>

      <View style={styles.gap}>
        <View style={styles.gapRow}>
          <Text style={[styles.gapText, { color: dark ? colors.coin : '#5E4A0C' }]}>
            {me.stepsToNext !== null
              ? t('rankings.me.toPass', {
                  steps: me.stepsToNext.toLocaleString(lang),
                  rank: me.rank - 1,
                })
              : t('rankings.me.leading', { steps: (me.lead ?? 0).toLocaleString(lang) })}
          </Text>
          <Text style={[styles.gapAside, { color: colors.textSecondary }]}>
            {me.stepsToNext !== null ? `${Math.floor(share * 100)}%` : t('rankings.me.topSpot')}
          </Text>
        </View>
        <View style={[styles.track, { backgroundColor: dark ? colors.surfaceMuted : '#F1E7CC' }]}>
          <View style={[styles.fill, { width: `${Math.min(share * 100, 100)}%` }]} />
        </View>
      </View>

      {me.hidden && (
        <View style={[styles.hiddenNote, { backgroundColor: colors.surfaceMuted }]}>
          <EyeOff size={16} color={colors.textSecondary} />
          <Text style={[styles.hiddenText, { color: colors.textSecondary }]}>
            {t('rankings.me.hiddenNote')}
          </Text>
        </View>
      )}
    </PressableScale>
  );
}

/** Gold card for my department: rank, gap to the next department, me against the average. */
export function MyDepartmentCard({
  mine,
  above,
  mySteps,
  total,
  onPress,
}: {
  mine: DepartmentEntry;
  above: DepartmentEntry | undefined;
  mySteps: number;
  total: number;
  onPress: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const lang = i18n.language;
  const diff = mySteps - mine.averageSteps;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('rankings.myDepartment.a11y', {
        name: mine.name,
        rank: mine.rank,
        total,
      })}
      style={[
        styles.card,
        {
          backgroundColor: dark ? colors.surface : '#FDF7E7',
          borderColor: dark ? colors.border : '#F1E3B4',
        },
      ]}
    >
      <View style={styles.row}>
        <DepartmentTile id={mine.id} shortName={mine.shortName} size={56} />
        <View style={styles.grow}>
          <Text style={[styles.kicker, { color: dark ? colors.coin : palette.gold700 }]}>
            {t('rankings.myDepartment.title')}
          </Text>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{mine.name}</Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            {t('rankings.departments.members', { count: mine.memberCount })}
          </Text>
        </View>
        <View style={styles.end}>
          <Text style={[styles.bigRank, { color: colors.primary }]}>{`#${mine.rank}`}</Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            {t('rankings.myDepartment.of', { total })}
          </Text>
        </View>
      </View>
      <View style={styles.stats}>
        <View style={[styles.stat, { backgroundColor: colors.surface }]}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]} numberOfLines={1}>
            {above
              ? t('rankings.myDepartment.toPass', { name: above.name })
              : t('rankings.myDepartment.lead')}
          </Text>
          <Text style={[styles.statValue, { color: colors.textPrimary }]}>
            {above
              ? t('rankings.myDepartment.avgGap', {
                  steps: (above.averageSteps - mine.averageSteps + 1).toLocaleString(lang),
                })
              : t('rankings.myDepartment.leading')}
          </Text>
        </View>
        <View style={[styles.stat, { backgroundColor: colors.surface }]}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]} numberOfLines={1}>
            {t('rankings.myDepartment.youVsAverage')}
          </Text>
          <Text
            style={[styles.statValue, { color: diff >= 0 ? colors.success : colors.textPrimary }]}
          >
            {`${diff >= 0 ? '+' : '−'}${Math.abs(diff).toLocaleString(lang)}`}
          </Text>
        </View>
      </View>
    </PressableScale>
  );
}

export function PersonRow({ entry, onPress }: { entry: PersonEntry; onPress: () => void }) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const lang = i18n.language;
  const hidden = entry.person === null;
  const name = entry.isMe
    ? t('rankings.you')
    : (entry.person?.fullName ?? t('rankings.hiddenColleague'));
  const steps = entry.steps === null ? t('rankings.hidden') : entry.steps.toLocaleString(lang);
  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={t('rankings.rowA11y', { rank: entry.rank, name, steps })}
      style={[
        styles.listRow,
        entry.isMe && {
          backgroundColor: scheme === 'dark' ? 'rgba(201,97,127,0.16)' : palette.maroon50,
        },
      ]}
    >
      <Text style={[styles.place, { color: entry.isMe ? colors.primary : colors.textSecondary }]}>
        {entry.rank.toLocaleString(lang)}
      </Text>
      <PersonAvatar person={entry.person} size={40} />
      <View style={styles.grow}>
        <View style={styles.nameRow}>
          <Text
            style={[styles.name, { color: hidden ? colors.textSecondary : colors.textPrimary }]}
            numberOfLines={1}
          >
            {name}
          </Text>
          {entry.isMe && (
            <View style={[styles.tag, { backgroundColor: colors.primary }]}>
              <Text style={[styles.tagText, { color: colors.onPrimary }]}>
                {t('rankings.youTag')}
              </Text>
            </View>
          )}
        </View>
        <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
          {entry.departmentName}
        </Text>
      </View>
      <View style={styles.end}>
        <Text
          style={[styles.rowValue, { color: hidden ? colors.textSecondary : colors.textPrimary }]}
        >
          {steps}
        </Text>
        <Movement move={entry.move} />
      </View>
    </PressableScale>
  );
}

export function DepartmentRow({
  entry,
  leaderAverage,
  onPress,
}: {
  entry: DepartmentEntry;
  leaderAverage: number;
  onPress: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const lang = i18n.language;
  const share = leaderAverage > 0 ? entry.averageSteps / leaderAverage : 0;
  const bar = entry.isMine ? colors.primary : entry.rank === 1 ? palette.gold500 : colors.border;
  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={t('rankings.departments.rowA11y', {
        rank: entry.rank,
        name: entry.name,
        steps: entry.averageSteps.toLocaleString(lang),
        count: entry.memberCount,
      })}
      style={[
        styles.listRow,
        entry.isMine && {
          backgroundColor: scheme === 'dark' ? 'rgba(201,97,127,0.16)' : palette.maroon50,
        },
      ]}
    >
      <Text style={[styles.place, { color: entry.isMine ? colors.primary : colors.textSecondary }]}>
        {entry.rank}
      </Text>
      <DepartmentTile id={entry.id} shortName={entry.shortName} size={40} />
      <View style={[styles.grow, styles.deptBody]}>
        <View style={styles.nameRow}>
          <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
            {entry.name}
          </Text>
          {entry.isMine && (
            <View style={[styles.tag, { backgroundColor: colors.primary }]}>
              <Text style={[styles.tagText, { color: colors.onPrimary }]}>
                {t('rankings.yoursTag')}
              </Text>
            </View>
          )}
          <Text style={[styles.rowValue, styles.pushEnd, { color: colors.textPrimary }]}>
            {t('rankings.departments.avg', { steps: entry.averageSteps.toLocaleString(lang) })}
          </Text>
        </View>
        <View style={[styles.track, styles.thin, { backgroundColor: colors.surfaceMuted }]}>
          <View
            style={[
              styles.thin,
              { width: `${share * 100}%`, backgroundColor: bar, borderRadius: 3 },
            ]}
          />
        </View>
        <View style={styles.nameRow}>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            {t('rankings.departments.members', { count: entry.memberCount })}
          </Text>
          <View style={styles.pushEnd}>
            <Movement move={entry.move} />
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 14,
    gap: spacing.md,
    boxShadow: '0 6px 20px rgba(201,162,39,0.12)',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rankBox: {
    minWidth: 58,
    height: 58,
    paddingHorizontal: 6,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankLabel: { fontSize: 10, fontWeight: typography.weight.bold, letterSpacing: 0.6 },
  rankValue: { fontSize: 20, fontWeight: typography.weight.heavy },
  grow: { flex: 1, minWidth: 0, gap: 2 },
  end: { alignItems: 'flex-end', gap: 4 },
  kicker: {
    fontSize: 11,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  title: { fontSize: 16, fontWeight: typography.weight.heavy, textAlign: 'left' },
  sub: { fontSize: 12, fontWeight: typography.weight.medium, textAlign: 'left' },
  steps: { fontSize: 17, fontWeight: typography.weight.heavy },
  bigRank: { fontSize: 22, fontWeight: typography.weight.heavy },
  gap: { gap: 6 },
  gapRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  gapText: { flex: 1, fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'left' },
  gapAside: { fontSize: 12, fontWeight: typography.weight.semibold },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: palette.gold500 },
  thin: { height: 6 },
  hiddenNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: radius.md,
  },
  hiddenText: { flex: 1, fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'left' },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, gap: 2 },
  statLabel: { fontSize: 11, fontWeight: typography.weight.semibold, textAlign: 'left' },
  statValue: { fontSize: 15, fontWeight: typography.weight.heavy, textAlign: 'left' },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 60,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 16,
  },
  place: { width: 28, textAlign: 'center', fontSize: 14, fontWeight: typography.weight.heavy },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 },
  name: { flexShrink: 1, fontSize: 14, fontWeight: typography.weight.bold, textAlign: 'left' },
  tag: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: 999 },
  tagText: { fontSize: 10, fontWeight: typography.weight.heavy },
  rowValue: { fontSize: 14, fontWeight: typography.weight.heavy },
  pushEnd: { marginStart: 'auto' },
  deptBody: { gap: 5 },
});
