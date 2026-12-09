import { radius, typography } from '@cgb/ui-tokens';
import { Fragment, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import { CODE_LENGTH } from '../data';

type CodeState = 'idle' | 'verifying' | 'error';

interface CodeInputProps {
  value: string;
  onChange: (code: string) => void;
  state: CodeState;
}

/**
 * Six boxes in two groups of three. One hidden field takes the typing, so the keyboard's
 * one-time-code suggestion and paste both work.
 */
export function CodeInput({ value, onChange, state }: CodeInputProps) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const input = useRef<TextInputInstance>(null);
  const [shake] = useState(() => new Animated.Value(0));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (state !== 'error' || reduceMotion) return;
    shake.setValue(0);
    Animated.sequence(
      [10, -8, 6, -4, 0].map((toValue) =>
        Animated.timing(shake, { toValue, duration: 60, useNativeDriver: true }),
      ),
    ).start();
  }, [state, shake, reduceMotion]);

  useEffect(() => {
    // Twice: right after the step changes, the keyboard may still be closing from the email field.
    const ids = [250, 650].map((ms) => setTimeout(() => input.current?.focus(), ms));
    return () => ids.forEach(clearTimeout);
  }, []);

  return (
    <Pressable onPress={() => input.current?.focus()} accessible={false} style={styles.wrap}>
      <Animated.View style={[styles.row, { transform: [{ translateX: shake }] }]}>
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <Fragment key={i}>
            {i === CODE_LENGTH / 2 ? <View style={styles.groupGap} /> : null}
            <Box
              char={value[i] ?? ''}
              active={focused && i === value.length && state === 'idle'}
              state={state}
            />
          </Fragment>
        ))}
      </Animated.View>
      <TextInput
        ref={input}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, CODE_LENGTH))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={state !== 'verifying'}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={CODE_LENGTH}
        caretHidden
        accessibilityLabel={t('auth.code.label')}
        style={styles.hidden}
      />
    </Pressable>
  );
}

function Box({ char, active, state }: { char: string; active: boolean; state: CodeState }) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(1));
  const [blink] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!char || reduceMotion) return;
    pop.setValue(0.7);
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 12 }).start();
  }, [char, pop, reduceMotion]);

  useEffect(() => {
    if (!active || reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(blink, { toValue: 0, duration: 450, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 450, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      blink.setValue(1);
    };
  }, [active, blink, reduceMotion]);

  const ok = state === 'verifying';
  const bad = state === 'error';
  const border = ok
    ? colors.success
    : bad
      ? colors.danger
      : active
        ? colors.primary
        : char
          ? colors.primaryMuted
          : colors.surfaceMuted;

  return (
    <View
      style={[
        styles.box,
        {
          borderColor: border,
          backgroundColor: char || active ? colors.surface : colors.background,
          boxShadow: active ? '0 0 0 5px rgba(138, 21, 56, 0.10)' : undefined,
        },
      ]}
    >
      {char ? (
        <Animated.Text
          style={[
            styles.char,
            { color: ok ? colors.success : colors.textPrimary, transform: [{ scale: pop }] },
          ]}
        >
          {char}
        </Animated.Text>
      ) : active ? (
        <Animated.View
          style={[styles.caret, { backgroundColor: colors.primary, opacity: blink }]}
        />
      ) : (
        <View style={[styles.dot, { backgroundColor: colors.border }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch' },
  // Centred on wide screens, where the boxes stop growing at their max width.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    direction: 'ltr',
  },
  // flex (not a fixed width) so 6 boxes plus the group gap always fit the screen, with a cap so
  // they don't balloon on a tablet; aspectRatio keeps each box's shape as it shrinks or grows.
  box: {
    flex: 1,
    minWidth: 0,
    maxWidth: 46,
    aspectRatio: 46 / 58,
    borderRadius: radius.md + 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupGap: { width: 10 },
  char: { fontSize: 26, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  caret: { width: 2, height: 26, borderRadius: 1 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
