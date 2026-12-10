export const palette = {
  maroon50: '#FBEFF3',
  maroon100: '#F3D3DE',
  maroon300: '#C9617F',
  maroon400: '#A8264D',
  maroon500: '#8A1538',
  maroon700: '#5E0E26',
  maroon900: '#3A0818',
  gold100: '#FBF1D6',
  gold300: '#F1D58A',
  gold500: '#C9A227',
  gold700: '#8C6F12',
  neutral0: '#FFFFFF',
  neutral50: '#F7F6F5',
  neutral100: '#EDEBEA',
  neutral300: '#C7C3C1',
  neutral500: '#8A8482',
  neutral700: '#45403E',
  neutral800: '#2A2625',
  neutral900: '#181514',
  water100: '#EEF5FB',
  water300: '#9CCBF2',
  water400: '#6FB6F0',
  water500: '#2A74C0',
  water700: '#1F4E79',
  ember100: '#FDEBD8',
  ember200: '#F8D3B4',
  ember300: '#F6B37A',
  ember400: '#F08A3C',
  ember500: '#D9621A',
  ember600: '#B4500A',
  ember700: '#8A3D08',
  success: '#2E7D4F',
  danger: '#C62828',
} as const;

export type ColorScheme = 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  primary: string;
  onPrimary: string;
  primaryMuted: string;
  /** Lightest brand tint: goal bar tracks, missed calendar days, soft buttons. */
  primarySoft: string;
  coin: string;
  coinMuted: string;
  /** Top and bottom of the branded header gradient. */
  heroStart: string;
  heroEnd: string;
  onHero: string;
  success: string;
  danger: string;
  /** Captions and units: lighter than textSecondary. */
  textMuted: string;
  /** Hairlines, empty progress tracks. */
  track: string;
}

export const colors: Record<ColorScheme, ThemeColors> = {
  light: {
    background: palette.neutral50,
    surface: palette.neutral0,
    surfaceMuted: palette.neutral100,
    border: palette.neutral300,
    textPrimary: palette.neutral900,
    textSecondary: palette.neutral700,
    primary: palette.maroon500,
    onPrimary: palette.neutral0,
    primaryMuted: palette.maroon100,
    primarySoft: palette.maroon50,
    coin: palette.gold500,
    coinMuted: palette.gold100,
    heroStart: palette.maroon700,
    heroEnd: palette.maroon400,
    onHero: palette.neutral0,
    success: palette.success,
    danger: palette.danger,
    textMuted: '#6B6563',
    track: '#EDEBEA',
  },
  dark: {
    background: palette.neutral900,
    surface: palette.neutral800,
    surfaceMuted: palette.neutral700,
    border: palette.neutral700,
    textPrimary: palette.neutral50,
    textSecondary: palette.neutral300,
    primary: palette.maroon300,
    onPrimary: palette.neutral900,
    primaryMuted: palette.maroon700,
    primarySoft: palette.maroon900,
    coin: palette.gold300,
    coinMuted: '#3B3220',
    heroStart: palette.maroon900,
    heroEnd: palette.maroon700,
    onHero: palette.neutral0,
    success: '#5FB383',
    danger: '#EF6B6B',
    textMuted: '#C7C3C1',
    track: '#3A3533',
  },
};
