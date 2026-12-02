import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { kudosRepository, type CoinEvent, type KudosPost, type Page, type Reactor } from '../data';
import { compactCount, sharesAreEqual } from '../data/logic';
import { Avatar, CoinIcon, firstName, timeAgo } from './parts';
import { BottomSheet } from '../../../shared/ui/BottomSheet';

interface SheetProps {
  post: KudosPost;
  meId: string;
  visible: boolean;
  onClose: () => void;
}

/** Everyone recognised on the kudos, with the coins each one received. */
export function PeopleSheet({ post, meId, visible, onClose }: SheetProps) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const coinColor = scheme === 'dark' ? colors.coin : palette.gold700;
  const coinsOf = (id: string) => {
    const share = post.coinShares.find((s) => s.colleagueId === id);
    return share ? share.fromKudos + share.fromGifts : 0;
  };
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('kudos.detail.peopleTitle', { count: post.recipients.length })}
      titleAside={post.coins > 0 ? t('kudos.detail.coinsTotal', { count: post.coins }) : undefined}
    >
      <ScrollView contentContainerStyle={styles.list}>
        {post.recipients.map((person) => {
          const coins = coinsOf(person.id);
          return (
            <View key={person.id} style={styles.row} accessible>
              <Avatar person={person} size={42} />
              <View style={styles.rowText}>
                <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
                  {person.id === meId ? t('kudos.card.you') : person.fullName}
                </Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
                  {person.departmentName}
                </Text>
              </View>
              {coins > 0 && (
                <View style={[styles.coinTag, { backgroundColor: colors.coinMuted }]}>
                  <CoinIcon size={14} />
                  <Text style={[styles.coinText, { color: coinColor }]}>{`+${coins}`}</Text>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

/** Who put coins on the kudos and who got them, oldest first. */
export function CoinsSheet({
  post,
  meId,
  visible,
  onClose,
  onGift,
}: SheetProps & { onGift?: () => void }) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const coinColor = scheme === 'dark' ? colors.coin : palette.gold700;

  const describe = (event: CoinEvent) => {
    const targets = event.recipientIds
      ? post.recipients.filter((r) => event.recipientIds?.includes(r.id))
      : post.recipients;
    const nameOf = (id: string, fullName: string) =>
      id === meId ? t('kudos.card.youLower') : firstName(fullName);
    if (event.kind === 'kudos') {
      return post.recipients.length > 1
        ? t(
            post.split === 'equal'
              ? 'kudos.detail.ledgerKudosSplit'
              : 'kudos.detail.ledgerKudosCustom',
          )
        : t('kudos.detail.ledgerKudos');
    }
    if (!event.recipientIds || targets.length === post.recipients.length) {
      return post.recipients.length > 1
        ? t('kudos.detail.ledgerGiftAll')
        : t('kudos.detail.ledgerGiftTo', {
            name: nameOf(targets[0]?.id ?? '', targets[0]?.fullName ?? ''),
          });
    }
    if (targets.length === 1 && targets[0]) {
      return t('kudos.detail.ledgerGiftTo', { name: nameOf(targets[0].id, targets[0].fullName) });
    }
    return t('kudos.detail.ledgerGiftSome', {
      names: targets.map((p) => nameOf(p.id, p.fullName)).join(t('kudos.card.listSeparator')),
    });
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('kudos.detail.coinsTitle')}
      titleAside={t('kudos.detail.coinsTotal', { count: post.coins })}
    >
      <ScrollView contentContainerStyle={styles.list}>
        {post.coinEvents.length === 0 && (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            {t('kudos.detail.coinsNone')}
          </Text>
        )}
        {post.coinEvents.map((event) => (
          <View key={event.id} style={styles.row} accessible>
            <Avatar person={event.giver} size={42} />
            <View style={styles.rowText}>
              <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
                {event.giver.id === meId ? t('kudos.card.you') : event.giver.fullName}
              </Text>
              <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={2}>
                {`${describe(event)} · ${timeAgo(event.createdAt, t)}`}
              </Text>
            </View>
            <View style={[styles.coinTag, { backgroundColor: colors.coinMuted }]}>
              <CoinIcon size={14} />
              <Text style={[styles.coinText, { color: coinColor }]}>{`+${event.coins}`}</Text>
            </View>
          </View>
        ))}
        {post.recipients.length > 1 && post.coins > 0 && (
          <Text style={[styles.footnote, { color: colors.textSecondary }]}>
            {sharesAreEqual(post)
              ? t('kudos.detail.sharedEqually')
              : t('kudos.detail.sharedCustom')}
          </Text>
        )}
        {onGift && (
          <PressableScale
            onPress={onGift}
            accessibilityRole="button"
            style={[styles.giftButton, { backgroundColor: colors.primary }]}
          >
            <CoinIcon size={16} />
            <Text style={[styles.giftText, { color: colors.onPrimary }]}>
              {t('kudos.card.giftButton')}
            </Text>
          </PressableScale>
        )}
      </ScrollView>
    </BottomSheet>
  );
}

type Tab = string | null;
type Tabs = Record<string, TabData>;

function withPage(key: string, cursor: string | null, page: Page<Reactor>) {
  return (d: Tabs): Tabs => ({
    ...d,
    [key]: {
      items: cursor ? [...(d[key]?.items ?? []), ...page.items] : page.items,
      next: page.nextCursor,
      loading: false,
      failed: false,
    },
  });
}

function withFailure(key: string) {
  return (d: Tabs): Tabs => ({
    ...d,
    [key]: { items: d[key]?.items ?? [], next: d[key]?.next ?? null, loading: false, failed: true },
  });
}
interface TabData {
  items: Reactor[];
  next: string | null;
  loading: boolean;
  failed: boolean;
}

/**
 * Who reacted and with what. Mount it when it opens (it fetches on mount). "All" lists each person once with every emoji they used;
 * an emoji tab lists only the people who used it. Pages load as the list scrolls.
 */
export function ReactorsSheet({
  post,
  meId,
  visible,
  onClose,
  initial,
}: SheetProps & { initial: Tab }) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const [tab, setTab] = useState<Tab>(initial);
  const [data, setData] = useState<Tabs>(() => ({
    [initial ?? '*']: { items: [], next: null, loading: true, failed: false },
  }));
  const total = post.reactions.reduce((sum, r) => sum + r.count, 0);
  const tabs = [...post.reactions].sort((a, b) => b.count - a.count);
  const keyOf = (value: Tab) => value ?? '*';

  const fetchPage = useCallback(
    (value: Tab, cursor: string | null) =>
      kudosRepository.listReactors(post.id, value, cursor).then(
        (page) => setData(withPage(value ?? '*', cursor, page)),
        () => setData(withFailure(value ?? '*')),
      ),
    [post.id],
  );

  const load = (value: Tab, cursor: string | null) => {
    const key = keyOf(value);
    setData((d) => ({
      ...d,
      [key]: {
        items: d[key]?.items ?? [],
        next: d[key]?.next ?? null,
        loading: true,
        failed: false,
      },
    }));
    void fetchPage(value, cursor);
  };

  // The sheet is mounted when it opens: fetch the first page of the opening tab.
  useEffect(() => {
    let alive = true;
    kudosRepository.listReactors(post.id, initial, null).then(
      (page) => alive && setData(withPage(initial ?? '*', null, page)),
      () => alive && setData(withFailure(initial ?? '*')),
    );
    return () => {
      alive = false;
    };
  }, [post.id, initial]);

  const select = (value: Tab) => {
    setTab(value);
    if (!data[keyOf(value)]) load(value, null);
  };

  const current = data[keyOf(tab)];

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('kudos.detail.reactionsTitle')}
      titleAside={t('kudos.detail.reactionsCount', { count: total })}
      heightRatio={0.7}
      header={
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}
          style={styles.tabsRow}
          accessibilityRole="tablist"
        >
          {[null, ...tabs.map((r) => r.emoji)].map((value) => {
            const on = tab === value;
            const count = value ? (tabs.find((r) => r.emoji === value)?.count ?? 0) : total;
            return (
              <PressableScale
                key={keyOf(value)}
                onPress={() => select(value)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[
                  styles.tab,
                  on
                    ? {
                        backgroundColor: dark ? 'rgba(201,97,127,0.18)' : palette.maroon50,
                        borderColor: colors.primary,
                      }
                    : { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                {value ? (
                  <Text style={styles.tabEmoji} allowFontScaling={false}>
                    {value}
                  </Text>
                ) : (
                  <Text
                    style={[styles.tabLabel, { color: on ? colors.primary : colors.textSecondary }]}
                  >
                    {t('kudos.detail.all')}
                  </Text>
                )}
                <Text
                  style={[styles.tabCount, { color: on ? colors.primary : colors.textSecondary }]}
                >
                  {compactCount(count)}
                </Text>
              </PressableScale>
            );
          })}
        </ScrollView>
      }
    >
      <FlatList
        style={styles.flex}
        data={current?.items ?? []}
        keyExtractor={(item) => item.colleague.id}
        contentContainerStyle={styles.list}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (current?.next && !current.loading) load(tab, current.next);
        }}
        renderItem={({ item }) => (
          <View style={styles.row} accessible>
            <Avatar person={item.colleague} size={40} />
            <View style={styles.rowText}>
              <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
                {item.colleague.id === meId ? t('kudos.card.you') : item.colleague.fullName}
              </Text>
              <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
                {item.colleague.departmentName}
              </Text>
            </View>
            <Text style={styles.rowEmojis} numberOfLines={1} allowFontScaling={false}>
              {item.emojis.join(' ')}
            </Text>
          </View>
        )}
        ListEmptyComponent={
          current?.failed ? (
            <PressableScale
              onPress={() => load(tab, null)}
              accessibilityRole="button"
              style={styles.retry}
            >
              <Text style={[styles.emptyText, { color: colors.primary }]}>{t('common.retry')}</Text>
            </PressableScale>
          ) : current && !current.loading ? (
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {t('kudos.detail.reactionsNone')}
            </Text>
          ) : undefined
        }
        ListFooterComponent={
          current?.loading ? (
            <ActivityIndicator color={colors.primary} style={styles.spinner} />
          ) : undefined
        }
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, minHeight: 56 },
  rowText: { flex: 1, minWidth: 0 },
  name: { fontSize: 15, fontWeight: typography.weight.semibold, textAlign: 'left' },
  sub: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  coinTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  coinText: { fontSize: 13, fontWeight: typography.weight.bold, fontVariant: ['tabular-nums'] },
  footnote: { fontSize: 12, textAlign: 'center', marginTop: spacing.sm },
  emptyText: { fontSize: 14, textAlign: 'center', paddingVertical: 32 },
  giftButton: {
    marginTop: spacing.md,
    height: 50,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  giftText: { fontSize: 15, fontWeight: typography.weight.bold },
  tabsRow: { marginHorizontal: -spacing.xl, flexGrow: 0 },
  tabs: { paddingHorizontal: spacing.xl, gap: 8 },
  tab: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabEmoji: { fontSize: 17 },
  tabLabel: { fontSize: 13, fontWeight: typography.weight.bold },
  tabCount: { fontSize: 13, fontWeight: typography.weight.bold, fontVariant: ['tabular-nums'] },
  rowEmojis: { fontSize: 18, maxWidth: '40%' },
  retry: { alignSelf: 'center' },
  spinner: { marginVertical: spacing.md },
});
