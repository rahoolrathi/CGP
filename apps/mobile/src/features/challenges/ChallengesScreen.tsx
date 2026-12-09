import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { qatarToday } from '../../shared/dates';
import { AppHeader } from '../../shared/navigation/AppHeader';
import { useTabBarClearance } from '../../shared/navigation/TabBar';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { Toast, useToast } from '../../shared/ui/Toast';
import type { ChallengeSummary } from './data';
import { CoinBalancePill } from './ui/CoinParts';
import { JoinSheet } from './ui/ChallengeSheets';
import { WalletSheet } from '../wallet/WalletSheet';
import {
  challengeFilters,
  challengesActions,
  groupsOf,
  useChallengesState,
  type ChallengeFilter,
} from './data/challengesStore';
import { FinishedTile, JoinCard, MyChallengeCard, UpcomingRow } from './ui/ChallengeCards';
import { Confetti, Hexagon } from './ui/Graphics';
import { Bone, BoneCard, Skeleton } from '../../shared/ui/Skeleton';
import { ErrorState } from '../../shared/ui/ErrorState';
import { TourTarget } from '../tour/TourTarget';

const open = (id: string) => router.push({ pathname: '/challenges/[id]', params: { id } });

/**
 * Challenges: the ones you are in, ones to join, what is coming up and what finished.
 * Filters narrow the page to one of those lists.
 */
export function ChallengesScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const state = useChallengesState();
  const clearance = useTabBarClearance();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const [today] = useState(() => qatarToday());
  const [paying, setPaying] = useState<string | null>(null);
  const [walletOpen, setWalletOpen] = useState(false);

  useEffect(() => {
    void challengesActions.load();
  }, []);

  const { filter } = state;
  const groups = groupsOf(state);
  const all = filter === 'all';
  const counts: Record<ChallengeFilter, number | null> = {
    all: null,
    joined: groups.mine.length,
    open: groups.open.length,
    upcoming: groups.upcoming.length,
    finished: groups.finished.length,
  };

  const doJoin = async (c: ChallengeSummary) => {
    const error = await challengesActions.join(c.id);
    setPaying(null);
    toast.show(
      error
        ? t(
            `challenges.errors.${error === 'closed' ? 'closed' : error === 'notEnoughCoins' ? 'notEnoughCoins' : 'join'}`,
          )
        : t('challenges.toast.joined', { title: c.title }),
    );
  };

  // Paid challenges confirm the coins in a sheet; free ones join on the tap.
  const join = (c: ChallengeSummary) => (c.entryCoins > 0 ? setPaying(c.id) : void doJoin(c));
  const payingChallenge = groups.open.find((c) => c.id === paying) ?? null;

  const remind = async (c: ChallengeSummary) => {
    const on = await challengesActions.toggleReminder(c.id);
    if (on === null) toast.show(t('challenges.errors.reminder'), 'error');
    else
      toast.show(
        on
          ? t('challenges.toast.reminderOn', {
              date: new Intl.DateTimeFormat(lang, {
                day: 'numeric',
                month: 'long',
                timeZone: 'UTC',
              }).format(new Date(`${c.startsOn}T00:00:00Z`)),
            })
          : t('challenges.toast.reminderOff'),
      );
  };

  const showMine = all || (filter === 'joined' && groups.mine.length > 0);
  const showOpen = (all || filter === 'open') && groups.open.length > 0;
  const showUpcoming = (all || filter === 'upcoming') && groups.upcoming.length > 0;
  const showFinished = (all || filter === 'finished') && groups.finished.length > 0;
  const emptyFilter =
    !all &&
    ((filter === 'joined' && !groups.mine.length) ||
      (filter === 'open' && !groups.open.length) ||
      (filter === 'upcoming' && !groups.upcoming.length) ||
      (filter === 'finished' && !groups.finished.length));
  const listMine = filter === 'joined';
  const gridFinished = filter === 'finished';
  const tileWidth = (width - spacing.lg * 2 - 10) / 2;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('challenges.title')}
        end={<CoinBalancePill balance={state.coinBalance} onPress={() => setWalletOpen(true)} />}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: clearance + spacing.lg }]}
        refreshControl={
          <RefreshControl
            refreshing={state.refreshing}
            onRefresh={() => void challengesActions.refresh()}
            colors={[colors.primary]}
            tintColor={colors.primary}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        <TourTarget id="challenges.filters">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.filters}
            accessibilityRole="tablist"
          >
            {challengeFilters.map((id) => {
              const on = id === filter;
              const count = counts[id];
              return (
                <PressableScale
                  key={id}
                  onPress={() => challengesActions.setFilter(id)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={[
                    styles.chip,
                    on
                      ? { backgroundColor: colors.primary, borderColor: colors.primary }
                      : { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text
                    style={[styles.chipText, { color: on ? colors.onPrimary : colors.textPrimary }]}
                  >
                    {t(`challenges.filters.${id}`)}
                  </Text>
                  {count !== null && state.list && (
                    <View
                      style={[
                        styles.count,
                        { backgroundColor: on ? 'rgba(255,255,255,0.22)' : colors.surfaceMuted },
                      ]}
                    >
                      <Text
                        style={[
                          styles.countText,
                          { color: on ? colors.onPrimary : colors.textSecondary },
                        ]}
                      >
                        {count.toLocaleString(lang)}
                      </Text>
                    </View>
                  )}
                </PressableScale>
              );
            })}
          </ScrollView>
        </TourTarget>

        {!state.list && state.status === 'error' ? (
          <ErrorState
            message={t('challenges.loadError')}
            onRetry={() => void challengesActions.retry()}
          />
        ) : !state.list ? (
          <Skeleton style={styles.skeleton}>
            <Bone w="40%" h={18} />
            <View style={[styles.skMine, { backgroundColor: palette.maroon500 }]}>
              <View style={styles.skRow}>
                <Bone h={52} circle onDark />
                <View style={styles.skLines}>
                  <Bone w="30%" h={10} onDark />
                  <Bone w="70%" h={16} onDark />
                  <Bone w="45%" h={11} onDark />
                </View>
              </View>
              <View style={styles.skBetween}>
                <Bone w={96} h={28} r={14} onDark />
                <Bone w={70} h={28} r={14} onDark />
              </View>
            </View>
            <Bone w="35%" h={18} style={styles.skGap} />
            {[0, 1].map((i) => (
              <BoneCard key={i}>
                <View style={styles.skRow}>
                  <Bone w={56} h={56} r={16} />
                  <View style={styles.skLines}>
                    <Bone w="65%" h={15} />
                    <Bone w="45%" h={11} />
                  </View>
                </View>
                <Bone h={8} r={4} />
                <View style={styles.skBetween}>
                  <Bone w={110} h={28} r={14} />
                  <Bone w={88} h={40} r={20} />
                </View>
              </BoneCard>
            ))}
          </Skeleton>
        ) : (
          <>
            {showMine && (
              <View style={styles.section}>
                <View style={styles.sectionHead}>
                  <Text
                    style={[styles.sectionTitle, { color: colors.textPrimary }]}
                    accessibilityRole="header"
                  >
                    {t('challenges.sections.mine')}
                  </Text>
                  {groups.mine.length > 0 && (
                    <Text style={[styles.sectionAside, { color: colors.primary }]}>
                      {t('challenges.sections.active', {
                        count: groups.mine.length,
                        formatted: groups.mine.length.toLocaleString(lang),
                      })}
                    </Text>
                  )}
                </View>
                {groups.mine.length === 0 ? (
                  <View style={[styles.dashed, { borderColor: colors.border }]}>
                    <Hexagon size={50} colors={[colors.surfaceMuted, colors.surfaceMuted]}>
                      <Icon name="flag" color={colors.textSecondary} size={22} />
                    </Hexagon>
                    <View style={styles.grow}>
                      <Text style={[styles.dashedTitle, { color: colors.textPrimary }]}>
                        {t('challenges.empty.mineTitle')}
                      </Text>
                      <Text style={[styles.dashedSub, { color: colors.textSecondary }]}>
                        {t(
                          groups.open.length
                            ? 'challenges.empty.mineSub'
                            : groups.upcoming.length
                              ? 'challenges.empty.mineSubUpcoming'
                              : 'challenges.empty.mineSubNone',
                        )}
                      </Text>
                    </View>
                  </View>
                ) : listMine ? (
                  <View style={styles.stack}>
                    {groups.mine.map((c) => (
                      <MyChallengeCard
                        key={c.id}
                        challenge={c}
                        today={today}
                        width="100%"
                        fresh={c.id === state.freshId}
                        onOpen={() => open(c.id)}
                      />
                    ))}
                  </View>
                ) : (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    snapToInterval={298}
                    decelerationRate="fast"
                    style={styles.railBleed}
                    contentContainerStyle={styles.rail}
                  >
                    {groups.mine.map((c) => (
                      <MyChallengeCard
                        key={c.id}
                        challenge={c}
                        today={today}
                        width={groups.mine.length === 1 ? width - spacing.lg * 2 : 286}
                        fresh={c.id === state.freshId}
                        onOpen={() => open(c.id)}
                      />
                    ))}
                  </ScrollView>
                )}
              </View>
            )}

            {showOpen && (
              <View style={styles.section}>
                <Text
                  style={[styles.sectionTitle, { color: colors.textPrimary }]}
                  accessibilityRole="header"
                >
                  {t('challenges.sections.open')}
                </Text>
                {groups.open.map((c) => (
                  <JoinCard
                    key={c.id}
                    challenge={c}
                    today={today}
                    pending={!!state.pending[c.id]}
                    onOpen={() => open(c.id)}
                    onJoin={() => join(c)}
                  />
                ))}
              </View>
            )}

            {showUpcoming && (
              <View style={styles.section}>
                <Text
                  style={[styles.sectionTitle, { color: colors.textPrimary }]}
                  accessibilityRole="header"
                >
                  {t('challenges.sections.upcoming')}
                </Text>
                <View style={styles.stack}>
                  {groups.upcoming.map((c) => (
                    <UpcomingRow
                      key={c.id}
                      challenge={c}
                      today={today}
                      onOpen={() => open(c.id)}
                      onRemind={() => void remind(c)}
                    />
                  ))}
                </View>
              </View>
            )}

            {showFinished && (
              <View style={styles.section}>
                <Text
                  style={[styles.sectionTitle, { color: colors.textPrimary }]}
                  accessibilityRole="header"
                >
                  {t('challenges.sections.finished')}
                </Text>
                {gridFinished ? (
                  <View style={styles.grid}>
                    {groups.finished.map((c) => (
                      <FinishedTile
                        key={c.id}
                        challenge={c}
                        width={tileWidth}
                        onOpen={() => open(c.id)}
                      />
                    ))}
                  </View>
                ) : (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.railBleed}
                    contentContainerStyle={styles.rail}
                  >
                    {groups.finished.map((c) => (
                      <FinishedTile
                        key={c.id}
                        challenge={c}
                        width={150}
                        onOpen={() => open(c.id)}
                      />
                    ))}
                  </ScrollView>
                )}
              </View>
            )}

            {emptyFilter && (
              <View style={[styles.dashed, styles.dashedColumn, { borderColor: colors.border }]}>
                <Hexagon size={56} colors={[colors.surfaceMuted, colors.surfaceMuted]}>
                  <Icon name="flag" color={colors.textSecondary} size={24} />
                </Hexagon>
                <Text
                  style={[styles.dashedTitle, styles.centerText, { color: colors.textPrimary }]}
                >
                  {t(`challenges.empty.${filter}`)}
                </Text>
                {filter === 'joined' && groups.open.length > 0 && (
                  <PressableScale
                    onPress={() => challengesActions.setFilter('open')}
                    accessibilityRole="button"
                    style={[styles.messageButton, { backgroundColor: colors.primary }]}
                  >
                    <Text style={[styles.messageButtonText, { color: colors.onPrimary }]}>
                      {t('challenges.empty.seeOpen')}
                    </Text>
                  </PressableScale>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
      <JoinSheet
        challenge={payingChallenge}
        balance={state.coinBalance}
        pending={payingChallenge ? !!state.pending[payingChallenge.id] : false}
        onConfirm={() => payingChallenge && void doJoin(payingChallenge)}
        onClose={() => setPaying(null)}
      />
      <WalletSheet visible={walletOpen} source="challenges" onClose={() => setWalletOpen(false)} />
      <Confetti playKey={state.celebration} />
      <Toast
        message={toast.message}
        tone={toast.tone}
        id={toast.id}
        bottom={clearance + spacing.sm}
        onHide={toast.hide}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, gap: 22 },
  filters: { gap: 8, paddingHorizontal: spacing.lg },
  chip: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipText: { fontSize: 14, fontWeight: typography.weight.bold },
  count: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: 11, fontWeight: typography.weight.heavy },
  section: { gap: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 19, fontWeight: typography.weight.heavy, textAlign: 'left' },
  sectionAside: { fontSize: 13, fontWeight: typography.weight.bold },
  bleed: { marginHorizontal: -spacing.lg },
  rail: { gap: 12, paddingHorizontal: spacing.lg, paddingTop: 4, paddingBottom: 22 },
  railBleed: { marginHorizontal: -spacing.lg, marginBottom: -12 },
  stack: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  dashed: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 22,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  dashedColumn: { flexDirection: 'column', paddingVertical: 28 },
  dashedTitle: { fontSize: 15, fontWeight: typography.weight.heavy, textAlign: 'left' },
  dashedSub: { fontSize: 13, textAlign: 'left' },
  centerText: { textAlign: 'center' },
  grow: { flex: 1, gap: 2 },
  skeleton: { gap: 14 },
  skMine: { borderRadius: 24, padding: spacing.lg, gap: 14 },
  skRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  skLines: { flex: 1, gap: 8 },
  skBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  skGap: { marginTop: 8 },
  message: { alignItems: 'center', gap: spacing.lg, padding: spacing.xl },
  messageTitle: { fontSize: 16, fontWeight: typography.weight.bold, textAlign: 'center' },
  messageButton: {
    height: 48,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  messageButtonText: { fontSize: 15, fontWeight: typography.weight.bold },
});
