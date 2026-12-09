import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { Toast, useToast } from '../../shared/ui/Toast';
import { badgeShare, type Badge, type BadgeCategory } from './data';
import { badgeFilters, badgesActions, useBadgesState } from './data/badgesStore';
import { BadgeReveal } from './ui/BadgeReveal';
import { BadgeSheet } from './ui/BadgeSheet';
import { MedalArt } from './ui/MedalArt';
import { Bone, BoneCard, Skeleton } from '../../shared/ui/Skeleton';
import { ErrorState } from '../../shared/ui/ErrorState';
import { tourRef, tourScrollRef } from '../tour/tourStore';

const filterIcon: Record<BadgeCategory, IconName> = {
  steps: 'footprints',
  streaks: 'flame',
  challenges: 'flag',
  kudos: 'heart',
};

/**
 * Every badge as a medal: earned ones in metal, locked ones grey with progress. A badge
 * earned since the last visit sits on top and plays the unlock reveal when tapped.
 */
export function BadgesScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const state = useBadgesState();
  const toast = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const [revealId, setRevealId] = useState<string | null>(null);

  useEffect(() => {
    void badgesActions.load();
  }, []);

  const badges = state.badges;
  const earnedCount = badges.filter((b) => b.status !== 'locked').length;
  const fresh = badges.find((b) => b.status === 'new') ?? null;
  const next =
    badges
      .filter((b) => b.status === 'locked' && b.progress > 0)
      .sort((a, b) => badgeShare(b) - badgeShare(a))[0] ?? null;
  const shown = badges.filter((b) => state.filter === 'all' || b.category === state.filter);
  const sections = [
    { key: 'earned', items: shown.filter((b) => b.status !== 'locked') },
    { key: 'locked', items: shown.filter((b) => b.status === 'locked') },
  ].filter((s) => s.items.length > 0);

  const open = (badge: Badge) => {
    if (badge.status === 'new') {
      setRevealId(badge.id);
      void badgesActions.markSeen(badge.id);
    } else {
      setOpenId(badge.id);
    }
  };

  const share = async (badge: Badge) => {
    setOpenId(null);
    setRevealId(null);
    const ok = await badgesActions.share(badge.id);
    toast.show(t(ok ? 'badges.shared' : 'badges.shareError'), ok ? 'success' : 'error');
  };

  const openBadge = badges.find((b) => b.id === openId) ?? null;
  const revealBadge = badges.find((b) => b.id === revealId) ?? null;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={t('badges.title')}
        end={
          state.status === 'ready' ? (
            <View
              style={[styles.count, { backgroundColor: colors.primaryMuted }]}
              accessible
              accessibilityLabel={t('badges.countA11y', {
                count: earnedCount,
                total: badges.length,
              })}
            >
              <Icon name="award" color={colors.primary} size={16} strokeWidth={2.4} />
              <Text style={[styles.countText, { color: colors.primary }]}>
                {earnedCount.toLocaleString(lang)}/{badges.length.toLocaleString(lang)}
              </Text>
            </View>
          ) : undefined
        }
      />

      {state.status === 'loading' ? (
        <BadgesSkeleton />
      ) : state.status === 'error' ? (
        <ErrorState message={t('badges.loadError')} onRetry={() => void badgesActions.load(true)} />
      ) : (
        <ScrollView
          ref={tourScrollRef('badges')}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        >
          {fresh ? (
            <PressableScale
              onPress={() => open(fresh)}
              pressedScale={0.98}
              accessibilityRole="button"
              accessibilityLabel={t('badges.newA11y', {
                name: t(`badges.items.${fresh.id}.name`),
              })}
              style={styles.hero}
            >
              <Svg style={StyleSheet.absoluteFill} viewBox="0 0 360 140" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="badgeHero" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0" stopColor={palette.maroon400} />
                    <Stop offset="0.5" stopColor={palette.maroon500} />
                    <Stop offset="1" stopColor={palette.maroon900} />
                  </LinearGradient>
                </Defs>
                <Rect width="360" height="140" fill="url(#badgeHero)" />
              </Svg>
              <View style={styles.heroRing} />
              <MedalArt
                category={fresh.category}
                tier={fresh.tier}
                icon={fresh.icon}
                locked={false}
                size={84}
              />
              <View style={styles.heroText}>
                <View style={styles.newTag}>
                  <Text style={styles.newTagText}>{t('badges.new')}</Text>
                </View>
                <Text style={styles.heroName} numberOfLines={2}>
                  {t(`badges.items.${fresh.id}.name`)}
                </Text>
                <View style={styles.heroCta}>
                  <Text style={styles.heroCtaText}>{t('badges.tapToUnlock')}</Text>
                  <Icon name="chevron" color={palette.neutral0} size={14} strokeWidth={2.6} />
                </View>
              </View>
            </PressableScale>
          ) : (
            next && (
              <PressableScale
                onPress={() => open(next)}
                pressedScale={0.98}
                accessibilityRole="button"
                accessibilityLabel={t('badges.nextA11y', {
                  name: t(`badges.items.${next.id}.name`),
                  percent: Math.round(badgeShare(next) * 100),
                })}
                style={[styles.next, { backgroundColor: colors.surface }]}
              >
                <MedalArt
                  category={next.category}
                  tier={next.tier}
                  icon={next.icon}
                  locked
                  size={58}
                />
                <View style={styles.nextText}>
                  <View style={styles.nextTop}>
                    <Text
                      style={[styles.nextName, { color: colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {t(`badges.items.${next.id}.name`)}
                    </Text>
                    <Text style={[styles.nextPct, { color: colors.primary }]}>
                      {Math.round(badgeShare(next) * 100).toLocaleString(lang)}%
                    </Text>
                  </View>
                  <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
                    <View
                      style={[
                        styles.fill,
                        {
                          backgroundColor: colors.primary,
                          width: `${Math.max(Math.round(badgeShare(next) * 100), 2)}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.nextLeft, { color: colors.textSecondary }]}>
                    {t('badges.toGo', {
                      amount: (next.target - next.progress).toLocaleString(lang),
                      unit: t(`badges.units.${next.unit}`, { count: next.target - next.progress }),
                    })}
                  </Text>
                </View>
              </PressableScale>
            )
          )}

          <View
            ref={tourRef('badges.filters')}
            collapsable={false}
            style={styles.filters}
            accessibilityRole="tablist"
          >
            {badgeFilters.map((id) => {
              const on = state.filter === id;
              const fg = on ? colors.surface : colors.textSecondary;
              return (
                <PressableScale
                  key={id}
                  onPress={() => badgesActions.setFilter(id)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t(`badges.filters.${id}`)}
                  style={[
                    styles.filter,
                    {
                      backgroundColor: on ? colors.textPrimary : colors.surface,
                      borderColor: on ? colors.textPrimary : colors.border,
                    },
                  ]}
                >
                  {id === 'all' ? (
                    <Text style={[styles.filterText, { color: fg }]}>
                      {t('badges.filters.all')}
                    </Text>
                  ) : (
                    <Icon name={filterIcon[id]} color={fg} size={18} strokeWidth={2.2} />
                  )}
                </PressableScale>
              );
            })}
          </View>

          {sections.map((section, i) => (
            <View
              key={section.key}
              ref={i === 0 ? tourRef('badges.list') : undefined}
              collapsable={false}
              style={styles.section}
            >
              <View style={styles.sectionHead}>
                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                  {t(`badges.sections.${section.key}`)}
                </Text>
                <Text style={[styles.sectionCount, { color: colors.textSecondary }]}>
                  {section.items.length.toLocaleString(lang)}
                </Text>
              </View>
              <View style={styles.grid}>
                {section.items.map((badge) => (
                  <BadgeTile key={badge.id} badge={badge} onPress={() => open(badge)} />
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      <BadgeSheet
        badge={openBadge}
        onShare={(b) => void share(b)}
        onClose={() => setOpenId(null)}
      />
      <BadgeReveal
        badge={revealBadge}
        onShare={(b) => void share(b)}
        onClose={() => setRevealId(null)}
      />
      <Toast
        message={toast.message}
        tone={toast.tone}
        id={toast.id}
        bottom={insets.bottom + spacing.xl}
        onHide={toast.hide}
      />
    </View>
  );
}

const GRID_GAP = 10;

/** Three medals per row, filling the width exactly (a % width rounds and wraps to two). */
function useTileWidth(): number {
  const { width } = useWindowDimensions();
  return Math.floor((width - spacing.lg * 2 - GRID_GAP * 2) / 3);
}

function BadgeTile({ badge, onPress }: { badge: Badge; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const tileWidth = useTileWidth();
  const locked = badge.status === 'locked';
  const percent = Math.round(badgeShare(badge) * 100);
  const name = t(`badges.items.${badge.id}.name`);
  const state =
    badge.status === 'new'
      ? t('badges.stateNew')
      : locked
        ? t('badges.stateLocked', { percent })
        : t('badges.stateEarned');

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${state}`}
      style={[styles.tile, { width: tileWidth, backgroundColor: colors.surface }]}
    >
      <View>
        <MedalArt
          category={badge.category}
          tier={badge.tier}
          icon={badge.icon}
          locked={locked}
          size={72}
        />
        {locked && (
          <View style={[styles.lock, { backgroundColor: colors.surface }]}>
            <Icon name="lock" color={colors.textSecondary} size={12} strokeWidth={2.6} />
          </View>
        )}
        {badge.status === 'new' && (
          <View style={[styles.newDot, { backgroundColor: palette.gold300 }]} />
        )}
      </View>
      <Text
        style={[styles.tileName, { color: locked ? colors.textSecondary : colors.textPrimary }]}
        numberOfLines={2}
      >
        {name}
      </Text>
      {locked && badge.progress > 0 && (
        <View style={[styles.tileTrack, { backgroundColor: colors.surfaceMuted }]}>
          <View
            style={[styles.tileFill, { backgroundColor: colors.primary, width: `${percent}%` }]}
          />
        </View>
      )}
    </PressableScale>
  );
}

/** Loading layout in the shape of the screen: next-up card, filters, then a medal grid. */
function BadgesSkeleton() {
  const tileWidth = useTileWidth();
  return (
    <Skeleton style={styles.content}>
      <BoneCard style={styles.skNext} padded={false}>
        <Bone h={58} circle />
        <View style={styles.nextText}>
          <Bone w="55%" h={15} />
          <Bone h={8} r={4} />
          <Bone w="35%" h={11} />
        </View>
      </BoneCard>
      <View style={styles.filters}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Bone key={i} h={44} r={22} style={styles.skFilter} />
        ))}
      </View>
      <View style={styles.section}>
        <Bone w={90} h={12} />
        <View style={styles.grid}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <BoneCard
              key={i}
              style={[styles.tile, styles.skTile, { width: tileWidth }]}
              padded={false}
            >
              <Bone h={56} circle />
              <Bone w="70%" h={11} />
              <Bone w="50%" h={4} r={2} />
            </BoneCard>
          ))}
        </View>
      </View>
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  skNext: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 24 },
  skFilter: { flex: 1, width: undefined },
  skTile: { gap: 10 },
  error: { alignItems: 'center', gap: spacing.md, marginTop: 80, paddingHorizontal: spacing.xl },
  errorText: { fontSize: 15, textAlign: 'center' },
  retry: { height: 48, paddingHorizontal: 24, borderRadius: radius.pill, justifyContent: 'center' },
  retryText: { fontSize: 15, fontWeight: typography.weight.bold },
  count: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
  },
  countText: { fontSize: 14, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: 18 },
  hero: {
    minHeight: 132,
    borderRadius: 24,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 18,
  },
  heroRing: {
    position: 'absolute',
    end: -40,
    top: -50,
    width: 170,
    height: 170,
    borderRadius: 999,
    borderWidth: 22,
    borderColor: 'rgba(241, 213, 138, 0.10)',
  },
  heroText: { flex: 1, gap: 6 },
  newTag: {
    alignSelf: 'flex-start',
    backgroundColor: palette.gold300,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  newTagText: {
    color: palette.maroon900,
    fontSize: 11,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.8,
  },
  heroName: {
    color: palette.neutral0,
    fontSize: 20,
    fontWeight: typography.weight.heavy,
    textAlign: 'left',
  },
  heroCta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heroCtaText: {
    color: palette.neutral0,
    opacity: 0.9,
    fontSize: 13,
    fontWeight: typography.weight.bold,
  },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 24,
  },
  nextText: { flex: 1, gap: 8 },
  nextTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
  },
  nextName: { flexShrink: 1, fontSize: 16, fontWeight: typography.weight.heavy, textAlign: 'left' },
  nextPct: { fontSize: 13, fontWeight: typography.weight.heavy },
  nextLeft: { fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'left' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  filters: { flexDirection: 'row', gap: 8 },
  filter: {
    flex: 1,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontSize: 13, fontWeight: typography.weight.bold },
  section: { gap: 10 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: {
    fontSize: 13,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  sectionCount: { fontSize: 12, fontWeight: typography.weight.bold },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
  tile: {
    alignItems: 'center',
    gap: 8,
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 6,
    borderRadius: 20,
  },
  lock: {
    position: 'absolute',
    end: 2,
    top: 40,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
  },
  newDot: {
    position: 'absolute',
    end: 6,
    top: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: palette.neutral0,
  },
  tileName: {
    fontSize: 12,
    lineHeight: 15,
    minHeight: 30,
    fontWeight: typography.weight.bold,
    textAlign: 'center',
  },
  tileTrack: { width: '70%', height: 4, borderRadius: 2, overflow: 'hidden' },
  tileFill: { height: 4, borderRadius: 2 },
});
