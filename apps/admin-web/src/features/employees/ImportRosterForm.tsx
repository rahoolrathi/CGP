import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Chip, ErrorAlert } from '../../ui/common';
import { useFeedback } from '../../ui/feedback';
import { Icon } from '../../ui/Icon';
import { useImportRoster } from './employeesApi';

export function ImportRosterForm({ onDone }: { onDone: () => void }) {
  const { t, i18n } = useTranslation();
  const { toast } = useFeedback();
  const importRoster = useImportRoster();
  const [file, setFile] = useState<File | null>(null);
  const result = importRoster.data;
  const n = (value: number) => value.toLocaleString(i18n.language);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!file) return;
    importRoster.mutate(file, {
      // A clean import closes the sheet with a summary; row errors stay open so they can be read.
      onSuccess: (done) => {
        if (done.errors.length > 0) return;
        toast(
          t('admin.employees.import.result', {
            added: n(done.added),
            skipped: n(done.skipped),
            departments: n(done.departmentsCreated),
          }),
        );
        onDone();
      },
    });
  };

  return (
    <form className="dialog__body" onSubmit={submit}>
      <label className="drop">
        <span className="kpi__icon tone-maroon">
          <Icon name="file" size={24} />
        </span>
        <span className="person__text">
          <strong className="person__name">
            {file ? file.name : t('admin.employees.import.choose')}
          </strong>
          <span className="person__sub" dir="ltr">
            employeeId, fullName, department, workEmail?
          </span>
        </span>
        <input
          type="file"
          accept=".csv,text/csv"
          required
          className="visually-hidden"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </label>

      <ErrorAlert error={importRoster.error} />

      {result && (
        <div className="import-result" aria-live="polite">
          <div className="stat-row">
            <Chip tone="success">
              {t('admin.employees.import.added')} {n(result.added)}
            </Chip>
            <Chip tone="neutral">
              {t('admin.employees.import.skipped')} {n(result.skipped)}
            </Chip>
            <Chip tone="blue">
              {t('admin.employees.import.newDepartments')} {n(result.departmentsCreated)}
            </Chip>
          </div>
          {result.errors.length > 0 && (
            <ul>
              {result.errors.map((error) => (
                <li key={error.row}>
                  {t('admin.employees.import.rowError', {
                    row: error.row,
                    message: t(`errors.codes.${error.code}`, { defaultValue: error.code }),
                  })}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="dialog__actions">
        <button type="button" className="button button--ghost" onClick={onDone}>
          {result ? t('common.done') : t('common.cancel')}
        </button>
        {!result && (
          <button type="submit" className="button" disabled={!file || importRoster.isPending}>
            <Icon name="arrowIn" size={18} />
            {importRoster.isPending ? t('common.saving') : t('admin.employees.import.upload')}
          </button>
        )}
      </div>
    </form>
  );
}
