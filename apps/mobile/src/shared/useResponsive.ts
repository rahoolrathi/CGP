import { useWindowDimensions } from 'react-native';

/** Width the layouts were designed at (a typical 6.1" phone, in dp). */
const BASE_WIDTH = 390;

/**
 * Scales layout sizes to the screen so the same design fits a small 320dp phone
 * and a large 430dp phone without overflowing or looking empty.
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const factor = Math.min(Math.max(width / BASE_WIDTH, 0.82), 1.12);

  return {
    width,
    height,
    compact: width < 360,
    /** Scale a size designed at 390dp to this screen. */
    s: (size: number) => Math.round(size * factor),
  };
}

/** Large display text may grow with the user's font setting, but not enough to break layout. */
export const DISPLAY_FONT_MULTIPLIER = 1.3;
