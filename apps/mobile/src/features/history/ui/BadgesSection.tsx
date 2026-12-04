import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatDay } from '../../../shared/dates';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import { badgeShare, badgeTiers, type Badge, type BadgeTier } from '../../badges/data';
import { badgesActions, useBadgesState } from '../../badges/data/badgesStore';
import { BadgeReveal } from '../../badges/ui/BadgeReveal';
import { BadgeSheet } from '../../badges/ui/BadgeSheet';
import { MedalArt } from '../../badges/ui/MedalArt';

/** How many medals the History row shows before "See all". */
const ROW_LIMIT = 8;

const TIER_DOT: Record<BadgeTier, [string, string]> = {
  gold: ['#E7C766', '#B08A1A'],
  silver: ['#D4D7DB', '#8D939A'],
  bronze: ['#C98A58', '#7E4A24'],
  special: ['#C2416A', '#5E0E26'],
};

/**
 * History's badges card: tier tally, the latest medals (new ones glow and play the
 * unlock reveal), and the closest locked badge. Reads the same store as the Badges screen.
 */
export function BadgesSection({ onMessage }: { onMessage: (text: string) => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const { badges, status } = useBadgesState();
  const [openId, setOpenId] = useState<string | null>(null);
  const [revealId, setRevealId] = useState<string | null>(null);

  useEffect(() => {
    void badgesActions.load();
  }, []);

  if (status !== 'ready' || badges.length === 0) return null;

  const earned = badges.filter((b) => b.status !== 'locked');
  const recent = [...earned]
    .sort(
      (a, b) =>
        Number(b.status === 'new') - Number(a.status === 'new') ||
        (b.earnedOn ?? '').localeCompare(a.earnedOn ?? ''),
    )
    .slice(0, ROW_LIMIT);
  const next =
    badges.filter((b) => b.status === 'locked').sort((a, b) => badgeShare(b) - badgeShare(a))[0] ??
    null;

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
    onMessage(t(ok ? 'badges.shared' : 'badges.shareError'));
  };

  const name = (b: Badge) => t(`badges.items.${b.id}.name`);
  const nextPercent = next ? Math.round(badgeShare(next) * 100) : 0;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }, !dark && styles.shadow]}>
      <View style={styles.head}>
        <View style={[styles.headIcon, { backgroundColor: colors.coinMuted }]}>
          <Icon name="award" color={dark ? colors.coin : palette.gold700} size={20} />
        </View>
        <View style={styles.headText}>
          <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
            {t('history.badges.title')}
          </Text>
          <Text style={[styles.count, { color: colors.textSecondary }]}>
            {t('history.badges.count', {
              count: earned.length,
              total: badges.length,
              countText: earned.length.toLocaleString(lang),
              totalText: badges.length.toLocaleString(lang),
            })}
          </Text>
        </View>
        <PressableScale
          onPress={() => router.push('/badges')}
          accessibilityRole="button"
          accessibilityLabel={t('history.badges.seeAll')}
          style={[styles.seeAll, { backgroundColor: colors.primaryMuted }]}
        >
          <Text style={[styles.seeAllText, { color: colors.primary }]}>
            {t('history.badges.seeAll')}
          </Text>
          <Icon name="chevron" color={colors.primary} size={18} strokeWidth={2.5} />
        </PressableScale>
      </View>

      <View style={styles.tally}>
        {badgeTiers.map((tier) => {
          const n = earned.filter((b) => b.tier === tier).length;
          return (
            <View
              key={tier}
              style={[styles.tallyItem, { backgroundColor: colors.background }]}
              accessible
              accessibilityLabel={`${t(`badges.tiers.${tier}`)}: ${n.toLocaleString(lang)}`}
            >
              <View style={[styles.dot, { backgroundColor: TIER_DOT[tier][1] }]}>
                <View style={[styles.dotShine, { backgroundColor: TIER_DOT[tier][0] }]} />
              </View>
              <Text style={[styles.tallyText, { color: colors.textPrimary }]}>
                {n.toLocaleString(lang)}
              </Text>
            </View>
          );
        })}
      </View>

      {recent.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          {recent.map((b) => (
            <PressableScale
              key={b.id}
              onPress={() => open(b)}
              accessibilityRole="button"
              accessibilityLabel={
                b.status === 'new'
                  ? t('badges.newA11y', { name: name(b) })
                  : `${name(b)}, ${t(`badges.tiers.${b.tier}`)}`
              }
              style={styles.medal}
            >
              <View style={styles.medalArt}>
                {b.status === 'new' && <Glow />}
                <MedalArt
                  category={b.category}
                  tier={b.tier}
                  icon={b.icon}
                  locked={false}
                  size={68}
                />
                {b.status === 'new' && (
                  <View
                    style={[
                      styles.newChip,
                      { backgroundColor: colors.primary, borderColor: colors.surface },
                    ]}
                  >
                    <Text style={[styles.newText, { color: colors.onPrimary }]}>
                      {t('badges.new')}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[styles.medalName, { color: colors.textPrimary }]} numberOfLines={2}>
                {name(b)}
              </Text>
              {b.earnedOn && (
                <Text style={[styles.medalDate, { color: colors.textSecondary }]}>
                  {formatDay(b.earnedOn, lang, { day: 'numeric', month: 'short' })}
                </Text>
              )}
            </PressableScale>
          ))}
        </ScrollView>
      )}

      {next && (
        <PressableScale
          onPress={() => open(next)}
          accessibilityRole="button"
          accessibilityLabel={t('badges.nextA11y', { name: name(next), percent: nextPercent })}
          pressedScale={0.98}
          style={[styles.next, { backgroundColor: dark ? colors.surfaceMuted : '#FBF5F7' }]}
        >
          <MedalArt category={next.category} tier={next.tier} icon={next.icon} locked size={52} />
          <View style={styles.nextText}>
            <Text style={[styles.nextLabel, { color: colors.primary }]}>
              {t('history.badges.next')}
            </Text>
            <Text style={[styles.nextName, { color: colors.textPrimary }]} numberOfLines={1}>
              {name(next)}
            </Text>
            <View
              style={[styles.track, { backgroundColor: dark ? colors.border : palette.neutral100 }]}
            >
              <View
                style={[styles.fill, { width: `${nextPercent}%`, backgroundColor: colors.primary }]}
              >
                <View style={[styles.fillTip, { backgroundColor: colors.coin }]} />
              </View>
            </View>
            <View style={styles.nextFoot}>
              <Text style={[styles.nextSub, { color: colors.textSecondary }]} numberOfLines={1}>
                {t('badges.toGo', {
                  amount: (next.target - next.progress).toLocaleString(lang),
                  unit: t(`badges.units.${next.unit}`, { count: next.target - next.progress }),
                })}
              </Text>
              <Text style={[styles.nextSub, { color: colors.textSecondary }]}>
                {`${nextPercent.toLocaleString(lang)}%`}
              </Text>
            </View>
          </View>
        </PressableScale>
      )}

      <BadgeSheet
        badge={badges.find((b) => b.id === openId) ?? null}
        onShare={(b) => void share(b)}
        onClose={() => setOpenId(null)}
      />
      <BadgeReveal
        badge={badges.find((b) => b.id === revealId) ?? null}
        onShare={(b) => void share(b)}
        onClose={() => setRevealId(null)}
      />
    </View>
  );
}

/** Soft gold pulse behind a badge that has not been opened yet. */
function Glow() {
  const reduceMotion = useReduceMotion();
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.glow,
        {
          opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.95] }),
          transform: [
            { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.08] }) },
          ],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, paddingVertical: spacing.lg, gap: spacing.md },
  shadow: { boxShadow: '0 6px 20px rgba(94,14,38,0.07)' },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.lg,
  },
  headIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: { flex: 1, gap: 1 },
  title: { fontSize: 17, fontWeight: typography.weight.heavy, textAlign: 'left' },
  count: { fontSize: 13, fontWeight: typography.weight.semibold, textAlign: 'left' },
  seeAll: {
    minHeight: 40,
    paddingStart: 12,
    paddingEnd: 6,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: { fontSize: 14, fontWeight: typography.weight.heavy },
  tally: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg },
  tallyItem: {
    flex: 1,
    height: 34,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dot: { width: 12, height: 12, borderRadius: 6, overflow: 'hidden' },
  dotShine: { width: 7, height: 7, borderRadius: 4, marginStart: 1, marginTop: 1 },
  tallyText: { fontSize: 13, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  row: { paddingHorizontal: spacing.md, gap: spacing.xs },
  medal: { width: 92, alignItems: 'center', gap: 4, paddingVertical: 6 },
  medalArt: { width: 68, height: 82, alignItems: 'center' },
  glow: {
    position: 'absolute',
    top: -8,
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(241,213,138,0.55)',
  },
  newChip: {
    position: 'absolute',
    top: -2,
    end: -12,
    height: 20,
    paddingHorizontal: 7,
    borderRadius: radius.pill,
    borderWidth: 2,
    justifyContent: 'center',
  },
  newText: { fontSize: 10, fontWeight: typography.weight.heavy, letterSpacing: 0.4 },
  medalName: {
    fontSize: 12,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
    lineHeight: 15,
  },
  medalDate: { fontSize: 11, fontWeight: typography.weight.semibold },
  next: {
    marginHorizontal: spacing.lg,
    borderRadius: 20,
    paddingVertical: 12,
    paddingStart: 8,
    paddingEnd: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  nextText: { flex: 1, gap: 5 },
  nextLabel: {
    fontSize: 11,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  nextName: { fontSize: 15, fontWeight: typography.weight.heavy, textAlign: 'left' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, alignItems: 'flex-end' },
  fillTip: { width: 8, height: '100%', borderRadius: 4 },
  nextFoot: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  nextSub: { fontSize: 12, fontWeight: typography.weight.bold },
});
