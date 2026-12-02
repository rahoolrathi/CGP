import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import type { Colleague } from '../data';
import { Avatar, firstName } from './parts';

const AMOUNTS = [5, 10, 20, 50] as const;

interface GiftSheetProps {
  recipient: Colleague | null;
  /** Coins the user can still give today. */
  left: number;
  sending: boolean;
  onClose: () => void;
  onSend: (amount: number) => void;
}

/** Bottom sheet for gifting extra coins on someone's kudos. */
export function GiftSheet({ recipient, left, sending, onClose, onSend }: GiftSheetProps) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [amount, setAmount] = useState<number>(10);
  const [rise] = useState(() => new Animated.Value(0));
  const visible = recipient !== null;
  const dark = scheme === 'dark';

  useEffect(() => {
    if (!visible) return;
    rise.setValue(0);
    Animated.spring(rise, {
      toValue: 1,
      useNativeDriver: true,
      damping: 20,
      stiffness: 220,
      mass: 0.9,
    }).start();
  }, [visible, rise]);

  const translateY = reduceMotion
    ? 0
    : rise.interpolate({ inputRange: [0, 1], outputRange: [360, 0] });
  const chosen = Math.min(amount, left);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('kudos.gift.close')}
        />
        {recipient && (
          <Animated.View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surface,
                paddingBottom: insets.bottom + spacing.xl,
                transform: [{ translateY }],
              },
            ]}
          >
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
            <View style={styles.header}>
              <Avatar person={recipient} size={64} />
              <Text
                style={[styles.title, { color: colors.textPrimary }]}
                accessibilityRole="header"
              >
                {t('kudos.gift.title', { name: firstName(recipient.fullName) })}
              </Text>
              <Text style={[styles.note, { color: colors.textSecondary }]}>
                {t('kudos.gift.note', { left })}
              </Text>
            </View>
            <View style={styles.amounts}>
              {AMOUNTS.map((value) => {
                const ok = value <= left;
                const selected = ok && chosen === value;
                return (
                  <PressableScale
                    key={value}
                    disabled={!ok}
                    onPress={() => setAmount(value)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected, disabled: !ok }}
                    accessibilityLabel={`${value} ${t('kudos.gift.unit')}`}
                    style={[
                      styles.amount,
                      {
                        borderColor: selected ? palette.gold500 : dark ? colors.border : '#F1E3B4',
                        backgroundColor: !ok
                          ? colors.surfaceMuted
                          : selected
                            ? colors.coinMuted
                            : colors.surface,
                        opacity: ok ? 1 : 0.5,
                      },
                    ]}
                  >
                    <Text style={[styles.amountValue, { color: dark ? colors.coin : '#5E4A0C' }]}>
                      {value}
                    </Text>
                    <Text style={[styles.amountUnit, { color: colors.textSecondary }]}>
                      {t('kudos.gift.unit')}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
            <PressableScale
              disabled={sending || chosen <= 0}
              onPress={() => onSend(chosen)}
              accessibilityRole="button"
              style={[
                styles.send,
                { backgroundColor: colors.primary, opacity: sending || chosen <= 0 ? 0.5 : 1 },
              ]}
            >
              <Text style={[styles.sendText, { color: colors.onPrimary }]}>
                {t('kudos.gift.send', { count: chosen })}
              </Text>
            </PressableScale>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20, 6, 11, 0.5)' },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: 10,
    gap: 18,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: radius.pill },
  header: { alignItems: 'center', gap: 10 },
  title: { fontSize: 20, fontWeight: typography.weight.heavy, textAlign: 'center' },
  note: { fontSize: 13, textAlign: 'center' },
  amounts: { flexDirection: 'row', gap: 10 },
  amount: {
    flex: 1,
    height: 64,
    borderRadius: 18,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountValue: { fontSize: 20, fontWeight: typography.weight.heavy },
  amountUnit: { fontSize: 11, fontWeight: typography.weight.semibold },
  send: { height: 54, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  sendText: { fontSize: 16, fontWeight: typography.weight.bold },
});
