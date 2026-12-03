import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { formatDay } from '../../../shared/dates';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../../shared/ui/BottomSheet';
import { CoinIcon } from '../../../shared/ui/CoinIcon';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { badgeShare, type Badge } from '../data';
import { MedalArt } from './MedalArt';
import { TierChip } from './TierChip';

/** A badge up close: medal, tier, coins, goal, and when it was earned or how far along it is. */
export function BadgeSheet({
  badge,
  onShare,
  onClose,
}: {
  badge: Badge | null;
  onShare: (badge: Badge) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors } = useTheme();
  const b = badge;
  const locked = b?.status === 'locked';
  const percent = b ? Math.round(badgeShare(b) * 100) : 0;

  return (
    <BottomSheet visible={b !== null} onClose={onClose}>
      {b && (
        <View style={styles.body}>
          <MedalArt category={b.category} tier={b.tier} icon={b.icon} locked={locked} size={124} />
          <Text style={[styles.name, { color: colors.textPrimary }]} accessibilityRole="header">
            {t(`badges.items.${b.id}.name`)}
          </Text>
          <View style={styles.chips}>
            <TierChip tier={b.tier} />
            <View
              style={[styles.coins, { backgroundColor: colors.coinMuted }]}
              accessible
              accessibilityLabel={t('badges.coinsA11y', { count: b.coins })}
            >
              <CoinIcon size={14} />
              <Text style={[styles.coinsText, { color: colors.textPrimary }]}>
                +{b.coins.toLocaleString(lang)}
              </Text>
            </View>
          </View>

          <View style={[styles.box, { backgroundColor: colors.background }]}>
            <View style={styles.line}>
              <Icon name="flag" color={colors.primary} size={18} strokeWidth={2.2} />
              <Text style={[styles.lineText, { color: colors.textPrimary }]}>
                {t(`badges.items.${b.id}.goal`, {
                  target: b.target.toLocaleString(lang),
                  count: b.target,
                })}
              </Text>
            </View>
            {locked ? (
              <View style={styles.progress}>
                <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
                  <View
                    style={[
                      styles.fill,
                      { backgroundColor: colors.primary, width: `${Math.max(percent, 2)}%` },
                    ]}
                  />
                </View>
                <View style={styles.progressRow}>
                  <Text style={[styles.small, { color: colors.textSecondary }]}>
                    {t('badges.progress', {
                      progress: b.progress.toLocaleString(lang),
                      target: b.target.toLocaleString(lang),
                    })}
                  </Text>
                  <Text style={[styles.small, { color: colors.textSecondary }]}>
                    {percent.toLocaleString(lang)}%
                  </Text>
                </View>
              </View>
            ) : (
              b.earnedOn && (
                <View style={styles.line}>
                  <Icon name="check" color={colors.success} size={18} strokeWidth={2.8} />
                  <Text style={[styles.lineText, { color: colors.success }]}>
                    {formatDay(b.earnedOn, lang, {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </Text>
                </View>
              )
            )}
          </View>

          {!locked && (
            <PressableScale
              onPress={() => onShare(b)}
              accessibilityRole="button"
              style={[styles.cta, { backgroundColor: colors.primary }]}
            >
              <Icon name="heart" color={colors.onPrimary} size={18} strokeWidth={2.2} />
              <Text style={[styles.ctaText, { color: colors.onPrimary }]}>{t('badges.share')}</Text>
            </PressableScale>
          )}
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: 12, paddingHorizontal: spacing.xl, paddingTop: 4 },
  name: { fontSize: 22, fontWeight: typography.weight.heavy, textAlign: 'center' },
  chips: { flexDirection: 'row', gap: 8 },
  coins: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
  coinsText: { fontSize: 13, fontWeight: typography.weight.heavy },
  box: { alignSelf: 'stretch', borderRadius: 18, padding: 14, gap: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lineText: { flex: 1, fontSize: 14, fontWeight: typography.weight.bold, textAlign: 'left' },
  progress: { gap: 6 },
  track: { height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between' },
  small: { fontSize: 12, fontWeight: typography.weight.bold },
  cta: {
    alignSelf: 'stretch',
    height: 54,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  ctaText: { fontSize: 16, fontWeight: typography.weight.heavy },
});
