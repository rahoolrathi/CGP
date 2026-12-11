import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BackHandler,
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
import { Confetti } from '../../shared/ui/Confetti';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { ProgressRing } from '../../shared/ui/ProgressRing';
import { initialsOf } from '../../shared/navigation/SideDrawer';
import {
  AuthError,
  authRepository,
  CODE_LENGTH,
  CODE_LIFETIME_SECONDS,
  MAX_CODE_TRIES,
  RESEND_SECONDS,
  type VerificationPurpose,
} from './data';
import { checkPassword, isEmployeeId, isWorkEmail, maskEmail } from './data/password';
import { useWorkEmailDomain } from './data/workEmailDomain';
import { preferences } from '../../shared/storage';
import { sessionActions, type SessionEmployee } from './data/session';
import { AuthField, RevealButton } from './ui/AuthField';
import { BrandBackdrop } from './ui/BrandBackdrop';
import { CodeInput } from './ui/CodeInput';
import { PasswordChecklist } from './ui/PasswordChecklist';
import { ErrorBanner, GlassButton } from './ui/parts';
import { PrimaryButton } from './ui/PrimaryButton';
import { StepTracker } from './ui/StepTracker';
import { cleanEmployeeId } from './data/employeeId';

type Step = 'details' | 'code' | 'password' | 'done';
const STEP_INDEX: Record<Step, number> = { details: 0, code: 1, password: 2, done: 3 };

function useSecondsLeft(until: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until <= Date.now()) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [until]);
  return Math.max(0, Math.ceil((until - now) / 1000));
}

/** Create account and Forgot password: ID + work email, emailed code, new password. */
export function CodeFlowScreen({ purpose }: { purpose: VerificationPurpose }) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const reset = purpose === 'reset';
  const p = reset ? 'auth.reset' : 'auth.signUp';

  const emailRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);
  const [step, setStep] = useState<Step>('details');
  const [employeeId, setEmployeeId] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeState, setCodeState] = useState<'idle' | 'verifying' | 'error'>('idle');
  const [wrongTries, setWrongTries] = useState(0);
  const [ticket, setTicket] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [expiresAt, setExpiresAt] = useState(0);
  const [employee, setEmployee] = useState<SessionEmployee | null>(null);
  const [burst, setBurst] = useState(0);

  const resendLeft = useSecondsLeft(resendAt);
  const expiresLeft = useSecondsLeft(expiresAt);
  const idOk = isEmployeeId(employeeId);
  const workDomain = useWorkEmailDomain();
  const emailOk = isWorkEmail(email, workDomain);
  const emailWarn = email.includes('@') && email.includes('.') && !emailOk;
  const check = checkPassword(password, confirm);
  const outOfTries = wrongTries >= MAX_CODE_TRIES;

  const fail = (message: string) => {
    setError(message);
    setShakeKey((key) => key + 1);
  };

  // Skips the inline message when offline: the bottom banner already says so.
  const failNetwork = () => {
    if (connectivity.isOnline()) fail(t('auth.errors.network'));
  };

  const back = useCallback(() => {
    setError(null);
    if (step === 'details' || step === 'done') {
      if (router.canGoBack()) router.back();
      else router.replace('/sign-in');
    } else if (step === 'code') {
      setStep('details');
      setCode('');
      setCodeState('idle');
    } else {
      setStep('code');
      setCode('');
      setCodeState('idle');
    }
    return true;
  }, [step]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', back);
    return () => sub.remove();
  }, [back]);

  const sendCode = async () => {
    setBusy(true);
    setError(null);
    try {
      // Same answer whether or not the details match a roster entry: no account enumeration.
      await withMinDelay(authRepository.sendCode(purpose, employeeId.trim(), email.trim()));
      setCode('');
      setCodeState('idle');
      setWrongTries(0);
      setResendAt(Date.now() + RESEND_SECONDS * 1000);
      setExpiresAt(Date.now() + CODE_LIFETIME_SECONDS * 1000);
      setStep('code');
    } catch {
      failNetwork();
    } finally {
      setBusy(false);
    }
  };

  const enterCode = async (value: string) => {
    setCode(value);
    if (codeState === 'error') setCodeState('idle');
    if (value.length < CODE_LENGTH || outOfTries) return;
    if (expiresLeft === 0) {
      fail(t('auth.code.expired'));
      return;
    }
    setCodeState('verifying');
    setError(null);
    try {
      const result = await withMinDelay(
        authRepository.verifyCode(purpose, employeeId.trim(), email.trim(), value),
      );
      setTicket(result.ticket);
      setPassword('');
      setConfirm('');
      setCodeState('idle');
      setStep('password');
    } catch (caught) {
      setCode('');
      setCodeState('error');
      if (caught instanceof AuthError && caught.code === 'wrongCode') {
        setWrongTries((n) => n + 1);
      } else if (caught instanceof AuthError && caught.code === 'expired') {
        // A used-up or timed-out code: show "expired" under the boxes, not "couldn't connect".
        setExpiresAt(Date.now());
        setCodeState('idle');
      } else {
        failNetwork();
      }
    }
  };

  const savePassword = async () => {
    if (!check.valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (reset) {
        await withMinDelay(authRepository.resetPassword(ticket, password));
      } else {
        const result = await withMinDelay(authRepository.createAccount(ticket, password));
        setEmployee(result.employee);
      }
      setPassword('');
      setConfirm('');
      setStep('done');
      setBurst((n) => n + 1);
    } catch (caught) {
      if (caught instanceof AuthError && caught.code === 'expired') {
        setStep('details');
        fail(t('auth.code.startAgain'));
      } else if (
        caught instanceof AuthError &&
        (caught.code === 'weakPassword' || caught.code === 'breachedPassword')
      ) {
        fail(t(`auth.errors.${caught.code}`));
      } else {
        failNetwork();
      }
    } finally {
      setBusy(false);
    }
  };

  if (step === 'done') {
    return reset ? (
      <ResetDone onSignIn={() => router.replace('/sign-in')} />
    ) : (
      <Welcome
        employee={employee}
        burst={burst}
        onStart={() => {
          if (!employee) return;
          // A brand-new account goes on to fill in its profile before Home.
          preferences.set('completeProfile', '1');
          sessionActions.signedIn(employee);
        }}
      />
    );
  }

  const index = STEP_INDEX[step];
  const trackerIcons: IconName[] = [reset ? 'key' : 'idCard', 'mail', 'lock'];
  const titleKey = step === 'details' ? 'title' : step === 'code' ? 'codeTitle' : 'passwordTitle';
  const cardStyle = {
    backgroundColor: colors.surface,
    boxShadow:
      scheme === 'dark'
        ? undefined
        : '0 20px 44px rgba(62, 8, 24, 0.14), 0 2px 6px rgba(62, 8, 24, 0.05)',
    borderWidth: scheme === 'dark' ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.border,
  };
  const exM = Math.floor(expiresLeft / 60);
  const exS = String(expiresLeft % 60).padStart(2, '0');

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + spacing.xl }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <BrandBackdrop id={`flow-${purpose}`} />
          <View style={styles.headerRow}>
            <GlassButton icon="back" label={t('common.back')} onPress={back} />
            <Text style={styles.stepLabel}>{t('auth.stepOf', { step: index + 1, total: 3 })}</Text>
          </View>
          <Text style={styles.headerTitle} accessibilityRole="header">
            {t(`${p}.${titleKey}`)}
          </Text>
          <View style={styles.tracker}>
            <StepTracker icons={trackerIcons} current={index} />
          </View>
        </View>

        <View style={styles.body}>
          <View style={[styles.card, cardStyle]}>
            {error ? <ErrorBanner message={error} shakeKey={shakeKey} /> : null}

            {step === 'details' && (
              <>
                <AuthField
                  icon="idCard"
                  label={t('auth.fields.employeeId')}
                  value={employeeId}
                  onChangeText={(value) => setEmployeeId(cleanEmployeeId(value))}
                  autoCapitalize="none"
                  keyboardType="number-pad"
                  autoCorrect={false}
                  maxLength={20}
                  returnKeyType="next"
                  onSubmitEditing={() => emailRef.current?.focus()}
                  valid={idOk}
                />
                <AuthField
                  ref={emailRef}
                  icon="mail"
                  label={t('auth.fields.workEmail')}
                  value={email}
                  onChangeText={(value) => setEmail(value.trim())}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  maxLength={254}
                  returnKeyType="send"
                  onSubmitEditing={() => idOk && emailOk && void sendCode()}
                  valid={emailOk}
                  invalid={emailWarn}
                />
                {emailWarn ? (
                  <Hint
                    icon="alert"
                    tone={colors.danger}
                    text={t('auth.fields.useWorkEmail', { domain: workDomain })}
                  />
                ) : null}
                <PrimaryButton
                  label={t('auth.code.send')}
                  icon="arrowRight"
                  onPress={() => void sendCode()}
                  disabled={!idOk || !emailOk}
                  busy={busy}
                />
              </>
            )}

            {step === 'code' && (
              <>
                <View style={styles.sentRow}>
                  <View style={[styles.sentIcon, { backgroundColor: colors.primaryMuted }]}>
                    <Icon name="mail" color={colors.primary} size={18} />
                  </View>
                  <Text style={[styles.sentText, { color: colors.textPrimary }]} numberOfLines={1}>
                    {maskEmail(email)}
                  </Text>
                  <Pressable
                    onPress={back}
                    accessibilityRole="button"
                    accessibilityLabel={t('auth.code.editEmail')}
                    hitSlop={8}
                    style={[styles.editPill, { backgroundColor: colors.background }]}
                  >
                    <Icon name="pencil" color={colors.primary} size={14} strokeWidth={2.4} />
                  </Pressable>
                </View>

                <CodeInput value={code} onChange={(v) => void enterCode(v)} state={codeState} />

                <View style={styles.codeStatus}>
                  {codeState === 'verifying' ? (
                    <Hint icon="shield" tone={colors.success} text={t('auth.code.checking')} />
                  ) : outOfTries ? (
                    <Hint icon="alert" tone={colors.danger} text={t('auth.code.noTries')} />
                  ) : codeState === 'error' || wrongTries > 0 ? (
                    <Hint
                      icon="alert"
                      tone={colors.danger}
                      text={t('auth.code.wrong', { count: MAX_CODE_TRIES - wrongTries })}
                    />
                  ) : (
                    <Hint
                      icon="clock"
                      tone={
                        expiresLeft === 0
                          ? colors.danger
                          : expiresLeft < 60
                            ? '#8A5200'
                            : colors.textSecondary
                      }
                      text={
                        expiresLeft > 0
                          ? t('auth.code.expiresIn', { time: `${exM}:${exS}` })
                          : t('auth.code.expired')
                      }
                    />
                  )}
                  <ResendButton secondsLeft={resendLeft} onPress={() => void sendCode()} />
                </View>
                {/* The server sends nothing when the details don't fit (no account enumeration),
                    so say what that usually means instead of leaving people waiting. */}
                <Text style={[styles.noCode, { color: colors.textSecondary }]}>
                  {t(reset ? 'auth.code.noCodeReset' : 'auth.code.noCodeSignUp')}
                </Text>
              </>
            )}

            {step === 'password' && (
              <>
                <AuthField
                  icon="lock"
                  label={t(reset ? 'auth.fields.newPassword' : 'auth.fields.password')}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!shown}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="next"
                  onSubmitEditing={() => confirmRef.current?.focus()}
                  trailing={
                    <RevealButton
                      shown={shown}
                      onToggle={() => setShown((v) => !v)}
                      label={t(shown ? 'auth.fields.hide' : 'auth.fields.show')}
                    />
                  }
                />
                <AuthField
                  ref={confirmRef}
                  icon="copy"
                  label={t('auth.fields.confirm')}
                  value={confirm}
                  onChangeText={setConfirm}
                  secureTextEntry={!shown}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="done"
                  onSubmitEditing={() => void savePassword()}
                  invalid={check.mismatch}
                  valid={check.matches}
                />
                <PasswordChecklist check={check} length={password.length} />
                <PrimaryButton
                  label={t(`${p}.cta`)}
                  icon="arrowRight"
                  onPress={() => void savePassword()}
                  disabled={!check.valid}
                  busy={busy}
                />
              </>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Hint({ icon, tone, text }: { icon: IconName; tone: string; text: string }) {
  return (
    <View style={styles.hint} accessibilityLiveRegion="polite">
      <Icon name={icon} color={tone} size={15} strokeWidth={2.4} />
      <Text style={[styles.hintText, { color: tone }]} numberOfLines={2}>
        {text}
      </Text>
    </View>
  );
}

function ResendButton({ secondsLeft, onPress }: { secondsLeft: number; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const waiting = secondsLeft > 0;
  return (
    <Pressable
      onPress={waiting ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: waiting }}
      accessibilityLabel={
        waiting ? t('auth.code.resendIn', { count: secondsLeft }) : t('auth.code.resend')
      }
      style={[
        styles.resend,
        { backgroundColor: waiting ? colors.background : colors.primaryMuted },
      ]}
    >
      <ProgressRing
        size={22}
        stroke={2.5}
        progress={waiting ? 1 - secondsLeft / RESEND_SECONDS : 0}
        track={waiting ? colors.surfaceMuted : 'transparent'}
        color={colors.primary}
      >
        <Icon name="sync" color={waiting ? colors.textSecondary : colors.primary} size={12} />
      </ProgressRing>
      <Text style={[styles.resendText, { color: waiting ? colors.textSecondary : colors.primary }]}>
        {waiting ? `0:${String(secondsLeft).padStart(2, '0')}` : t('auth.code.resend')}
      </Text>
    </Pressable>
  );
}

function Welcome({
  employee,
  burst,
  onStart,
}: {
  employee: SessionEmployee | null;
  burst: number;
  onStart: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const name = employee?.fullName ?? '';
  return (
    <View style={[styles.full, { paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]}>
      <BrandBackdrop id="welcome" />
      <Confetti burst={burst} originX={200} originY={220} />
      <View style={styles.welcomeMiddle}>
        <View style={styles.welcomeAvatarRing}>
          <View style={styles.welcomeAvatar}>
            <Text style={styles.welcomeInitials}>{initialsOf(name)}</Text>
          </View>
          <View style={styles.welcomeTick}>
            <Icon name="tick" color={palette.maroon700} size={16} strokeWidth={3.2} />
          </View>
        </View>
        <Text style={styles.welcomeTitle} accessibilityRole="header">
          {t('auth.signUp.welcome', { name: name.split(' ')[0] ?? name })}
        </Text>
        <View style={styles.welcomeMeta}>
          <Icon name="building" color={palette.gold300} size={16} />
          <Text style={styles.welcomeMetaText}>
            {employee ? `${employee.departmentName} · ${employee.employeeId}` : ''}
          </Text>
        </View>
      </View>
      <View style={styles.welcomeBottom}>
        <PrimaryButton
          tone="light"
          label={t('auth.signUp.start')}
          icon="arrowRight"
          onPress={onStart}
        />
      </View>
    </View>
  );
}

function ResetDone({ onSignIn }: { onSignIn: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.resetDone,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom + 24,
        },
      ]}
    >
      <View style={styles.welcomeMiddle}>
        <View style={[styles.doneBadge, { backgroundColor: colors.success }]}>
          <Icon name="tick" color="#FFFFFF" size={40} strokeWidth={3} />
        </View>
        <Text style={[styles.doneTitle, { color: colors.textPrimary }]} accessibilityRole="header">
          {t('auth.reset.done')}
        </Text>
      </View>
      <View style={styles.welcomeBottom}>
        <PrimaryButton label={t('auth.signIn.cta')} icon="arrowRight" onPress={onSignIn} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  noCode: { fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: spacing.sm },
  header: { overflow: 'hidden', paddingHorizontal: spacing.lg, paddingBottom: 72 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepLabel: {
    color: palette.gold300,
    fontSize: 13,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.4,
  },
  headerTitle: {
    color: palette.neutral0,
    fontSize: 28,
    fontWeight: typography.weight.heavy,
    letterSpacing: -0.5,
    marginTop: 18,
    textAlign: 'left',
  },
  tracker: { marginTop: 18, paddingHorizontal: 4 },
  body: { marginTop: -48, paddingHorizontal: spacing.lg },
  card: { borderRadius: radius.xl, padding: 18, paddingTop: 22, gap: 14 },
  sentRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sentIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentText: { flex: 1, fontSize: 15, fontWeight: typography.weight.bold, textAlign: 'left' },
  editPill: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  hint: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  hintText: { flexShrink: 1, fontSize: 13, fontWeight: typography.weight.bold, textAlign: 'left' },
  resend: {
    height: 40,
    paddingStart: 8,
    paddingEnd: 14,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resendText: { fontSize: 13, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  full: { flex: 1, overflow: 'hidden', paddingHorizontal: spacing.xl },
  welcomeMiddle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  welcomeAvatarRing: {
    padding: 5,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: palette.gold300,
  },
  welcomeAvatar: {
    width: 104,
    height: 104,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeInitials: { color: palette.neutral0, fontSize: 38, fontWeight: typography.weight.heavy },
  welcomeTick: {
    position: 'absolute',
    end: 0,
    bottom: 4,
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: palette.gold300,
    borderWidth: 3,
    borderColor: palette.maroon700,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeTitle: {
    color: palette.neutral0,
    fontSize: 30,
    fontWeight: typography.weight.heavy,
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  welcomeMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  welcomeMetaText: {
    color: palette.neutral0,
    opacity: 0.85,
    fontSize: 15,
    fontWeight: typography.weight.semibold,
  },
  welcomeBottom: { alignSelf: 'stretch' },
  resetDone: { flex: 1, paddingHorizontal: spacing.xl },
  doneBadge: {
    width: 96,
    height: 96,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneTitle: { fontSize: 26, fontWeight: typography.weight.heavy, textAlign: 'center' },
});
