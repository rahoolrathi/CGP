import { spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { HEADER_BUTTON, headerButtonStyle } from './MenuButton';

/** Header for pushed screens (opened from the menu): back button, title, optional end item. */
export function ScreenHeader({
  title,
  end,
  onBack,
}: {
  title: string;
  end?: ReactNode;
  /** Runs first; return true to stay on the screen (e.g. go back to today instead). */
  onBack?: () => boolean;
}) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();

  const goBack = () => {
    if (onBack?.()) return;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <View
      style={[
        styles.bar,
        { paddingTop: insets.top + spacing.sm, backgroundColor: colors.background },
      ]}
    >
      <PressableScale
        onPress={goBack}
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        style={[styles.button, headerButtonStyle(colors, scheme)]}
      >
        <Icon name="back" color={colors.textPrimary} size={22} strokeWidth={2.2} />
      </PressableScale>
      <Text
        style={[styles.title, { color: colors.textPrimary }]}
        numberOfLines={1}
        accessibilityRole="header"
      >
        {title}
      </Text>
      {end}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: spacing.sm,
    gap: 12,
  },
  button: {
    width: HEADER_BUTTON,
    height: HEADER_BUTTON,
    borderRadius: HEADER_BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    minWidth: 0,
    textAlign: 'left',
    fontSize: 20,
    letterSpacing: -0.3,
    fontWeight: typography.weight.bold,
  },
});
