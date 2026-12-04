import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useErrorMessage } from '../../lib/useErrorMessage';
import { useSignIn } from './authApi';

export function SignInPage() {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const signIn = useSignIn();
  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    signIn.mutate({ employeeId: employeeId.trim(), password });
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
