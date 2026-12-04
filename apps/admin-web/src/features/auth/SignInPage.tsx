import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../lib/apiClient';
import { useErrorMessage } from '../../lib/useErrorMessage';
import {
  useEnrol,
  useSignIn,
  useStartSession,
  useVerifyCode,
  type MfaSession,
  type SignInStep,
} from './authApi';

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

function PasswordStep({ onNext }: { onNext: (step: SignInStep) => void }) {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const signIn = useSignIn();
  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    signIn.mutate({ employeeId: employeeId.trim(), password }, { onSuccess: onNext });
  };

  return (
    <main className="sign-in">
      <form className="card form-grid sign-in__card" onSubmit={submit}>
        <h1>{t('admin.signIn.title')}</h1>
        <label className="field">
          <span>{t('admin.signIn.employeeId')}</span>
          <input
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            autoComplete="username"
            required
            maxLength={20}
          />
        </label>
        <label className="field">
          <span>{t('admin.signIn.password')}</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </label>
        <button type="submit" className="button" disabled={signIn.isPending}>
          {signIn.isPending ? t('admin.signIn.submitting') : t('admin.signIn.submit')}
        </button>
        {signIn.isError && (
          <p role="alert" className="error">
            {errorMessage(signIn.error)}
          </p>
        )}
      </form>
    </main>
  );
}

interface CodeStepProps {
  step: SignInStep;
  onRestart: () => void;
  onVerified: (value: MfaSession) => void;
}

function CodeStep({ step, onRestart, onVerified }: CodeStepProps) {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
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
    <main className="sign-in">
      <form className="card form-grid sign-in__card" onSubmit={submit}>
        <h1>{t(enrolling ? 'admin.mfa.enrolTitle' : 'admin.mfa.codeTitle')}</h1>
        <p className="muted">{t(enrolling ? 'admin.mfa.enrolHint' : 'admin.mfa.codeHint')}</p>

        {enrol.data && (
          <div className="mfa-secret">
            <span className="muted">{t('admin.mfa.secret')}</span>
            <code dir="ltr">{enrol.data.secret.match(/.{1,4}/g)?.join(' ')}</code>
            <a href={enrol.data.otpauthUri}>{t('admin.mfa.openApp')}</a>
          </div>
        )}

        {(!enrolling || enrol.data) && (
          <>
            <label className="field">
              <span>{t('admin.mfa.code')}</span>
              <input
                dir="ltr"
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

        <button type="button" className="button button--ghost" onClick={onRestart}>
          {t('admin.mfa.back')}
        </button>

        {error && (
          <p role="alert" className="error">
            {errorMessage(error)}
          </p>
        )}
      </form>
    </main>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const copy = () => {
    void navigator.clipboard.writeText(codes.join('\n')).then(() => setCopied(true));
  };

  return (
    <main className="sign-in">
      <section className="card form-grid sign-in__card">
        <h1>{t('admin.mfa.recoveryTitle')}</h1>
        <p className="muted">{t('admin.mfa.recoveryHint')}</p>
        <ul className="mfa-codes" dir="ltr">
          {codes.map((c) => (
            <li key={c}>
              <code>{c}</code>
            </li>
          ))}
        </ul>
        <button type="button" className="button button--ghost" onClick={copy}>
          {copied ? t('admin.mfa.copied') : t('admin.mfa.copy')}
        </button>
        <button type="button" className="button" onClick={onDone}>
          {t('admin.mfa.saved')}
        </button>
      </section>
    </main>
  );
}
