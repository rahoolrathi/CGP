import { radius, typography } from '@cgb/ui-tokens';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import type { BadgeTier } from '../data';

const LIGHT: Record<BadgeTier, { bg: string; fg: string }> = {
  bronze: { bg: '#F6E3D4', fg: '#7A4520' },
  silver: { bg: '#EDEDED', fg: '#45403E' },
  gold: { bg: '#FBF1D6', fg: '#6B5310' },
  special: { bg: '#F2E2E7', fg: '#8A1538' },
};

const DARK: Record<BadgeTier, { bg: string; fg: string }> = {
  bronze: { bg: '#3D2A1C', fg: '#F1C9A5' },
  silver: { bg: '#3A3A3A', fg: '#E4E4E4' },
  gold: { bg: '#3B3220', fg: '#F1D58A' },
  special: { bg: '#4A0A1D', fg: '#F3D3DE' },
};

/** "Gold", "Silver"… in the tier's own colours. */
export function TierChip({ tier, onDark = false }: { tier: BadgeTier; onDark?: boolean }) {
  const { t } = useTranslation();
  const { scheme } = useTheme();
  const c = (onDark || scheme === 'dark' ? DARK : LIGHT)[tier];
  return (
    <View style={[styles.chip, { backgroundColor: c.bg }]}>
      <Text style={[styles.text, { color: c.fg }]}>{t(`badges.tiers.${tier}`)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { height: 28, paddingHorizontal: 10, borderRadius: radius.pill, justifyContent: 'center' },
  text: { fontSize: 12, fontWeight: typography.weight.heavy },
});
