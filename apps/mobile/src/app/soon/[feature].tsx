import { Redirect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { isFeatureId } from '../../shared/navigation/features';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { ComingSoon } from '../../shared/ui/ComingSoon';

/** Placeholder for menu items whose feature is not built yet. */
export default function ComingSoonRoute() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { feature } = useLocalSearchParams<{ feature: string }>();

  // Only known feature ids are shown; anything else from a deep link goes home.
  if (!isFeatureId(feature)) return <Redirect href="/" />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t(`features.${feature}`)} />
      <ComingSoon feature={feature} />
    </View>
  );
}
