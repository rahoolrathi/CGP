import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../../shared/ui/BottomSheet';
import { PrimaryButton } from '../../auth/ui/PrimaryButton';

const ITEM = 44;
const VISIBLE = 5;

interface DateWheelSheetProps {
  visible: boolean;
  /** `yyyy-MM-dd` */
  value: string;
  minYear: number;
  maxYear: number;
  onClose: () => void;
  onSave: (value: string) => void;
}

const pad = (n: number) => String(n).padStart(2, '0');
const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Day, month and year wheels: no native date-picker dependency, and it follows the theme. */
export function DateWheelSheet({
  visible,
  value,
  minYear,
  maxYear,
  onClose,
  onSave,
}: DateWheelSheetProps) {
  const { t } = useTranslation();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('profile.fields.dateOfBirth')}>
      {/* Mounted only while open, so it starts from the saved value every time. */}
      <DateWheels value={value} minYear={minYear} maxYear={maxYear} onSave={onSave} />
    </BottomSheet>
  );
}

function DateWheels({
  value,
  minYear,
  maxYear,
  onSave,
}: Pick<DateWheelSheetProps, 'value' | 'minYear' | 'maxYear' | 'onSave'>) {
  const { t, i18n } = useTranslation();
  const [y0 = 1995, m0 = 1, d0 = 1] = value.split('-').map(Number);
  const [year, setYear] = useState(y0);
  const [month, setMonth] = useState(m0);
  const [day, setDay] = useState(d0);

  const months = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) =>
        new Date(Date.UTC(2000, i, 1)).toLocaleDateString(i18n.language, {
          month: 'short',
          timeZone: 'UTC',
        }),
      ),
    [i18n.language],
  );
  const years = useMemo(
    () => Array.from({ length: maxYear - minYear + 1 }, (_, i) => maxYear - i),
    [minYear, maxYear],
  );
  const maxDay = daysIn(year, month);
  const shownDay = Math.min(day, maxDay);
  const days = Array.from({ length: maxDay }, (_, i) => i + 1);

  return (
    <View style={styles.body}>
      <View style={styles.wheels}>
        <Wheel
          label={t('profile.date.day')}
          items={days.map(String)}
          index={shownDay - 1}
          onChange={(i) => setDay(i + 1)}
          flex={1}
        />
        <Wheel
          label={t('profile.date.month')}
          items={months}
          index={month - 1}
          onChange={(i) => setMonth(i + 1)}
          flex={1.4}
        />
        <Wheel
          label={t('profile.date.year')}
          items={years.map(String)}
          index={Math.max(0, years.indexOf(year))}
          onChange={(i) => setYear(years[i] ?? year)}
          flex={1.3}
        />
      </View>
      <PrimaryButton
        label={t('common.done')}
        onPress={() => onSave(`${year}-${pad(month)}-${pad(shownDay)}`)}
      />
    </View>
  );
}

function Wheel({
  label,
  items,
  index,
  onChange,
  flex,
}: {
  label: string;
  items: string[];
  index: number;
  onChange: (index: number) => void;
  flex: number;
}) {
  const { colors } = useTheme();
  const ref = useRef<ScrollViewInstance>(null);
  const [live, setLive] = useState(index);
  const [synced, setSynced] = useState(index);
  // Follow the selected index when it changes from outside (e.g. day 31 clamped to 30).
  if (synced !== index) {
    setSynced(index);
    setLive(index);
  }

  useEffect(() => {
    const id = setTimeout(() => ref.current?.scrollTo({ y: index * ITEM, animated: false }), 0);
    return () => clearTimeout(id);
  }, [index, items.length]);

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.min(
      Math.max(Math.round(e.nativeEvent.contentOffset.y / ITEM), 0),
      items.length - 1,
    );
    setLive(i);
    if (i !== index) onChange(i);
  };

  return (
    <View
      style={{ flex, height: ITEM * VISIBLE }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[live] ?? '' }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const next = e.nativeEvent.actionName === 'increment' ? live + 1 : live - 1;
        if (next >= 0 && next < items.length) onChange(next);
      }}
    >
      <View pointerEvents="none" style={[styles.band, { backgroundColor: colors.primaryMuted }]} />
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        onScroll={(e) => setLive(Math.round(e.nativeEvent.contentOffset.y / ITEM))}
        scrollEventThrottle={32}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={(e) => {
          if (!e.nativeEvent.velocity || Math.abs(e.nativeEvent.velocity.y) < 0.05) settle(e);
        }}
        contentContainerStyle={{ paddingVertical: ITEM * 2 }}
        nestedScrollEnabled
      >
        {items.map((item, i) => {
          const distance = Math.abs(i - live);
          return (
            <View key={`${item}-${i}`} style={styles.item}>
              <Text
                style={[
                  styles.itemText,
                  {
                    color: distance === 0 ? colors.primary : colors.textSecondary,
                    opacity: distance === 0 ? 1 : distance === 1 ? 0.6 : 0.3,
                    fontSize: distance === 0 ? 20 : 17,
                  },
                ]}
              >
                {item}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.xl, gap: spacing.lg, paddingTop: spacing.sm },
  wheels: { flexDirection: 'row', gap: spacing.sm },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: ITEM * 2,
    height: ITEM,
    borderRadius: radius.md,
  },
  item: { height: ITEM, alignItems: 'center', justifyContent: 'center' },
  itemText: { fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
});
