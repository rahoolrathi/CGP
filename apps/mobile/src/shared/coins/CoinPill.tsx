import { palette, typography } from '@cgb/ui-tokens';
import { forwardRef, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { CoinIcon } from '../ui/CoinIcon';
import { PressableScale } from '../ui/PressableScale';
import { Bone, Skeleton } from '../ui/Skeleton';

interface CoinPillProps {
  /** null while loading: a shimmer, never a dash. */
  coins: number | null;
  onPress?: () => void;
}

/** Coin balance in the header (Home, Streak). Same look everywhere; the ref is where coins fly to. */
export const CoinPill = forwardRef<ComponentRef<typeof View>, CoinPillProps>(function CoinPill(
  { coins, onPress },
  ref,
) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const ink = colors.coin === palette.gold500 ? palette.gold700 : colors.coin;
  const body = (
    <>
      <View ref={ref} collapsable={false}>
        <CoinIcon size={22} />
      </View>
      {coins === null ? (
        <Skeleton>
          <Bone w={28} h={12} r={6} />
        </Skeleton>
      ) : (
        <Text style={[styles.text, { color: ink }]}>{coins.toLocaleString(i18n.language)}</Text>
      )}
    </>
  );
  const label = coins === null ? t('drawer.coins') : t('home.a11y.coins', { count: coins });
  const style = [styles.pill, { backgroundColor: colors.coinMuted }];
  if (!onPress)
    return (
      <View style={style} accessible accessibilityLabel={label} accessibilityLiveRegion="polite">
        {body}
      </View>
    );
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={style}
    >
      {body}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  pill: {
    height: 36,
    borderRadius: 18,
    paddingStart: 6,
    paddingEnd: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  text: { fontSize: 14, fontWeight: typography.weight.bold, fontVariant: ['tabular-nums'] },
});
