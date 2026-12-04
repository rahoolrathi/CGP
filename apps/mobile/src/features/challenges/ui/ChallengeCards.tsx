import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, View, type DimensionValue } from 'react-native';
import { formatDay } from '../../../shared/dates';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { avatarColor, initialsOf } from '../../../shared/ui/avatar';
import { CoinIcon } from '../../../shared/ui/CoinIcon';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { ProgressRing } from '../../../shared/ui/ProgressRing';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import type { ChallengeSummary } from '../data';
import { EarnLine, EntryChip } from './CoinParts';
import { Emblem, GradientFill, Hexagon } from './Graphics';
import { goalText, looks, progressView, timeLabel } from './look';
import { Spinner } from '../../../shared/ui/Spinner';

interface CardProps {
  challenge: ChallengeSummary;
  today: string;
  onOpen: () => void;
}

/** Springs in once when a challenge was just joined. */
function usePop(play: boolean) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(play && !reduceMotion ? 0.6 : 1));
  useEffect(() => {
    if (!play || reduceMotion) return;
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      damping: 11,
      stiffness: 160,
    }).start();
  }, [play, reduceMotion, scale]);
  return scale;
}

/** Gradient card for a challenge the employee is in, with a progress ring. */
export function MyChallengeCard({
  challenge,
  today,
  onOpen,
  width,
  fresh,
}: CardProps & { width: DimensionValue; fresh: boolean }) {
  const { t, i18n } = useTranslation();
  const look = looks[challenge.emblem.theme];
  const progress = progressView(challenge, t, i18n.language);
  const scale = usePop(fresh);
  const time = timeLabel(challenge, today, t);

  return (
    <Animated.View style={{ width, transform: [{ scale }] }}>
      <PressableScale
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={t('challenges.card.a11y', {
          title: challenge.title,
          kind: t(`challenges.kind.${challenge.kind}`),
          progress: progress.stat,
          time,
        })}
        style={[styles.mine, { boxShadow: `0 6px 14px ${look.shadow}` }]}
      >
        <GradientFill colors={look.banner} />
        <View style={styles.mineTop}>
          <ProgressRing
            size={64}
            stroke={6}
            progress={progress.share}
            track="rgba(255,255,255,0.2)"
            color={look.ring}
          >
            <Text allowFontScaling={false} style={styles.ringText}>
              {progress.center}
            </Text>
          </ProgressRing>
          <View style={styles.grow}>
            <Text style={[styles.kind, { color: look.tag }]} numberOfLines={1}>
              {t(`challenges.kind.${challenge.kind}`)}
            </Text>
            <Text style={styles.mineTitle} numberOfLines={1}>
              {challenge.title}
            </Text>
            <Text style={styles.mineStat} numberOfLines={1}>
              {progress.stat}
            </Text>
          </View>
        </View>
        <View style={styles.mineBottom}>
          <View style={styles.timeChip}>
            <Icon name="clock" color={palette.neutral0} size={13} strokeWidth={2.4} />
            <Text style={styles.timeText}>{time}</Text>
          </View>
          <View style={styles.view}>
            <Text style={styles.viewText}>{t('challenges.card.view')}</Text>
            <Icon name="chevron" color={palette.neutral0} size={14} strokeWidth={2.6} />
          </View>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

/** Up to three overlapping faces of colleagues who joined. */
function Faces({ challenge }: { challenge: ChallengeSummary }) {
  const { colors } = useTheme();
  return (
    <View
      style={styles.faces}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {challenge.participantPreview.map((person, i) => (
        <View
          key={person.id}
          style={[
            styles.face,
            { backgroundColor: avatarColor(person.id), borderColor: colors.surface, zIndex: 3 - i },
          ]}
        >
          <Text allowFontScaling={false} style={styles.faceText}>
            {initialsOf(person.fullName)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Big card with a badge banner for a running challenge the employee has not joined. */
export function JoinCard({
  challenge,
  today,
  onOpen,
  onJoin,
  pending,
}: CardProps & { onJoin: () => void; pending: boolean }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const look = looks[challenge.emblem.theme];
  const time = timeLabel(challenge, today, t);
  const goal = goalText(challenge, t, lang);

  return (
    <View style={[styles.join, { backgroundColor: colors.surface }]}>
      <PressableScale
        onPress={onOpen}
        pressedScale={0.98}
        accessibilityRole="button"
        accessibilityLabel={`${challenge.title}, ${t(`challenges.kind.${challenge.kind}`)}, ${time}. ${goal}`}
      >
        <View style={styles.banner}>
          <GradientFill colors={look.banner} stripes />
          <Emblem emblem={challenge.emblem} size={74} />
          <View style={[styles.bannerChip, styles.chipStart]}>
            <Text style={styles.bannerChipText}>{t(`challenges.kind.${challenge.kind}`)}</Text>
          </View>
          <View style={[styles.bannerChip, styles.chipEnd, { backgroundColor: palette.neutral0 }]}>
            <Text style={[styles.bannerChipText, { color: palette.neutral900 }]}>{time}</Text>
          </View>
        </View>
        <View style={styles.joinBody}>
          <Text style={[styles.joinTitle, { color: colors.textPrimary }]}>{challenge.title}</Text>
          <Text style={[styles.joinGoal, { color: colors.textSecondary }]}>{goal}</Text>
          <EarnLine challenge={challenge} />
        </View>
      </PressableScale>
      <View style={styles.joinFooter}>
        <View style={styles.people}>
          <Faces challenge={challenge} />
          <Text style={[styles.peopleText, { color: colors.textSecondary }]}>
            {t('challenges.card.joined', {
              count: challenge.participantCount,
              formatted: challenge.participantCount.toLocaleString(lang),
            })}
          </Text>
        </View>
        <PressableScale
          onPress={onJoin}
          disabled={pending}
          accessibilityRole="button"
          accessibilityLabel={`${t('challenges.actions.joinA11y', { title: challenge.title })}, ${
            challenge.entryCoins
              ? t('challenges.coins.entryA11y', { count: challenge.entryCoins })
              : t('challenges.coins.free')
          }`}
          accessibilityState={{ busy: pending }}
          style={[styles.joinButton, { backgroundColor: colors.primary }]}
        >
          {pending ? (
            <Spinner color={palette.neutral0} />
          ) : (
            <>
              <Icon name="plus" color={palette.neutral0} size={16} strokeWidth={2.8} />
              <Text style={styles.joinButtonText}>{t('challenges.actions.join')}</Text>
              <View style={styles.joinPrice}>
                {challenge.entryCoins > 0 && <CoinIcon size={14} />}
                <Text style={styles.joinPriceText}>
                  {challenge.entryCoins > 0
                    ? challenge.entryCoins.toLocaleString(lang)
                    : t('challenges.coins.free')}
                </Text>
              </View>
            </>
          )}
        </PressableScale>
      </View>
    </View>
  );
}

/** Calendar tile, title and a bell to be reminded when it starts. */
export function UpcomingRow({
  challenge,
  today,
  onOpen,
  onRemind,
}: CardProps & { onRemind: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const look = looks[challenge.emblem.theme];
  const on = challenge.reminder;
  const month = formatDay(challenge.startsOn, lang, { month: 'short' });
  const day = formatDay(challenge.startsOn, lang, { day: 'numeric' });
  const startDate = formatDay(challenge.startsOn, lang, { day: 'numeric', month: 'long' });
  const kind = t(`challenges.kind.${challenge.kind}`);

  return (
    <PressableScale
      onPress={onOpen}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={t('challenges.upcoming.a11y', {
        title: challenge.title,
        kind,
        date: startDate,
      })}
      style={[styles.upcoming, { backgroundColor: colors.surface }]}
    >
      <View style={[styles.dateTile, { backgroundColor: colors.surfaceMuted }]}>
        <View style={[styles.dateMonth, { backgroundColor: look.banner[0] }]}>
          <Text style={styles.dateMonthText}>{month}</Text>
        </View>
        <Text style={[styles.dateDay, { color: colors.textPrimary }]}>{day}</Text>
      </View>
      <View style={styles.grow}>
        <Text style={[styles.upcomingTitle, { color: colors.textPrimary }]} numberOfLines={1}>
          {challenge.title}
        </Text>
        <Text style={[styles.upcomingSub, { color: colors.textSecondary }]} numberOfLines={1}>
          {kind}
        </Text>
        <View style={styles.upcomingChips}>
          <View style={[styles.upcomingChip, { backgroundColor: colors.surfaceMuted }]}>
            <Icon name="clock" size={12} color={colors.textSecondary} strokeWidth={2.4} />
            <Text
              style={[styles.upcomingChipText, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {timeLabel(challenge, today, t)}
            </Text>
          </View>
          <EntryChip coins={challenge.entryCoins} />
        </View>
      </View>
      <PressableScale
        onPress={onRemind}
        hitSlop={4}
        accessibilityRole="switch"
        accessibilityState={{ checked: on }}
        accessibilityLabel={t('challenges.upcoming.remindA11y', { title: challenge.title })}
        style={[styles.bell, { backgroundColor: on ? colors.primary : colors.surfaceMuted }]}
      >
        <Icon
          name="bell"
          color={on ? colors.onPrimary : colors.textSecondary}
          size={20}
          strokeWidth={2.2}
        />
      </PressableScale>
    </PressableScale>
  );
}

const MEDALS: Record<number, [string, string]> = {
  1: [palette.gold300, palette.gold500],
  2: ['#F1F1F1', '#B0B0B0'],
  3: ['#E9B98F', '#B9784A'],
};

/** Medal tile with the department's place or a tick for a goal reached. */
export function FinishedTile({
  challenge,
  onOpen,
  width,
}: Omit<CardProps, 'today'> & { width: DimensionValue }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const result = challenge.result;
  const place = result?.place ?? null;
  const reached = result?.reached ?? false;
  const medal: [string, string] =
    place !== null
      ? (MEDALS[place] ?? [palette.neutral100, palette.neutral300])
      : reached
        ? looks.teal.emblem
        : [palette.neutral100, palette.neutral300];
  const dark = place !== null && place > 3;
  const label =
    place !== null && result?.total
      ? t('challenges.result.place', {
          place: place.toLocaleString(lang),
          total: result.total.toLocaleString(lang),
        })
      : reached
        ? t('challenges.result.reached')
        : t('challenges.result.missed');

  return (
    <PressableScale
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${challenge.title}, ${label}`}
      style={[styles.finished, { width, backgroundColor: colors.surface }]}
    >
      <Hexagon size={54} colors={medal}>
        {place !== null ? (
          <Text
            allowFontScaling={false}
            style={[styles.medalText, { color: dark ? palette.neutral700 : palette.neutral900 }]}
          >
            #{place.toLocaleString(lang)}
          </Text>
        ) : (
          <Icon
            name="check"
            color={reached ? palette.neutral0 : palette.neutral500}
            size={24}
            strokeWidth={3}
          />
        )}
      </Hexagon>
      <Text style={[styles.finishedTitle, { color: colors.textPrimary }]} numberOfLines={2}>
        {challenge.title}
      </Text>
      {challenge.coinsEarned !== null && challenge.coinsEarned > 0 && (
        <View style={[styles.earned, { backgroundColor: colors.coinMuted }]}>
          <CoinIcon size={14} />
          <Text style={[styles.earnedText, { color: colors.textPrimary }]}>
            +{challenge.coinsEarned.toLocaleString(lang)}
          </Text>
        </View>
      )}
      <Text
        style={[
          styles.finishedResult,
          { color: reached || (place ?? 9) <= 3 ? colors.primary : colors.textSecondary },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0, gap: 2 },
  mine: {
    borderRadius: 24,
    padding: spacing.lg,
    gap: 14,
    overflow: 'hidden',
  },
  mineTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ringText: { color: palette.neutral0, fontSize: 16, fontWeight: typography.weight.heavy },
  kind: {
    fontSize: 11,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  mineTitle: {
    color: palette.neutral0,
    fontSize: 17,
    fontWeight: typography.weight.heavy,
    textAlign: 'left',
  },
  mineStat: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: typography.weight.semibold,
    textAlign: 'left',
  },
  mineBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  timeText: { color: palette.neutral0, fontSize: 12, fontWeight: typography.weight.bold },
  view: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewText: { color: palette.neutral0, fontSize: 12, fontWeight: typography.weight.bold },
  join: {
    borderRadius: 24,
    overflow: 'hidden',
    boxShadow: '0 6px 20px rgba(94,14,38,0.07)',
  },
  banner: { height: 116, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bannerChip: {
    position: 'absolute',
    top: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  chipStart: { start: 12 },
  chipEnd: { end: 12 },
  bannerChipText: {
    color: palette.neutral0,
    fontSize: 11,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.4,
  },
  joinBody: { paddingHorizontal: spacing.lg, paddingTop: 14, gap: 3 },
  joinTitle: { fontSize: 18, fontWeight: typography.weight.heavy, textAlign: 'left' },
  joinGoal: { fontSize: 13, textAlign: 'left' },
  joinFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: spacing.lg,
    paddingTop: 12,
  },
  people: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  faces: { flexDirection: 'row' },
  face: {
    width: 32,
    height: 32,
    marginEnd: -6,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceText: { color: palette.neutral0, fontSize: 11, fontWeight: typography.weight.heavy },
  peopleText: { marginStart: 12, fontSize: 12, fontWeight: typography.weight.bold, flexShrink: 1 },
  joinButton: {
    minWidth: 96,
    height: 44,
    paddingStart: 14,
    paddingEnd: 8,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  joinButtonText: { color: palette.neutral0, fontSize: 15, fontWeight: typography.weight.heavy },
  upcoming: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 20,
    overflow: 'hidden',
    boxShadow: '0 4px 16px rgba(94,14,38,0.08)',
  },
  upcomingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 9,
    height: 28,
    borderRadius: 999,
  },
  upcomingChipText: { fontSize: 11, fontWeight: typography.weight.bold },
  dateTile: { width: 52, height: 58, borderRadius: 14, overflow: 'hidden', alignItems: 'center' },
  dateMonth: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: 2 },
  dateMonthText: {
    color: palette.neutral0,
    fontSize: 10,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  dateDay: {
    flex: 1,
    textAlignVertical: 'center',
    fontSize: 19,
    fontWeight: typography.weight.heavy,
  },
  upcomingTitle: { fontSize: 15, fontWeight: typography.weight.heavy, textAlign: 'left' },
  upcomingSub: { fontSize: 12, textAlign: 'left' },
  bell: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  finished: {
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 8,
    boxShadow: '0 4px 16px rgba(94,14,38,0.05)',
  },
  medalText: { fontSize: 17, fontWeight: typography.weight.heavy },
  finishedTitle: { fontSize: 14, fontWeight: typography.weight.heavy, textAlign: 'center' },
  earned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    height: 24,
    borderRadius: radius.pill,
  },
  earnedText: { fontSize: 12, fontWeight: typography.weight.heavy },
  upcomingChips: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  joinPrice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginStart: 2,
    paddingHorizontal: 7,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  joinPriceText: { color: palette.neutral0, fontSize: 12, fontWeight: typography.weight.heavy },
  finishedResult: { fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'center' },
});
