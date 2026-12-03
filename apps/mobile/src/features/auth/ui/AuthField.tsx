import { minTouchTarget, radius, typography } from '@cgb/ui-tokens';
import { useEffect, useState, type ReactNode, type Ref } from 'react';
import {
  Animated,
  I18nManager,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { useReduceMotion } from '../../../shared/useReduceMotion';

interface AuthFieldProps extends Omit<TextInputProps, 'style' | 'placeholder'> {
  icon: IconName;
  label: string;
  invalid?: boolean;
  /** Shows a small green tick at the end. */
  valid?: boolean;
  /** Extra control at the end, e.g. show-password. */
  trailing?: ReactNode;
  ref?: Ref<TextInputInstance>;
}

/** Text field whose label floats up when it has focus or a value. */
export function AuthField({
  icon,
  label,
  invalid,
  valid,
  trailing,
  value,
  onFocus,
  onBlur,
  ref,
  ...rest
}: AuthFieldProps) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const [focused, setFocused] = useState(false);
  const raised = focused || !!value;
  const [lift] = useState(() => new Animated.Value(raised ? 1 : 0));

  useEffect(() => {
    Animated.timing(lift, {
      toValue: raised ? 1 : 0,
      duration: reduceMotion ? 0 : 160,
      useNativeDriver: true,
    }).start();
  }, [raised, lift, reduceMotion]);

  const border = invalid ? colors.danger : focused ? colors.primary : colors.surfaceMuted;
  const translateY = lift.interpolate({ inputRange: [0, 1], outputRange: [0, -11] });
  const scale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.78] });
  // Scale from the start edge so the label stays lined up with the text.
  const shift = lift.interpolate({
    inputRange: [0, 1],
    outputRange: [0, (I18nManager.isRTL ? 1 : -1) * 12],
  });

  return (
    <View
      style={[
        styles.box,
        {
          backgroundColor: colors.background,
          borderColor: border,
          boxShadow: focused && !invalid ? '0 0 0 4px rgba(138, 21, 56, 0.10)' : undefined,
        },
      ]}
    >
      <Icon name={icon} color={focused ? colors.primary : colors.textSecondary} size={20} />
      <View style={styles.middle}>
        <Animated.Text
          numberOfLines={1}
          style={[
            styles.label,
            {
              color: invalid ? colors.danger : focused ? colors.primary : colors.textSecondary,
              transform: [{ translateY }, { translateX: shift }, { scale }],
            },
          ]}
        >
          {label}
        </Animated.Text>
        <TextInput
          ref={ref}
          value={value}
          accessibilityLabel={label}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          placeholderTextColor={colors.textSecondary}
          selectionColor={colors.primary}
          style={[styles.input, { color: colors.textPrimary }]}
          {...rest}
        />
      </View>
      {valid ? (
        <View style={[styles.tick, { backgroundColor: colors.success }]}>
          <Icon name="tick" color="#FFFFFF" size={13} strokeWidth={3.2} />
        </View>
      ) : null}
      {trailing}
    </View>
  );
}

/** Eye button for password fields. */
export function RevealButton({
  shown,
  onToggle,
  label,
}: {
  shown: boolean;
  onToggle: () => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [styles.reveal, pressed && { opacity: 0.6 }]}
    >
      <Icon name={shown ? 'eyeOff' : 'eye'} color={colors.textSecondary} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    height: 60,
    borderRadius: radius.md + 4,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingStart: 16,
    paddingEnd: 8,
  },
  middle: { flex: 1, height: '100%', justifyContent: 'center' },
  label: {
    position: 'absolute',
    start: 0,
    top: 19,
    fontSize: 16,
    fontWeight: typography.weight.semibold,
    textAlign: 'left',
  },
  input: {
    paddingTop: 18,
    paddingBottom: 0,
    paddingHorizontal: 0,
    fontSize: 16,
    fontWeight: typography.weight.bold,
    textAlign: I18nManager.isRTL ? 'right' : 'left',
  },
  tick: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: 8,
  },
  reveal: {
    width: minTouchTarget - 4,
    height: minTouchTarget - 4,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
