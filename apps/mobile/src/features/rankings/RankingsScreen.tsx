import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppHeader } from '../../shared/navigation/AppHeader';
import { useTabBarClearance } from '../../shared/navigation/TabBar';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { rankingPeriods, type PersonEntry, type RankingPeriod } from './data';
import {
  currentKey,
  departmentsOf,
  detailOf,
  peopleOf,
  rankingsActions,
  useRankingsState,
  type RankingTab,
} from './data/rankingsStore';
import { DepartmentTile, PersonAvatar } from './ui/parts';
import { Podium, type PodiumItem } from './ui/Podium';
import { DepartmentRow, MyDepartmentCard, MyRankCard, PersonRow } from './ui/RankingCards';
import { DepartmentSheet, PersonSheet } from './ui/RankingSheets';
import { Bone, BoneCard, BoneRow, Skeleton } from '../../shared/ui/Skeleton';

const QATAR_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Days in the period so far (Qatar), to show a per-day average. Weeks start on Sunday. */
function daysIn(period: RankingPeriod, now = new Date()): number {
  const qatar = new Date(now.getTime() + QATAR_OFFSET_MS);
  return period === 'today' ? 1 : period === 'week' ? qatar.getUTCDay() + 1 : qatar.getUTCDate();
}

/** The current time, refreshed every minute, so "Updated N min ago" stays honest. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const tabs: { id: RankingTab; icon: IconName }[] = [
  { id: 'people', icon: 'users' },
  { id: 'departments', icon: 'building' },
];

/**
 * Rankings: people and departments by day, week or month. Everything comes precomputed
 * from the rankings store, and colleagues who hide their steps arrive already anonymised.
 */
export function RankingsScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const state = useRankingsState();
  const clearance = useTabBarClearance();
  const [openPerson, setOpenPerson] = useState<PersonEntry | null>(null);
  const [openDept, setOpenDept] = useState<string | null>(null);
  const [deptFailed, setDeptFailed] = useState(false);
  const now = useNow();

  useEffect(() => {
    void rankingsActions.load();
  }, []);

  const { tab, period, scope } = state;
  const status = state.status[currentKey(state)] ?? 'loading';
  const people = peopleOf(state);
  const departments = departmentsOf(state);
  const isPeople = tab === 'people';
  const ready = isPeople ? people : departments;
  const updatedAt = ready?.updatedAt;
  const minutes = updatedAt ? Math.max(Math.round((now - Date.parse(updatedAt)) / 60_000), 0) : 0;
  const deptEntries = departments?.entries ?? [];
  const mineIndex = deptEntries.findIndex((d) => d.isMine);
  const mine = deptEntries[mineIndex];
  const selectedDept = deptEntries.find((d) => d.id === openDept) ?? null;

  const showDepartment = (id: string) => {
    setDeptFailed(false);
    setOpenDept(id);
    void rankingsActions.loadDepartment(id).then((ok) => setDeptFailed(!ok));
  };

  const podium: PodiumItem[] = [];
  if (isPeople && people) {
    for (const entry of people.entries.slice(0, 3)) {
      const name = entry.isMe
        ? t('rankings.you')
        : entry.person
          ? (entry.person.fullName.split(' ')[0] ?? '')
          : t('rankings.hidden');
      podium.push({
        key: entry.person?.id ?? `hidden-${entry.rank}`,
        place: entry.rank as 1 | 2 | 3,
        name,
        value: entry.steps === null ? t('rankings.hidden') : entry.steps.toLocaleString(lang),
        accessibilityLabel: t('rankings.podiumA11y', {
          rank: entry.rank,
          name: entry.person?.fullName ?? t('rankings.hiddenColleague'),
          steps: entry.steps === null ? t('rankings.hidden') : entry.steps.toLocaleString(lang),
        }),
        renderBadge: (size, ring) => <PersonAvatar person={entry.person} size={size} ring={ring} />,
        onPress: () => setOpenPerson(entry),
      });
    }
  } else if (!isPeople && departments) {
    for (const d of departments.entries.slice(0, 3)) {
      podium.push({
        key: d.id,
        place: d.rank as 1 | 2 | 3,
        name: d.name,
        value: t('rankings.departments.avg', { steps: d.averageSteps.toLocaleString(lang) }),
        accessibilityLabel: t('rankings.departments.podiumA11y', {
          rank: d.rank,
          name: d.name,
          steps: d.averageSteps.toLocaleString(lang),
        }),
        renderBadge: (size, ring) => (
          <View style={{ borderWidth: 3, borderColor: ring, borderRadius: size * 0.34 }}>
            <DepartmentTile id={d.id} shortName={d.shortName} size={size - 6} />
          </View>
        ),
        onPress: () => showDepartment(d.id),
      });
    }
  }

  const scopeToggle = isPeople ? (
    <View style={styles.scope} accessibilityRole="radiogroup">
      {(['all', 'department'] as const).map((s) => {
        const on = s === scope;
        return (
          <PressableScale
            key={s}
            onPress={() => rankingsActions.setScope(s)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.scopeButton, on && { backgroundColor: palette.neutral0 }]}
          >
            <Text
              style={[styles.scopeText, { color: on ? palette.maroon500 : palette.neutral0 }]}
              numberOfLines={1}
            >
              {s === 'all'
                ? t('rankings.scope.all')
                : (people?.departmentName ?? t('rankings.scope.department'))}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  ) : null;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppHeader title={t('rankings.title')} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: clearance + spacing.lg }]}
        refreshControl={
          <RefreshControl
            refreshing={state.refreshing}
            onRefresh={() => void rankingsActions.refresh()}
            colors={[colors.primary]}
            tintColor={colors.primary}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        <View
          style={[styles.tabs, { backgroundColor: colors.surfaceMuted }]}
          accessibilityRole="tablist"
        >
          {tabs.map(({ id, icon }) => {
            const on = id === tab;
            return (
              <PressableScale
                key={id}
                onPress={() => rankingsActions.setTab(id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[
                  styles.tab,
                  on && {
                    backgroundColor: colors.surface,
                    boxShadow: '0 1px 4px rgba(0,0,0,0.12)',
                  },
                ]}
              >
                <Icon
                  name={icon}
                  color={on ? colors.primary : colors.textSecondary}
                  size={18}
                  strokeWidth={2.2}
                />
                <Text
                  style={[styles.tabText, { color: on ? colors.primary : colors.textSecondary }]}
                >
                  {t(`rankings.tabs.${id}`)}
                </Text>
              </PressableScale>
            );
          })}
        </View>

        <View style={styles.periods} accessibilityRole="radiogroup">
          {rankingPeriods.map((p) => {
            const on = p === period;
            return (
              <PressableScale
                key={p}
                onPress={() => rankingsActions.setPeriod(p)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[
                  styles.period,
                  on
                    ? { backgroundColor: colors.primary, borderColor: colors.primary }
                    : { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text
                  style={[
                    styles.periodText,
                    { color: on ? colors.onPrimary : colors.textSecondary },
                  ]}
                >
                  {t(`rankings.periods.${p}`)}
                </Text>
              </PressableScale>
            );
          })}
        </View>

        {!ready && status === 'error' ? (
          <View style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              {t('rankings.loadError')}
            </Text>
            <PressableScale
              onPress={() => void rankingsActions.retry()}
              accessibilityRole="button"
              style={[styles.retry, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.retryText, { color: colors.onPrimary }]}>
                {t('common.retry')}
              </Text>
            </PressableScale>
          </View>
        ) : !ready ? (
          <Skeleton style={styles.skeleton}>
            <View style={[styles.skPodium, { backgroundColor: palette.maroon500 }]}>
              <View style={styles.skBetween}>
                <View style={styles.skLines}>
                  <Bone w="60%" h={18} onDark />
                  <Bone w="35%" h={11} onDark />
                </View>
                <Bone w={84} h={34} r={17} onDark />
              </View>
              <View style={styles.skStands}>
                {[96, 128, 80].map((h, i) => (
                  <View key={i} style={styles.skStand}>
                    <Bone h={i === 1 ? 64 : 52} circle onDark />
                    <Bone w="70%" h={11} onDark />
                    <Bone h={h} r={14} onDark />
                  </View>
                ))}
              </View>
            </View>
            <BoneCard style={styles.skMine}>
              <Bone w={44} h={44} r={14} />
              <View style={styles.skLines}>
                <Bone w="50%" h={14} />
                <Bone w="75%" h={8} r={4} />
              </View>
            </BoneCard>
            <BoneCard style={styles.skList}>
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={styles.skMine}>
                  <Bone w={22} h={12} />
                  <BoneRow avatar={40} trailing={56} />
                </View>
              ))}
            </BoneCard>
          </Skeleton>
        ) : (
          <>
            <Podium
              title={
                isPeople
                  ? t(`rankings.hero.people.${period}`)
                  : t(`rankings.hero.departments.${period}`)
              }
              subtitle={t('rankings.updated', { count: minutes })}
              accessory={scopeToggle}
              items={podium}
              playKey={currentKey(state)}
            />

            {isPeople && people && (
              <>
                <MyRankCard
                  me={people.me}
                  period={period}
                  scope={scope}
                  departmentName={people.departmentName}
                  onPress={() => {
                    const entry = people.entries.find((e) => e.isMe);
                    if (entry) setOpenPerson(entry);
                  }}
                />
                {people.entries.length > 3 && (
                  <View style={[styles.list, { backgroundColor: colors.surface }]}>
                    {people.entries.slice(3).map((entry) => (
                      <PersonRow
                        key={entry.person?.id ?? `hidden-${entry.rank}`}
                        entry={entry}
                        onPress={() => setOpenPerson(entry)}
                      />
                    ))}
                  </View>
                )}
              </>
            )}

            {!isPeople && departments && (
              <>
                {mine && (
                  <MyDepartmentCard
                    mine={mine}
                    above={deptEntries[mineIndex - 1]}
                    mySteps={departments.mySteps}
                    total={deptEntries.length}
                    onPress={() => showDepartment(mine.id)}
                  />
                )}
                <View style={[styles.list, { backgroundColor: colors.surface }]}>
                  {deptEntries.map((d) => (
                    <DepartmentRow
                      key={d.id}
                      entry={d}
                      leaderAverage={deptEntries[0]?.averageSteps ?? 0}
                      onPress={() => showDepartment(d.id)}
                    />
                  ))}
                </View>
              </>
            )}

            <View
              style={[
                styles.footnote,
                { backgroundColor: dark ? colors.surface : colors.surfaceMuted },
              ]}
            >
              <Icon name="info" color={colors.textSecondary} size={18} />
              <Text style={[styles.footnoteText, { color: colors.textSecondary }]}>
                {isPeople ? t('rankings.footnote.people') : t('rankings.footnote.departments')}
              </Text>
            </View>
          </>
        )}
      </ScrollView>

      <PersonSheet
        entry={openPerson}
        period={period}
        scope={scope}
        departmentName={people?.departmentName ?? ''}
        days={daysIn(period)}
        onClose={() => setOpenPerson(null)}
        onKudos={(id) => {
          setOpenPerson(null);
          router.push({ pathname: '/kudos/new', params: { to: id } });
        }}
      />
      <DepartmentSheet
        entry={selectedDept}
        detail={detailOf(state, openDept)}
        failed={deptFailed}
        total={deptEntries.length}
        period={period}
        onClose={() => setOpenDept(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: 14 },
  tabs: { flexDirection: 'row', padding: 4, borderRadius: radius.pill },
  tab: {
    flex: 1,
    height: 44,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: { fontSize: 14, fontWeight: typography.weight.bold },
  periods: { flexDirection: 'row', gap: spacing.sm },
  period: {
    flex: 1,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodText: { fontSize: 13, fontWeight: typography.weight.bold },
  scope: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  scopeButton: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: 140,
  },
  scopeText: { fontSize: 12, fontWeight: typography.weight.bold },
  list: { borderRadius: 22, padding: 6, boxShadow: '0 4px 16px rgba(94,14,38,0.05)' },
  footnote: { flexDirection: 'row', gap: 10, padding: spacing.md, borderRadius: radius.lg - 4 },
  footnoteText: { flex: 1, fontSize: 12, lineHeight: 18, textAlign: 'left' },
  skeleton: { gap: 14 },
  skPodium: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.lg },
  skBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  skLines: { flex: 1, gap: 8 },
  skStands: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  skStand: { flex: 1, alignItems: 'center', gap: 8 },
  skMine: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  skList: { gap: 18 },
  empty: { alignItems: 'center', gap: spacing.lg, padding: spacing.xl },
  emptyTitle: { fontSize: 16, fontWeight: typography.weight.bold, textAlign: 'center' },
  retry: {
    height: 48,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  retryText: { fontSize: 15, fontWeight: typography.weight.bold },
});
