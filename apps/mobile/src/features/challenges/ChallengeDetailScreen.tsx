import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Animated,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { daysBetween, formatDay, qatarToday } from '../../shared/dates';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { avatarColor, initialsOf } from '../../shared/ui/avatar';
import { CoinIcon } from '../../shared/ui/CoinIcon';
import { DepartmentTile } from '../../shared/ui/DepartmentTile';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { ProgressRing } from '../../shared/ui/ProgressRing';
import { Toast, useToast } from '../../shared/ui/Toast';
import type { ChallengeDetail, ChallengeSummary, RuleKey } from './data';
import {
  challengesActions,
  refundsOnLeave,
  summaryOf,
  useChallengesState,
} from './data/challengesStore';
import { ChallengeSheets, type SheetKind } from './ui/ChallengeSheets';
import { CoinBalancePill } from './ui/CoinParts';
import { RewardPodium } from './ui/RewardPodium';
import { Confetti, Emblem, GradientFill } from './ui/Graphics';
import { goalText, kmOf, looks, progressView, timeLabel } from './ui/look';
import { RouteLine } from './ui/RouteLine';

type Tab = 'board' | 'me' | 'about';

const ruleIcons: Record<RuleKey, IconName> = {
  averagePerPerson: 'users',
  lateJoinCounts: 'clock',
  healthConnectOnly: 'shield',
  stepsPerKm: 'footprints',
  postcardAtStops: 'mapPin',
  weekendTarget: 'zap',
  noRanking: 'user',
};

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/challenges'));

/** One challenge: badge hero, a summary strip, and Leaderboard, My progress and About tabs. */
export function ChallengeDetailScreen({ challengeId }: { challengeId: string }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const state = useChallengesState();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('board');
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const [scrollY] = useState(() => new Animated.Value(0));
  const [heroHeight, setHeroHeight] = useState(360);
  const { height: screenHeight } = useWindowDimensions();
  const [today] = useState(() => qatarToday());

  useEffect(() => {
    void challengesActions.loadDetail(challengeId);
  }, [challengeId]);

  const challenge = summaryOf(state, challengeId);
  const detail = state.details[challengeId] ?? null;
  const status = state.detailStatus[challengeId] ?? 'loading';
  const pending = !!state.pending[challengeId];

  if (!challenge) {
    return (
      <View
        style={[
          styles.screen,
          styles.center,
          { backgroundColor: colors.background, paddingTop: insets.top },
        ]}
      >
        {status === 'error' ? (
          <>
            <Text style={[styles.messageTitle, { color: colors.textPrimary }]}>
              {t('challenges.errors.detail')}
            </Text>
            <PressableScale
              onPress={() => void challengesActions.retryDetail(challengeId)}
              accessibilityRole="button"
              style={[styles.wide, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.wideText, { color: colors.onPrimary }]}>
                {t('common.retry')}
              </Text>
            </PressableScale>
            <PressableScale onPress={goBack} accessibilityRole="button" style={styles.link}>
              <Text style={[styles.linkText, { color: colors.primary }]}>{t('common.close')}</Text>
            </PressableScale>
          </>
        ) : (
          <ActivityIndicator color={colors.primary} accessibilityLabel={t('common.loading')} />
        )}
      </View>
    );
  }

  const look = looks[challenge.emblem.theme];
  const kind = t(`challenges.kind.${challenge.kind}`);
  const dates = `${formatDay(challenge.startsOn, lang, { day: 'numeric', month: 'short' })} – ${formatDay(challenge.endsOn, lang, { day: 'numeric', month: 'short' })}`;

  const doJoin = async () => {
    const error = await challengesActions.join(challenge.id);
    setSheet(null);
    toast.show(
      error
        ? t(
            `challenges.errors.${error === 'closed' ? 'closed' : error === 'notEnoughCoins' ? 'notEnoughCoins' : 'join'}`,
          )
        : t('challenges.toast.joined', { title: challenge.title }),
    );
  };

  // Paid challenges confirm the coins first; free ones join on the tap.
  const join = () => (challenge.entryCoins > 0 ? setSheet('join') : void doJoin());

  const doLeave = async () => {
    const error = await challengesActions.leave(challenge.id);
    setSheet(null);
    toast.show(
      error ? t('challenges.errors.leave') : t('challenges.toast.left', { title: challenge.title }),
    );
  };

  const remind = async () => {
    const on = await challengesActions.toggleReminder(challenge.id);
    toast.show(
      on === null
        ? t('challenges.errors.reminder')
        : on
          ? t('challenges.toast.reminderOn', {
              date: formatDay(challenge.startsOn, lang, { day: 'numeric', month: 'long' }),
            })
          : t('challenges.toast.reminderOff'),
    );
  };

  const tabs: { id: Tab; label: string }[] = [
    {
      id: 'board',
      label: t(
        challenge.kind === 'personalGoal' ? 'challenges.tabs.whoIsIn' : 'challenges.tabs.board',
      ),
    },
    { id: 'me', label: t('challenges.tabs.me') },
    { id: 'about', label: t('challenges.tabs.about') },
  ];
  const active = challenge.status === 'active';
  const joinLabel =
    challenge.kind === 'departmentRace' &&
    challenge.progress.kind === 'departmentRace' &&
    challenge.progress.myDepartment
      ? t('challenges.actions.joinFor', { department: challenge.progress.myDepartment.name })
      : t('challenges.actions.joinChallenge');
  // Nothing to rank or track before the start, so an upcoming challenge shows only its rules.
  const upcoming = challenge.status === 'upcoming';
  const shownTab: Tab = upcoming ? 'about' : tab;
  const barHeight = insets.top + spacing.sm * 2 + 44;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* The banner stays put; the page slides up over it on a rounded sheet. */}
      <View style={[styles.heroBack, { height: heroHeight + 40 }]} pointerEvents="none">
        <GradientFill colors={look.banner} stripes />
      </View>
      <Animated.View
        pointerEvents="none"
        onLayout={(e) => setHeroHeight(Math.round(e.nativeEvent.layout.height))}
        style={[
          styles.hero,
          { paddingTop: barHeight },
          {
            opacity: scrollY.interpolate({
              inputRange: [0, heroHeight * 0.55],
              outputRange: [1, 0],
              extrapolate: 'clamp',
            }),
            transform: [
              {
                translateY: scrollY.interpolate({
                  inputRange: [-200, 0, heroHeight],
                  outputRange: [60, 0, -heroHeight * 0.35],
                  extrapolate: 'clamp',
                }),
              },
              {
                scale: scrollY.interpolate({
                  inputRange: [-200, 0, heroHeight],
                  outputRange: [1.12, 1, 0.9],
                  extrapolate: 'clamp',
                }),
              },
            ],
          },
        ]}
      >
        <Emblem emblem={challenge.emblem} size={92} />
        <Text style={[styles.heroKind, { color: look.tag }]}>
          {kind} · {dates}
        </Text>
        <Text style={styles.heroTitle} accessibilityRole="header">
          {challenge.title}
        </Text>
        <Text style={styles.heroGoal}>{goalText(challenge, t, lang)}</Text>
      </Animated.View>

      <Animated.ScrollView
        style={styles.scroller}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
          useNativeDriver: true,
        })}
        contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}
      >
        <View style={{ height: heroHeight - 6 }} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.background, minHeight: screenHeight - barHeight },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <Strip challenge={challenge} detail={detail} onPeople={() => setSheet('people')} />

          <Rewards challenge={challenge} />

          {!upcoming && (
            <View
              style={[styles.tabs, { backgroundColor: colors.surfaceMuted }]}
              accessibilityRole="tablist"
            >
              {tabs.map(({ id, label }) => {
                const on = id === shownTab;
                return (
                  <PressableScale
                    key={id}
                    onPress={() => setTab(id)}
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
                    <Text
                      style={[
                        styles.tabText,
                        { color: on ? colors.primary : colors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {label}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
          )}

          <View style={styles.body}>
            {!detail ? (
              status === 'error' ? (
                <View style={styles.center}>
                  <Text style={[styles.note, { color: colors.textSecondary }]}>
                    {t('challenges.errors.detail')}
                  </Text>
                  <PressableScale
                    onPress={() => void challengesActions.retryDetail(challenge.id)}
                    accessibilityRole="button"
                    style={styles.link}
                  >
                    <Text style={[styles.linkText, { color: colors.primary }]}>
                      {t('common.retry')}
                    </Text>
                  </PressableScale>
                </View>
              ) : (
                <View style={[styles.card, styles.loading, { backgroundColor: colors.surface }]}>
                  <ActivityIndicator
                    color={colors.primary}
                    accessibilityLabel={t('common.loading')}
                  />
                </View>
              )
            ) : shownTab === 'board' ? (
              <Board detail={detail} onPeople={() => setSheet('people')} />
            ) : shownTab === 'me' ? (
              <MyProgress detail={detail} />
            ) : (
              <About detail={detail} />
            )}
          </View>
        </View>
      </Animated.ScrollView>

      {/* Fixed top bar; fills with the banner colour once the sheet reaches it. */}
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.topBarFill,
            {
              opacity: scrollY.interpolate({
                inputRange: [heroHeight - barHeight - 40, heroHeight - barHeight],
                outputRange: [0, 1],
                extrapolate: 'clamp',
              }),
            },
          ]}
        >
          <GradientFill colors={look.banner} />
        </Animated.View>
        <PressableScale
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          style={styles.round}
        >
          <Icon name="back" color={palette.neutral0} size={22} strokeWidth={2.4} />
        </PressableScale>
        <Animated.Text
          numberOfLines={1}
          style={[
            styles.topTitle,
            {
              opacity: scrollY.interpolate({
                inputRange: [heroHeight - barHeight - 20, heroHeight - barHeight + 10],
                outputRange: [0, 1],
                extrapolate: 'clamp',
              }),
            },
          ]}
        >
          {challenge.title}
        </Animated.Text>
        <View style={styles.heroEnd}>
          <View style={styles.heroChip}>
            <Text style={styles.heroChipText}>{timeLabel(challenge, today, t)}</Text>
          </View>
          <CoinBalancePill balance={state.coinBalance} />
        </View>
      </View>

      {challenge.status !== 'finished' && (
        <View
          style={[
            styles.action,
            { paddingBottom: insets.bottom + spacing.lg, backgroundColor: colors.background },
          ]}
        >
          {challenge.joined ? (
            <>
              <View style={[styles.inBar, { backgroundColor: colors.surface }]}>
                <PressableScale
                  onPress={() => setSheet('people')}
                  pressedScale={0.98}
                  accessibilityRole="button"
                  accessibilityLabel={t('challenges.actions.joinedA11y', {
                    count: challenge.participantCount,
                  })}
                  style={styles.inMain}
                >
                  <View style={[styles.inTick, { backgroundColor: colors.success }]}>
                    <Icon name="check" color={palette.neutral0} size={18} strokeWidth={3.2} />
                  </View>
                  <View style={styles.grow}>
                    <Text style={[styles.inTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                      {t('challenges.actions.youreIn')}
                    </Text>
                    <View style={styles.inSubRow}>
                      <MiniFaces challenge={challenge} />
                      <Text
                        style={[styles.inSub, { color: colors.textSecondary }]}
                        numberOfLines={1}
                      >
                        {t('challenges.card.joined', {
                          count: challenge.participantCount,
                          formatted: challenge.participantCount.toLocaleString(lang),
                        })}
                      </Text>
                      <Icon name="chevron" color={colors.textSecondary} size={14} />
                    </View>
                  </View>
                </PressableScale>
                <PressableScale
                  onPress={() => setSheet('leave')}
                  disabled={pending}
                  accessibilityRole="button"
                  accessibilityLabel={t('challenges.actions.leave')}
                  style={[styles.leaveButton, { backgroundColor: colors.danger }]}
                >
                  <Icon name="logout" color={palette.neutral0} size={20} strokeWidth={2.4} />
                </PressableScale>
              </View>
            </>
          ) : active ? (
            <PressableScale
              onPress={join}
              disabled={pending}
              accessibilityRole="button"
              accessibilityState={{ busy: pending }}
              accessibilityLabel={`${joinLabel}, ${
                challenge.entryCoins
                  ? t('challenges.coins.entryA11y', { count: challenge.entryCoins })
                  : t('challenges.coins.free')
              }`}
              style={[styles.joinBar, { backgroundColor: colors.primary }]}
            >
              {pending ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <>
                  <View style={styles.joinPlus}>
                    <Icon name="plus" color={palette.neutral0} size={18} strokeWidth={3} />
                  </View>
                  <Text style={[styles.joinBarText, { color: colors.onPrimary }]} numberOfLines={1}>
                    {joinLabel}
                  </Text>
                  <View style={styles.joinPrice}>
                    {challenge.entryCoins > 0 && <CoinIcon size={18} />}
                    <Text style={styles.joinPriceText}>
                      {challenge.entryCoins > 0
                        ? challenge.entryCoins.toLocaleString(lang)
                        : t('challenges.coins.free')}
                    </Text>
                  </View>
                </>
              )}
            </PressableScale>
          ) : (
            <PressableScale
              onPress={() => void remind()}
              disabled={pending}
              accessibilityRole="switch"
              accessibilityState={{ checked: challenge.reminder }}
              style={[
                styles.wide,
                styles.grow,
                challenge.reminder
                  ? {
                      backgroundColor: colors.surface,
                      borderWidth: 1.5,
                      borderColor: colors.primary,
                    }
                  : { backgroundColor: colors.primary },
              ]}
            >
              <Icon
                name="bell"
                color={challenge.reminder ? colors.primary : colors.onPrimary}
                size={18}
              />
              <Text
                style={[
                  styles.wideText,
                  { color: challenge.reminder ? colors.primary : colors.onPrimary },
                ]}
              >
                {challenge.reminder
                  ? t('challenges.actions.reminderOn')
                  : t('challenges.actions.remind')}
              </Text>
            </PressableScale>
          )}
        </View>
      )}
      <ChallengeSheets
        sheet={sheet}
        challenge={challenge}
        balance={state.coinBalance}
        pending={pending}
        refund={refundsOnLeave(challenge)}
        onJoin={() => void doJoin()}
        onLeave={() => void doLeave()}
        onClose={() => setSheet(null)}
      />
      <Confetti playKey={state.celebration} />
      <Toast
        message={toast.message}
        id={toast.id}
        bottom={insets.bottom + 96}
        onHide={toast.hide}
      />
    </View>
  );
}

/** Three numbers under the hero. */
function Strip({
  challenge,
  detail,
  onPeople,
}: {
  challenge: ChallengeSummary;
  detail: ChallengeDetail | null;
  onPeople: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const n = (value: number) => value.toLocaleString(lang);
  const p = challenge.progress;
  const people = {
    value: n(challenge.participantCount),
    label: t('challenges.strip.people'),
    people: challenge.participantCount > 0,
  };
  let items: { value: string; label: string; accent?: boolean; people?: boolean }[];

  if (challenge.status === 'upcoming') {
    items = [
      {
        value: formatDay(challenge.startsOn, lang, { day: 'numeric', month: 'short' }),
        label: t('challenges.strip.starts'),
        accent: true,
      },
      {
        value: n(daysBetween(challenge.startsOn, challenge.endsOn) + 1),
        label: t('challenges.strip.days'),
      },
      people,
    ];
  } else if (challenge.status === 'finished' && challenge.result) {
    const r = challenge.result;
    items = [
      r.place !== null && r.total
        ? {
            value: `#${n(r.place)}`,
            label: t('challenges.strip.ofTotal', { total: n(r.total) }),
            accent: true,
          }
        : {
            value: r.reached ? '✓' : '–',
            label: t(r.reached ? 'challenges.result.reached' : 'challenges.result.missed'),
            accent: true,
          },
      people,
      {
        value: n(daysBetween(challenge.startsOn, challenge.endsOn) + 1),
        label: t('challenges.strip.days'),
      },
    ];
  } else if (p.kind === 'departmentRace') {
    const mine = p.myDepartment;
    items = [
      mine
        ? { value: `#${n(mine.rank)}`, label: mine.name, accent: true }
        : { value: '–', label: t('challenges.strip.rank'), accent: true },
      {
        value: mine ? n(Math.round(mine.averageSteps)) : '–',
        label: t('challenges.strip.avgSteps'),
      },
      detail?.myDepartmentJoined
        ? {
            value: `${n(detail.myDepartmentJoined.joined)}/${n(detail.myDepartmentJoined.members)}`,
            label: t('challenges.strip.joined'),
            people: challenge.participantCount > 0,
          }
        : people,
    ];
  } else if (p.kind === 'teamGoal') {
    items = [
      {
        value: n(Math.round(p.doneKm)),
        label: t('challenges.strip.ofKm', { km: n(p.targetKm) }),
        accent: true,
      },
      p.nextStop
        ? {
            value: `${n(Math.round(p.nextStop.km - p.doneKm))} km`,
            label: t('challenges.strip.toStop', { stop: p.nextStop.name }),
          }
        : { value: `${n(p.targetKm)} km`, label: t('challenges.strip.goal') },
      people,
    ];
  } else {
    items = [
      { value: n(p.targetSteps), label: t('challenges.strip.stepGoal'), accent: true },
      {
        value: n(daysBetween(challenge.startsOn, challenge.endsOn) + 1),
        label: t('challenges.strip.days'),
      },
      people,
    ];
  }

  return (
    <View style={[styles.strip, { backgroundColor: colors.surface }]}>
      {items.map((item, i) => {
        const style = [
          styles.stripItem,
          i > 0 && { borderStartWidth: 1, borderColor: colors.surfaceMuted },
        ];
        const content = (
          <>
            <Text
              style={[
                styles.stripValue,
                { color: item.accent ? colors.primary : colors.textPrimary },
              ]}
              numberOfLines={1}
            >
              {item.value}
            </Text>
            <View style={styles.stripLabelRow}>
              <Text style={[styles.stripLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                {item.label}
              </Text>
              {item.people && <Icon name="chevron" color={colors.textSecondary} size={12} />}
            </View>
          </>
        );
        return item.people ? (
          <PressableScale
            key={i}
            onPress={onPeople}
            accessibilityRole="button"
            accessibilityLabel={`${item.value} ${item.label}. ${t('challenges.people.open')}`}
            style={style}
          >
            {content}
          </PressableScale>
        ) : (
          <View key={i} style={style} accessible accessibilityLabel={`${item.value} ${item.label}`}>
            {content}
          </View>
        );
      })}
    </View>
  );
}

function Board({ detail, onPeople }: { detail: ChallengeDetail; onPeople: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const c = detail.challenge;

  if (c.kind === 'personalGoal') {
    return (
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        {detail.whoIsIn.map((person) => (
          <View
            key={person.id}
            style={styles.row}
            accessible
            accessibilityLabel={`${person.fullName}, ${person.departmentName}`}
          >
            <View style={[styles.avatar, { backgroundColor: avatarColor(person.id) }]}>
              <Text allowFontScaling={false} style={styles.avatarText}>
                {initialsOf(person.fullName)}
              </Text>
            </View>
            <View style={styles.grow}>
              <Text style={[styles.rowName, { color: colors.textPrimary }]} numberOfLines={1}>
                {person.fullName}
              </Text>
              <Text style={[styles.rowSub, { color: colors.textSecondary }]} numberOfLines={1}>
                {person.departmentName}
              </Text>
            </View>
          </View>
        ))}
        <SeeAll count={c.participantCount} onPress={onPeople} />
      </View>
    );
  }

  if (!detail.standings.length) {
    return (
      <View style={[styles.card, styles.padded, { backgroundColor: colors.surface }]}>
        <Text style={[styles.note, { color: colors.textSecondary }]}>
          {t('challenges.board.notStarted')}
        </Text>
      </View>
    );
  }

  const top = detail.standings[0]?.value || 1;
  const p = c.progress;
  const km = c.kind === 'teamGoal';
  return (
    <>
      {p.kind === 'teamGoal' && detail.route.length > 0 && c.status === 'active' && (
        <View style={[styles.card, styles.padded, { backgroundColor: colors.surface }]}>
          <RouteLine
            doneKm={p.doneKm}
            targetKm={p.targetKm}
            stops={detail.route}
            nextStop={p.nextStop}
            accessibilityLabel={t('challenges.board.routeA11y', {
              done: Math.round(p.doneKm).toLocaleString(lang),
              target: p.targetKm.toLocaleString(lang),
              stop: p.nextStop?.name ?? '',
            })}
          />
        </View>
      )}
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        {detail.standings.map((s, i) => {
          const value = km
            ? `${s.value.toLocaleString(lang)} km`
            : Math.round(s.value).toLocaleString(lang);
          return (
            <View
              key={s.departmentId}
              style={[styles.row, s.isMine && { backgroundColor: colors.primaryMuted }]}
              accessible
              accessibilityLabel={t('challenges.board.rowA11y', {
                rank: s.rank,
                name: s.name,
                value,
              })}
            >
              <Text
                style={[styles.rank, { color: s.isMine ? colors.primary : colors.textSecondary }]}
              >
                {s.rank.toLocaleString(lang)}
              </Text>
              <DepartmentTile id={s.departmentId} shortName={s.shortName} size={34} />
              <View style={styles.grow}>
                <View style={styles.rowTop}>
                  <Text style={[styles.rowName, { color: colors.textPrimary }]} numberOfLines={1}>
                    {s.name}
                  </Text>
                  <Text style={[styles.rowValue, { color: colors.textPrimary }]}>{value}</Text>
                </View>
                <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
                  <View
                    style={[
                      styles.bar,
                      {
                        width: `${Math.max((s.value / top) * 100, 2)}%`,
                        backgroundColor: s.isMine
                          ? colors.primary
                          : i === 0
                            ? palette.gold500
                            : colors.border,
                      },
                    ]}
                  />
                </View>
              </View>
            </View>
          );
        })}
        {c.participantCount > 0 && <SeeAll count={c.participantCount} onPress={onPeople} />}
      </View>
    </>
  );
}

/** Up to three small overlapping faces of colleagues who joined. */
function MiniFaces({ challenge }: { challenge: ChallengeSummary }) {
  const { colors } = useTheme();
  if (!challenge.participantPreview.length) return null;
  return (
    <View
      style={styles.miniFaces}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {challenge.participantPreview.map((person, i) => (
        <View
          key={person.id}
          style={[
            styles.miniFace,
            { backgroundColor: avatarColor(person.id), borderColor: colors.surface, zIndex: 3 - i },
          ]}
        >
          <Text allowFontScaling={false} style={styles.miniFaceText}>
            {initialsOf(person.fullName)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Row at the end of a list that opens everyone who joined, with search. */
function SeeAll({ count, onPress }: { count: number; onPress: () => void }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.seeAll, { borderColor: colors.surfaceMuted }]}
    >
      <Icon name="search" color={colors.primary} size={16} />
      <Text style={[styles.seeAllText, { color: colors.primary }]}>
        {t('challenges.people.seeAll', { count, formatted: count.toLocaleString(i18n.language) })}
      </Text>
      <Icon name="chevron" color={colors.primary} size={14} />
    </PressableScale>
  );
}

/** Coins on offer, or what the employee earned once it is over. */
function Rewards({ challenge }: { challenge: ChallengeSummary }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const p = challenge.progress;
  if (!challenge.rewards.length) return null;
  const earned = challenge.coinsEarned;

  if (challenge.status === 'finished' && earned !== null) {
    return (
      <View
        style={[styles.earned, { backgroundColor: earned > 0 ? colors.coinMuted : colors.surface }]}
        accessible
        accessibilityLabel={
          earned > 0
            ? t('challenges.rewards.earned', { coins: earned })
            : t('challenges.rewards.earnedNone')
        }
      >
        <CoinIcon size={34} />
        <View style={styles.grow}>
          <Text style={[styles.earnedTitle, { color: colors.textPrimary }]}>
            {earned > 0
              ? t('challenges.rewards.earned', { coins: earned.toLocaleString(i18n.language) })
              : t('challenges.rewards.earnedNone')}
          </Text>
          <Text style={[styles.earnedSub, { color: colors.textSecondary }]}>
            {t('challenges.rewards.earnedSub')}
          </Text>
        </View>
      </View>
    );
  }

  const running = challenge.joined && challenge.status === 'active';
  const highlight = running && p.kind === 'departmentRace' ? (p.myDepartment?.rank ?? null) : null;
  const share =
    running && p.kind !== 'departmentRace' ? progressView(challenge, t, i18n.language).share : null;
  return (
    <View style={[styles.rewards, { backgroundColor: colors.surface }]}>
      <View style={styles.rewardsHead}>
        <Text style={[styles.rewardsTitle, { color: colors.textPrimary }]}>
          {t('challenges.rewards.title')}
        </Text>
        {challenge.kind === 'departmentRace' && (
          <Text style={[styles.rewardsNote, { color: colors.textSecondary }]} numberOfLines={1}>
            {t('challenges.rewards.perMember')}
          </Text>
        )}
      </View>
      <RewardPodium challenge={challenge} highlight={highlight} share={share} />
    </View>
  );
}

function MyProgress({ detail }: { detail: ChallengeDetail }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const c = detail.challenge;
  const p = c.progress;
  const total = detail.myDays.reduce((sum, d) => sum + d.steps, 0);
  const color = looks[c.emblem.theme].banner[0];

  let value: string;
  let label: string;
  let share: number;
  if (p.kind === 'teamGoal') {
    const km = kmOf(total);
    value = `${km.toLocaleString(lang)} km`;
    share = p.doneKm ? km / p.doneKm : 0;
    label = c.joined
      ? t('challenges.me.shareOfTotal', { percent: Math.round(share * 100).toLocaleString(lang) })
      : t('challenges.me.added');
  } else if (p.kind === 'personalGoal') {
    value = p.steps.toLocaleString(lang);
    share = p.steps / p.targetSteps;
    label = t('challenges.me.ofTarget', { target: p.targetSteps.toLocaleString(lang) });
  } else {
    value = total.toLocaleString(lang);
    const avg = p.myDepartment?.averageSteps ?? 0;
    share = avg ? total / avg : 0;
    label =
      c.joined && p.myDepartment
        ? t('challenges.me.ofAverage', {
            percent: Math.round(share * 100).toLocaleString(lang),
            department: p.myDepartment.name,
          })
        : t('challenges.me.yourSteps');
  }
  const max = Math.max(10000, ...detail.myDays.map((d) => d.steps));

  return (
    <>
      <View style={[styles.card, styles.meCard, { backgroundColor: colors.surface }]}>
        <ProgressRing
          size={156}
          stroke={14}
          progress={share}
          track={colors.surfaceMuted}
          color={color}
        >
          <View style={styles.center} accessible accessibilityLabel={`${value}, ${label}`}>
            <Text style={[styles.meValue, { color: colors.textPrimary }]} allowFontScaling={false}>
              {value}
            </Text>
            <Text style={[styles.meLabel, { color: colors.textSecondary }]} numberOfLines={2}>
              {label}
            </Text>
          </View>
        </ProgressRing>
        {detail.myDays.length > 0 && (
          <View style={styles.days}>
            {detail.myDays.map((d) => (
              <View
                key={d.date}
                style={styles.day}
                accessible
                accessibilityLabel={t('challenges.me.dayA11y', {
                  date: formatDay(d.date, lang, { day: 'numeric', month: 'long' }),
                  steps: d.steps.toLocaleString(lang),
                })}
              >
                <Text style={[styles.dayValue, { color: colors.textSecondary }]}>
                  {(Math.round(d.steps / 100) / 10).toLocaleString(lang)}k
                </Text>
                <View
                  style={[
                    styles.dayBar,
                    { height: Math.max((d.steps / max) * 56, 4), backgroundColor: color },
                  ]}
                />
                <Text style={[styles.dayLabel, { color: colors.textSecondary }]}>
                  {formatDay(d.date, lang, { day: 'numeric', month: 'short' })}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
      {!c.joined && c.status !== 'finished' && (
        <View style={[styles.hint, { backgroundColor: colors.coinMuted }]}>
          <Text style={[styles.hintText, { color: palette.gold700 }]}>
            {c.status === 'upcoming' ? t('challenges.me.upcoming') : t('challenges.me.notJoined')}
          </Text>
        </View>
      )}
    </>
  );
}

function About({ detail }: { detail: ChallengeDetail }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const unlock = detail.challenge.unlock;
  return (
    <>
      <View style={[styles.card, styles.rules, { backgroundColor: colors.surface }]}>
        {detail.rules.map((rule, i) => (
          <View
            key={rule}
            style={[styles.rule, i > 0 && { borderTopWidth: 1, borderColor: colors.surfaceMuted }]}
          >
            <View style={[styles.ruleIcon, { backgroundColor: colors.primaryMuted }]}>
              <Icon name={ruleIcons[rule]} color={colors.primary} size={18} strokeWidth={2.2} />
            </View>
            <Text style={[styles.ruleText, { color: colors.textPrimary }]}>
              {t(`challenges.rules.${rule}`)}
            </Text>
          </View>
        ))}
      </View>
      {unlock && (
        <View
          style={[styles.unlock, { backgroundColor: colors.surface, borderColor: palette.gold300 }]}
        >
          <View style={[styles.unlockIcon, { backgroundColor: palette.gold300 }]}>
            <Icon name="lock" color={palette.gold700} size={20} strokeWidth={2.2} />
          </View>
          <View style={styles.grow}>
            <Text style={[styles.unlockLabel, { color: palette.gold700 }]}>
              {t(`challenges.unlock.${detail.challenge.kind}`)}
            </Text>
            <Text style={[styles.unlockName, { color: colors.textPrimary }]}>{unlock}</Text>
          </View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  grow: { flex: 1, minWidth: 0, gap: 2 },
  hero: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
    paddingHorizontal: spacing.lg,
    paddingBottom: 44,
    alignItems: 'center',
    gap: 8,
  },
  heroBack: { position: 'absolute', top: 0, start: 0, end: 0 },
  scroller: { flex: 1 },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 10,
    boxShadow: '0 -8px 24px rgba(20,6,11,0.18)',
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, opacity: 0.7 },
  topBar: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    overflow: 'hidden',
  },
  topBarFill: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 },
  topTitle: {
    flex: 1,
    color: palette.neutral0,
    fontSize: 17,
    fontWeight: typography.weight.heavy,
    textAlign: 'left',
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  heroChipText: { color: palette.neutral0, fontSize: 12, fontWeight: typography.weight.bold },
  heroKind: {
    fontSize: 11,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  heroTitle: {
    color: palette.neutral0,
    fontSize: 26,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
  },
  heroGoal: { color: 'rgba(255,255,255,0.85)', fontSize: 14, textAlign: 'center' },
  strip: {
    marginTop: 14,
    marginHorizontal: spacing.lg,
    borderRadius: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    boxShadow: '0 8px 22px rgba(94,14,38,0.1)',
  },
  stripItem: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  stripLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  heroEnd: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rewards: {
    marginTop: spacing.lg,
    marginHorizontal: spacing.lg,
    borderRadius: 20,
    padding: 14,
    gap: 12,
    boxShadow: '0 4px 16px rgba(94,14,38,0.05)',
  },
  rewardsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rewardsTitle: { fontSize: 15, fontWeight: typography.weight.heavy },
  rewardsNote: { fontSize: 12, flexShrink: 1 },
  earned: {
    marginTop: spacing.lg,
    marginHorizontal: spacing.lg,
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  earnedTitle: { fontSize: 17, fontWeight: typography.weight.heavy, textAlign: 'left' },
  earnedSub: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 48,
    marginTop: 4,
    borderTopWidth: 1,
  },
  seeAllText: { fontSize: 14, fontWeight: typography.weight.bold },
  stripValue: { fontSize: 18, fontWeight: typography.weight.heavy },
  stripLabel: { fontSize: 11, fontWeight: typography.weight.semibold },
  tabs: {
    marginTop: spacing.lg,
    marginHorizontal: spacing.lg,
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.pill,
  },
  tab: {
    flex: 1,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: { fontSize: 14, fontWeight: typography.weight.bold },
  body: { marginTop: 14, marginHorizontal: spacing.lg, gap: 12 },
  card: { borderRadius: 20, padding: 6, boxShadow: '0 4px 16px rgba(94,14,38,0.05)' },
  padded: { padding: 14 },
  loading: { height: 160, alignItems: 'center', justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 14,
  },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
  rank: { width: 20, textAlign: 'center', fontSize: 13, fontWeight: typography.weight.heavy },
  rowName: { flexShrink: 1, fontSize: 14, fontWeight: typography.weight.bold, textAlign: 'left' },
  rowSub: { fontSize: 12, textAlign: 'left' },
  rowValue: { fontSize: 14, fontWeight: typography.weight.heavy },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: palette.neutral0, fontSize: 12, fontWeight: typography.weight.heavy },
  note: { fontSize: 13, lineHeight: 19, textAlign: 'center' },
  meCard: { alignItems: 'center', gap: 16, paddingVertical: 20 },
  meValue: { fontSize: 26, fontWeight: typography.weight.heavy },
  meLabel: {
    fontSize: 12,
    fontWeight: typography.weight.semibold,
    textAlign: 'center',
    maxWidth: 110,
  },
  days: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 16,
    height: 96,
  },
  day: { width: 44, alignItems: 'center', gap: 6, justifyContent: 'flex-end' },
  dayValue: { fontSize: 11, fontWeight: typography.weight.bold },
  dayBar: { width: 26, borderRadius: 8 },
  dayLabel: { fontSize: 11, fontWeight: typography.weight.bold },
  hint: { borderRadius: 16, padding: 12 },
  hintText: { fontSize: 13, fontWeight: typography.weight.semibold, textAlign: 'center' },
  rules: { paddingHorizontal: 14, paddingVertical: 2 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  ruleIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleText: {
    flex: 1,
    fontSize: 14,
    fontWeight: typography.weight.semibold,
    lineHeight: 20,
    textAlign: 'left',
  },
  unlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  unlockIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockLabel: {
    fontSize: 11,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  unlockName: { fontSize: 15, fontWeight: typography.weight.heavy, textAlign: 'left' },
  action: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: spacing.lg,
    paddingTop: 12,
  },
  inBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 6,
    paddingStart: 8,
    borderRadius: 32,
    boxShadow: '0 8px 24px rgba(20,6,11,0.14)',
  },
  inMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  inTick: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inTitle: { fontSize: 16, fontWeight: typography.weight.heavy, textAlign: 'left' },
  inSubRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  inSub: { fontSize: 12, fontWeight: typography.weight.semibold, flexShrink: 1 },
  miniFaces: { flexDirection: 'row', marginEnd: 4 },
  miniFace: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    marginEnd: -6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniFaceText: { color: palette.neutral0, fontSize: 8, fontWeight: typography.weight.heavy },
  leaveButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinBar: {
    flex: 1,
    height: 58,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingStart: 8,
    paddingEnd: 8,
    boxShadow: '0 8px 20px rgba(94,14,38,0.3)',
  },
  joinPlus: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  joinBarText: { flex: 1, fontSize: 16, fontWeight: typography.weight.heavy, textAlign: 'left' },
  joinPrice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 21,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  joinPriceText: { color: palette.neutral0, fontSize: 15, fontWeight: typography.weight.heavy },
  wide: {
    height: 54,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  wideText: { fontSize: 16, fontWeight: typography.weight.heavy },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.lg },
  linkText: { fontSize: 15, fontWeight: typography.weight.bold },
  messageTitle: { fontSize: 16, fontWeight: typography.weight.bold, textAlign: 'center' },
});
