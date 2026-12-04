import { minTouchTarget, radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  I18nManager,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { useReduceMotion } from '../../../shared/useReduceMotion';

/** White rounded panel with a small uppercase heading and an optional end action. */
export function Section({
  title,
  aside,
  children,
  style,
}: {
  title?: string;
  aside?: ReactNode;
  children: ReactNode;
  style?: ViewStyle;
}) {
  const { colors, scheme } = useTheme();
  return (
    <View
      style={[
        styles.section,
        {
          backgroundColor: colors.surface,
          boxShadow: scheme === 'dark' ? undefined : '0 4px 14px rgba(94, 14, 38, 0.05)',
          borderWidth: scheme === 'dark' ? StyleSheet.hairlineWidth : 0,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {title ? (
        <View style={styles.sectionHead}>
          <Text
            style={[styles.sectionTitle, { color: colors.textSecondary }]}
            accessibilityRole="header"
          >
            {title}
          </Text>
          {aside}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** iOS-style switch with a springy knob. */
export function Toggle({
  value,
  onChange,
  label,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const [x] = useState(() => new Animated.Value(value ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) {
      x.setValue(value ? 1 : 0);
      return;
    }
    Animated.spring(x, {
      toValue: value ? 1 : 0,
      useNativeDriver: true,
      speed: 20,
      bounciness: 8,
    }).start();
  }, [value, x, reduceMotion]);

  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      hitSlop={8}
      style={[styles.track, { backgroundColor: value ? colors.primary : colors.surfaceMuted }]}
    >
      <Animated.View
        style={[
          styles.knob,
          {
            transform: [
              {
                translateX: x.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, I18nManager.isRTL ? -20 : 20],
                }),
              },
            ],
          },
        ]}
      />
    </Pressable>
  );
}

/** − value + control. */
export function Stepper({
  value,
  unit,
  onMinus,
  onPlus,
  minusLabel,
  plusLabel,
  canMinus = true,
  canPlus = true,
}: {
  value: string;
  unit?: string;
  onMinus: () => void;
  onPlus: () => void;
  minusLabel: string;
  plusLabel: string;
  canMinus?: boolean;
  canPlus?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.stepper}>
      <RoundButton icon="minus" label={minusLabel} onPress={onMinus} disabled={!canMinus} />
      <View style={styles.stepperValue} accessibilityLiveRegion="polite">
        <Text style={[styles.stepperNumber, { color: colors.textPrimary }]}>{value}</Text>
        {unit ? (
          <Text style={[styles.stepperUnit, { color: colors.textSecondary }]}>{unit}</Text>
        ) : null}
      </View>
      <RoundButton icon="plus" label={plusLabel} onPress={onPlus} disabled={!canPlus} filled />
    </View>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
  disabled,
  filled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  filled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[
        styles.round,
        filled
          ? { backgroundColor: colors.primary }
          : { borderWidth: 1.5, borderColor: colors.surfaceMuted, backgroundColor: colors.surface },
        disabled && { opacity: 0.35 },
      ]}
    >
      <Icon
        name={icon}
        color={filled ? colors.onPrimary : colors.textPrimary}
        size={20}
        strokeWidth={2.6}
      />
    </PressableScale>
  );
}

/** Two to four mutually exclusive options in a pill track. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (next: T) => void;
  label: string;
}) {
  const { colors, scheme } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.segmented, { backgroundColor: colors.background }]}
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <PressableScale
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[
              styles.segment,
              on && {
                backgroundColor: colors.surface,
                boxShadow: scheme === 'dark' ? undefined : '0 2px 8px rgba(24, 21, 20, 0.08)',
              },
            ]}
          >
            <Text
              style={[styles.segmentText, { color: on ? colors.primary : colors.textSecondary }]}
            >
              {option.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

/** Tappable row: icon tile, label and value, chevron or custom end. */
export function Row({
  icon,
  label,
  value,
  onPress,
  end,
  tone,
  locked,
}: {
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  end?: ReactNode;
  tone?: 'danger';
  locked?: boolean;
}) {
  const { colors } = useTheme();
  const ink = tone === 'danger' ? colors.danger : colors.primary;
  const content = (
    <>
      <View
        style={[
          styles.rowIcon,
          { backgroundColor: tone === 'danger' ? 'rgba(198,40,40,0.1)' : colors.primaryMuted },
        ]}
      >
        <Icon name={icon} color={ink} size={19} />
      </View>
      <View style={styles.rowText}>
        {value !== undefined ? (
          <>
            <Text style={[styles.rowLabelSmall, { color: colors.textSecondary }]}>{label}</Text>
            <Text style={[styles.rowValue, { color: colors.textPrimary }]} numberOfLines={1}>
              {value}
            </Text>
          </>
        ) : (
          <Text
            style={[
              styles.rowLabel,
              { color: tone === 'danger' ? colors.danger : colors.textPrimary },
            ]}
          >
            {label}
          </Text>
        )}
      </View>
      {end ??
        (locked ? (
          <Icon name="lock" color={colors.border} size={16} />
        ) : onPress ? (
          <Icon name="chevron" color={colors.textSecondary} size={18} />
        ) : null)}
    </>
  );
  if (!onPress) {
    return (
      <View style={styles.row} accessible accessibilityLabel={value ? `${label}: ${value}` : label}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { borderRadius: radius.lg + 2, padding: spacing.lg, gap: spacing.md },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 24,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  track: { width: 52, height: 32, borderRadius: 16, padding: 3, justifyContent: 'center' },
  knob: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  stepperValue: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 4,
  },
  stepperNumber: {
    fontSize: 26,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
  },
  stepperUnit: { fontSize: 13, fontWeight: typography.weight.bold },
  round: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmented: { flexDirection: 'row', gap: 6, padding: 4, borderRadius: radius.md + 4 },
  segment: {
    flex: 1,
    height: minTouchTarget,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 14, fontWeight: typography.weight.heavy },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 1 },
  rowLabel: { fontSize: 16, fontWeight: typography.weight.bold, textAlign: 'left' },
  rowLabelSmall: { fontSize: 12, fontWeight: typography.weight.bold, textAlign: 'left' },
  rowValue: { fontSize: 15, fontWeight: typography.weight.bold, textAlign: 'left' },
});
