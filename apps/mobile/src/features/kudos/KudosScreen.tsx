import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { AppHeader } from '../../shared/navigation/AppHeader';
import { useTabBarClearance } from '../../shared/navigation/TabBar';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { useReduceMotion } from '../../shared/useReduceMotion';
import { useCurrentEmployee } from '../identity/currentEmployee';
import {
  feedFilters,
  kudosRules,
  type KudosErrorCode,
  type KudosPost,
  type ReactionKind,
} from './data';
import { kudosActions, useKudosState } from './data/kudosStore';
import { GiftSheet } from './ui/GiftSheet';
import { CoinIcon, firstName } from './ui/parts';
import { PostCard } from './ui/PostCard';
import { Toast, useToast } from './ui/Toast';

const FAB_SIZE = 60;

/** The Kudos wall: coin wallet and filters stay on top, posts scroll underneath. */
export function KudosScreen() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const me = useCurrentEmployee();
  const state = useKudosState();
  const clearance = useTabBarClearance();
  const toast = useToast();
  const [giftPost, setGiftPost] = useState<KudosPost | null>(null);
  const [gifting, setGifting] = useState(false);
  const dark = scheme === 'dark';

  useEffect(() => {
    void kudosActions.load();
  }, []);

  const errorText = useCallback(
    (code: KudosErrorCode) => t(`kudos.errors.${code}`, { max: kudosRules.maxRecipients }),
    [t],
  );

  const people = useMemo(() => state.directory?.colleagues ?? [], [state.directory]);
  const wallet = state.wallet;
  const left = wallet ? Math.max(wallet.dailyGiftCap - wallet.givenToday, 0) : 0;

  const onReact = useCallback(
    async (postId: string, kind: ReactionKind) => {
      const error = await kudosActions.toggleReaction(postId, kind);
      if (error) toast.show(errorText(error));
    },
    [toast, errorText],
  );

  const onComment = useCallback(
    async (postId: string, text: string) => {
      const error = await kudosActions.addComment(postId, text);
      if (error) toast.show(errorText(error));
      return error === null;
    },
    [toast, errorText],
  );

  const onGift = useCallback(
    (post: KudosPost) => {
      if (post.recipients.some((r) => r.id === me.id)) {
        toast.show(errorText('selfGift'));
        return;
      }
      if (left <= 0) {
        toast.show(errorText('dailyCapReached'));
        return;
      }
      setGiftPost(post);
    },
    [me.id, left, toast, errorText],
  );

  const sendGift = async (amount: number) => {
    if (!giftPost) return;
    setGifting(true);
    const error = await kudosActions.giftCoins(giftPost.id, amount);
    setGifting(false);
    const name = firstName(giftPost.recipients[0]?.fullName ?? '');
    setGiftPost(null);
    toast.show(error ? errorText(error) : t('kudos.toast.gifted', { count: amount, name }));
  };

  const capShare = wallet && wallet.dailyGiftCap > 0 ? left / wallet.dailyGiftCap : 0;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppHeader title={t('kudos.title')} />

      <View style={[styles.top, { backgroundColor: colors.background }]}>
        <View style={styles.wallet} accessible accessibilityRole="summary">
          <Svg style={StyleSheet.absoluteFill} viewBox="0 0 360 90" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="wallet" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={palette.maroon400} />
                <Stop offset="1" stopColor={palette.maroon700} />
              </LinearGradient>
            </Defs>
            <Rect width="360" height="90" fill="url(#wallet)" />
          </Svg>
          <View style={styles.walletGlow} />
          <View style={styles.walletRow}>
            <View>
              <Text style={styles.walletLabel}>{t('kudos.wallet.yourCoins')}</Text>
              <View style={styles.walletBalance}>
                <CoinIcon size={24} />
                <Text style={styles.walletValue}>
                  {wallet ? wallet.balance.toLocaleString() : '—'}
                </Text>
              </View>
            </View>
            <View style={styles.walletEnd}>
              <Text style={styles.walletLabel}>{t('kudos.wallet.leftToday')}</Text>
              <Text style={styles.walletLeft}>
                {wallet ? t('kudos.wallet.coins', { count: left }) : '—'}
              </Text>
            </View>
          </View>
          <View style={styles.capTrack}>
            <View style={[styles.capFill, { width: `${Math.round(capShare * 100)}%` }]} />
          </View>
        </View>

        <View style={styles.filters} accessibilityRole="tablist">
          {feedFilters.map((filter) => {
            const on = state.filter === filter;
            return (
              <PressableScale
                key={filter}
                onPress={() => kudosActions.setFilter(filter)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[
                  styles.filter,
                  on
                    ? { backgroundColor: colors.primary, borderColor: colors.primary }
                    : { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: on ? colors.onPrimary : colors.textSecondary },
                  ]}
                >
                  {t(`kudos.filters.${filter}`)}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </View>

      <FlatList
        data={state.posts}
        keyExtractor={(post) => post.id}
        renderItem={({ item }) => (
          <PostCard
            post={item}
            meId={me.id}
            people={people}
            onReact={onReact}
            onComment={onComment}
            onGift={onGift}
          />
        )}
        contentContainerStyle={[styles.list, { paddingBottom: clearance + FAB_SIZE }]}
        ItemSeparatorComponent={Separator}
        keyboardShouldPersistTaps="handled"
        onEndReachedThreshold={0.5}
        onEndReached={() => void kudosActions.loadMore()}
        refreshControl={
          <RefreshControl
            refreshing={state.refreshing}
            onRefresh={() => void kudosActions.refresh()}
            colors={[colors.primary]}
            tintColor={colors.primary}
            progressBackgroundColor={colors.surface}
          />
        }
        ListEmptyComponent={
          state.status === 'loading' || state.status === 'idle' ? (
            <Skeleton />
          ) : (
            <View style={styles.empty}>
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                {state.status === 'error' ? t('kudos.loadError') : t('kudos.empty.title')}
              </Text>
              {state.status === 'error' ? (
                <PressableScale
                  onPress={() => void kudosActions.load()}
                  accessibilityRole="button"
                  style={[styles.retry, { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.retryText, { color: colors.onPrimary }]}>
                    {t('common.retry')}
                  </Text>
                </PressableScale>
              ) : (
                <Text style={[styles.emptyBody, { color: colors.textSecondary }]}>
                  {t('kudos.empty.body')}
                </Text>
              )}
            </View>
          )
        }
        ListFooterComponent={
          state.loadingMore ? (
            <ActivityIndicator color={colors.primary} style={styles.more} />
          ) : undefined
        }
      />

      <PressableScale
        onPress={() => router.push('/kudos/new')}
        pressedScale={0.9}
        accessibilityRole="button"
        accessibilityLabel={t('kudos.compose.fab')}
        style={[
          styles.fab,
          {
            bottom: clearance,
            boxShadow: dark
              ? '0 8px 20px rgba(0, 0, 0, 0.5)'
              : '0 10px 24px rgba(94, 14, 38, 0.35), 0 2px 6px rgba(94, 14, 38, 0.2)',
          },
        ]}
      >
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 60 60">
          <Defs>
            <LinearGradient id="fab" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={palette.maroon400} />
              <Stop offset="1" stopColor={palette.maroon700} />
            </LinearGradient>
          </Defs>
          <Rect width="60" height="60" fill="url(#fab)" />
        </Svg>
        <Icon name="compose" color={palette.neutral0} size={26} strokeWidth={2.1} />
      </PressableScale>

      <GiftSheet
        recipient={giftPost?.recipients[0] ?? null}
        left={left}
        sending={gifting}
        onClose={() => setGiftPost(null)}
        onSend={(amount) => void sendGift(amount)}
      />

      <Toast
        message={toast.message}
        id={toast.id}
        bottom={clearance + FAB_SIZE + spacing.md}
        onHide={toast.hide}
      />
    </View>
  );
}

function Separator() {
  return <View style={{ height: 14 }} />;
}

/** Placeholder cards while the wall loads, with a gentle pulse. */
function Skeleton() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const [pulse] = useState(() => new Animated.Value(0.5));

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);

  return (
    <View style={{ gap: 14 }} accessibilityLabel={t('common.loading')} accessible>
      {[0, 1].map((key) => (
        <Animated.View
          key={key}
          style={[styles.skeleton, { backgroundColor: colors.surface, opacity: pulse }]}
        >
          <View style={styles.skeletonRow}>
            <View style={[styles.skeletonCircle, { backgroundColor: colors.surfaceMuted }]} />
            <View style={{ flex: 1, gap: 8 }}>
              <View
                style={[
                  styles.skeletonLine,
                  { width: '70%', backgroundColor: colors.surfaceMuted },
                ]}
              />
              <View
                style={[
                  styles.skeletonLine,
                  { width: '40%', backgroundColor: colors.surfaceMuted },
                ]}
              />
            </View>
          </View>
          <View
            style={[styles.skeletonLine, { width: '90%', backgroundColor: colors.surfaceMuted }]}
          />
          <View
            style={[styles.skeletonLine, { width: '75%', backgroundColor: colors.surfaceMuted }]}
          />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 10,
    gap: 10,
    zIndex: 1,
  },
  wallet: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  walletGlow: {
    position: 'absolute',
    end: -40,
    top: -50,
    width: 170,
    height: 170,
    borderRadius: 999,
    backgroundColor: 'rgba(241, 213, 138, 0.16)',
  },
  walletRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  walletLabel: { color: palette.neutral0, opacity: 0.85, fontSize: 12, textAlign: 'left' },
  walletBalance: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  walletValue: {
    color: palette.neutral0,
    fontSize: 24,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
  },
  walletEnd: { alignItems: 'flex-end', gap: 4 },
  walletLeft: { color: palette.gold300, fontSize: 16, fontWeight: typography.weight.bold },
  capTrack: {
    marginTop: 10,
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    overflow: 'hidden',
  },
  capFill: { height: 5, borderRadius: 999, backgroundColor: palette.gold300 },
  filters: { flexDirection: 'row', gap: spacing.sm },
  filter: {
    height: 38,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  filterText: { fontSize: 14, fontWeight: typography.weight.semibold },
  list: { paddingHorizontal: spacing.lg, paddingTop: 4 },
  empty: { alignItems: 'center', gap: spacing.sm, paddingTop: 60, paddingHorizontal: spacing.xl },
  emptyTitle: { fontSize: 17, fontWeight: typography.weight.bold, textAlign: 'center' },
  emptyBody: { fontSize: 14, textAlign: 'center' },
  retry: {
    height: 44,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  retryText: { fontSize: 14, fontWeight: typography.weight.bold },
  more: { marginVertical: spacing.lg },
  fab: {
    position: 'absolute',
    end: spacing.lg,
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: radius.pill,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  skeleton: { borderRadius: radius.xl - 4, padding: spacing.lg, gap: 12 },
  skeletonRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  skeletonCircle: { width: 44, height: 44, borderRadius: 999 },
  skeletonLine: { height: 12, borderRadius: 6 },
});
