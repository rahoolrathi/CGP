import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { ComingSoon } from '../ui/ComingSoon';
import { AppHeader } from './AppHeader';
import type { FeatureId } from './features';
import { useTabBarClearance } from './TabBar';

/** A bottom tab whose feature is not built yet: shared header plus a "coming soon" message. */
export function FeatureTab({ feature }: { feature: FeatureId }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const bottomClearance = useTabBarClearance();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: bottomClearance }}>
      <AppHeader title={t(`features.${feature}`)} />
      <ComingSoon feature={feature} />
    </View>
  );
}
