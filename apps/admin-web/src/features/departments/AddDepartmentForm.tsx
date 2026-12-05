import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorAlert } from '../../ui/common';
import { useFeedback } from '../../ui/feedback';
import { useAddDepartment } from './departmentsApi';

export function AddDepartmentForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { toast } = useFeedback();
  const addDepartment = useAddDepartment();
  const [name, setName] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    addDepartment.mutate(name.trim(), {
      onSuccess: () => {
        toast(t('admin.departments.added'));
        onDone();
      },
    });
  };

  return (
    <form className="dialog__body" onSubmit={submit}>
      <label className="field">
        <span>{t('admin.departments.name')}</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
          minLength={2}
          maxLength={100}
        />
      </label>
      <ErrorAlert error={addDepartment.error} />
      <div className="dialog__actions">
        <button type="button" className="button button--ghost" onClick={onDone}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="button" disabled={addDepartment.isPending}>
          {addDepartment.isPending ? t('common.saving') : t('admin.departments.add')}
        </button>
      </div>
    </form>
  );
}
