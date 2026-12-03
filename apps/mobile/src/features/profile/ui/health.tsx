import { radius, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import type { IconName } from '../../../shared/ui/Icon';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import { bmiBand, type ActivityLevel, type BmiBand, type Interest } from '../data';

export const interestIcons: Record<Interest, IconName> = {
  walk: 'footprints',
  run: 'run',
  cycle: 'bike',
  football: 'ball',
  padel: 'racket',
  swim: 'swim',
  yoga: 'yoga',
  gym: 'dumbbell',
  hike: 'mountain',
};

export const activityBars: Record<ActivityLevel, number> = { low: 1, light: 2, active: 3, very: 4 };

const BAND_COLORS: Record<BmiBand, { fg: string; bg: string; darkFg: string }> = {
  under: { fg: '#1F4E79', bg: '#E4F0FA', darkFg: '#9CC3E6' },
  healthy: { fg: '#1E7A46', bg: '#E3F1E8', darkFg: '#6FBF8E' },
  over: { fg: '#8A5200', bg: '#FBF1D6', darkFg: '#F0C060' },
  high: { fg: '#B3261E', bg: '#FBEAE9', darkFg: '#E58A7E' },
};

/** BMI value, its band and a four-colour scale with a sliding marker. */
export function BmiGauge({ bmi }: { bmi: number | null }) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  const [width, setWidth] = useState(0);
  const share = bmi === null ? 0 : (Math.min(Math.max(bmi, 10), 40) - 10) / 30;
  const [x] = useState(() => new Animated.Value(share));
  const band = bmi === null ? null : bmiBand(bmi);
  const tone = band ? BAND_COLORS[band] : null;

  useEffect(() => {
    Animated.timing(x, {
      toValue: share,
      duration: reduceMotion ? 0 : 400,
      useNativeDriver: true,
    }).start();
  }, [share, x, reduceMotion]);

  return (
    <View
      style={[styles.bmi, { backgroundColor: colors.background }]}
      accessible
      accessibilityLabel={
        bmi === null
          ? t('profile.bmi.empty')
          : `${t('profile.bmi.label')} ${bmi}, ${t(`profile.bmi.bands.${band}`)}`
      }
    >
      <View style={styles.bmiHead}>
        <Text style={[styles.bmiLabel, { color: colors.textSecondary }]}>
          {t('profile.bmi.label')}
        </Text>
        <Text style={[styles.bmiValue, { color: colors.textPrimary }]}>{bmi ?? '—'}</Text>
        {tone && band ? (
          <View
            style={[
              styles.bandChip,
              { backgroundColor: scheme === 'dark' ? colors.surfaceMuted : tone.bg },
            ]}
          >
            <Text style={[styles.bandText, { color: scheme === 'dark' ? tone.darkFg : tone.fg }]}>
              {t(`profile.bmi.bands.${band}`)}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.scale} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View
          style={[
            styles.part,
            {
              flex: 8.5,
              backgroundColor: '#9CC3E6',
              borderTopStartRadius: 4,
              borderBottomStartRadius: 4,
            },
          ]}
        />
        <View style={[styles.part, { flex: 6.5, backgroundColor: '#6FBF8E' }]} />
        <View style={[styles.part, { flex: 5, backgroundColor: '#F0C060' }]} />
        <View
          style={[
            styles.part,
            {
              flex: 10,
              backgroundColor: '#E58A7E',
              borderTopEndRadius: 4,
              borderBottomEndRadius: 4,
            },
          ]}
        />
        {bmi !== null && width > 0 ? (
          <Animated.View
            style={[
              styles.marker,
              {
                borderColor: colors.textPrimary,
                transform: [
                  {
                    translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-9, width - 9] }),
                  },
                ],
              },
            ]}
          />
        ) : null}
      </View>
    </View>
  );
}

/** Four little bars, filled up to the activity level. */
export function LevelBars({
  level,
  color,
  muted,
}: {
  level: number;
  color: string;
  muted: string;
}) {
  return (
    <View style={styles.levelBars}>
      {[1, 2, 3, 4].map((n) => (
        <View
          key={n}
          style={[
            styles.levelBar,
            { height: 6 + n * 3, backgroundColor: n <= level ? color : muted },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bmi: { borderRadius: radius.md + 4, paddingVertical: 12, paddingHorizontal: 14, gap: 12 },
  bmiHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bmiLabel: { flex: 1, fontSize: 13, fontWeight: typography.weight.bold, textAlign: 'left' },
  bmiValue: { fontSize: 20, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  bandChip: {
    height: 26,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  bandText: { fontSize: 12, fontWeight: typography.weight.heavy },
  scale: { height: 8, flexDirection: 'row', gap: 3, direction: 'ltr' },
  part: { height: 8 },
  marker: {
    position: 'absolute',
    top: -5,
    start: 0,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
  },
  levelBars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 18 },
  levelBar: { width: 5, borderRadius: 2 },
});
