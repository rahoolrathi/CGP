import { useTranslation } from 'react-i18next';
import { DepartmentTile } from '../../ui/people';
import { Picker } from '../../ui/Picker';
import { useDepartments } from '../departments/departmentsApi';

interface DepartmentSelectProps {
  value: string;
  onChange: (departmentId: string) => void;
  /** Text for the empty option, for example "All departments". */
  emptyLabel: string;
  label: string;
  /** When set, the empty option is not offered: a department must be picked. */
  required?: boolean;
  disabled?: boolean;
  variant?: 'field' | 'pill' | 'ghost';
}

export function DepartmentSelect({
  value,
  onChange,
  emptyLabel,
  label,
  required,
  disabled,
  variant = 'field',
}: DepartmentSelectProps) {
  const { t } = useTranslation();
  const departments = useDepartments();
  const options = (departments.data ?? []).map((d) => ({
    value: d.id,
    label: d.name,
    leading: <DepartmentTile id={d.id} name={d.name} size={24} />,
  }));

  return (
    <Picker
      label={label}
      value={value}
      onChange={onChange}
      variant={variant}
      disabled={disabled ?? departments.isPending}
      placeholder={departments.isPending ? t('common.loading') : emptyLabel}
      options={required ? options : [{ value: '', label: emptyLabel }, ...options]}
    />
  );
}
