import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../../shared/ui/BottomSheet';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import { AuthField, RevealButton } from './AuthField';
import { PrimaryButton } from './PrimaryButton';

/** Fingerprint in a soft circle that breathes while the sheet is open. */
function FingerprintBadge({ active }: { active: boolean }) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const [breathe] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!active || reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(breathe, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, reduceMotion, breathe]);

  return (
    <View style={styles.badgeWrap}>
      <Animated.View
        style={[
          styles.halo,
          {
            backgroundColor: colors.primaryMuted,
            opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.8] }),
            transform: [
              { scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
            ],
          },
        ]}
      />
      <View
        style={[
          styles.badge,
          { backgroundColor: colors.surface, borderColor: colors.primaryMuted },
        ]}
      >
        <Icon name="fingerprint" color={colors.primary} size={44} strokeWidth={1.8} />
      </View>
    </View>
  );
}

/** Asked once after a password sign-in on a phone that can read fingerprints. */
export function BiometricOfferSheet({
  visible,
  busy,
  onEnable,
  onSkip,
}: {
  visible: boolean;
  busy: boolean;
  onEnable: () => void;
  onSkip: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onSkip}>
      <View style={styles.body}>
        <FingerprintBadge active={visible} />
        <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
          {t('auth.biometric.offerTitle')}
        </Text>
        <Text style={[styles.text, { color: colors.textSecondary }]}>
          {t('auth.biometric.offerBody')}
        </Text>
        <View style={styles.actions}>
          <PrimaryButton
            label={t('auth.biometric.turnOn')}
            icon="fingerprint"
            busy={busy}
            onPress={onEnable}
          />
          <PressableScale
            onPress={busy ? undefined : onSkip}
            accessibilityRole="button"
            style={styles.link}
          >
            <Text style={[styles.linkText, { color: colors.textSecondary }]}>
              {t('auth.biometric.notNow')}
            </Text>
          </PressableScale>
        </View>
      </View>
    </BottomSheet>
  );
}

/** Settings: confirm the password once, then it is kept behind the fingerprint. */
export function BiometricPasswordSheet({
  visible,
  busy,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  busy: boolean;
  onClose: () => void;
  onSubmit: (password: string) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);

  const [wasVisible, setWasVisible] = useState(visible);

  // Start empty each time it opens (adjusted during render, not in an effect).
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setPassword('');
      setShown(false);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.body}>
        <FingerprintBadge active={visible} />
        <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
          {t('auth.biometric.offerTitle')}
        </Text>
        <Text style={[styles.text, { color: colors.textSecondary }]}>
          {t('auth.biometric.confirmBody')}
        </Text>
        <View style={styles.actions}>
          <AuthField
            icon="lock"
            label={t('auth.fields.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!shown}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={() => password && onSubmit(password)}
            trailing={
              <RevealButton
                shown={shown}
                onToggle={() => setShown((v) => !v)}
                label={t(shown ? 'auth.fields.hide' : 'auth.fields.show')}
              />
            }
          />
          <PrimaryButton
            label={t('auth.biometric.turnOn')}
            icon="fingerprint"
            busy={busy}
            disabled={password.length === 0}
            onPress={() => onSubmit(password)}
          />
        </View>
      </View>
    </BottomSheet>
  );
}

const BADGE = 92;

const styles = StyleSheet.create({
  body: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  badgeWrap: {
    width: BADGE * 1.4,
    height: BADGE * 1.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: { position: 'absolute', width: BADGE * 1.3, height: BADGE * 1.3, borderRadius: BADGE },
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 20, fontWeight: typography.weight.heavy, textAlign: 'center' },
  text: { fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 290 },
  actions: { alignSelf: 'stretch', marginTop: spacing.lg, gap: spacing.sm },
  link: { height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontSize: 15, fontWeight: typography.weight.bold },
});
