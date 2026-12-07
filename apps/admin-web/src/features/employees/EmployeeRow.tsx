import { useTranslation } from 'react-i18next';
import { formatDate } from '../../lib/format';
import { Chip, IconButton } from '../../ui/common';
import { Icon } from '../../ui/Icon';
import { useFeedback } from '../../ui/feedback';
import { DepartmentTile, Person } from '../../ui/people';
import { DepartmentSelect } from './DepartmentSelect';
import { useChangeDepartment, useDeleteEmployee, type Employee } from './employeesApi';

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
  const busy = changeDepartment.isPending || deleteEmployee.isPending;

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
      <td>
        <Person id={employee.id} name={employee.fullName} sub={employee.employeeId} />
      </td>
      <td dir="ltr" className="muted">
        {employee.workEmail}
      </td>
      <td>
        <span className="cell-select">
          <DepartmentTile id={employee.departmentId} name={employee.departmentName} size={28} />
          <DepartmentSelect
            label={t('admin.employees.department')}
            emptyLabel={employee.departmentName}
            value={employee.departmentId}
            onChange={move}
            disabled={busy}
          />
        </span>
      </td>
      <td>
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
      <td className="muted num">{formatDate(employee.createdAt, i18n.language)}</td>
      <td className="actions">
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
