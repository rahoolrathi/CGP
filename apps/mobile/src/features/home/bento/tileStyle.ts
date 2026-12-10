import type { ColorScheme, ThemeColors } from '@cgb/ui-tokens';
import type { ViewStyle } from 'react-native';

/** Cards: a soft maroon-tinted shadow in light mode, a hairline border in dark mode. */
export function cardSurface(colors: ThemeColors, scheme: ColorScheme): ViewStyle {
  return scheme === 'dark'
    ? { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.track }
    : { backgroundColor: colors.surface, boxShadow: '0 6px 24px rgba(94, 14, 38, 0.08)' };
}

/** Same depth for a tile with its own colour (streak, rank). */
export function tintedSurface(
  background: string,
  colors: ThemeColors,
  scheme: ColorScheme,
): ViewStyle {
  return scheme === 'dark'
    ? { backgroundColor: background, borderWidth: 1, borderColor: colors.track }
    : { backgroundColor: background, boxShadow: '0 6px 24px rgba(94, 14, 38, 0.08)' };
}

export const TILE_RADIUS = 26;
export const CARD_RADIUS = 22;
export const METRIC_RADIUS = 20;
export const ROW_GAP = 10;
