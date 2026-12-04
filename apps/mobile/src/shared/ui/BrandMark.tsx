import { palette, typography } from '@cgb/ui-tokens';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { STEP_LEFT, STEP_RIGHT } from './BrandLoader';

/** CGB Steps logo: maroon tile with two gold steps, plus the wordmark. */
export function BrandMark({
  tone = 'onLight',
  size = 40,
}: {
  tone?: 'onLight' | 'onDark';
  size?: number;
}) {
  const wordColor = tone === 'onLight' ? palette.maroon500 : palette.neutral0;

  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel="CGB Steps">
      <Svg width={size} height={size} viewBox="0 0 40 40">
        <Defs>
          <LinearGradient id="mark" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={palette.maroon400} />
            <Stop offset="1" stopColor={palette.maroon700} />
          </LinearGradient>
        </Defs>
        <Rect width="40" height="40" rx="12" fill="url(#mark)" />
        <Path d={STEP_LEFT} fill={palette.gold300} />
        <Path d={STEP_RIGHT} fill={palette.gold500} />
      </Svg>
      <View>
        <Text style={[styles.word, { color: wordColor }]}>CGB</Text>
        <Text style={[styles.sub, { color: palette.gold500 }]}>STEPS</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  word: { fontSize: 18, lineHeight: 20, fontWeight: typography.weight.heavy, letterSpacing: 1 },
  sub: { fontSize: 10, lineHeight: 12, fontWeight: typography.weight.bold, letterSpacing: 3 },
});
