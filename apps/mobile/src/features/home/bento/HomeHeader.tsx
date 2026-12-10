import { palette, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDrawer } from '../../../shared/navigation/DrawerContext';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { CoinIcon } from '../../../shared/ui/CoinIcon';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { notificationsActions, useUnreadCount } from '../../notifications/data/notificationsStore';
import { tourRef } from '../../tour/tourStore';

interface HomeHeaderProps {
  greeting: string;
  name: string;
  coins: number | null;
  offline: boolean;
  onCoins: () => void;
}

/** Menu · greeting and first name · coin balance · bell. Mirrors in Arabic. */
export function HomeHeader({ greeting, name, coins, offline, onCoins }: HomeHeaderProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { open } = useDrawer();
  const unread = useUnreadCount();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    void notificationsActions.load();
  }, []);

  return (
    <View style={[styles.row, { paddingTop: insets.top + spacing.sm }]}>
      <PressableScale
        ref={tourRef('home.menu')}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={t('drawer.open')}
        style={[styles.round, { backgroundColor: colors.surface }]}
      >
        <MenuGlyph color={colors.textPrimary} />
      </PressableScale>

      <View style={styles.greeting}>
        <View style={styles.greetingLine}>
          <Text style={[styles.hello, { color: colors.textMuted }]} numberOfLines={1}>
            {greeting}
          </Text>
          {offline && (
            <View
              style={[styles.offline, { backgroundColor: colors.track }]}
              accessible
              accessibilityLabel={t('network.savedData')}
            >
              <Icon name="cloudOff" size={12} color={colors.textMuted} />
            </View>
          )}
        </View>
        <Text
          style={[styles.name, { color: colors.textPrimary }]}
          numberOfLines={1}
          accessibilityRole="header"
        >
          {name}
        </Text>
      </View>

      <PressableScale
        onPress={onCoins}
        accessibilityRole="button"
        accessibilityLabel={t('home.a11y.coins', { count: coins ?? 0 })}
        style={[styles.coins, { backgroundColor: colors.coinMuted }]}
      >
        <CoinIcon size={22} />
        <Text
          style={[
            styles.coinText,
            { color: colors.coin === palette.gold500 ? palette.gold700 : colors.coin },
          ]}
        >
          {coins === null ? '–' : coins.toLocaleString(i18n.language)}
        </Text>
      </PressableScale>

      <PressableScale
        onPress={() => router.push('/notifications')}
        accessibilityRole="button"
        accessibilityLabel={
          unread
            ? `${t('features.notifications')}, ${t('notifications.unreadCount', { count: unread })}`
            : t('features.notifications')
        }
        style={[styles.round, { backgroundColor: colors.surface }]}
      >
        <Icon name="bell" color={colors.textPrimary} size={20} />
        {unread > 0 && (
          <View
            style={[styles.dot, { backgroundColor: palette.ember400, borderColor: colors.surface }]}
          />
        )}
      </PressableScale>
    </View>
  );
}

/** Two lines, the shorter one on the start side; mirrored in Arabic. */
function MenuGlyph({ color }: { color: string }) {
  const short = I18nManager.isRTL ? 'M11 15h9' : 'M4 15h9';
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d={`M4 9h16 ${short}`} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greeting: { flex: 1, minWidth: 0, marginStart: 12, marginEnd: 8 },
  greetingLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hello: { fontSize: 13, lineHeight: 16, fontWeight: typography.weight.medium, flexShrink: 1 },
  offline: {
    height: 18,
    paddingHorizontal: 6,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 20, lineHeight: 26, fontWeight: typography.weight.bold, letterSpacing: -0.3 },
  coins: {
    height: 36,
    borderRadius: 18,
    paddingStart: 6,
    paddingEnd: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginEnd: 8,
  },
  coinText: { fontSize: 14, fontWeight: typography.weight.bold, fontVariant: ['tabular-nums'] },
  dot: {
    position: 'absolute',
    top: 10,
    end: 11,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
});
