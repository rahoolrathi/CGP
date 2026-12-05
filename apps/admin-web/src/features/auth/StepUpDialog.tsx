import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { setStepUpPrompt } from '../../lib/apiClient';
import { Icon } from '../../ui/Icon';

interface Pending {
  resolve: (code: string | null) => void;
  error?: string;
}

/** The authenticator-code prompt the API client opens before a destructive action. */
export function StepUpDialog() {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [code, setCode] = useState('');

  useEffect(() => {
    setStepUpPrompt(
      (error) =>
        new Promise<string | null>((resolve) => {
          setCode('');
          setPending({ resolve, error });
        }),
    );
    return () => setStepUpPrompt(null);
  }, []);

  useEffect(() => {
    const element = dialog.current;
    if (pending && element && !element.open) element.showModal();
    if (!pending && element?.open) element.close();
  }, [pending]);

  const finish = (value: string | null) => {
    pending?.resolve(value);
    setPending(null);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    finish(code.trim());
  };

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby="step-up-title"
      onCancel={(event) => {
        event.preventDefault();
        finish(null);
      }}
    >
      <form className="dialog__body" onSubmit={submit}>
        <div className="dialog__head">
          <span className="dialog__icon tone-maroon">
            <Icon name="shield" size={24} />
          </span>
          <h2 id="step-up-title">{t('admin.mfa.stepUpTitle')}</h2>
        </div>
        <label className="field">
          <span>{t('admin.mfa.code')}</span>
          <input
            className="otp"
            dir="ltr"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            required
            maxLength={6}
            autoFocus
          />
        </label>
        {pending?.error && (
          <p role="alert" className="alert">
            <Icon name="alert" />
            {t(`errors.codes.${pending.error}`, { defaultValue: t('errors.generic') })}
          </p>
        )}
        <div className="dialog__actions">
          <button type="button" className="button button--ghost" onClick={() => finish(null)}>
            {t('admin.mfa.cancel')}
          </button>
          <button type="submit" className="button">
            {t('admin.mfa.confirm')}
          </button>
        </div>
      </form>
    </dialog>
  );
}
