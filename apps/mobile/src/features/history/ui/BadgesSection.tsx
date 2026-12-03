import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { formatDay } from '../../../shared/dates';
import type { Badge, BadgeTier } from '../data/model';
import { ProgressRing } from '../../../shared/ui/ProgressRing';

export const medal: Record<BadgeTier, { from: string; to: string; ink: string }> = {
  bronze: { from: '#E9B98F', to: '#B9784A', ink: '#5A3317' },
  gold: { from: '#F6E2A6', to: palette.gold500, ink: '#5E4A0C' },
  maroon: { from: palette.maroon300, to: palette.maroon500, ink: palette.neutral0 },
};

export const badgeShare = (badge: Badge) => Math.min(badge.progress / badge.target, 1);

/** Earned badges are glossy medals; locked ones show a progress ring and a lock. */
export function Medal({ badge, size }: { badge: Badge; size: number }) {
  const { colors, scheme } = useTheme();
  const tier = medal[badge.tier];
  const id = `medal-${badge.id}-${size}`;
  if (badge.earnedOn) {
    return (
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={tier.from} />
              <Stop offset="1" stopColor={tier.to} />
            </LinearGradient>
          </Defs>
          <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={size / 2 - 2}
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth={3}
          />
        </Svg>
        <View style={styles.medalCenter}>
          <Icon name={badge.icon} color={tier.ink} size={size * 0.44} />
        </View>
        <View
          style={[styles.corner, { backgroundColor: colors.success, borderColor: colors.surface }]}
        >
          <Icon name="check" color={palette.neutral0} size={11} strokeWidth={3.4} />
        </View>
      </View>
    );
  }
  return (
    <View>
      <ProgressRing
        size={size}
        stroke={4}
        progress={badgeShare(badge)}
        track={scheme === 'dark' ? colors.surfaceMuted : palette.neutral100}
        color={palette.gold500}
      >
        <View
          style={[
            styles.lockedCore,
            {
              width: size - 16,
              height: size - 16,
              backgroundColor: scheme === 'dark' ? colors.surfaceMuted : palette.neutral50,
            },
          ]}
        >
          <Icon name={badge.icon} color={palette.neutral500} size={size * 0.34} />
        </View>
      </ProgressRing>
      <View
        style={[
          styles.corner,
          { backgroundColor: colors.surface, boxShadow: '0 1px 4px rgba(0,0,0,0.15)' },
        ]}
      >
        <Icon name="lock" color={colors.textSecondary} size={11} strokeWidth={2.6} />
      </View>
    </View>
  );
}

interface BadgesSectionProps {
  badges: Badge[];
  onPick: (badge: Badge) => void;
}

export function BadgesSection({ badges, onPick }: BadgesSectionProps) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const earned = badges.filter((b) => b.earnedOn).length;
  const next = badges.filter((b) => !b.earnedOn).sort((a, b) => badgeShare(b) - badgeShare(a))[0];

  return (
    <View style={styles.section}>
      <View style={styles.headRow}>
        <Text style={[styles.heading, { color: colors.textPrimary }]} accessibilityRole="header">
          {t('history.badges.title')}
        </Text>
        <View style={[styles.count, { backgroundColor: colors.coinMuted }]}>
          <Icon
            name="award"
            color={dark ? colors.coin : palette.gold700}
            size={14}
            strokeWidth={2.4}
          />
          <Text style={[styles.countText, { color: dark ? colors.coin : palette.gold700 }]}>
            {t('history.badges.count', { count: earned, total: badges.length })}
          </Text>
        </View>
      </View>

      {next && (
        <PressableScale
          onPress={() => onPick(next)}
          accessibilityRole="button"
          accessibilityLabel={t('history.badges.nextA11y', {
            name: t(`history.badges.items.${next.id}.name`),
            percent: Math.round(badgeShare(next) * 100),
          })}
          style={[
            styles.next,
            {
              backgroundColor: dark ? colors.surface : '#FDF7E7',
              borderColor: dark ? colors.border : '#F1E3B4',
            },
          ]}
        >
          <Medal badge={next} size={60} />
          <View style={styles.nextText}>
            <Text style={[styles.nextLabel, { color: dark ? colors.coin : palette.gold700 }]}>
              {t('history.badges.next')}
            </Text>
            <Text style={[styles.nextName, { color: colors.textPrimary }]}>
              {t(`history.badges.items.${next.id}.name`)}
            </Text>
            <Text style={[styles.nextSub, { color: colors.textSecondary }]}>
              {t('history.badges.toGo', {
                amount: (next.target - next.progress).toLocaleString(i18n.language),
                unit: t(`history.units.${next.unit}`, { count: next.target - next.progress }),
              })}
            </Text>
          </View>
          <View style={styles.nextPercent}>
            <Text style={[styles.percent, { color: colors.primary }]}>
              {`${Math.round(badgeShare(next) * 100).toLocaleString(i18n.language)}%`}
            </Text>
            <Text style={[styles.nextSub, { color: colors.textSecondary }]}>
              {t('history.badges.done')}
            </Text>
          </View>
        </PressableScale>
      )}

      <View style={styles.grid}>
        {badges.map((badge) => {
          const name = t(`history.badges.items.${badge.id}.name`);
          return (
            <PressableScale
              key={badge.id}
              onPress={() => onPick(badge)}
              accessibilityRole="button"
              accessibilityLabel={`${name}, ${t(badge.earnedOn ? 'history.badges.unlocked' : 'history.badges.locked')}`}
              style={[
                styles.tile,
                {
                  backgroundColor: badge.earnedOn
                    ? colors.surface
                    : dark
                      ? colors.surface
                      : '#FBFAF9',
                },
              ]}
            >
              <Medal badge={badge} size={64} />
              <Text
                style={[
                  styles.name,
                  { color: badge.earnedOn ? colors.textPrimary : colors.textSecondary },
                ]}
                numberOfLines={2}
              >
                {name}
              </Text>
              <Text
                style={[
                  styles.sub,
                  {
                    color: badge.earnedOn
                      ? colors.textSecondary
                      : dark
                        ? colors.coin
                        : palette.gold700,
                  },
                ]}
              >
                {badge.earnedOn
                  ? formatDay(badge.earnedOn, i18n.language, { month: 'short', year: 'numeric' })
                  : `${Math.round(badgeShare(badge) * 100).toLocaleString(i18n.language)}%`}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  heading: { fontSize: 17, fontWeight: typography.weight.heavy },
  count: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  countText: { fontSize: 12, fontWeight: typography.weight.bold },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 22,
    borderWidth: 1,
    boxShadow: '0 6px 20px rgba(201,162,39,0.12)',
  },
  nextText: { flex: 1, gap: 2 },
  nextLabel: {
    fontSize: 11,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  nextName: { fontSize: 16, fontWeight: typography.weight.heavy, textAlign: 'left' },
  nextSub: { fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'left' },
  nextPercent: { alignItems: 'flex-end', gap: 2 },
  percent: { fontSize: 20, fontWeight: typography.weight.heavy },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexBasis: '30%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 6,
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 6,
    borderRadius: radius.lg,
    boxShadow: '0 4px 16px rgba(94,14,38,0.05)',
  },
  name: {
    fontSize: 12,
    fontWeight: typography.weight.bold,
    textAlign: 'center',
    minHeight: 30,
    textAlignVertical: 'center',
  },
  sub: { fontSize: 11, fontWeight: typography.weight.semibold },
  medalCenter: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedCore: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  corner: {
    position: 'absolute',
    end: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
