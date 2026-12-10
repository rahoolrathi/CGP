import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate, formatPercent } from '../../lib/format';
import {
  EmptyState,
  ErrorAlert,
  IconButton,
  PageHead,
  SkeletonCards,
  Switch,
} from '../../ui/common';
import { useFeedback } from '../../ui/feedback';
import { Icon } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';
import { DepartmentTile } from '../../ui/people';
import { AddDepartmentForm } from './AddDepartmentForm';
import {
  useDeleteDepartment,
  useDepartments,
  useSetDepartmentHidden,
  type Department,
} from './departmentsApi';

export function DepartmentsPage() {
  const { t, i18n } = useTranslation();
  const { confirm, toast } = useFeedback();
  const departments = useDepartments();
  const deleteDepartment = useDeleteDepartment();
  const setHidden = useSetDepartmentHidden();
  const [adding, setAdding] = useState(false);
  const list = departments.data ?? [];
  const total = list.reduce((sum, d) => sum + d.employeeCount, 0);
  const largest = Math.max(1, ...list.map((d) => d.employeeCount));

  const remove = async (department: Department) => {
    const answer = await confirm({
      title: t('admin.departments.confirmDelete', { name: department.name }),
      confirmLabel: t('common.delete'),
      danger: true,
    });
    if (answer.ok) {
      deleteDepartment.mutate(department.id, {
        onSuccess: () => toast(t('admin.departments.deleted')),
      });
    }
  };

  return (
    <section className="page">
      <PageHead
        icon="building"
        title={t('admin.departments.title')}
        count={departments.data ? list.length : undefined}
      >
        <button type="button" className="button" onClick={() => setAdding(true)}>
          <Icon name="plus" size={18} />
          {t('admin.departments.add')}
        </button>
      </PageHead>

      <ErrorAlert error={deleteDepartment.error ?? setHidden.error ?? departments.error} />

      {departments.data && list.length === 0 ? (
        <EmptyState icon="building" title={t('admin.departments.empty')} />
      ) : (
        <div className="dept-grid">
          {departments.isPending && <SkeletonCards count={6} height={150} />}
          {[...list]
            .sort((a, b) => b.employeeCount - a.employeeCount)
            .map((department) => (
              <article key={department.id} className="dept">
                <div className="dept__head">
                  <DepartmentTile id={department.id} name={department.name} size={44} />
                  <div className="person__text">
                    <strong className="person__name">{department.name}</strong>
                    <span className="person__sub num">
                      {department.isHidden && (
                        <span className="chip chip--plain">
                          <Icon name="eyeOff" size={12} /> {t('admin.departments.hiddenTag')}
                        </span>
                      )}{' '}
                      {formatDate(department.createdAt, i18n.language)}
                    </span>
                  </div>
                  <Switch
                    checked={department.isHidden}
                    label={t('admin.departments.hide')}
                    disabled={setHidden.isPending}
                    onChange={(hidden) =>
                      setHidden.mutate(
                        { id: department.id, hidden },
                        {
                          onSuccess: () =>
                            toast(
                              t(
                                hidden
                                  ? 'admin.departments.hiddenOn'
                                  : 'admin.departments.hiddenOff',
                              ),
                            ),
                        },
                      )
                    }
                  />
                  <IconButton
                    icon="trash"
                    variant="danger"
                    small
                    label={t('common.delete')}
                    disabled={deleteDepartment.isPending}
                    onClick={() => void remove(department)}
                  />
                </div>
                <div className="dept__stat">
                  <span className="dept__value num">
                    <Icon name="users" size={18} />
                    {department.employeeCount.toLocaleString(i18n.language)}
                  </span>
                  <span className="muted num">
                    {formatPercent(department.employeeCount, total, i18n.language)}
                  </span>
                </div>
                <span className="bar__track" aria-hidden="true">
                  <span
                    className="bar__fill"
                    style={{ width: `${(department.employeeCount / largest) * 100}%` }}
                  />
                </span>
              </article>
            ))}
        </div>
      )}

      {adding && (
        <Modal title={t('admin.departments.add')} icon="building" onClose={() => setAdding(false)}>
          <AddDepartmentForm onDone={() => setAdding(false)} />
        </Modal>
      )}
    </section>
  );
}
