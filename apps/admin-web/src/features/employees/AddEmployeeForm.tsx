import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorAlert } from '../../ui/common';
import { useFeedback } from '../../ui/feedback';
import { DepartmentSelect } from './DepartmentSelect';
import { useAddEmployee, type NewEmployee } from './employeesApi';

const emptyEmployee = {
  employeeId: '',
  fullName: '',
  workEmail: '',
  departmentId: '',
} satisfies Record<keyof NewEmployee, string>;

export function AddEmployeeForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { toast } = useFeedback();
  const addEmployee = useAddEmployee();
  const [employee, setEmployee] = useState(emptyEmployee);

  const update = (field: keyof NewEmployee) => (value: string) =>
    setEmployee((current) => ({ ...current, [field]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    addEmployee.mutate(
      { ...employee, workEmail: employee.workEmail.trim() || null },
      {
        onSuccess: () => {
          toast(t('admin.employees.added'));
          onDone();
        },
      },
    );
  };

  const ids = useId();

  return (
    <form className="dialog__body" onSubmit={submit}>
      <div className="form-grid">
        <label className="field" htmlFor={`${ids}-id`}>
          <span>{t('admin.employees.employeeId')}</span>
          <input
            id={`${ids}-id`}
            value={employee.employeeId}
            onChange={(e) => update('employeeId')(e.target.value)}
            required
            autoFocus
            maxLength={20}
            pattern="[A-Za-z0-9\-]+"
            dir="ltr"
          />
        </label>
        <label className="field" htmlFor={`${ids}-name`}>
          <span>{t('admin.employees.fullName')}</span>
          <input
            id={`${ids}-name`}
            value={employee.fullName}
            onChange={(e) => update('fullName')(e.target.value)}
            required
            minLength={2}
            maxLength={200}
          />
        </label>
      </div>
      <label className="field" htmlFor={`${ids}-email`}>
        <span>
          {t('admin.employees.workEmail')} <span className="muted">{t('admin.form.optional')}</span>
        </span>
        <input
          id={`${ids}-email`}
          type="email"
          value={employee.workEmail}
          onChange={(e) => update('workEmail')(e.target.value)}
          placeholder={t('admin.employees.emailAtSignUp')}
          maxLength={254}
          dir="ltr"
        />
      </label>
      {/* A div, not a label: a label around the picker's button re-clicks it and shuts the menu. */}
      <div className="field">
        <span>{t('admin.employees.department')}</span>
        <DepartmentSelect
          label={t('admin.employees.department')}
          emptyLabel={t('admin.employees.chooseDepartment')}
          value={employee.departmentId}
          onChange={update('departmentId')}
          required
        />
      </div>
      <ErrorAlert error={addEmployee.error} />
      <div className="dialog__actions">
        <button type="button" className="button button--ghost" onClick={onDone}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="button" disabled={addEmployee.isPending}>
          {addEmployee.isPending ? t('common.saving') : t('admin.employees.add')}
        </button>
      </div>
    </form>
  );
}
