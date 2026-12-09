import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { DrawerProvider } from '../../shared/navigation/DrawerContext';
import { SideDrawer } from '../../shared/navigation/SideDrawer';
import { TabBar } from '../../shared/navigation/TabBar';

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <DrawerProvider>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Tabs
          screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
          tabBar={(props) => <TabBar {...props} />}
        >
          <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
          <Tabs.Screen name="rankings" options={{ title: t('tabs.rankings') }} />
          <Tabs.Screen name="kudos" options={{ title: t('tabs.kudos') }} />
          <Tabs.Screen name="challenges" options={{ title: t('tabs.challenges') }} />
          <Tabs.Screen name="history" options={{ title: t('tabs.history') }} />
        </Tabs>
        <SideDrawer />
      </View>
    </DrawerProvider>
  );
}
