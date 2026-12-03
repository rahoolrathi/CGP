import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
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
  type ReactionTarget,
} from './data';
import { kudosActions, useKudosState } from './data/kudosStore';
import { myEmojis } from './data/logic';
import { EmojiPicker } from './ui/EmojiPicker';
import { GiftSheet } from './ui/GiftSheet';
import { CoinIcon } from './ui/parts';
import { PostCard } from './ui/PostCard';
import { Toast, useToast } from '../../shared/ui/Toast';
import { WalletSheet } from '../wallet/WalletSheet';

const FAB_SIZE = 60;
/** Scroll distance in one direction before the wallet hides or comes back. */
const SCROLL_SLOP = 8;

/**
 * The Kudos wall. The coin wallet and filters slide away while scrolling down, leaving
 * a small coin pill in the top bar. The card and the pill both open the wallet.
 */
export function KudosScreen() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const me = useCurrentEmployee();
  const state = useKudosState();
  const clearance = useTabBarClearance();
  const reduceMotion = useReduceMotion();
  const toast = useToast();
  const [giftPost, setGiftPost] = useState<KudosPost | null>(null);
  const [pickTarget, setPickTarget] = useState<ReactionTarget | null>(null);
  const [topHeight, setTopHeight] = useState(148);
  const [collapsed, setCollapsed] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [collapse] = useState(() => new Animated.Value(0));
  const lastY = useRef(0);
  const turnY = useRef(0);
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

  const setHeader = useCallback(
    (hide: boolean) => {
      setCollapsed(hide);
      const toValue = hide ? 1 : 0;
      if (reduceMotion) collapse.setValue(toValue);
      else
        Animated.spring(collapse, {
          toValue,
          useNativeDriver: true,
          damping: 26,
          stiffness: 260,
        }).start();
    },
    [collapse, reduceMotion],
  );

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    const goingDown = y > lastY.current;
    const wasDown = lastY.current > turnY.current;
    if (goingDown !== wasDown) turnY.current = lastY.current;
    lastY.current = y;
    if (y <= topHeight / 2) {
      if (collapsed) setHeader(false);
      return;
    }
    const travelled = y - turnY.current;
    if (!collapsed && travelled > SCROLL_SLOP) setHeader(true);
    else if (collapsed && travelled < -SCROLL_SLOP) setHeader(false);
  };

  const onReact = useCallback(
    async (target: ReactionTarget, emoji: string) => {
      const error = await kudosActions.toggleReaction(target, emoji);
      if (error) toast.show(errorText(error));
    },
    [toast, errorText],
  );

  const onOpen = useCallback((postId: string) => {
    router.push({ pathname: '/kudos/[id]', params: { id: postId } });
  }, []);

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

  const pickPost = pickTarget ? state.posts.find((p) => p.id === pickTarget.postId) : undefined;
  const capShare = wallet && wallet.dailyGiftCap > 0 ? left / wallet.dailyGiftCap : 0;
  const headerShift = collapse.interpolate({ inputRange: [0, 1], outputRange: [0, -topHeight] });
  const headerFade = collapse.interpolate({
    inputRange: [0, 0.6],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const pillFade = collapse.interpolate({
    inputRange: [0.4, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const titleFade = collapse.interpolate({
    inputRange: [0, 0.5],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const firstLoad = state.status === 'loading' || state.status === 'idle';

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('kudos.title')}
        titleOpacity={titleFade}
        accessory={
          wallet ? (
            <Animated.View
              style={{ opacity: pillFade }}
              pointerEvents={collapsed ? 'auto' : 'none'}
              importantForAccessibility={collapsed ? 'auto' : 'no-hide-descendants'}
              accessibilityElementsHidden={!collapsed}
            >
              <PressableScale
                onPress={() => setWalletOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={t('kudos.wallet.pillA11y', {
                  balance: wallet.balance,
                  left,
                })}
                style={[styles.pill, { backgroundColor: colors.coinMuted }]}
              >
                <CoinIcon size={16} />
                <Text style={[styles.pillText, { color: dark ? colors.coin : palette.gold700 }]}>
                  {t('kudos.wallet.pill', { balance: wallet.balance.toLocaleString(), left })}
                </Text>
              </PressableScale>
            </Animated.View>
          ) : null
        }
      />

      <View style={styles.body}>
        <FlatList
          data={state.posts}
          keyExtractor={(post) => post.id}
          renderItem={({ item }) => (
            <PostCard
              post={item}
              meId={me.id}
              people={people}
              onOpen={onOpen}
              onReact={(target, emoji) => void onReact(target, emoji)}
              onPickReaction={setPickTarget}
              onGift={onGift}
            />
          )}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={[
            styles.list,
            { paddingTop: topHeight + 4, paddingBottom: clearance + FAB_SIZE },
          ]}
          ItemSeparatorComponent={Separator}
          keyboardShouldPersistTaps="handled"
          onEndReachedThreshold={0.5}
          onEndReached={() => void kudosActions.loadMore()}
          refreshControl={
            <RefreshControl
              refreshing={state.refreshing}
              onRefresh={() => void kudosActions.refresh()}
              progressViewOffset={topHeight}
              colors={[colors.primary]}
              tintColor={colors.primary}
              progressBackgroundColor={colors.surface}
            />
          }
          ListEmptyComponent={
            firstLoad ? (
              <Skeleton />
            ) : state.status === 'error' ? (
              <View style={styles.empty}>
                <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                  {t('kudos.loadError')}
                </Text>
                <PressableScale
                  onPress={() => void kudosActions.load()}
                  accessibilityRole="button"
                  style={[styles.retry, { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.retryText, { color: colors.onPrimary }]}>
                    {t('common.retry')}
                  </Text>
                </PressableScale>
              </View>
            ) : (
              <EmptyWall filtered={state.filter !== 'all'} />
            )
          }
          ListFooterComponent={
            state.loadingMore ? (
              <ActivityIndicator color={colors.primary} style={styles.more} />
            ) : undefined
          }
        />

        <Animated.View
          onLayout={(event) => setTopHeight(Math.round(event.nativeEvent.layout.height))}
          pointerEvents={collapsed ? 'none' : 'box-none'}
          importantForAccessibility={collapsed ? 'no-hide-descendants' : 'auto'}
          style={[
            styles.top,
            {
              backgroundColor: colors.background,
              opacity: headerFade,
              transform: [{ translateY: headerShift }],
            },
          ]}
        >
          <PressableScale
            onPress={() => setWalletOpen(true)}
            pressedScale={0.98}
            accessibilityRole="button"
            accessibilityLabel={
              wallet ? t('kudos.wallet.pillA11y', { balance: wallet.balance, left }) : undefined
            }
            style={styles.wallet}
          >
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
                  <Icon name="chevron" color={palette.neutral0} size={18} strokeWidth={2.6} />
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
          </PressableScale>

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
        </Animated.View>
      </View>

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

      <EmojiPicker
        visible={pickTarget !== null}
        mine={myEmojis(pickPost, pickTarget)}
        onPick={(emoji) => {
          const target = pickTarget;
          setPickTarget(null);
          if (target) void onReact(target, emoji);
        }}
        onClose={() => setPickTarget(null)}
      />

      <GiftSheet
        key={giftPost?.id ?? 'none'}
        post={giftPost}
        left={left}
        onClose={() => setGiftPost(null)}
        onDone={(error, summary) => {
          setGiftPost(null);
          toast.show(error ? errorText(error) : summary);
        }}
      />

      <WalletSheet visible={walletOpen} source="all" onClose={() => setWalletOpen(false)} />

      <Toast
        message={toast.message}
        id={toast.id}
        bottom={clearance + FAB_SIZE + spacing.md}
        onHide={toast.hide}
      />
    </View>
  );
}

/** Nothing on the wall yet: invite the first kudos, or explain an empty filter. */
function EmptyWall({ filtered }: { filtered: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.primaryMuted }]}>
        <Text style={styles.emptyEmoji} allowFontScaling={false}>
          👏
        </Text>
      </View>
      <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
        {t(filtered ? 'kudos.empty.filteredTitle' : 'kudos.empty.title')}
      </Text>
      <Text style={[styles.emptyBody, { color: colors.textSecondary }]}>
        {t(filtered ? 'kudos.empty.filteredBody' : 'kudos.empty.body')}
      </Text>
      {filtered ? (
        <PressableScale
          onPress={() => kudosActions.setFilter('all')}
          accessibilityRole="button"
          style={[styles.retry, { backgroundColor: colors.surfaceMuted }]}
        >
          <Text style={[styles.retryText, { color: colors.primary }]}>
            {t('kudos.empty.showAll')}
          </Text>
        </PressableScale>
      ) : (
        <PressableScale
          onPress={() => router.push('/kudos/new')}
          accessibilityRole="button"
          style={[styles.retry, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.retryText, { color: colors.onPrimary }]}>
            {t('kudos.empty.cta')}
          </Text>
        </PressableScale>
      )}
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
  body: { flex: 1, overflow: 'hidden' },
  top: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
    paddingHorizontal: spacing.lg,
    paddingBottom: 10,
    gap: 10,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
  },
  pillText: { fontSize: 13, fontWeight: typography.weight.bold, fontVariant: ['tabular-nums'] },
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
  empty: { alignItems: 'center', gap: spacing.sm, paddingTop: 48, paddingHorizontal: spacing.xl },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  emptyEmoji: { fontSize: 34 },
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
