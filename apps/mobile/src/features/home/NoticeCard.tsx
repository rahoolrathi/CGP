import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';

/** Tappable warning card, used when Health Connect needs the user's attention. */
export function NoticeCard({
  title,
  body,
  action,
  onPress,
}: {
  title: string;
  body: string;
  action: string;
  onPress: () => void;
}) {
  const { colors, scheme } = useTheme();

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
      accessibilityHint={action}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: scheme === 'dark' ? colors.border : palette.gold300,
        },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: colors.coinMuted }]}>
        <Icon name="alert" color={scheme === 'dark' ? colors.coin : palette.gold700} size={22} />
      </View>
      <View style={styles.text}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>{body}</Text>
        <Text style={[styles.action, { color: colors.primary }]}>{action}</Text>
      </View>
      <Icon name="chevron" color={colors.textSecondary} size={20} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: typography.weight.bold, textAlign: 'left' },
  body: { fontSize: 13, lineHeight: 18, textAlign: 'left' },
  action: {
    fontSize: 13,
    fontWeight: typography.weight.bold,
    marginTop: spacing.xs,
    textAlign: 'left',
  },
});
