import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorAlert } from '../../ui/common';
import { useFeedback } from '../../ui/feedback';
import { useChangeWorkEmail, type Employee } from './employeesApi';

export function EditEmailForm({ employee, onDone }: { employee: Employee; onDone: () => void }) {
  const { t } = useTranslation();
  const { toast } = useFeedback();
  const changeWorkEmail = useChangeWorkEmail();
  const [workEmail, setWorkEmail] = useState(employee.workEmail ?? '');
  const ids = useId();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    changeWorkEmail.mutate(
      { id: employee.id, workEmail: workEmail.trim() || null },
      {
        onSuccess: () => {
          toast(t('admin.employees.emailChanged'));
          onDone();
        },
      },
    );
  };

  return (
    <form className="dialog__body" onSubmit={submit}>
      <p className="muted">
        {employee.fullName} · <span dir="ltr">{employee.employeeId}</span>
      </p>
      <label className="field" htmlFor={`${ids}-email`}>
        <span>
          {t('admin.employees.workEmail')}
          {employee.hasAccount ? null : (
            <>
              {' '}
              <span className="muted">{t('admin.form.optional')}</span>
            </>
          )}
        </span>
        <input
          id={`${ids}-email`}
          type="email"
          value={workEmail}
          onChange={(e) => setWorkEmail(e.target.value)}
          placeholder={employee.hasAccount ? undefined : t('admin.employees.emailAtSignUp')}
          required={employee.hasAccount}
          maxLength={254}
          dir="ltr"
        />
      </label>
      <p className="muted">
        {t(employee.hasAccount ? 'admin.employees.editEmailJoinedHint' : 'admin.employees.editEmailHint')}
      </p>
      <ErrorAlert error={changeWorkEmail.error} />
      <div className="dialog__actions">
        <button type="button" className="button button--ghost" onClick={onDone}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="button" disabled={changeWorkEmail.isPending}>
          {changeWorkEmail.isPending ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </form>
  );
}
