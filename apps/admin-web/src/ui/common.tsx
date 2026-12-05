import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useErrorMessage } from '../lib/useErrorMessage';
import { Icon, type IconName } from './Icon';

export type Tone = 'maroon' | 'gold' | 'success' | 'blue' | 'danger' | 'neutral';

export function PageHead({
  icon,
  title,
  count,
  children,
}: {
  icon: IconName;
  title: string;
  count?: number;
  children?: ReactNode;
}) {
  const { i18n } = useTranslation();
  return (
    <header className="page-head">
      <div className="page-head__title">
        <span className="page-head__icon">
          <Icon name={icon} size={22} />
        </span>
        <h1>{title}</h1>
        {count !== undefined && (
          <span className="page-head__count num">{count.toLocaleString(i18n.language)}</span>
        )}
      </div>
      {children}
    </header>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** Read by screen readers and shown as a tooltip. */
  label: string;
  variant?: 'plain' | 'outlined' | 'danger';
  small?: boolean;
}

export function IconButton({
  icon,
  label,
  variant = 'plain',
  small,
  className,
  ...rest
}: IconButtonProps) {
  const classes = [
    'icon-button',
    variant === 'outlined' ? 'icon-button--outlined' : '',
    variant === 'danger' ? 'icon-button--danger' : '',
    small ? 'icon-button--sm' : '',
    className ?? '',
  ];
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={classes.filter(Boolean).join(' ')}
      {...rest}
    >
      <Icon name={icon} size={small ? 18 : 20} />
    </button>
  );
}

export function Chip({
  tone,
  children,
  plain,
}: {
  tone: Tone;
  children: ReactNode;
  plain?: boolean;
}) {
  return <span className={`chip tone-${tone}${plain ? ' chip--plain' : ''}`}>{children}</span>;
}

export function EmptyState({ icon, title }: { icon: IconName; title: string }) {
  return (
    <div className="empty">
      <span className="empty__art">
        <Icon name={icon} size={32} />
      </span>
      <strong>{title}</strong>
    </div>
  );
}

export function Skeleton({
  width = '100%',
  height = 14,
}: {
  width?: number | string;
  height?: number;
}) {
  return <span className="skeleton" style={{ width, height }} aria-hidden="true" />;
}

/** Placeholder rows for a table while it loads. */
export function SkeletonRows({ columns, rows = 6 }: { columns: number; rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} aria-hidden="true">
          {Array.from({ length: columns }, (_, c) => (
            <td key={c}>
              {c === 0 ? (
                <span className="person">
                  <Skeleton width={36} height={36} />
                  <Skeleton width={140} />
                </span>
              ) : (
                <Skeleton width={c === columns - 1 ? 60 : '70%'} />
              )}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function SkeletonCards({ count = 6, height = 220 }: { count?: number; height?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} height={height} />
      ))}
    </>
  );
}

export function ErrorAlert({ error }: { error: unknown }) {
  const errorMessage = useErrorMessage();
  if (!error) return null;
  return (
    <p role="alert" className="alert">
      <Icon name="alert" />
      {errorMessage(error)}
    </p>
  );
}

export function SearchInput({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <div className="search">
      <Icon name="search" size={18} />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function Segments<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const { i18n } = useTranslation();
  return (
    <div className="segments" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="segment"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.count !== undefined && o.count > 0 && (
            <span className="segment__count num">{o.count.toLocaleString(i18n.language)}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <span className="switch" title={label}>
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span />
    </span>
  );
}
