import { radius, typography } from '@cgb/ui-tokens';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  ScrollView} from 'react-native';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent
} from 'react-native';
import { REMINDER_STEP_MINUTES, fromMinutes, toMinutes } from '../reminders/times';
import { useTheme } from '../theme/ThemeProvider';
import { useReduceMotion } from '../useReduceMotion';

const ITEM = 46;
const VISIBLE = 5;
const PAD = ITEM * Math.floor(VISIBLE / 2);

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from(
  { length: 60 / REMINDER_STEP_MINUTES },
  (_, i) => i * REMINDER_STEP_MINUTES,
);

interface TimeWheelProps {
  /** "HH:mm", 24-hour. */
  value: string;
  onChange: (time: string) => void;
  /** Soft colour of the band behind the picked row. */
  bandColor: string;
}

/** Hour, minute and AM/PM wheels that snap row by row, like the iOS time picker. */
export function TimeWheel({ value, onChange, bandColor }: TimeWheelProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const minutes = toMinutes(value);
  const h24 = Math.floor(minutes / 60);
  const hourIndex = (h24 % 12 || 12) - 1;
  const minuteIndex = Math.min(
    MINUTES.length - 1,
    Math.round((minutes % 60) / REMINDER_STEP_MINUTES),
  );
  const pm = h24 >= 12 ? 1 : 0;

  const number = useMemo(() => new Intl.NumberFormat(i18n.language), [i18n.language]);
  const twoDigits = useMemo(
    () => new Intl.NumberFormat(i18n.language, { minimumIntegerDigits: 2 }),
    [i18n.language],
  );

  const emit = (hour: number, minute: number, period: number) => {
    const h = (hour % 12) + (period ? 12 : 0);
    onChange(fromMinutes(h * 60 + minute));
  };

  return (
    <View style={styles.wrap}>
      <View pointerEvents="none" style={[styles.band, { top: PAD, backgroundColor: bandColor }]} />
      {/* Digits always read hour:minute left to right, also in Arabic. */}
      <View style={styles.digits}>
        <Wheel
          label={t('reminders.hour')}
          items={HOURS.map((h) => number.format(h))}
          index={hourIndex}
          onIndex={(i) => emit(HOURS[i] ?? 12, MINUTES[minuteIndex] ?? 0, pm)}
          color={colors.textPrimary}
        />
        <View style={styles.colon} pointerEvents="none">
          <Animated.Text style={[styles.colonText, { color: colors.textPrimary }]}>:</Animated.Text>
        </View>
        <Wheel
          label={t('reminders.minute')}
          items={MINUTES.map((m) => twoDigits.format(m))}
          index={minuteIndex}
          onIndex={(i) => emit(HOURS[hourIndex] ?? 12, MINUTES[i] ?? 0, pm)}
          color={colors.textPrimary}
        />
      </View>
      <Wheel
        label={t('reminders.period')}
        items={[t('reminders.am'), t('reminders.pm')]}
        index={pm}
        onIndex={(i) => emit(HOURS[hourIndex] ?? 12, MINUTES[minuteIndex] ?? 0, i)}
        color={colors.textPrimary}
      />
    </View>
  );
}

function Wheel({
  label,
  items,
  index,
  onIndex,
  color,
}: {
  label: string;
  items: string[];
  index: number;
  onIndex: (index: number) => void;
  color: string;
}) {
  const reduceMotion = useReduceMotion();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [y] = useState(() => new Animated.Value(index * ITEM));

  // Start on the current value; the wheel owns its position after that.
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      scroll.current?.scrollTo({ y: index * ITEM, animated: false }),
    );
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on mount
  }, []);

  const settle = (offset: number) => {
    const next = Math.max(0, Math.min(items.length - 1, Math.round(offset / ITEM)));
    if (next !== index) onIndex(next);
  };

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(items.length - 1, next));
    scroll.current?.scrollTo({ y: clamped * ITEM, animated: !reduceMotion });
    if (clamped !== index) onIndex(clamped);
  };

  const onEndDrag = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    // A slow release has no momentum phase, so settle here too.
    if (Math.abs(e.nativeEvent.velocity?.y ?? 0) < 0.05) settle(e.nativeEvent.contentOffset.y);
  };

  return (
    <View
      style={styles.wheel}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[index] ?? '' }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        goTo(index + (e.nativeEvent.actionName === 'increment' ? 1 : -1))
      }
    >
      <Animated.ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        nestedScrollEnabled
        contentContainerStyle={{ paddingVertical: PAD }}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], {
          useNativeDriver: true,
        })}
        onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.y)}
        onScrollEndDrag={onEndDrag}
      >
        {items.map((item, i) => {
          const range = [(i - 2) * ITEM, (i - 1) * ITEM, i * ITEM, (i + 1) * ITEM, (i + 2) * ITEM];
          return (
            <Pressable
              key={item}
              onPress={() => goTo(i)}
              importantForAccessibility="no"
              style={styles.item}
            >
              <Animated.Text
                style={[
                  styles.itemText,
                  {
                    color,
                    opacity: y.interpolate({
                      inputRange: range,
                      outputRange: [0.18, 0.45, 1, 0.45, 0.18],
                      extrapolate: 'clamp',
                    }),
                    transform: [
                      {
                        scale: y.interpolate({
                          inputRange: range,
                          outputRange: [0.78, 0.9, 1.08, 0.9, 0.78],
                          extrapolate: 'clamp',
                        }),
                      },
                    ],
                  },
                ]}
              >
                {item}
              </Animated.Text>
            </Pressable>
          );
        })}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: ITEM * VISIBLE,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'stretch',
    gap: 4,
  },
  band: { position: 'absolute', start: 0, end: 0, height: ITEM, borderRadius: radius.md },
  wheel: { width: 76, height: ITEM * VISIBLE },
  item: { height: ITEM, alignItems: 'center', justifyContent: 'center' },
  itemText: {
    fontSize: 24,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
  },
  digits: { flexDirection: 'row', direction: 'ltr', gap: 4 },
  colon: { justifyContent: 'center', height: ITEM * VISIBLE },
  colonText: { fontSize: 24, fontWeight: typography.weight.heavy, marginTop: -3 },
});
