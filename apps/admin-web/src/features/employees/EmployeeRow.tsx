import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../lib/format';
import { Chip, IconButton } from '../../ui/common';
import { Icon } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';
import { useFeedback } from '../../ui/feedback';
import { Person } from '../../ui/people';
import { DepartmentSelect } from './DepartmentSelect';
import { EditEmailForm } from './EditEmailForm';
import { useSession } from '../auth/authApi';
import { useChangeDepartment, useDeleteEmployee, useSetAdmin, type Employee } from './employeesApi';

export function EmployeeRow({
  employee,
  onError,
}: {
  employee: Employee;
  onError: (error: unknown) => void;
}) {
  const { t, i18n } = useTranslation();
  const { confirm, toast } = useFeedback();
  const changeDepartment = useChangeDepartment();
  const deleteEmployee = useDeleteEmployee();
  const setAdmin = useSetAdmin();
  const session = useSession();
  const isMe = session.data?.employee.id === employee.id;
  const [editingEmail, setEditingEmail] = useState(false);
  const busy = changeDepartment.isPending || deleteEmployee.isPending || setAdmin.isPending;

  const toggleAdmin = async () => {
    const admin = !employee.isAdmin;
    const answer = await confirm({
      title: t(admin ? 'admin.employees.confirmMakeAdmin' : 'admin.employees.confirmRemoveAdmin', {
        name: employee.fullName,
      }),
      icon: 'shield',
      body: admin
        ? t(
            employee.hasAccount
              ? 'admin.employees.makeAdminHint'
              : 'admin.employees.makeAdminLaterHint',
          )
        : undefined,
      confirmLabel: t(admin ? 'admin.employees.makeAdmin' : 'admin.employees.removeAdmin'),
      danger: !admin,
    });
    if (answer.ok) {
      setAdmin.mutate(
        { id: employee.id, admin },
        {
          onError,
          onSuccess: () =>
            toast(t(admin ? 'admin.employees.adminAdded' : 'admin.employees.adminRemoved')),
        },
      );
    }
  };

  const move = (departmentId: string) => {
    if (departmentId && departmentId !== employee.departmentId) {
      changeDepartment.mutate(
        { id: employee.id, departmentId },
        { onError, onSuccess: () => toast(t('admin.employees.moved')) },
      );
    }
  };

  const remove = async () => {
    const answer = await confirm({
      title: t('admin.employees.confirmDelete', {
        name: employee.fullName,
        id: employee.employeeId,
      }),
      confirmLabel: t('common.delete'),
      danger: true,
    });
    if (answer.ok) {
      deleteEmployee.mutate(employee.id, {
        onError,
        onSuccess: () => toast(t('admin.employees.deleted')),
      });
    }
  };

  return (
    <tr>
      <td className="cell-main">
        <span className="cell-status">
          <Person id={employee.id} name={employee.fullName} sub={employee.employeeId} />
          {employee.isAdmin ? <Chip tone="maroon">{t('admin.employees.adminBadge')}</Chip> : null}
        </span>
        <span className="narrow-only muted" dir="ltr">
          {employee.workEmail ?? t('admin.employees.emailAtSignUp')}
        </span>
      </td>
      <td dir={employee.workEmail ? 'ltr' : undefined} className="muted col-email">
        {employee.workEmail ?? t('admin.employees.emailAtSignUp')}
      </td>
      <td data-label={t('admin.employees.department')}>
        <DepartmentSelect
          label={t('admin.employees.department')}
          emptyLabel={employee.departmentName}
          value={employee.departmentId}
          onChange={move}
          disabled={busy}
          required
          variant="ghost"
        />
      </td>
      <td data-label={t('admin.employees.status.label')}>
        {employee.hasAccount ? (
          <span className="cell-status">
            <Chip tone="success">{t('admin.employees.status.joined')}</Chip>
            {employee.activeDevices > 0 ? (
              <span
                className="device-count"
                title={t('admin.employees.devices', { count: employee.activeDevices })}
                aria-label={t('admin.employees.devices', { count: employee.activeDevices })}
              >
                <Icon name="phone" size={14} />
                {employee.activeDevices}
              </span>
            ) : null}
          </span>
        ) : (
          <Chip tone="neutral">{t('admin.employees.status.pending')}</Chip>
        )}
      </td>
      <td className="muted num col-added">{formatDate(employee.createdAt, i18n.language)}</td>
      <td className="actions">
        <IconButton
          icon="pencil"
          variant="plain"
          small
          label={t('admin.employees.editEmail')}
          onClick={() => setEditingEmail(true)}
          disabled={busy}
        />
        {editingEmail ? (
          <Modal
            title={t('admin.employees.editEmail')}
            icon="mail"
            onClose={() => setEditingEmail(false)}
          >
            <EditEmailForm employee={employee} onDone={() => setEditingEmail(false)} />
          </Modal>
        ) : null}
        {isMe ? null : (
          <IconButton
            icon="shield"
            variant={employee.isAdmin ? 'outlined' : 'plain'}
            small
            label={t(
              employee.isAdmin ? 'admin.employees.removeAdmin' : 'admin.employees.makeAdmin',
            )}
            onClick={() => void toggleAdmin()}
            disabled={busy}
          />
        )}
        <IconButton
          icon="trash"
          variant="danger"
          small
          label={t('common.delete')}
          onClick={() => void remove()}
          disabled={busy}
        />
      </td>
    </tr>
  );
}
