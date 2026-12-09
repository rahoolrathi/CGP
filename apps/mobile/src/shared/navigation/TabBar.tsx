import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { tourRef } from '../../features/tour/tourStore';

const tabIcons: Record<string, IconName> = {
  index: 'home',
  rankings: 'trophy',
  kudos: 'heart',
  challenges: 'flag',
  history: 'calendar',
};

/** The raised round button in the middle of the bar. */
const CENTER_ROUTE = 'kudos';
const CENTER_SIZE = 62;
const BAR_HEIGHT = 68;

/**
 * Space a tab screen must leave at the bottom so its last content is not hidden
 * behind the floating bar.
 */
export function useTabBarClearance(): number {
  const insets = useSafeAreaInsets();
  return BAR_HEIGHT + insets.bottom + spacing.lg;
}

/** Full-width bottom bar with rounded top corners: four tabs and a raised centre button. */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';

  return (
    <View pointerEvents="box-none" style={styles.wrap}>
      <View
        style={[
          styles.bar,
          {
            paddingBottom: insets.bottom,
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderTopWidth: dark ? StyleSheet.hairlineWidth : 0,
            boxShadow: dark
              ? '0 -6px 20px rgba(0, 0, 0, 0.5)'
              : '0 -8px 24px rgba(94, 14, 38, 0.12)',
          },
        ]}
        accessibilityRole="tablist"
      >
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const label = descriptors[route.key]?.options.title ?? route.name;
          const icon = tabIcons[route.name] ?? 'home';

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };

          if (route.name === CENTER_ROUTE) {
            return (
              <View key={route.key} style={styles.centerSlot}>
                <PressableScale
                  ref={tourRef('home.kudos')}
                  onPress={onPress}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={label}
                  pressedScale={0.9}
                  style={[
                    styles.centerButton,
                    {
                      borderColor: colors.surface,
                      boxShadow: '0 8px 18px rgba(94, 14, 38, 0.35)',
                    },
                  ]}
                >
                  <Svg style={StyleSheet.absoluteFill} viewBox="0 0 62 62">
                    <Defs>
                      <LinearGradient id="centerTab" x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0" stopColor={palette.maroon400} />
                        <Stop offset="1" stopColor={palette.maroon700} />
                      </LinearGradient>
                    </Defs>
                    <Rect width="62" height="62" fill="url(#centerTab)" />
                  </Svg>
                  <Icon
                    name={icon}
                    color={focused ? palette.gold300 : palette.neutral0}
                    size={26}
                    strokeWidth={2.2}
                  />
                </PressableScale>
              </View>
            );
          }

          const tint = focused ? colors.primary : colors.textSecondary;
          return (
            <PressableScale
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              style={styles.item}
            >
              <Icon name={icon} color={tint} size={24} strokeWidth={focused ? 2.3 : 1.8} />
              {focused && (
                <Text style={[styles.label, { color: tint }]} numberOfLines={1}>
                  {label}
                </Text>
              )}
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  bar: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  item: {
    flex: 1,
    height: BAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: { fontSize: 11, fontWeight: typography.weight.bold },
  centerSlot: { width: CENTER_SIZE + spacing.md, alignItems: 'center' },
  centerButton: {
    width: CENTER_SIZE,
    height: CENTER_SIZE,
    borderRadius: radius.pill,
    borderWidth: 4,
    marginTop: -CENTER_SIZE / 2 - 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
