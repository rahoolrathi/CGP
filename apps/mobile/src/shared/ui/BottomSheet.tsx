import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { useReduceMotion } from '../useReduceMotion';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Shown as the sheet heading and read out as the dialog name. */
  title?: string;
  /** Small text at the end of the title row, e.g. "90 total". */
  titleAside?: string;
  /** Extra content pinned under the title (tabs, a search box). */
  header?: ReactNode;
  children: ReactNode;
  /** Fixed height as a share of the screen. Without it the sheet fits its content. */
  heightRatio?: number;
}

/**
 * Sheet that slides up from the bottom over a dimmed backdrop. Tapping the backdrop,
 * or the system back button, closes it. Never taller than 88% of the screen.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  titleAside,
  header,
  children,
  heightRatio,
}: BottomSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const [rise] = useState(() => new Animated.Value(0));
  const keyboard = useKeyboardHeight(visible);

  useEffect(() => {
    if (!visible) return;
    rise.setValue(0);
    Animated.spring(rise, {
      toValue: 1,
      useNativeDriver: true,
      damping: 22,
      stiffness: 240,
      mass: 0.9,
    }).start();
  }, [visible, rise]);

  const translateY = reduceMotion
    ? 0
    : // Clamp so the spring's overshoot never lifts the sheet off the bottom edge.
      rise.interpolate({
        inputRange: [0, 1],
        outputRange: [height * 0.6, 0],
        extrapolate: 'clamp',
      });
  // On Android a translucent modal is not resized for the keyboard, so lift the sheet by hand.
  const lift = Platform.OS === 'android' ? keyboard : 0;
  const maxHeight = Math.max(height * 0.88 - lift, 200);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
        <Animated.View
          accessibilityViewIsModal
          accessibilityLabel={title}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              maxHeight,
              height: heightRatio ? Math.min(height * heightRatio, maxHeight) : undefined,
              marginBottom: lift,
              paddingBottom: (lift ? 0 : insets.bottom) + spacing.md,
              transform: [{ translateY }],
            },
          ]}
        >
          <View style={styles.top}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
            {title ? (
              <View style={styles.titleRow}>
                <Text
                  style={[styles.title, { color: colors.textPrimary }]}
                  accessibilityRole="header"
                  numberOfLines={1}
                >
                  {title}
                </Text>
                {titleAside ? (
                  <Text style={[styles.aside, { color: colors.coin }]}>{titleAside}</Text>
                ) : null}
              </View>
            ) : null}
            {header}
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Height of the on-screen keyboard while the sheet is open (0 when hidden). */
function useKeyboardHeight(active: boolean): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!active) return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
      setHeight(0);
    };
  }, [active]);
  return height;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20, 6, 11, 0.5)' },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    overflow: 'hidden',
  },
  top: { paddingHorizontal: spacing.xl, paddingTop: 10, paddingBottom: spacing.sm, gap: 12 },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: radius.pill },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flexShrink: 1, fontSize: 18, fontWeight: typography.weight.heavy, textAlign: 'left' },
  aside: { fontSize: 13, fontWeight: typography.weight.semibold },
});
