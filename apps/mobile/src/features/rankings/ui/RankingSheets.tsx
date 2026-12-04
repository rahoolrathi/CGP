import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../../shared/ui/BottomSheet';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import type {
  DepartmentDetail,
  DepartmentEntry,
  PersonEntry,
  RankingPeriod,
  RankingScope,
} from '../data/model';
import { DepartmentTile, PersonAvatar } from './parts';
import { Bone, Skeleton } from '../../../shared/ui/Skeleton';

const firstName = (fullName: string) => fullName.split(' ')[0] ?? fullName;

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.background }]}>
      <Text style={[styles.statValue, { color: accent ? colors.primary : colors.textPrimary }]}>
        {value}
      </Text>
      <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

interface PersonSheetProps {
  entry: PersonEntry | null;
  period: RankingPeriod;
  scope: RankingScope;
  departmentName: string;
  days: number;
  onClose: () => void;
  onKudos: (personId: string) => void;
}

export function PersonSheet({
  entry,
  period,
  scope,
  departmentName,
  days,
  onClose,
  onKudos,
}: PersonSheetProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const person = entry?.person ?? null;
  const hidden = !!entry && !person;
  const where =
    scope === 'all'
      ? t('rankings.sheet.atCgb', { period: t(`rankings.periodNoun.${period}`) })
      : t('rankings.sheet.inDepartment', {
          department: departmentName,
          period: t(`rankings.periodNoun.${period}`),
        });

  return (
    <BottomSheet visible={entry !== null} onClose={onClose}>
      {entry && (
        <ScrollView contentContainerStyle={styles.body} bounces={false}>
          <PersonAvatar person={person} size={84} />
          <Text style={[styles.name, { color: colors.textPrimary }]} accessibilityRole="header">
            {person
              ? entry.isMe
                ? t('rankings.sheet.you', { name: person.fullName })
                : person.fullName
              : t('rankings.hiddenColleague')}
          </Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>{entry.departmentName}</Text>
          <View style={styles.stats}>
            <Stat value={`#${entry.rank.toLocaleString(lang)}`} label={where} accent />
            <Stat
              value={entry.steps === null ? t('rankings.hidden') : entry.steps.toLocaleString(lang)}
              label={
                entry.steps === null
                  ? t('rankings.sheet.steps')
                  : t('rankings.sheet.perDay', {
                      steps: Math.round(entry.steps / Math.max(days, 1)).toLocaleString(lang),
                    })
              }
            />
          </View>
          <Text style={[styles.note, { color: colors.textSecondary }]}>
            {hidden
              ? t('rankings.sheet.hiddenNote')
              : entry.isMe
                ? t('rankings.sheet.meNote')
                : t('rankings.sheet.cheer', { name: firstName(person?.fullName ?? '') })}
          </Text>
          {person && !entry.isMe ? (
            <PressableScale
              onPress={() => onKudos(person.id)}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: colors.primary }]}
            >
              <Icon name="heart" color={palette.gold300} size={20} strokeWidth={2.2} />
              <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
                {t('rankings.sheet.sendKudos', { name: firstName(person.fullName) })}
              </Text>
            </PressableScale>
          ) : (
            <PressableScale
              onPress={onClose}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: colors.surfaceMuted }]}
            >
              <Text style={[styles.buttonText, { color: colors.textPrimary }]}>
                {t('common.close')}
              </Text>
            </PressableScale>
          )}
        </ScrollView>
      )}
    </BottomSheet>
  );
}

interface DepartmentSheetProps {
  entry: DepartmentEntry | null;
  detail: DepartmentDetail | null;
  failed: boolean;
  total: number;
  period: RankingPeriod;
  onClose: () => void;
}

export function DepartmentSheet({
  entry,
  detail,
  failed,
  total,
  period,
  onClose,
}: DepartmentSheetProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  return (
    <BottomSheet visible={entry !== null} onClose={onClose}>
      {entry && (
        <ScrollView contentContainerStyle={[styles.body, styles.left]} bounces={false}>
          <View style={styles.header}>
            <DepartmentTile id={entry.id} shortName={entry.shortName} size={56} />
            <View style={styles.grow}>
              <Text
                style={[styles.title, { color: colors.textPrimary }]}
                accessibilityRole="header"
              >
                {entry.name}
              </Text>
              <Text style={[styles.sub, styles.alignLeft, { color: colors.textSecondary }]}>
                {t('rankings.departments.sheetSub', {
                  rank: entry.rank,
                  total,
                  count: entry.memberCount,
                  period: t(`rankings.periodNoun.${period}`),
                })}
              </Text>
            </View>
          </View>
          <View style={styles.stats}>
            <Stat
              value={entry.averageSteps.toLocaleString(lang)}
              label={t('rankings.departments.avgPerPerson')}
              accent
            />
            <Stat
              value={entry.totalSteps.toLocaleString(lang)}
              label={t('rankings.departments.together')}
            />
          </View>
          <Text style={[styles.section, { color: colors.textPrimary }]}>
            {t('rankings.departments.topWalkers')}
          </Text>
          {detail ? (
            <View style={styles.list}>
              {detail.topWalkers.map((w, index) => (
                <View
                  key={w.person.id}
                  style={[styles.walker, { backgroundColor: colors.background }]}
                >
                  <Text style={[styles.walkerPlace, { color: palette.gold700 }]}>{index + 1}</Text>
                  <PersonAvatar person={w.person} size={32} />
                  <Text
                    style={[styles.walkerName, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {w.isMe ? t('rankings.you') : w.person.fullName}
                  </Text>
                  <Text style={[styles.walkerSteps, { color: colors.textPrimary }]}>
                    {w.steps.toLocaleString(lang)}
                  </Text>
                </View>
              ))}
            </View>
          ) : failed ? (
            <Text style={[styles.sub, styles.alignLeft, { color: colors.textSecondary }]}>
              {t('rankings.errors.detail')}
            </Text>
          ) : (
            <Skeleton style={styles.list}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={[styles.walker, { backgroundColor: colors.background }]}>
                  <Bone w={14} h={12} />
                  <Bone h={32} circle />
                  <Bone w="45%" h={13} style={styles.skGrow} />
                  <Bone w={52} h={13} />
                </View>
              ))}
            </Skeleton>
          )}
          <Text style={[styles.note, styles.alignLeft, { color: colors.textSecondary }]}>
            {t('rankings.departments.fairNote')}
          </Text>
          <PressableScale
            onPress={onClose}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
              {t('rankings.sheet.done')}
            </Text>
          </PressableScale>
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.sm,
    gap: spacing.md,
    alignItems: 'center',
  },
  left: { alignItems: 'stretch' },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1, gap: 2 },
  name: { fontSize: 21, fontWeight: typography.weight.heavy, textAlign: 'center' },
  title: { fontSize: 20, fontWeight: typography.weight.heavy, textAlign: 'left' },
  sub: { fontSize: 14, textAlign: 'center' },
  alignLeft: { textAlign: 'left' },
  stats: { alignSelf: 'stretch', flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, padding: spacing.md, borderRadius: radius.lg - 4, gap: 2 },
  statValue: { fontSize: 20, fontWeight: typography.weight.heavy, textAlign: 'left' },
  statLabel: { fontSize: 12, textAlign: 'left' },
  note: { fontSize: 13, lineHeight: 19, textAlign: 'center', maxWidth: 320 },
  section: { fontSize: 14, fontWeight: typography.weight.bold, textAlign: 'left' },
  list: { gap: 6 },
  skGrow: { flex: 1 },
  walker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 14,
  },
  walkerPlace: { width: 16, fontSize: 13, fontWeight: typography.weight.heavy },
  walkerName: { flex: 1, fontSize: 14, fontWeight: typography.weight.semibold, textAlign: 'left' },
  walkerSteps: { fontSize: 13, fontWeight: typography.weight.heavy },
  button: {
    alignSelf: 'stretch',
    height: 52,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 16, fontWeight: typography.weight.bold },
});
