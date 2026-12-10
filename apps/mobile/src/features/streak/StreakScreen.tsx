import { palette, typography } from '@cgb/ui-tokens';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { CoinPill } from '../../shared/coins/CoinPill';
import { useCoinBalance } from '../../shared/coins/coinBalance';
import { addDays, formatDay } from '../../shared/dates';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { CoinIcon } from '../../shared/ui/CoinIcon';
import { ErrorState } from '../../shared/ui/ErrorState';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { Bone, Skeleton } from '../../shared/ui/Skeleton';
import { Toast, useToast } from '../../shared/ui/Toast';
import { useReduceMotion } from '../../shared/useReduceMotion';
import { historyActions, useHistoryState } from '../history/data/historyStore';
import type { StreakMilestone, StreakSummary } from '../history/data/model';
import { cardSurface, CARD_RADIUS, ROW_GAP, TILE_RADIUS } from '../home/bento/tileStyle';
import { TourTarget } from '../tour/TourTarget';
import { tourScrollRef } from '../tour/tourStore';
import { WalletSheet } from '../wallet/WalletSheet';

const COINS = 6;
const FLIGHT_MS = 900;
const STAGGER_MS = 70;

interface Point {
  x: number;
  y: number;
}

/** Streak: the current run and this week, the next coin unlock, and every streak reward. */
export function StreakScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const state = useHistoryState();
  const toast = useToast();
  const summary = state.summary;
  const balance = useCoinBalance(summary ? summary.coinBalance : null);
  const [walletOpen, setWalletOpen] = useState(false);

  useEffect(() => {
    void historyActions.load();
  }, []);

  // While coins are in the air the pill keeps the old balance, then ticks up when they land.
  const [held, setHeld] = useState<number | null>(null);
  const shownBalance = useTickingNumber(held ?? balance, reduceMotion);

  const root = useRef<ComponentRef<typeof View>>(null);
  const pill = useRef<ComponentRef<typeof View>>(null);
  const flightId = useRef(0);
  const [flight, setFlight] = useState<{
    from: Point;
    to: Point;
    reward: number;
    id: number;
  } | null>(null);

  const collect = async (m: StreakMilestone, button: ComponentRef<typeof View> | null) => {
    const before = balance;
    const from = await measureCenter(button, root.current);
    const to = await measureCenter(pill.current, root.current);
    const error = await historyActions.collect(m.days);
    if (error) {
      toast.show(t(`history.errors.${error}`), 'error');
      return;
    }
    if (reduceMotion || !from || !to) return;
    setHeld(before);
    flightId.current += 1;
    setFlight({ from, to, reward: m.reward, id: flightId.current });
  };

  const dark = scheme === 'dark';
  const ember = {
    bg: dark ? '#3A2416' : palette.ember100,
    ink: dark ? palette.ember200 : palette.ember700,
    dot: palette.ember400,
    future: dark ? '#5A3A26' : palette.ember200,
  };
  const gold = {
    bg: colors.coinMuted,
    ink: dark ? palette.gold300 : palette.gold700,
    track: dark ? '#544625' : '#F1E3B4',
  };

  return (
    <View
      ref={root}
      collapsable={false}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScreenHeader
        title={t('streak.title')}
        end={<CoinPill ref={pill} coins={shownBalance} onPress={() => setWalletOpen(true)} />}
      />
      {!summary ? (
        state.status === 'error' ? (
          <ErrorState message={t('history.loadError')} onRetry={() => void historyActions.load()} />
        ) : (
          <StreakSkeleton />
        )
      ) : (
        <ScrollView
          ref={tourScrollRef('streak')}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          <TourTarget id="streak.hero">
            <Hero streak={summary.streak} today={summary.today} ember={ember} lang={lang} />
          </TourTarget>
          <NextReward streak={summary.streak} gold={gold} ember={ember} lang={lang} />

          <TourTarget id="streak.rewards">
            <View style={[styles.list, cardSurface(colors, scheme)]}>
              {summary.streak.milestones.map((m, i) => (
                <MilestoneRow
                  key={m.days}
                  milestone={m}
                  first={i === 0}
                  isNext={m === summary.streak.milestones.find((x) => x.status === 'locked')}
                  busy={state.collecting !== null}
                  ember={ember}
                  onCollect={(button) => void collect(m, button)}
                />
              ))}
            </View>
          </TourTarget>
        </ScrollView>
      )}

      {flight && (
        <CoinFlight
          key={flight.id}
          from={flight.from}
          to={flight.to}
          reward={flight.reward}
          onLanded={() => setHeld(null)}
          onDone={() => setFlight(null)}
        />
      )}

      <WalletSheet visible={walletOpen} source="all" onClose={() => setWalletOpen(false)} />
      <Toast
        message={toast.message}
        tone={toast.tone}
        id={toast.id}
        bottom={insets.bottom + 16}
        onHide={toast.hide}
      />
    </View>
  );
}

type Ember = { bg: string; ink: string; dot: string; future: string };

/** Flame and the current run, the best run, and this week's days (Sunday to Saturday). */
function Hero({
  streak,
  today,
  ember,
  lang,
}: {
  streak: StreakSummary;
  today: string;
  ember: Ember;
  lang: string;
}) {
  const { t } = useTranslation();
  const { scheme, colors } = useTheme();
  const week = useMemo(() => {
    const reachedOn = new Map(streak.lastSevenDays.map((d) => [d.date, d.reached]));
    const weekdayIndex = new Date(`${today}T00:00:00Z`).getUTCDay();
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(today, i - weekdayIndex);
      return {
        date,
        letter: formatDay(date, lang, { weekday: 'narrow' }),
        done: reachedOn.get(date) === true,
        isToday: date === today,
        future: date > today,
      };
    });
  }, [streak.lastSevenDays, today, lang]);
  const active = streak.current > 0;

  return (
    <View style={[styles.hero, { backgroundColor: ember.bg }]}>
      <View
        style={styles.heroTop}
        accessible
        accessibilityLabel={`${t('home.a11y.streak', { count: streak.current })}. ${t('history.streak.bestLabel')}: ${streak.best.toLocaleString(lang)}`}
      >
        <FlameMark size={44} active={active} ember={ember} />
        <Text style={[styles.heroCount, { color: ember.ink }]}>
          {streak.current.toLocaleString(lang)}
        </Text>
        <View
          style={[
            styles.best,
            {
              backgroundColor:
                scheme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)',
            },
          ]}
        >
          <Icon name="trophy" size={16} color={ember.ink} />
          <Text style={[styles.bestText, { color: ember.ink }]}>
            {streak.best.toLocaleString(lang)}
          </Text>
        </View>
      </View>
      <View style={styles.week}>
        {week.map((d) => (
          <View
            key={d.date}
            style={styles.weekDay}
            accessible
            accessibilityLabel={
              d.future
                ? formatDay(d.date, lang, { weekday: 'long' })
                : t(d.done ? 'history.streak.dayReached' : 'history.streak.dayMissed', {
                    day: formatDay(d.date, lang, { weekday: 'long' }),
                  })
            }
          >
            <View
              style={[
                styles.dot,
                d.done
                  ? { backgroundColor: ember.dot }
                  : { borderWidth: 2, borderColor: d.isToday ? ember.dot : ember.future },
              ]}
            >
              {d.done && <Icon name="check" size={15} color={palette.neutral0} strokeWidth={3.2} />}
            </View>
            <Text
              style={[
                styles.dotLetter,
                d.isToday
                  ? { color: colors.textPrimary, fontWeight: typography.weight.heavy }
                  : { color: colors.textMuted },
              ]}
            >
              {d.letter}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The next locked reward: coins, days needed, and how far along the run is. */
function NextReward({
  streak,
  gold,
  ember,
  lang,
}: {
  streak: StreakSummary;
  gold: { bg: string; ink: string; track: string };
  ember: Ember;
  lang: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const next = streak.milestones.find((m) => m.status === 'locked');
  if (!next) return null;
  const left = Math.max(0, next.days - streak.current);
  const share = Math.min(1, streak.current / next.days);
  return (
    <View
      style={[styles.next, { backgroundColor: gold.bg }]}
      accessible
      accessibilityLabel={t('history.streak.nextA11y', {
        count: next.reward,
        days: next.days,
        left,
      })}
    >
      <View style={styles.nextTop}>
        <CoinIcon size={36} />
        <Text
          style={[styles.nextReward, { color: gold.ink }]}
        >{`+${next.reward.toLocaleString(lang)}`}</Text>
        <View style={styles.nextDays}>
          <Icon name="flame" size={16} color={ember.dot} fill={ember.dot} />
          <Text style={[styles.nextDaysText, { color: colors.textPrimary }]}>
            {next.days.toLocaleString(lang)}
          </Text>
        </View>
      </View>
      <View style={styles.nextBottom}>
        <View style={[styles.nextTrack, { backgroundColor: gold.track }]}>
          <View style={[styles.nextFill, { width: `${share * 100}%` }]} />
        </View>
        <Text style={[styles.left, { color: colors.textMuted }]}>
          {t('streak.left', { count: left, value: left.toLocaleString(lang) })}
        </Text>
      </View>
    </View>
  );
}

function MilestoneRow({
  milestone: m,
  first,
  isNext,
  busy,
  ember,
  onCollect,
}: {
  milestone: StreakMilestone;
  first: boolean;
  isNext: boolean;
  busy: boolean;
  ember: Ember;
  onCollect: (button: ComponentRef<typeof View> | null) => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors, scheme } = useTheme();
  const button = useRef<ComponentRef<typeof View>>(null);
  const locked = m.status === 'locked';
  const lit = !locked || isNext;
  const dim = locked && !isNext;
  const status =
    m.status === 'collected'
      ? t('history.streak.statusCollected')
      : m.status === 'ready'
        ? t('history.streak.statusReady')
        : t('streak.locked');
  return (
    <View
      style={[
        styles.row,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.track },
      ]}
    >
      <View
        style={styles.rowMain}
        accessible
        accessibilityLabel={`${t('history.streak.milestone', { count: m.days })}, ${t('history.streak.plusCoins', { count: m.reward })}, ${status}`}
      >
        <View style={[styles.daysChip, { backgroundColor: lit ? ember.bg : colors.track }]}>
          <Icon
            name="flame"
            size={14}
            color={lit ? ember.ink : colors.textMuted}
            fill={lit ? ember.ink : colors.textMuted}
          />
          <Text style={[styles.daysChipText, { color: lit ? ember.ink : colors.textMuted }]}>
            {m.days.toLocaleString(lang)}
          </Text>
        </View>
        <View style={styles.reward}>
          <Svg width={18} height={18} viewBox="0 0 24 24">
            <Circle
              cx={12}
              cy={12}
              r={10}
              fill={dim ? (scheme === 'dark' ? '#544625' : '#E9DDBA') : palette.gold500}
            />
          </Svg>
          <Text style={[styles.rewardText, { color: dim ? colors.textMuted : colors.textPrimary }]}>
            {`+${m.reward.toLocaleString(lang)}`}
          </Text>
        </View>
      </View>
      {m.status === 'collected' ? (
        <View style={[styles.tick, { backgroundColor: scheme === 'dark' ? '#1E2E24' : '#E8F3EC' }]}>
          <Icon name="check" size={16} color={colors.success} strokeWidth={3} />
        </View>
      ) : m.status === 'ready' ? (
        <View ref={button} collapsable={false}>
          <PressableScale
            onPress={() => onCollect(button.current)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityState={{ busy, disabled: busy }}
            accessibilityLabel={t('history.streak.collectA11y', { count: m.reward })}
            pressedScale={0.94}
            style={[styles.collect, busy && styles.busy]}
          >
            <Text style={styles.collectText}>{t('history.streak.collect')}</Text>
          </PressableScale>
        </View>
      ) : (
        <Icon name="lock" size={18} color={colors.textMuted} />
      )}
    </View>
  );
}

function FlameMark({ size, active, ember }: { size: number; active: boolean; ember: Ember }) {
  const { colors } = useTheme();
  return (
    <Icon
      name="flame"
      size={size}
      strokeWidth={1.4}
      color={active ? palette.ember500 : colors.textMuted}
      fill={active ? ember.dot : 'none'}
    />
  );
}

/** Six coins arc from the Collect button to the coin pill, and "+N" floats up from the button. */
function CoinFlight({
  from,
  to,
  reward,
  onLanded,
  onDone,
}: {
  from: Point;
  to: Point;
  reward: number;
  onLanded: () => void;
  onDone: () => void;
}) {
  const { i18n } = useTranslation();
  const [coins] = useState(() => Array.from({ length: COINS }, () => new Animated.Value(0)));
  const [float] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const flights = Animated.stagger(
      STAGGER_MS,
      coins.map((v) =>
        Animated.timing(v, {
          toValue: 1,
          duration: FLIGHT_MS,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ),
    );
    const rise = Animated.timing(float, {
      toValue: 1,
      duration: 1100,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    Animated.parallel([flights, rise]).start(onDone);
    const landed = setTimeout(onLanded, FLIGHT_MS);
    return () => clearTimeout(landed);
  }, [coins, float, onDone, onLanded]);

  const peak = Math.min(from.y, to.y) - 80;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {coins.map((v, i) => {
        const spread = (i - (COINS - 1) / 2) * 14;
        return (
          <Animated.View
            key={i}
            style={[
              styles.flyingCoin,
              {
                opacity: v.interpolate({
                  inputRange: [0, 0.05, 0.9, 1],
                  outputRange: [0, 1, 1, 0],
                }),
                transform: [
                  {
                    translateX: v.interpolate({
                      inputRange: [0, 0.4, 1],
                      outputRange: [from.x - 11, from.x - 11 + spread, to.x - 11],
                    }),
                  },
                  {
                    translateY: v.interpolate({
                      inputRange: [0, 0.4, 1],
                      outputRange: [from.y - 11, peak + Math.abs(spread), to.y - 11],
                    }),
                  },
                  {
                    scale: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.6, 1.1, 0.7] }),
                  },
                ],
              },
            ]}
          >
            <CoinIcon size={22} />
          </Animated.View>
        );
      })}
      <Animated.Text
        style={[
          styles.plus,
          {
            opacity: float.interpolate({
              inputRange: [0, 0.15, 0.75, 1],
              outputRange: [0, 1, 1, 0],
            }),
            transform: [
              { translateX: from.x - 30 },
              {
                translateY: float.interpolate({
                  inputRange: [0, 1],
                  outputRange: [from.y - 30, from.y - 70],
                }),
              },
            ],
          },
        ]}
      >
        {`+${reward.toLocaleString(i18n.language)}`}
      </Animated.Text>
    </View>
  );
}

/** Counts up from the last shown value when the number grows (at once with reduce motion). */
function useTickingNumber(target: number | null, reduceMotion: boolean): number | null {
  const [shown, setShown] = useState(target);
  const last = useRef(target);
  useEffect(() => {
    const start = last.current;
    last.current = target;
    if (target === null || start === null || target <= start || reduceMotion) {
      const id = requestAnimationFrame(() => setShown(target));
      return () => cancelAnimationFrame(id);
    }
    const began = Date.now();
    let frame = 0;
    const step = () => {
      const p = Math.min(1, (Date.now() - began) / 500);
      setShown(Math.round(start + (target - start) * p));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, reduceMotion]);
  return shown;
}

function measureCenter(
  node: ComponentRef<typeof View> | null,
  root: ComponentRef<typeof View> | null,
): Promise<Point | null> {
  return new Promise((resolve) => {
    if (!node || !root) return resolve(null);
    root.measureInWindow((rx, ry) => {
      node.measureInWindow((x, y, w, h) => resolve({ x: x - rx + w / 2, y: y - ry + h / 2 }));
    });
  });
}

function StreakSkeleton() {
  return (
    <Skeleton style={[styles.content, styles.skeleton]}>
      <Bone h={170} r={TILE_RADIUS} />
      <Bone h={100} r={CARD_RADIUS} />
      <Bone h={232} r={CARD_RADIUS} />
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 8, gap: ROW_GAP },
  skeleton: { flex: 0 },
  hero: { borderRadius: TILE_RADIUS, padding: 20, gap: 18 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroCount: {
    flex: 1,
    fontSize: 56,
    lineHeight: 60,
    letterSpacing: -1.5,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  best: {
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bestText: { fontSize: 14, fontWeight: typography.weight.bold, fontVariant: ['tabular-nums'] },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDay: { flex: 1, alignItems: 'center', gap: 4 },
  dot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  dotLetter: { fontSize: 11, fontWeight: typography.weight.medium },
  next: { borderRadius: CARD_RADIUS, padding: 16, gap: 12 },
  nextTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nextReward: {
    flex: 1,
    fontSize: 24,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  nextDays: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nextDaysText: { fontSize: 14, fontWeight: typography.weight.bold },
  nextBottom: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nextTrack: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  nextFill: { height: 8, borderRadius: 4, backgroundColor: palette.gold500 },
  left: { fontSize: 13, fontWeight: typography.weight.bold },
  list: { borderRadius: CARD_RADIUS, paddingVertical: 4, overflow: 'hidden' },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  daysChip: {
    width: 52,
    height: 30,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  daysChipText: { fontSize: 14, fontWeight: typography.weight.heavy },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rewardText: { fontSize: 15, fontWeight: typography.weight.bold, fontVariant: ['tabular-nums'] },
  tick: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  collect: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: palette.gold500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  busy: { opacity: 0.6 },
  collectText: { color: palette.maroon900, fontSize: 14, fontWeight: typography.weight.heavy },
  flyingCoin: { position: 'absolute', top: 0, left: 0 },
  plus: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 60,
    textAlign: 'center',
    color: palette.gold700,
    fontSize: 18,
    fontWeight: typography.weight.heavy,
  },
});
