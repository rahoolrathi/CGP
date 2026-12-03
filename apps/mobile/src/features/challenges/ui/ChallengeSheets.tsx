import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { avatarColor, initialsOf } from '../../../shared/ui/avatar';
import { BottomSheet } from '../../../shared/ui/BottomSheet';
import { CoinIcon } from '../../../shared/ui/CoinIcon';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import type { ChallengeSummary } from '../data';
import { useParticipants } from '../data/useParticipants';
import { RewardPodium } from './RewardPodium';
import { Emblem } from './Graphics';

/**
 * Confirms a paid join: entry, balance before and after, and the coins on offer.
 * With too few coins it says how many are missing instead of offering the button.
 */
export function JoinSheet({
  challenge,
  balance,
  pending,
  onConfirm,
  onClose,
}: {
  challenge: ChallengeSummary | null;
  balance: number | null;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const c = challenge;
  const entry = c?.entryCoins ?? 0;
  const have = balance ?? 0;
  const short = balance !== null && entry > have ? entry - have : 0;
  const n = (value: number) => value.toLocaleString(lang);

  return (
    <BottomSheet visible={c !== null} onClose={onClose}>
      {c && (
        <View style={styles.body}>
          <View style={styles.head}>
            <Emblem emblem={c.emblem} size={56} />
            <View style={styles.grow}>
              <Text style={[styles.kind, { color: colors.textSecondary }]}>
                {t(`challenges.kind.${c.kind}`)}
              </Text>
              <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={2}>
                {c.title}
              </Text>
            </View>
          </View>

          <View style={[styles.ledger, { backgroundColor: colors.surfaceMuted }]}>
            <LedgerRow label={t('challenges.joinSheet.balance')} value={n(have)} />
            <LedgerRow
              label={t('challenges.joinSheet.entry')}
              value={`−${n(entry)}`}
              tone="minus"
            />
            <View style={[styles.rule, { backgroundColor: colors.border }]} />
            <LedgerRow
              label={t('challenges.joinSheet.after')}
              value={short ? '–' : n(have - entry)}
              strong
            />
          </View>

          {c.rewards.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                {t('challenges.rewards.title')}
              </Text>
              <RewardPodium challenge={c} highlight={null} share={null} />
            </View>
          )}

          <Text style={[styles.note, { color: colors.textSecondary }]}>
            {t('challenges.joinSheet.refundNote')}
          </Text>

          {short ? (
            <View style={[styles.short, { backgroundColor: colors.coinMuted }]}>
              <CoinIcon size={22} />
              <View style={styles.grow}>
                <Text style={[styles.shortTitle, { color: colors.textPrimary }]}>
                  {t('challenges.joinSheet.short', { count: short, formatted: n(short) })}
                </Text>
                <Text style={[styles.shortSub, { color: colors.textSecondary }]}>
                  {t('challenges.joinSheet.shortHint')}
                </Text>
              </View>
            </View>
          ) : (
            <PressableScale
              onPress={onConfirm}
              disabled={pending}
              accessibilityRole="button"
              accessibilityState={{ busy: pending }}
              style={[styles.cta, { backgroundColor: colors.primary }]}
            >
              {pending ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <>
                  <Text style={[styles.ctaText, { color: colors.onPrimary }]}>
                    {t('challenges.joinSheet.confirm')}
                  </Text>
                  <View style={styles.ctaPrice}>
                    <CoinIcon size={18} />
                    <Text style={styles.ctaPriceText}>{n(entry)}</Text>
                  </View>
                </>
              )}
            </PressableScale>
          )}
        </View>
      )}
    </BottomSheet>
  );
}

function LedgerRow({
  label,
  value,
  tone,
  strong = false,
}: {
  label: string;
  value: string;
  tone?: 'minus';
  strong?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.ledgerRow} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text
        style={[
          styles.ledgerLabel,
          { color: strong ? colors.textPrimary : colors.textSecondary },
          strong && styles.strong,
        ]}
      >
        {label}
      </Text>
      <View style={styles.ledgerValue}>
        <CoinIcon size={16} />
        <Text
          style={[
            styles.ledgerNumber,
            { color: tone === 'minus' ? colors.danger : colors.textPrimary },
            strong && styles.strong,
          ]}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}

/** Asks before leaving, in red, and says whether the entry coins come back. */
export function LeaveSheet({
  challenge,
  refund,
  pending,
  onConfirm,
  onClose,
}: {
  challenge: ChallengeSummary | null;
  refund: boolean;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const c = challenge;
  const coins = (c?.entryCoins ?? 0).toLocaleString(i18n.language);

  return (
    <BottomSheet visible={c !== null} onClose={onClose}>
      {c && (
        <View style={[styles.body, styles.centered]}>
          <View style={[styles.leaveIcon, { backgroundColor: colors.danger }]}>
            <Icon name="logout" color={palette.neutral0} size={28} strokeWidth={2.4} />
          </View>
          <Text style={[styles.title, styles.center, { color: colors.textPrimary }]}>
            {t('challenges.leave.title', { title: c.title })}
          </Text>
          <Text style={[styles.note, styles.center, { color: colors.textSecondary }]}>
            {t('challenges.leave.body')}
          </Text>
          {c.entryCoins > 0 && (
            <View
              style={[
                styles.refund,
                { backgroundColor: refund ? colors.coinMuted : colors.surfaceMuted },
              ]}
            >
              <CoinIcon size={18} />
              <Text style={[styles.refundText, { color: colors.textPrimary }]}>
                {refund
                  ? t('challenges.leave.refund', { coins })
                  : t('challenges.leave.noRefund', { coins })}
              </Text>
            </View>
          )}
          <PressableScale
            onPress={onConfirm}
            disabled={pending}
            accessibilityRole="button"
            accessibilityState={{ busy: pending }}
            style={[styles.cta, styles.full, { backgroundColor: colors.danger }]}
          >
            {pending ? (
              <ActivityIndicator color={palette.neutral0} />
            ) : (
              <Text style={[styles.ctaText, { color: palette.neutral0 }]}>
                {t('challenges.leave.confirm')}
              </Text>
            )}
          </PressableScale>
          <PressableScale
            onPress={onClose}
            accessibilityRole="button"
            style={[styles.cta, styles.full, { backgroundColor: colors.surfaceMuted }]}
          >
            <Text style={[styles.ctaText, { color: colors.textPrimary }]}>
              {t('challenges.leave.stay')}
            </Text>
          </PressableScale>
        </View>
      )}
    </BottomSheet>
  );
}

/** Everyone who joined, with a server-side search by name or department. */
export function ParticipantsSheet({
  challenge,
  visible,
  onClose,
}: {
  challenge: ChallengeSummary;
  visible: boolean;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const result = useParticipants(challenge.id, query, visible);
  const total = result.total ?? challenge.participantCount;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('challenges.people.title')}
      titleAside={t('challenges.card.joined', {
        count: challenge.participantCount,
        formatted: challenge.participantCount.toLocaleString(lang),
      })}
      heightRatio={0.82}
      header={
        <View style={[styles.search, { backgroundColor: colors.surfaceMuted }]}>
          <Icon name="search" color={colors.textSecondary} size={18} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('challenges.people.search')}
            placeholderTextColor={colors.textSecondary}
            style={[styles.searchInput, { color: colors.textPrimary }]}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            maxLength={60}
            accessibilityLabel={t('challenges.people.search')}
          />
          {query.length > 0 && (
            <PressableScale
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel={t('challenges.people.clear')}
              hitSlop={10}
              style={[styles.clear, { backgroundColor: colors.border }]}
            >
              <Icon name="close" color={colors.surface} size={12} strokeWidth={3} />
            </PressableScale>
          )}
        </View>
      }
    >
      {result.status === 'error' ? (
        <View style={styles.state}>
          <Text style={[styles.note, styles.center, { color: colors.textSecondary }]}>
            {t('challenges.people.error')}
          </Text>
          <PressableScale onPress={result.retry} accessibilityRole="button" style={styles.retry}>
            <Text style={[styles.retryText, { color: colors.primary }]}>{t('common.retry')}</Text>
          </PressableScale>
        </View>
      ) : (
        <FlatList
          style={styles.flex}
          data={result.people}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          onEndReachedThreshold={0.4}
          onEndReached={result.loadMore}
          ListHeaderComponent={
            query && result.status === 'ready' ? (
              <Text style={[styles.count, { color: colors.textSecondary }]}>
                {t('challenges.people.matches', {
                  count: total,
                  formatted: total.toLocaleString(lang),
                })}
              </Text>
            ) : undefined
          }
          ListEmptyComponent={
            result.status === 'loading' ? (
              <View style={styles.state}>
                <ActivityIndicator
                  color={colors.primary}
                  accessibilityLabel={t('common.loading')}
                />
              </View>
            ) : (
              <View style={styles.state}>
                <Icon name="users" color={colors.textSecondary} size={28} />
                <Text style={[styles.note, styles.center, { color: colors.textSecondary }]}>
                  {query ? t('challenges.people.none', { query }) : t('challenges.people.empty')}
                </Text>
              </View>
            )
          }
          ListFooterComponent={
            result.loadingMore ? (
              <ActivityIndicator color={colors.primary} style={styles.more} />
            ) : undefined
          }
          renderItem={({ item, index }) => {
            const name = item.isMe ? t('challenges.people.you') : item.fullName;
            const steps =
              item.steps === null
                ? t('challenges.people.hidden')
                : t('challenges.people.steps', { steps: item.steps.toLocaleString(lang) });
            return (
              <View
                style={[styles.person, item.isMe && { backgroundColor: colors.primaryMuted }]}
                accessible
                accessibilityLabel={`${name}, ${item.departmentName}, ${steps}`}
              >
                <Text style={[styles.place, { color: colors.textSecondary }]}>
                  {(index + 1).toLocaleString(lang)}
                </Text>
                <View style={[styles.avatar, { backgroundColor: avatarColor(item.id) }]}>
                  <Text allowFontScaling={false} style={styles.avatarText}>
                    {initialsOf(item.fullName)}
                  </Text>
                </View>
                <View style={styles.grow}>
                  <Text
                    style={[
                      styles.name,
                      { color: item.isMe ? colors.primary : colors.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {name}
                  </Text>
                  <Text style={[styles.dept, { color: colors.textSecondary }]} numberOfLines={1}>
                    {item.departmentName}
                  </Text>
                </View>
                {item.steps === null ? (
                  <Icon name="lock" color={colors.textSecondary} size={16} />
                ) : (
                  <Text style={[styles.steps, { color: colors.textPrimary }]}>
                    {item.steps.toLocaleString(lang)}
                  </Text>
                )}
              </View>
            );
          }}
        />
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, gap: spacing.lg },
  centered: { alignItems: 'center' },
  center: { textAlign: 'center' },
  grow: { flex: 1 },
  flex: { flex: 1 },
  full: { alignSelf: 'stretch' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  kind: {
    fontSize: 11,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  title: { fontSize: 20, fontWeight: typography.weight.heavy, textAlign: 'left' },
  ledger: { borderRadius: 18, padding: spacing.lg, gap: 10 },
  ledgerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ledgerLabel: { fontSize: 15 },
  ledgerValue: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ledgerNumber: { fontSize: 16, fontWeight: typography.weight.bold },
  strong: { fontWeight: typography.weight.heavy },
  rule: { height: StyleSheet.hairlineWidth },
  section: { gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: typography.weight.heavy, textAlign: 'left' },
  note: { fontSize: 13, lineHeight: 19, textAlign: 'left' },
  short: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: spacing.lg,
    borderRadius: 18,
  },
  shortTitle: { fontSize: 15, fontWeight: typography.weight.heavy, textAlign: 'left' },
  shortSub: { fontSize: 13, marginTop: 2, textAlign: 'left' },
  cta: {
    height: 56,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: spacing.xl,
  },
  ctaText: { fontSize: 16, fontWeight: typography.weight.heavy },
  ctaPrice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  ctaPriceText: { color: palette.neutral0, fontSize: 15, fontWeight: typography.weight.heavy },
  leaveIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refund: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.pill,
  },
  refundText: { fontSize: 14, fontWeight: typography.weight.bold },
  search: {
    height: 46,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0, textAlign: 'left' },
  clear: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg, flexGrow: 1 },
  count: { fontSize: 13, paddingHorizontal: spacing.sm, paddingVertical: 6, textAlign: 'left' },
  state: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: spacing.xl },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.lg },
  retryText: { fontSize: 15, fontWeight: typography.weight.bold },
  more: { paddingVertical: spacing.md },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: spacing.sm,
    borderRadius: 14,
  },
  place: { width: 26, fontSize: 13, fontWeight: typography.weight.bold, textAlign: 'center' },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: palette.neutral0, fontSize: 13, fontWeight: typography.weight.heavy },
  name: { fontSize: 15, fontWeight: typography.weight.bold, textAlign: 'left' },
  dept: { fontSize: 12, marginTop: 1, textAlign: 'left' },
  steps: { fontSize: 14, fontWeight: typography.weight.heavy },
});

export type SheetKind = 'join' | 'leave' | 'people';

/** The three sheets a challenge can open, one at a time. */
export function ChallengeSheets({
  sheet,
  challenge,
  balance,
  pending,
  refund,
  onJoin,
  onLeave,
  onClose,
}: {
  sheet: SheetKind | null;
  challenge: ChallengeSummary;
  balance: number | null;
  pending: boolean;
  refund: boolean;
  onJoin: () => void;
  onLeave: () => void;
  onClose: () => void;
}) {
  return (
    <>
      <JoinSheet
        challenge={sheet === 'join' ? challenge : null}
        balance={balance}
        pending={pending}
        onConfirm={onJoin}
        onClose={onClose}
      />
      <LeaveSheet
        challenge={sheet === 'leave' ? challenge : null}
        refund={refund}
        pending={pending}
        onConfirm={onLeave}
        onClose={onClose}
      />
      <ParticipantsSheet challenge={challenge} visible={sheet === 'people'} onClose={onClose} />
    </>
  );
}
