import type { ColorScheme, ThemeColors } from '@cgb/ui-tokens';
import { useTranslation } from 'react-i18next';
import { I18nManager, StyleSheet, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { tourRef } from '../../features/tour/tourStore';
import { useTheme } from '../theme/ThemeProvider';
import { PressableScale } from '../ui/PressableScale';
import { useDrawer } from './DrawerContext';

/** The round header button look shared by the menu and the bell. */
export function headerButtonStyle(
  colors: ThemeColors,
  scheme: ColorScheme,
  overlay = false,
): ViewStyle {
  if (overlay)
    return {
      backgroundColor: scheme === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.75)',
    };
  return scheme === 'dark'
    ? { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.track }
    : { backgroundColor: colors.surface, boxShadow: '0 2px 10px rgba(94, 14, 38, 0.06)' };
}

/**
 * Opens the side drawer. The same button sits first in every tab's header, on the edge the
 * drawer slides in from. Two lines, the shorter one on the start side; mirrored in Arabic.
 */
export function MenuButton({
  overlay = false,
  tourTarget = false,
}: {
  overlay?: boolean;
  /** The menu button is a stop on the first-launch tour (Home only). */
  tourTarget?: boolean;
}) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const { open } = useDrawer();
  const ink = overlay && scheme === 'dark' ? colors.onHero : colors.textPrimary;
  return (
    <PressableScale
      ref={tourTarget ? tourRef('home.menu') : undefined}
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={t('drawer.open')}
      style={[styles.button, headerButtonStyle(colors, scheme, overlay)]}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d={I18nManager.isRTL ? 'M4 9h16 M11 15h9' : 'M4 9h16 M4 15h9'}
          stroke={ink}
          strokeWidth={2.2}
          strokeLinecap="round"
        />
      </Svg>
    </PressableScale>
  );
}

export const HEADER_BUTTON = 44;

const styles = StyleSheet.create({
  button: {
    width: HEADER_BUTTON,
    height: HEADER_BUTTON,
    borderRadius: HEADER_BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
