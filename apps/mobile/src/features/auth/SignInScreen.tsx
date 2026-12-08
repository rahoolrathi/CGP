import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
import { withMinDelay } from '../../shared/withMinDelay';
import { BrandMark } from '../../shared/ui/BrandMark';
import { AuthError, authRepository } from './data';
import { sessionActions } from './data/session';
import { AuthField, RevealButton } from './ui/AuthField';
import { BrandBackdrop } from './ui/BrandBackdrop';
import { ErrorBanner, Floating, HeroChip, HeroRing, LanguagePill } from './ui/parts';
import { PrimaryButton } from './ui/PrimaryButton';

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
  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'invalid' | 'network' | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const lockLeft = useCountdown(lockedUntil);
  const locked = lockLeft > 0;
  const ready = employeeId.trim().length > 0 && password.length > 0 && !locked;

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { employee } = await withMinDelay(authRepository.signIn(employeeId.trim(), password));
      sessionActions.signedIn(employee);
    } catch (caught) {
      setPassword('');
      setShakeKey((key) => key + 1);
      if (caught instanceof AuthError && caught.code === 'locked') {
        setLockedUntil(Date.now() + caught.retryAfterSeconds * 1000);
      } else if (caught instanceof AuthError && caught.code === 'invalid') {
        setError('invalid');
      } else if (!connectivity.isOnline()) {
        // The bottom banner already says there's no connection; no need to say it twice.
      } else {
        setError('network');
      }
    } finally {
      setBusy(false);
    }
  };

  const mm = String(Math.floor(lockLeft / 60)).padStart(2, '0');
  const ss = String(lockLeft % 60).padStart(2, '0');

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + spacing.lg }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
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
                setEmployeeId(value.toUpperCase());
                setError(null);
              }}
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="username"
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
              onSubmitEditing={() => void submit()}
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

            <PrimaryButton
              label={t('auth.signIn.cta')}
              icon="arrowRight"
              onPress={() => void submit()}
              disabled={!ready}
              busy={busy}
            />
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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: { overflow: 'hidden', paddingHorizontal: 20 },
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
