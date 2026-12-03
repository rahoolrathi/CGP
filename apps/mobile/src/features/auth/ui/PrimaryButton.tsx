import { palette, radius, typography } from '@cgb/ui-tokens';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { Spinner } from '../../../shared/ui/Spinner';

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  icon?: IconName;
  /** `light` is a white button for maroon backgrounds. */
  tone?: 'brand' | 'light';
}

/** Full-width call to action with a maroon gradient. */
export function PrimaryButton({
  label,
  onPress,
  disabled,
  busy,
  icon,
  tone = 'brand',
}: PrimaryButtonProps) {
  const inactive = disabled || busy;
  const light = tone === 'light';
  const ink = light ? palette.maroon500 : palette.neutral0;

  return (
    <PressableScale
      onPress={inactive ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!inactive, busy: !!busy }}
      style={[
        styles.button,
        {
          opacity: disabled && !busy ? 0.45 : 1,
          boxShadow: inactive || light ? undefined : '0 10px 22px rgba(138, 21, 56, 0.28)',
          backgroundColor: light ? palette.neutral0 : palette.maroon500,
        },
      ]}
    >
      {!light && (
        <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="cta" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#A3194A" />
              <Stop offset="0.55" stopColor={palette.maroon500} />
              <Stop offset="1" stopColor="#6B1030" />
            </LinearGradient>
          </Defs>
          <Rect width="100" height="100" fill="url(#cta)" />
        </Svg>
      )}
      {busy ? (
        <Spinner color={ink} />
      ) : (
        <View style={styles.row}>
          <Text style={[styles.label, { color: ink }]}>{label}</Text>
          {icon ? <Icon name={icon} color={ink} size={18} strokeWidth={2.4} /> : null}
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 56,
    borderRadius: radius.lg - 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 16, fontWeight: typography.weight.heavy },
});
