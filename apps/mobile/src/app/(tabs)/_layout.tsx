import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSession } from '../../features/auth/data/session';
import { useSetupDone } from '../../features/setup/setupStore';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { DrawerProvider, useDrawer } from '../../shared/navigation/DrawerContext';
import { SideDrawer } from '../../shared/navigation/SideDrawer';
import { TabBar } from '../../shared/navigation/TabBar';

export default function TabsLayout() {
  const { employee } = useSession();
  // First run after sign-in: the short setup comes before Home.
  if (!useSetupDone(employee?.id)) return <Redirect href="/setup" />;
  return <SignedInTabs />;
}

function SignedInTabs() {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <DrawerProvider>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <HiddenWhileDrawerOpen>
          <Tabs
            screenOptions={{
              headerShown: false,
              sceneStyle: { backgroundColor: colors.background },
            }}
            tabBar={(props) => <TabBar {...props} />}
          >
            <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
            <Tabs.Screen name="rankings" options={{ title: t('tabs.rankings') }} />
            <Tabs.Screen name="kudos" options={{ title: t('tabs.kudos') }} />
            <Tabs.Screen name="challenges" options={{ title: t('tabs.challenges') }} />
            <Tabs.Screen name="history" options={{ title: t('tabs.history') }} />
          </Tabs>
        </HiddenWhileDrawerOpen>
        <SideDrawer />
      </View>
    </DrawerProvider>
  );
}

/** While the drawer is open, TalkBack must not reach the screen behind it. */
function HiddenWhileDrawerOpen({ children }: { children: ReactNode }) {
  const { isOpen } = useDrawer();
  return (
    <View
      style={{ flex: 1 }}
      importantForAccessibility={isOpen ? 'no-hide-descendants' : 'auto'}
      accessibilityElementsHidden={isOpen}
    >
      {children}
    </View>
  );
}
