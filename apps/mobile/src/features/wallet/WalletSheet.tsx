import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  addDays,
  firstOfMonth,
  formatDay,
  monthOf,
  qatarToday,
  shiftMonth,
} from '../../shared/dates';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../shared/ui/BottomSheet';
import { CoinIcon } from '../../shared/ui/CoinIcon';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import {
  qatarDay,
  sourceOf,
  walletRanges,
  type CoinEntry,
  type CoinEntryKind,
  type CoinFlow,
  type CoinSource,
  type WalletRange,
} from './data';
import { useWallet } from './data/useWallet';
import { BrandLoader } from '../../shared/ui/BrandLoader';
import { Bone, Skeleton } from '../../shared/ui/Skeleton';
import { ErrorState } from '../../shared/ui/ErrorState';

const HOUR_MS = 60 * 60 * 1000;

const kindIcon: Record<CoinEntryKind, IconName> = {
  challengeEntry: 'flag',
  challengeReward: 'trophy',
  challengeGoal: 'trophy',
  challengeRefund: 'undo',
  kudosReceived: 'heart',
  badge: 'award',
  kudosGiven: 'gift',
  dailyGoal: 'footprints',
  streak: 'flame',
};

const sourceIcon: Record<CoinSource, IconName> = {
  challenges: 'flag',
  kudos: 'heart',
  steps: 'footprints',
};

/**
 * The coin wallet: balance, earned and spent, what is left to give today, and every coin
 * in and out. Opens from the Kudos coin card and the Challenges coin pill; `source`
 * picks the filter it opens with.
 */
export function WalletSheet({
  visible,
  source,
  onClose,
}: {
  visible: boolean;
  source: CoinSource | 'all';
  onClose: () => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} heightRatio={0.88}>
      {/* Mounted only while open, so every opening starts fresh. */}
      {visible && <WalletBody initialSource={source} />}
    </BottomSheet>
  );
}

function WalletBody({ initialSource }: { initialSource: CoinSource | 'all' }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const [source, setSource] = useState<CoinSource | 'all'>(initialSource);
  const [flow, setFlow] = useState<CoinFlow>('all');
  const [range, setRange] = useState<WalletRange>('week');
  const [picking, setPicking] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const wallet = useWallet({ range, source, flow });
  const summary = wallet.summary;
  const n = (value: number) => value.toLocaleString(lang);

  const [today] = useState(() => qatarToday());
  const rangeLabel = (r: WalletRange) => {
    const month = monthOf(today);
    if (r === 'month') return formatDay(firstOfMonth(month), lang, { month: 'long' });
    if (r === 'lastMonth')
      return formatDay(firstOfMonth(shiftMonth(month, -1)), lang, { month: 'long' });
    return t(`wallet.range.${r}`);
  };

  const sections = (() => {
    const yesterday = addDays(today, -1);
    const out: { title: string; data: CoinEntry[] }[] = [];
    for (const entry of wallet.entries) {
      const day = qatarDay(entry.occurredAt);
      const title =
        day === today
          ? t('wallet.today')
          : day === yesterday
            ? t('wallet.yesterday')
            : formatDay(day, lang, { day: 'numeric', month: 'short' });
      const last = out[out.length - 1];
      if (last && last.title === title) last.data.push(entry);
      else out.push({ title, data: [entry] });
    }
    return out;
  })();

  const left = summary ? Math.max(summary.dailyGiftCap - summary.givenToday, 0) : 0;
  const capShare = summary && summary.dailyGiftCap > 0 ? left / summary.dailyGiftCap : 0;

  const header = (
    <View style={styles.head}>
      <View style={styles.card}>
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 360 160" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="walletCard" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={palette.maroon400} />
              <Stop offset="0.5" stopColor={palette.maroon500} />
              <Stop offset="1" stopColor={palette.maroon900} />
            </LinearGradient>
          </Defs>
          <Rect width="360" height="160" fill="url(#walletCard)" />
        </Svg>
        <View style={styles.ringBig} />
        <View style={styles.ringSmall} />
        <View
          style={styles.balanceRow}
          accessible
          accessibilityLabel={
            summary ? t('wallet.balanceA11y', { count: summary.balance }) : undefined
          }
        >
          <CoinIcon size={34} />
          <Text style={styles.balance}>{summary ? n(summary.balance) : '—'}</Text>
        </View>
        <View style={styles.stats}>
          {(['in', 'out'] as const).map((id) => {
            const on = flow === id;
            const value = summary ? (id === 'in' ? summary.earned : summary.spent) : null;
            const label = t(id === 'in' ? 'wallet.earned' : 'wallet.spent');
            return (
              <PressableScale
                key={id}
                onPress={() => {
                  setFlow(on ? 'all' : id);
                  setOpenId(null);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${label} ${value ?? ''}`}
                style={[styles.stat, on && styles.statOn]}
              >
                <View
                  style={[
                    styles.statBadge,
                    { backgroundColor: id === 'in' ? palette.gold300 : 'rgba(255,255,255,0.16)' },
                  ]}
                >
                  <Icon
                    name={id === 'in' ? 'arrowIn' : 'arrowOut'}
                    color={id === 'in' ? palette.maroon700 : palette.neutral0}
                    size={16}
                    strokeWidth={2.8}
                  />
                </View>
                <View>
                  <Text style={styles.statValue}>
                    {value === null ? '—' : `${id === 'in' ? '+' : '−'}${n(value)}`}
                  </Text>
                  <Text style={styles.statLabel}>{label}</Text>
                </View>
              </PressableScale>
            );
          })}
        </View>
      </View>

      <View
        style={[styles.give, { backgroundColor: colors.surfaceMuted }]}
        accessible
        accessibilityLabel={
          summary
            ? t('wallet.giveA11y', { left, cap: summary.dailyGiftCap })
            : t('wallet.giveToday')
        }
      >
        <View style={styles.giveTop}>
          <Icon name="gift" color={colors.primary} size={18} strokeWidth={2.2} />
          <Text style={[styles.giveLabel, { color: colors.textPrimary }]}>
            {t('wallet.giveToday')}
          </Text>
          <Text style={[styles.giveValue, { color: colors.textPrimary }]}>
            {summary ? n(left) : '—'}
            <Text style={{ color: colors.textSecondary }}>
              {summary ? ` / ${n(summary.dailyGiftCap)}` : ''}
            </Text>
          </Text>
        </View>
        <View style={[styles.track, { backgroundColor: colors.background }]}>
          <View
            style={[
              styles.fill,
              { backgroundColor: colors.coin, width: `${Math.round(capShare * 100)}%` },
            ]}
          />
        </View>
      </View>

      <View style={styles.filters}>
        <PressableScale
          onPress={() => setPicking((p) => !p)}
          accessibilityRole="button"
          accessibilityState={{ expanded: picking }}
          accessibilityLabel={t('wallet.rangeA11y', { range: rangeLabel(range) })}
          style={[
            styles.dateChip,
            { borderColor: colors.primary, backgroundColor: colors.surface },
          ]}
        >
          <Icon name="calendar" color={colors.primary} size={16} strokeWidth={2.2} />
          <Text style={[styles.dateText, { color: colors.primary }]} numberOfLines={1}>
            {rangeLabel(range)}
          </Text>
        </PressableScale>
        <View style={styles.sources} accessibilityRole="tablist">
          {(['all', 'challenges', 'kudos', 'steps'] as const).map((id) => {
            const on = source === id;
            const fg = on ? colors.surface : colors.textSecondary;
            return (
              <PressableScale
                key={id}
                onPress={() => {
                  setSource(id);
                  setOpenId(null);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={t(`wallet.source.${id}`)}
                style={[
                  styles.sourceChip,
                  {
                    backgroundColor: on ? colors.textPrimary : colors.surface,
                    borderColor: on ? colors.textPrimary : colors.border,
                  },
                ]}
              >
                {id === 'all' ? (
                  <Text style={[styles.allText, { color: fg }]}>{t('wallet.source.all')}</Text>
                ) : (
                  <Icon name={sourceIcon[id]} color={fg} size={17} strokeWidth={2.2} />
                )}
              </PressableScale>
            );
          })}
        </View>
      </View>

      {picking && (
        <View style={styles.ranges} accessibilityRole="radiogroup">
          {walletRanges.map((r) => {
            const on = r === range;
            return (
              <PressableScale
                key={r}
                onPress={() => {
                  setRange(r);
                  setPicking(false);
                  setOpenId(null);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[
                  styles.rangeChip,
                  { backgroundColor: on ? colors.primaryMuted : colors.surfaceMuted },
                ]}
              >
                <Text
                  style={[styles.rangeText, { color: on ? colors.primary : colors.textPrimary }]}
                >
                  {rangeLabel(r)}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      )}
    </View>
  );

  return (
    <SectionList
      style={styles.list}
      sections={sections}
      keyExtractor={(entry) => entry.id}
      ListHeaderComponent={header}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={styles.listContent}
      onEndReachedThreshold={0.4}
      onEndReached={wallet.loadMore}
      renderSectionHeader={({ section }) => (
        <Text style={[styles.day, { color: colors.textSecondary }]}>{section.title}</Text>
      )}
      renderItem={({ item, index, section }) => (
        <EntryRow
          entry={item}
          first={index === 0}
          last={index === section.data.length - 1}
          open={openId === item.id}
          onToggle={() => setOpenId((id) => (id === item.id ? null : item.id))}
        />
      )}
      ListEmptyComponent={
        wallet.status === 'loading' ? (
          <Skeleton>
            {[0, 1, 2, 3, 4].map((i) => (
              <View
                key={i}
                style={[
                  styles.row,
                  { backgroundColor: colors.surface },
                  i === 0 && styles.rowFirst,
                  i === 4 && styles.rowLast,
                ]}
              >
                <View style={styles.rowMain}>
                  <Bone w={38} h={38} r={12} />
                  <View style={styles.skText}>
                    <Bone w="60%" h={13} />
                    <Bone w="35%" h={10} />
                  </View>
                  <Bone w={44} h={15} />
                </View>
              </View>
            ))}
          </Skeleton>
        ) : wallet.status === 'error' ? (
          <ErrorState compact message={t('wallet.error')} onRetry={wallet.retry} />
        ) : (
          <View style={styles.state}>
            <CoinIcon size={32} />
            <Text style={[styles.stateText, { color: colors.textSecondary }]}>
              {t('wallet.empty')}
            </Text>
          </View>
        )
      }
      ListFooterComponent={
        wallet.loadingMore ? <BrandLoader size={28} style={styles.more} /> : undefined
      }
    />
  );
}

function EntryRow({
  entry,
  first,
  last,
  open,
  onToggle,
}: {
  entry: CoinEntry;
  first: boolean;
  last: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors, scheme } = useTheme();
  const source = sourceOf[entry.kind];
  const earned = entry.amount > 0;
  const tint = {
    challenges: { bg: colors.primaryMuted, fg: colors.primary },
    kudos: { bg: colors.coinMuted, fg: scheme === 'dark' ? colors.coin : palette.gold700 },
    steps: { bg: colors.surfaceMuted, fg: colors.success },
  }[source];
  const title = entryTitle(t, entry);
  const amount = `${earned ? '+' : '−'}${Math.abs(entry.amount).toLocaleString(lang)}`;
  // Qatar is UTC+3 all year; shift and format in UTC so the phone's zone never moves it.
  const time = new Intl.DateTimeFormat(lang, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(Date.parse(entry.occurredAt) + 3 * HOUR_MS));

  return (
    <View
      style={[
        styles.row,
        { backgroundColor: colors.surface },
        first && styles.rowFirst,
        last && styles.rowLast,
        !first && { borderTopColor: colors.surfaceMuted, borderTopWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <PressableScale
        onPress={onToggle}
        pressedScale={0.98}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}, ${amount}`}
        style={styles.rowMain}
      >
        <View style={[styles.rowIcon, { backgroundColor: tint.bg }]}>
          <Icon name={kindIcon[entry.kind]} color={tint.fg} size={18} strokeWidth={2.2} />
        </View>
        <View style={styles.rowText}>
          <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.rowSub, { color: colors.textSecondary }]} numberOfLines={1}>
            {t(`wallet.source.${source}`)}
          </Text>
        </View>
        <Text style={[styles.amount, { color: earned ? colors.success : colors.danger }]}>
          {amount}
        </Text>
      </PressableScale>
      {open && (
        <View style={[styles.detail, { backgroundColor: colors.background }]}>
          <Icon name="clock" color={colors.textSecondary} size={14} strokeWidth={2.2} />
          <Text style={[styles.detailText, { color: colors.textSecondary }]}>{time}</Text>
          <View
            style={styles.after}
            accessible
            accessibilityLabel={t('wallet.afterA11y', { count: entry.balanceAfter })}
          >
            <CoinIcon size={14} />
            <Text style={[styles.afterText, { color: colors.textPrimary }]}>
              {entry.balanceAfter.toLocaleString(lang)}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

type Translate = ReturnType<typeof useTranslation>['t'];

function entryTitle(t: Translate, entry: CoinEntry): string {
  const name = entry.subject ?? '';
  switch (entry.kind) {
    case 'challengeReward': {
      const place =
        entry.place !== null && entry.place <= 3
          ? t(`challenges.rewards.place${entry.place}`)
          : String(entry.place ?? '');
      return t('wallet.kind.challengeReward', { name, place });
    }
    case 'streak':
      return t('wallet.kind.streak', { count: entry.days ?? 0 });
    case 'badge': {
      // The subject is the badge id; an id this app version doesn't know gets the plain title.
      const badge = name ? t(`badges.items.${name}.name`, { defaultValue: '' }) : '';
      return badge ? t('wallet.kind.badge', { name: badge }) : t('wallet.kind.badge_anon');
    }
    // Older rows, and gifts to several people, carry no name.
    case 'kudosReceived':
    case 'kudosGiven':
      return name ? t(`wallet.kind.${entry.kind}`, { name }) : t(`wallet.kind.${entry.kind}Anon`);
    default:
      return t(`wallet.kind.${entry.kind}`, { name });
  }
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  listContent: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
  head: { gap: 12, paddingBottom: 4 },
  card: {
    borderRadius: 24,
    overflow: 'hidden',
    paddingTop: 20,
    paddingHorizontal: 14,
    paddingBottom: 12,
    gap: 14,
  },
  ringBig: {
    position: 'absolute',
    end: -40,
    top: -50,
    width: 170,
    height: 170,
    borderRadius: 999,
    borderWidth: 22,
    borderColor: 'rgba(241, 213, 138, 0.10)',
  },
  ringSmall: {
    position: 'absolute',
    end: 30,
    top: 40,
    width: 70,
    height: 70,
    borderRadius: 999,
    borderWidth: 10,
    borderColor: 'rgba(241, 213, 138, 0.08)',
  },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  balance: {
    color: palette.neutral0,
    fontSize: 40,
    fontWeight: typography.weight.heavy,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  stats: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.14)',
  },
  stat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  statOn: { backgroundColor: 'rgba(255, 255, 255, 0.16)', borderColor: 'rgba(255, 255, 255, 0.4)' },
  statBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    color: palette.neutral0,
    fontSize: 18,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  statLabel: { color: palette.neutral0, opacity: 0.72, fontSize: 11, textAlign: 'left' },
  give: { borderRadius: 18, paddingHorizontal: 16, paddingVertical: 14, gap: 10 },
  giveTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  giveLabel: { flex: 1, fontSize: 14, fontWeight: typography.weight.heavy, textAlign: 'left' },
  giveValue: { fontSize: 14, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  filters: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    maxWidth: 150,
  },
  dateText: { fontSize: 13, fontWeight: typography.weight.bold, flexShrink: 1 },
  sources: { flex: 1, flexDirection: 'row', gap: 6 },
  sourceChip: {
    flex: 1,
    height: 40,
    minWidth: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  allText: { fontSize: 13, fontWeight: typography.weight.bold },
  ranges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rangeChip: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  rangeText: { fontSize: 13, fontWeight: typography.weight.bold },
  day: {
    marginTop: 16,
    marginBottom: 6,
    fontSize: 12,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  row: { paddingHorizontal: 12 },
  rowFirst: { borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  rowLast: { borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 14, fontWeight: typography.weight.bold, textAlign: 'left' },
  rowSub: { fontSize: 12, marginTop: 1, textAlign: 'left' },
  amount: { fontSize: 15, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  detail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginStart: 50,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  detailText: { fontSize: 12 },
  after: { marginStart: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4 },
  afterText: { fontSize: 12, fontWeight: typography.weight.bold, fontVariant: ['tabular-nums'] },
  state: { alignItems: 'center', gap: 8, paddingVertical: 40 },
  skText: { flex: 1, gap: 7 },
  more: { marginVertical: spacing.md },
  stateText: { fontSize: 13, fontWeight: typography.weight.semibold },
  retry: { fontSize: 14, fontWeight: typography.weight.bold, padding: 8 },
});
