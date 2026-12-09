import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../lib/apiClient';
import { changeLanguage, currentLanguage } from '../../lib/i18n';
import { useTheme } from '../../theme/ThemeProvider';
import { BrandMark } from '../../ui/brand';
import { ErrorAlert, IconButton } from '../../ui/common';
import { Icon, type IconName } from '../../ui/Icon';
import {
  useEnrol,
  useSignIn,
  useStartSession,
  useVerifyCode,
  type MfaSession,
  type SignInStep,
} from './authApi';
import { QrCode } from '../../ui/QrCode';

/**
 * Admin sign-in: password, then the authenticator code. The first time, the admin
 * enrols an authenticator app and gets recovery codes to keep.
 */
export function SignInPage() {
  const [step, setStep] = useState<SignInStep | null>(null);
  const [verified, setVerified] = useState<MfaSession | null>(null);
  const startSession = useStartSession();

  if (verified?.recoveryCodes?.length) {
    return <RecoveryCodes codes={verified.recoveryCodes} onDone={() => startSession(verified)} />;
  }

  if (step) {
    return (
      <CodeStep
        step={step}
        onRestart={() => setStep(null)}
        onVerified={(value) =>
          value.recoveryCodes?.length ? setVerified(value) : startSession(value)
        }
      />
    );
  }

  return <PasswordStep onNext={setStep} />;
}

/** Branded backdrop on one side, the current step on the other. */
function AuthLayout({
  icon,
  title,
  hint,
  children,
}: {
  icon: IconName;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const { scheme, setPreference } = useTheme();
  const language = currentLanguage(i18n.language);
  return (
    <div className="auth">
      <aside className="auth__art">
        <BrandMark tone="dark" size={48} />
        <p className="auth__headline">{t('admin.signIn.headline')}</p>
        <span className="auth__foot">{t('admin.signIn.footer')}</span>
        <Rings />
      </aside>
      <main className="auth__panel">
        <div className="auth__tools">
          <button
            type="button"
            className="lang-toggle"
            aria-label={t('common.language')}
            onClick={() => void changeLanguage(language === 'ar' ? 'en' : 'ar')}
          >
            {language === 'ar' ? 'EN' : 'ع'}
          </button>
          <IconButton
            icon={scheme === 'dark' ? 'sun' : 'moon'}
            label={t(`settings.themes.${scheme === 'dark' ? 'light' : 'dark'}`)}
            variant="outlined"
            onClick={() => setPreference(scheme === 'dark' ? 'light' : 'dark')}
          />
        </div>
        <div className="auth__card">
          <span className="auth__step">
            <Icon name={icon} size={26} />
          </span>
          <div>
            <h1>{title}</h1>
            {hint && <p className="muted auth__hint">{hint}</p>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

/** Activity rings, like the app's daily goal ring. */
function Rings() {
  const ring = (r: number, share: number, color: string, width: number) => {
    const c = 2 * Math.PI * r;
    return (
      <g>
        <circle
          cx="300"
          cy="300"
          r={r}
          fill="none"
          stroke="rgb(255 255 255 / 10%)"
          strokeWidth={width}
        />
        <circle
          cx="300"
          cy="300"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={width}
          strokeLinecap="round"
          strokeDasharray={`${c * share} ${c}`}
          transform="rotate(-90 300 300)"
        />
      </g>
    );
  };
  return (
    <svg className="rings" viewBox="0 0 600 600" aria-hidden="true">
      {ring(260, 0.78, '#F1D58A', 44)}
      {ring(196, 0.62, 'rgb(255 255 255 / 55%)', 44)}
      {ring(132, 0.9, '#C9A227', 44)}
    </svg>
  );
}

function PasswordField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <span className="password">
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="current-password"
        required
        maxLength={128}
        dir="ltr"
      />
      <IconButton
        icon={visible ? 'eyeOff' : 'eye'}
        label={t(visible ? 'admin.signIn.hidePassword' : 'admin.signIn.showPassword')}
        onClick={() => setVisible((v) => !v)}
      />
    </span>
  );
}

function PasswordStep({ onNext }: { onNext: (step: SignInStep) => void }) {
  const { t } = useTranslation();
  const signIn = useSignIn();
  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    signIn.mutate({ employeeId: employeeId.trim(), password }, { onSuccess: onNext });
  };

  return (
    <AuthLayout icon="lock" title={t('admin.signIn.title')}>
      <form className="auth__form" onSubmit={submit}>
        <label className="field">
          <span>{t('admin.signIn.employeeId')}</span>
          <input
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            autoComplete="username"
            required
            autoFocus
            maxLength={20}
            dir="ltr"
          />
        </label>
        <label className="field">
          <span>{t('admin.signIn.password')}</span>
          <PasswordField value={password} onChange={setPassword} />
        </label>
        <ErrorAlert error={signIn.error} />
        <button type="submit" className="button" disabled={signIn.isPending}>
          {signIn.isPending ? t('admin.signIn.submitting') : t('admin.signIn.submit')}
          {!signIn.isPending && <Icon name="arrowRight" size={18} />}
        </button>
      </form>
    </AuthLayout>
  );
}

interface CodeStepProps {
  step: SignInStep;
  onRestart: () => void;
  onVerified: (value: MfaSession) => void;
}

function CodeStep({ step, onRestart, onVerified }: CodeStepProps) {
  const { t } = useTranslation();
  const enrol = useEnrol();
  const verify = useVerifyCode();
  const [code, setCode] = useState('');
  const enrolling = step.status === 'enrolRequired';
  const enrolStarted = useRef(false);
  const startEnrol = enrol.mutate;

  // One enrol call per ticket: each call replaces the pending secret.
  useEffect(() => {
    if (!enrolling || enrolStarted.current) return;
    enrolStarted.current = true;
    startEnrol(step.mfaTicket);
  }, [enrolling, startEnrol, step.mfaTicket]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    verify.mutate(
      { mfaTicket: step.mfaTicket, code: code.trim() },
      {
        onSuccess: onVerified,
        onError: (error) => {
          // The ticket is spent or expired: start again from the password.
          if (error instanceof ApiError && error.status === 410) onRestart();
          setCode('');
        },
      },
    );
  };

  const error = enrol.error ?? verify.error;

  return (
    <AuthLayout
      icon={enrolling ? 'phone' : 'shield'}
      title={t(enrolling ? 'admin.mfa.enrolTitle' : 'admin.mfa.codeTitle')}
      hint={t(enrolling ? 'admin.mfa.enrolHint' : 'admin.mfa.codeHint')}
    >
      <form className="auth__form" onSubmit={submit}>
        {enrol.data && (
          <div className="mfa-secret">
            <QrCode value={enrol.data.otpauthUri} label={t('admin.mfa.qr')} />
            <span className="muted">{t('admin.mfa.secret')}</span>
            <div className="mfa-secret__row">
              <code dir="ltr">{enrol.data.secret.match(/.{1,4}/g)?.join(' ')}</code>
              <IconButton
                icon="copy"
                small
                label={t('admin.mfa.copyKey')}
                onClick={() => void navigator.clipboard.writeText(enrol.data.secret)}
              />
            </div>
            <a href={enrol.data.otpauthUri} className="link">
              <Icon name="key" size={16} /> {t('admin.mfa.openApp')}
            </a>
          </div>
        )}

        {(!enrolling || enrol.data) && (
          <>
            <label className="field">
              <span>{t('admin.mfa.code')}</span>
              <input
                dir="ltr"
                className="otp"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="one-time-code"
                inputMode={enrolling ? 'numeric' : 'text'}
                pattern={enrolling ? '[0-9]{6}' : undefined}
                required
                minLength={6}
                maxLength={12}
                autoFocus
              />
            </label>
            <button type="submit" className="button" disabled={verify.isPending}>
              {verify.isPending ? t('admin.mfa.verifying') : t('admin.mfa.verify')}
            </button>
          </>
        )}

        <ErrorAlert error={error} />

        <button type="button" className="button button--ghost" onClick={onRestart}>
          <Icon name="back" size={18} />
          {t('admin.mfa.back')}
        </button>
      </form>
    </AuthLayout>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const copy = () => {
    void navigator.clipboard.writeText(codes.join('\n')).then(() => setCopied(true));
  };

  return (
    <AuthLayout icon="key" title={t('admin.mfa.recoveryTitle')} hint={t('admin.mfa.recoveryHint')}>
      <div className="auth__form">
        <ul className="mfa-codes" dir="ltr">
          {codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <button type="button" className="button button--ghost" onClick={copy}>
          <Icon name={copied ? 'tick' : 'copy'} size={18} />
          {copied ? t('admin.mfa.copied') : t('admin.mfa.copy')}
        </button>
        <button type="button" className="button" onClick={onDone}>
          {t('admin.mfa.saved')}
        </button>
      </div>
    </AuthLayout>
  );
}
