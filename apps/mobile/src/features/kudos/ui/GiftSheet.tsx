import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { newIdempotencyKey, type KudosErrorCode, type KudosPost } from '../data';
import { kudosActions } from '../data/kudosStore';
import { shareEach } from '../data/logic';
import { Avatar, AvatarStack, firstName } from './parts';
import { BottomSheet } from '../../../shared/ui/BottomSheet';

const AMOUNTS = [5, 10, 20, 50] as const;

interface GiftSheetProps {
  /** The kudos to add coins to; null hides the sheet. Remount (via `key`) per post. */
  post: KudosPost | null;
  /** Coins the user can still give today. */
  left: number;
  onClose: () => void;
  /** Called after a send attempt: `null` when it worked. */
  onDone: (error: KudosErrorCode | null, summary: string) => void;
}

/**
 * Gift extra coins on a kudos. On a group kudos the giver shares with everyone
 * or picks people; the amount is split equally and rounded down, like the server does.
 */
export function GiftSheet({ post, left, onClose, onDone }: GiftSheetProps) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const [mode, setMode] = useState<'all' | 'pick'>('all');
  const [picked, setPicked] = useState<string[]>([]);
  const [amount, setAmount] = useState<number>(10);
  const [sending, setSending] = useState(false);
  /** One idempotency key per distinct request, so a retry never pays twice. */
  const keys = useRef(new Map<string, string>());

  const recipients = post?.recipients ?? [];
  const group = recipients.length > 1;
  const picking = group && mode === 'pick';
  const targets = picking ? recipients.filter((r) => picked.includes(r.id)) : recipients;
  const each = shareEach(amount, targets.length);
  const total = each * targets.length;
  const usable = (value: number) =>
    value <= left && (targets.length === 0 || value >= targets.length);
  const names = targets.map((r) => firstName(r.fullName));

  const title = !picking
    ? group
      ? t('kudos.gift.titleAll', { count: recipients.length })
      : t('kudos.gift.title', { name: names[0] ?? '' })
    : targets.length === 0
      ? t('kudos.gift.titlePick')
      : targets.length === 1
        ? t('kudos.gift.title', { name: names[0] })
        : t('kudos.gift.titleSome', { count: targets.length });

  const eachLine =
    targets.length === 0
      ? t('kudos.gift.pickHint')
      : !picking
        ? t('kudos.gift.eachAll', { count: each })
        : targets.length === 1
          ? t('kudos.gift.eachOne', { name: names[0], count: total })
          : targets.length === 2
            ? t('kudos.gift.eachTwo', { a: names[0], b: names[1], count: each })
            : t('kudos.gift.eachMany', {
                a: names[0],
                b: names[1],
                more: targets.length - 2,
                count: each,
              });

  const send = async () => {
    if (!post || sending || targets.length === 0 || total <= 0) return;
    const ids = picking ? targets.map((r) => r.id) : null;
    const signature = `${post.id}|${amount}|${ids?.join(',') ?? '*'}`;
    const key = keys.current.get(signature) ?? newIdempotencyKey();
    keys.current.set(signature, key);
    setSending(true);
    const error = await kudosActions.giftCoins(post.id, amount, ids, key);
    setSending(false);
    const to = !picking
      ? t('kudos.gift.toAll')
      : targets.length === 1
        ? (names[0] ?? '')
        : t('kudos.gift.toSome', { count: targets.length });
    onDone(error, t('kudos.toast.gifted', { count: total, name: to }));
  };

  const toggle = (id: string) =>
    setPicked((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  const canSend = !sending && targets.length > 0 && total > 0 && total <= left;

  return (
    <BottomSheet visible={post !== null} onClose={onClose}>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        <View style={styles.header}>
          {group ? (
            <AvatarStack people={recipients} size={56} max={3} overlap={14} ring={colors.surface} />
          ) : (
            recipients[0] && <Avatar person={recipients[0]} size={60} />
          )}
          <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
            {title}
          </Text>
          <Text style={[styles.note, { color: colors.textSecondary }]}>
            {t('kudos.gift.note', { left })}
          </Text>
        </View>

        {group && (
          <View style={styles.group}>
            <View
              style={[styles.segment, { backgroundColor: colors.surfaceMuted }]}
              accessibilityRole="radiogroup"
            >
              {(['all', 'pick'] as const).map((value) => {
                const on = mode === value;
                return (
                  <PressableScale
                    key={value}
                    onPress={() => setMode(value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={[
                      styles.segmentButton,
                      on && {
                        backgroundColor: colors.surface,
                        boxShadow: '0 1px 4px rgba(0,0,0,0.12)',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        { color: on ? colors.primary : colors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {value === 'all'
                        ? t('kudos.gift.everyone', { count: recipients.length })
                        : t('kudos.gift.choose')}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>

            {picking && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.people}
                style={styles.peopleRow}
              >
                {recipients.map((person) => {
                  const on = picked.includes(person.id);
                  return (
                    <PressableScale
                      key={person.id}
                      onPress={() => toggle(person.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={person.fullName}
                      style={styles.person}
                    >
                      <View
                        style={[
                          styles.personRing,
                          {
                            borderColor: on ? colors.primary : 'transparent',
                            opacity: on || picked.length === 0 ? 1 : 0.55,
                          },
                        ]}
                      >
                        <Avatar person={person} size={46} />
                        {on && (
                          <View
                            style={[
                              styles.check,
                              { backgroundColor: colors.primary, borderColor: colors.surface },
                            ]}
                          >
                            <Icon
                              name="check"
                              color={palette.neutral0}
                              size={11}
                              strokeWidth={3.4}
                            />
                          </View>
                        )}
                      </View>
                      <Text
                        style={[styles.personName, { color: colors.textPrimary }]}
                        numberOfLines={1}
                      >
                        {firstName(person.fullName)}
                      </Text>
                    </PressableScale>
                  );
                })}
              </ScrollView>
            )}
          </View>
        )}

        <View style={styles.amounts} accessibilityRole="radiogroup">
          {AMOUNTS.map((value) => {
            const ok = usable(value);
            const selected = ok && amount === value;
            return (
              <PressableScale
                key={value}
                disabled={!ok}
                onPress={() => setAmount(value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected, disabled: !ok }}
                accessibilityLabel={t('kudos.gift.amountA11y', { count: value })}
                style={[
                  styles.amount,
                  {
                    borderColor: selected ? palette.gold500 : dark ? colors.border : '#F1E3B4',
                    backgroundColor: !ok
                      ? colors.surfaceMuted
                      : selected
                        ? colors.coinMuted
                        : colors.surface,
                    opacity: ok ? 1 : 0.45,
                  },
                ]}
              >
                <Text style={[styles.amountValue, { color: dark ? colors.coin : '#5E4A0C' }]}>
                  {value}
                </Text>
                <Text style={[styles.amountUnit, { color: colors.textSecondary }]}>
                  {t('kudos.gift.unit')}
                </Text>
              </PressableScale>
            );
          })}
        </View>

        <View style={styles.footer}>
          {group && (
            <Text
              style={[
                styles.each,
                {
                  color: targets.length
                    ? dark
                      ? colors.coin
                      : palette.gold700
                    : colors.textSecondary,
                },
              ]}
              accessibilityLiveRegion="polite"
            >
              {eachLine}
            </Text>
          )}
          <PressableScale
            disabled={!canSend}
            onPress={() => void send()}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSend, busy: sending }}
            style={[styles.send, { backgroundColor: colors.primary, opacity: canSend ? 1 : 0.45 }]}
          >
            <Text style={[styles.sendText, { color: colors.onPrimary }]}>
              {targets.length === 0
                ? t('kudos.gift.chooseFirst')
                : t('kudos.gift.send', { count: total })}
            </Text>
          </PressableScale>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.xl, paddingBottom: spacing.sm, gap: 18 },
  header: { alignItems: 'center', gap: 10 },
  title: { fontSize: 20, fontWeight: typography.weight.heavy, textAlign: 'center' },
  note: { fontSize: 13, textAlign: 'center' },
  group: { gap: 12 },
  segment: { flexDirection: 'row', padding: 4, borderRadius: radius.pill },
  segmentButton: {
    flex: 1,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  segmentText: { fontSize: 14, fontWeight: typography.weight.bold },
  peopleRow: { marginHorizontal: -spacing.xl },
  people: { paddingHorizontal: spacing.xl, gap: 6 },
  person: { width: 64, alignItems: 'center', gap: 4 },
  personRing: { padding: 2, borderRadius: 999, borderWidth: 2 },
  check: {
    position: 'absolute',
    end: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 999,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personName: { fontSize: 12, fontWeight: typography.weight.semibold, maxWidth: 64 },
  amounts: { flexDirection: 'row', gap: 10 },
  amount: {
    flex: 1,
    height: 64,
    borderRadius: 18,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountValue: { fontSize: 20, fontWeight: typography.weight.heavy },
  amountUnit: { fontSize: 11, fontWeight: typography.weight.semibold },
  footer: { gap: 10 },
  each: { fontSize: 13, fontWeight: typography.weight.semibold, textAlign: 'center' },
  send: { height: 54, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  sendText: { fontSize: 16, fontWeight: typography.weight.bold },
});
