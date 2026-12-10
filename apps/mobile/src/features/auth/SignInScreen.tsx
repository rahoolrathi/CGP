import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { connectivity } from '../../shared/network/connectivity';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { withMinDelay } from '../../shared/withMinDelay';
import { BrandMark } from '../../shared/ui/BrandMark';
import { AuthError, authRepository } from './data';
import { biometric } from './data/biometric';
import { sessionActions, type SessionEmployee } from './data/session';
import { AuthField, RevealButton } from './ui/AuthField';
import { BiometricOfferSheet } from './ui/BiometricSheets';
import { BrandBackdrop } from './ui/BrandBackdrop';
import { ErrorBanner, Floating, HeroChip, HeroRing, LanguagePill } from './ui/parts';
import { PrimaryButton } from './ui/PrimaryButton';
import { useKeyboardHeight } from '../../shared/useKeyboardHeight';
import { cleanEmployeeId } from './data/employeeId';

const HERO_HEIGHT = 330;

function useCountdown(until: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until <= Date.now()) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [until]);
  return Math.max(0, Math.ceil((until - now) / 1000));
}

export function SignInScreen() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const passwordRef = useRef<TextInputInstance>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const keyboard = useKeyboardHeight();
  const [scrolled, setScrolled] = useState(false);

  // When the keyboard opens, bring the fields and the Sign in button above it.
  useEffect(() => {
    // Closed again: back to the top, since the screen does not scroll without it.
    requestAnimationFrame(() =>
      keyboard > 0
        ? scrollRef.current?.scrollToEnd({ animated: true })
        : scrollRef.current?.scrollTo({ y: 0, animated: true }),
    );
  }, [keyboard]);
  // Fingerprint sign-in is set up on this phone for this employee.
  const [bioId, setBioId] = useState(() => (biometric.supported() ? biometric.employeeId() : null));
  const [offer, setOffer] = useState<{ employee: SessionEmployee; password: string } | null>(null);
  const [enabling, setEnabling] = useState(false);
  const [employeeId, setEmployeeId] = useState(() => bioId ?? '');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'invalid' | 'network' | 'biometric' | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const lockLeft = useCountdown(lockedUntil);
  const locked = lockLeft > 0;
  const ready = employeeId.trim().length > 0 && password.length > 0 && !locked;

  /** After a password sign-in, offer the fingerprint once if this phone can read one. */
  const finish = async (employee: SessionEmployee, typed: string | null) => {
    if (bioId && bioId !== employee.employeeId) {
      // Someone else signed in on this phone: their fingerprint must not open this account.
      await biometric.disable();
      setBioId(null);
    }
    const ask =
      typed !== null &&
      biometric.supported() &&
      biometric.employeeId() !== employee.employeeId &&
      !biometric.wasOffered(employee.employeeId);
    if (ask) setOffer({ employee, password: typed });
    else sessionActions.signedIn(employee);
  };

  const signInWith = async (id: string, secret: string, viaFingerprint: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const { employee } = await withMinDelay(authRepository.signIn(id, secret));
      await finish(employee, viaFingerprint ? null : secret);
    } catch (caught) {
      if (caught instanceof AuthError && caught.code === 'locked') {
        setShakeKey((key) => key + 1);
        setLockedUntil(Date.now() + caught.retryAfterSeconds * 1000);
      } else if (caught instanceof AuthError && caught.code === 'invalid') {
        setShakeKey((key) => key + 1);
        if (viaFingerprint) {
          // The password changed somewhere else: the stored one is stale.
          await biometric.disable(true);
          setBioId(null);
          setError('biometric');
        } else {
          setPassword('');
          setError('invalid');
        }
      } else if (connectivity.isOnline()) {
        setError('network');
      }
      // Offline: the "No internet" sheet explains it, and the typed password is kept.
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    if (!ready || busy) return;
    void signInWith(employeeId.trim(), password, false);
  };

  const fingerprint = async () => {
    if (!bioId || busy || locked) return;
    const secret = await biometric.unlock(t('auth.biometric.prompt'));
    if (secret) await signInWith(bioId, secret, true);
  };

  const enableFingerprint = async () => {
    if (!offer) return;
    setEnabling(true);
    const on = await biometric.enable(
      offer.employee.employeeId,
      offer.password,
      t('auth.biometric.prompt'),
    );
    setEnabling(false);
    if (!on) return;
    sessionActions.signedIn(offer.employee);
  };

  const skipFingerprint = () => {
    if (!offer || enabling) return;
    biometric.markOffered(offer.employee.employeeId);
    sessionActions.signedIn(offer.employee);
  };

  const mm = String(Math.floor(lockLeft / 60)).padStart(2, '0');
  const ss = String(lockLeft % 60).padStart(2, '0');

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{
          flexGrow: 1,
          // Android: room for the keyboard, so the Sign in button can scroll above it.
          paddingBottom: insets.bottom + spacing.lg + (Platform.OS === 'android' ? keyboard : 0),
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
        // Fits the screen as it is; scrolls only while the keyboard takes up room.
        scrollEnabled={keyboard > 0}
        overScrollMode="never"
        scrollEventThrottle={32}
        onScroll={(event) => {
          const past = event.nativeEvent.contentOffset.y > 2;
          if (past !== scrolled) setScrolled(past);
        }}
      >
        <View
          style={[styles.hero, { height: HERO_HEIGHT + insets.top, paddingTop: insets.top + 12 }]}
        >
          <BrandBackdrop id="signin" />
          <View style={styles.topRow}>
            <BrandMark tone="onDark" size={40} />
            <LanguagePill />
          </View>
          <View style={styles.ringWrap} pointerEvents="none">
            <HeroRing size={176} />
          </View>
          <Floating style={[styles.chip, { start: 22, top: insets.top + 120 }]} delay={200}>
            <HeroChip icon="flame" label="12" ink="#B4500A" tint="#FDEBD8" />
          </Floating>
          <Floating style={[styles.chip, { end: 22, top: insets.top + 200 }]} delay={900}>
            <HeroChip
              icon="award"
              label={t('auth.hero.gold')}
              ink={palette.gold700}
              tint={palette.gold100}
            />
          </Floating>
          <Floating
            style={[styles.chip, { end: 40, top: insets.top + 84 }]}
            delay={500}
            distance={5}
          >
            <HeroChip icon="heart" ink={palette.maroon500} tint={palette.maroon100} />
          </Floating>
        </View>

        <View style={styles.body}>
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                boxShadow:
                  scheme === 'dark'
                    ? undefined
                    : '0 20px 44px rgba(62, 8, 24, 0.16), 0 2px 6px rgba(62, 8, 24, 0.06)',
                borderWidth: scheme === 'dark' ? StyleSheet.hairlineWidth : 0,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
              {t('auth.signIn.title')}
            </Text>

            {locked ? (
              <ErrorBanner
                icon="clock"
                shakeKey={shakeKey}
                message={t('auth.signIn.locked', { time: `${mm}:${ss}` })}
              />
            ) : error ? (
              <ErrorBanner shakeKey={shakeKey} message={t(`auth.errors.${error}`)} />
            ) : null}

            <AuthField
              icon="idCard"
              label={t('auth.fields.employeeId')}
              value={employeeId}
              onChangeText={(value) => {
                setEmployeeId(cleanEmployeeId(value));
                setError(null);
              }}
              autoCapitalize="none"
              keyboardType="number-pad"
              autoCorrect={false}
              autoComplete="username"
              maxLength={20}
              textContentType="username"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              invalid={!!error && !locked}
            />
            <AuthField
              ref={passwordRef}
              icon="lock"
              label={t('auth.fields.password')}
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                setError(null);
              }}
              secureTextEntry={!shown}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
              invalid={!!error && !locked}
              trailing={
                <RevealButton
                  shown={shown}
                  onToggle={() => setShown((value) => !value)}
                  label={t(shown ? 'auth.fields.hide' : 'auth.fields.show')}
                />
              }
            />

            <Pressable
              onPress={() => router.push('/forgot-password')}
              accessibilityRole="link"
              style={styles.forgot}
              hitSlop={8}
            >
              <Text style={[styles.link, { color: colors.primary }]}>
                {t('auth.signIn.forgot')}
              </Text>
            </Pressable>

            <View style={styles.ctaRow}>
              <View style={styles.cta}>
                <PrimaryButton
                  label={t('auth.signIn.cta')}
                  icon="arrowRight"
                  onPress={submit}
                  disabled={!ready}
                  busy={busy}
                />
              </View>
              {bioId ? (
                <PressableScale
                  onPress={() => void fingerprint()}
                  disabled={busy || locked}
                  accessibilityRole="button"
                  accessibilityLabel={t('auth.biometric.signIn')}
                  style={[
                    styles.fingerprint,
                    {
                      backgroundColor: colors.primaryMuted,
                      opacity: busy || locked ? 0.5 : 1,
                    },
                  ]}
                >
                  <Icon name="fingerprint" color={colors.primary} size={28} strokeWidth={2} />
                </PressableScale>
              ) : null}
            </View>
          </View>

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              {t('auth.signIn.newHere')}
            </Text>
            <Pressable
              onPress={() => router.push('/sign-up')}
              accessibilityRole="link"
              hitSlop={10}
              style={styles.footerLink}
            >
              <Text style={[styles.footerCta, { color: colors.primary }]}>
                {t('auth.signIn.create')}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
      {/* The hero scrolls up when the keyboard opens; keep it from sliding under the clock. */}
      {(scrolled || keyboard > 0) && (
        <View pointerEvents="none" style={[styles.statusScrim, { height: insets.top }]} />
      )}
      <BiometricOfferSheet
        visible={offer !== null}
        busy={enabling}
        onEnable={() => void enableFingerprint()}
        onSkip={skipFingerprint}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: { overflow: 'hidden', paddingHorizontal: 20 },
  statusScrim: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
    backgroundColor: palette.maroon500,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ringWrap: { alignItems: 'center', marginTop: 18 },
  chip: { position: 'absolute' },
  body: { flex: 1, marginTop: -56, paddingHorizontal: spacing.lg },
  card: { borderRadius: radius.xl, padding: 18, paddingTop: 24, gap: 14 },
  title: {
    fontSize: 26,
    fontWeight: typography.weight.heavy,
    letterSpacing: -0.4,
    textAlign: 'left',
  },
  ctaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cta: { flex: 1 },
  fingerprint: {
    width: 56,
    height: 56,
    borderRadius: radius.lg - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  forgot: { alignSelf: 'flex-end', minHeight: 40, justifyContent: 'center', marginVertical: -6 },
  link: { fontSize: 14, fontWeight: typography.weight.bold },
  footer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 6,
    paddingTop: spacing.xl,
  },
  footerText: { fontSize: 15, fontWeight: typography.weight.medium, paddingBottom: 12 },
  footerLink: { minHeight: 44, justifyContent: 'center' },
  footerCta: { fontSize: 15, fontWeight: typography.weight.heavy },
});
