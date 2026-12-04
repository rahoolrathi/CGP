import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { AppHeader } from '../../shared/navigation/AppHeader';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { DISPLAY_FONT_MULTIPLIER, useResponsive } from '../../shared/useResponsive';

interface HomeHeroProps {
  hi: string;
  greeting: string;
  department: string;
  dateTime: string;
  highlight: string;
  highlightCaption: string;
  mood: string;
  /** Drawn at the bottom edge of the hero, half over the page below (the stats pill). */
  children: ReactNode;
}

/** Top of Home: warm "morning sun" backdrop, header, greeting and today's highlight. */
export function HomeHero({
  hi,
  greeting,
  department,
  dateTime,
  highlight,
  highlightCaption,
  mood,
  children,
}: HomeHeroProps) {
  const { colors, scheme } = useTheme();
  const { s } = useResponsive();
  const bubble = s(100);
  const dark = scheme === 'dark';
  const strong = dark ? colors.onHero : colors.textPrimary;
  const soft = dark ? 'rgba(255,255,255,0.75)' : colors.textSecondary;

  return (
    <View>
      <Svg style={styles.backdrop} viewBox="0 0 400 520" preserveAspectRatio="xMidYMin slice">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={dark ? palette.maroon900 : '#FCE9D2'} />
            <Stop offset="0.55" stopColor={dark ? palette.maroon700 : palette.maroon50} />
            <Stop offset="1" stopColor={colors.background} />
          </LinearGradient>
          <RadialGradient id="sun" cx="340" cy="40" r="210" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={palette.gold300} stopOpacity={dark ? 0.35 : 0.95} />
            <Stop offset="0.35" stopColor={palette.gold300} stopOpacity={dark ? 0.12 : 0.35} />
            <Stop offset="1" stopColor={palette.gold300} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="400" height="520" fill="url(#sky)" />
        <Rect width="400" height="520" fill="url(#sun)" />
        <Circle cx="120" cy="300" r="150" fill={palette.neutral0} opacity={dark ? 0.03 : 0.25} />
        <Circle cx="260" cy="250" r="60" fill={palette.neutral0} opacity={dark ? 0.03 : 0.2} />
      </Svg>

      <AppHeader overlay tourTarget />

      <View style={styles.content}>
        <Text style={[styles.hi, { color: strong, fontSize: s(18) }]} numberOfLines={1}>
          {hi}
        </Text>
        <Text
          style={[styles.greeting, { color: strong, fontSize: s(36), lineHeight: s(44) }]}
          accessibilityRole="header"
          numberOfLines={2}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={DISPLAY_FONT_MULTIPLIER}
        >
          {greeting}
        </Text>

        <View style={styles.row}>
          <View style={styles.left}>
            <Text
              style={[styles.department, { color: colors.primary, fontSize: s(26) }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={DISPLAY_FONT_MULTIPLIER}
            >
              {department}
            </Text>
            <Text style={[styles.date, { color: soft }]} numberOfLines={1}>
              {dateTime}
            </Text>
            <Text
              style={[
                styles.highlight,
                { color: colors.primary, fontSize: s(34), lineHeight: s(40) },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={DISPLAY_FONT_MULTIPLIER}
            >
              {highlight}
            </Text>
            <Text style={[styles.caption, { color: strong }]} numberOfLines={1}>
              {highlightCaption}
            </Text>
          </View>

          <View style={[styles.right, { width: bubble + 24 }]} accessible accessibilityLabel={mood}>
            <View
              style={[
                styles.moodBubble,
                { width: bubble, height: bubble },
                { backgroundColor: dark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.7)' },
              ]}
            >
              <Icon name="footprints" color={palette.gold500} size={s(52)} strokeWidth={1.6} />
            </View>
            <Text
              style={[styles.mood, { color: colors.primary }]}
              numberOfLines={2}
              maxFontSizeMultiplier={DISPLAY_FONT_MULTIPLIER}
            >
              {mood}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.bottom}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, height: 560 },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg },
  hi: { fontSize: 18, fontWeight: typography.weight.medium, textAlign: 'left' },
  greeting: {
    fontSize: 38,
    lineHeight: 46,
    fontWeight: '300',
    letterSpacing: -0.5,
    textAlign: 'left',
  },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.lg, gap: spacing.md },
  left: { flex: 1, gap: 2 },
  department: { fontSize: 28, fontWeight: typography.weight.bold, textAlign: 'left' },
  date: { fontSize: 14, marginBottom: spacing.sm, textAlign: 'left' },
  highlight: {
    fontSize: 36,
    lineHeight: 42,
    fontWeight: typography.weight.bold,
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  caption: { fontSize: 15, textAlign: 'left' },
  right: { alignItems: 'center', gap: spacing.sm },
  moodBubble: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mood: { fontSize: 15, fontWeight: typography.weight.semibold, textAlign: 'center' },
  bottom: { marginTop: spacing.xl },
});
