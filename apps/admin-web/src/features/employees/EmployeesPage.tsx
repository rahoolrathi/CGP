import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { takePendingSearch } from '../../lib/globalSearch';
import { useDebouncedValue } from '../../lib/useDebouncedValue';
import {
  EmptyState,
  ErrorAlert,
  IconButton,
  PageHead,
  SearchInput,
  SkeletonRows,
} from '../../ui/common';
import { Icon } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';
import { AddEmployeeForm } from './AddEmployeeForm';
import { DepartmentSelect } from './DepartmentSelect';
import { EmployeeRow } from './EmployeeRow';
import { ImportRosterForm } from './ImportRosterForm';
import { pageSize, useEmployees } from './employeesApi';

export function EmployeesPage() {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState(takePendingSearch);
  const [departmentId, setDepartmentId] = useState('');
  const [page, setPage] = useState(1);
  const [rowError, setRowError] = useState<unknown>(null);
  const [dialog, setDialog] = useState<'add' | 'import' | null>(null);

  useEffect(() => {
    const onSearch = (event: Event) => {
      setSearch(
        event instanceof CustomEvent && typeof event.detail === 'string' ? event.detail : '',
      );
      setPage(1);
    };
    window.addEventListener('cgb:search', onSearch);
    return () => window.removeEventListener('cgb:search', onSearch);
  }, []);

  const debouncedSearch = useDebouncedValue(search);
  const employees = useEmployees({ search: debouncedSearch, departmentId, page });
  const total = employees.data?.totalCount ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const n = (value: number) => value.toLocaleString(i18n.language);

  return (
    <section className="page">
      <PageHead
        icon="users"
        title={t('admin.employees.title')}
        count={employees.data ? total : undefined}
      >
        <div className="form-row">
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setDialog('import')}
          >
            <Icon name="arrowIn" size={18} />
            {t('admin.employees.import.button')}
          </button>
          <button type="button" className="button" onClick={() => setDialog('add')}>
            <Icon name="plus" size={18} />
            {t('admin.employees.add')}
          </button>
        </div>
      </PageHead>

      <div className="toolbar">
        <SearchInput
          label={t('admin.employees.search')}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
        <DepartmentSelect
          label={t('admin.employees.department')}
          emptyLabel={t('admin.employees.allDepartments')}
          variant="pill"
          value={departmentId}
          onChange={(id) => {
            setDepartmentId(id);
            setPage(1);
          }}
        />
      </div>

      <ErrorAlert error={rowError ?? employees.error} />

      <div className="table-wrap">
        <table className="table table--responsive">
          <thead>
            <tr>
              <th>{t('admin.employees.fullName')}</th>
              <th className="col-email">{t('admin.employees.workEmail')}</th>
              <th>{t('admin.employees.department')}</th>
              <th>{t('admin.employees.status.label')}</th>
              <th className="col-added">{t('admin.departments.created')}</th>
              <th>
                <span className="visually-hidden">{t('common.delete')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {employees.isPending ? (
              <SkeletonRows columns={6} />
            ) : (
              employees.data?.items.map((employee) => (
                <EmployeeRow key={employee.id} employee={employee} onError={setRowError} />
              ))
            )}
          </tbody>
        </table>
        {employees.data?.items.length === 0 && (
          <EmptyState icon="users" title={t('admin.employees.empty')} />
        )}
      </div>

      {pages > 1 && (
        <nav
          className="pager"
          aria-label={t('admin.employees.page', { page: n(page), pages: n(pages) })}
        >
          <IconButton
            icon="back"
            variant="outlined"
            label={t('common.previous')}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          />
          <span className="num">
            {n(page)} / {n(pages)}
          </span>
          <IconButton
            icon="arrowRight"
            variant="outlined"
            label={t('common.next')}
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
          />
        </nav>
      )}

      {dialog === 'add' && (
        <Modal title={t('admin.employees.add')} icon="user" onClose={() => setDialog(null)}>
          <AddEmployeeForm onDone={() => setDialog(null)} />
        </Modal>
      )}
      {dialog === 'import' && (
        <Modal
          title={t('admin.employees.import.title')}
          icon="arrowIn"
          onClose={() => setDialog(null)}
        >
          <ImportRosterForm onDone={() => setDialog(null)} />
        </Modal>
      )}
    </section>
  );
}
