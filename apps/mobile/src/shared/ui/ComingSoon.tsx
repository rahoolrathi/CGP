import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { featureIcons, type FeatureId } from '../navigation/features';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';

/** Centered placeholder for a feature that is planned but not built yet. */
export function ComingSoon({ feature }: { feature: FeatureId }) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const ring = scheme === 'dark' ? colors.surfaceMuted : colors.primaryMuted;
  const name = t(`features.${feature}`);

  return (
    <View style={styles.wrap} accessible accessibilityLabel={`${name}. ${t('comingSoon.body')}`}>
      <View style={styles.art}>
        <Svg width={200} height={200} style={StyleSheet.absoluteFill}>
          <Circle cx={100} cy={100} r={98} fill={ring} opacity={0.25} />
          <Circle cx={100} cy={100} r={74} fill={ring} opacity={0.45} />
          <Circle cx={100} cy={100} r={50} fill={colors.surface} />
        </Svg>
        <Icon name={featureIcons[feature]} color={colors.primary} size={44} strokeWidth={1.8} />
      </View>

      <View style={[styles.badge, { backgroundColor: colors.coinMuted }]}>
        <Text
          style={[styles.badgeText, { color: scheme === 'dark' ? colors.coin : palette.gold700 }]}
        >
          {t('comingSoon.badge')}
        </Text>
      </View>

      <Text style={[styles.title, { color: colors.textPrimary }]}>{name}</Text>
      <Text style={[styles.body, { color: colors.textSecondary }]}>{t('comingSoon.body')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  art: {
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  badge: { paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill },
  badgeText: {
    fontSize: 12,
    fontWeight: typography.weight.bold,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  title: { fontSize: 26, fontWeight: typography.weight.bold, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 300 },
});
