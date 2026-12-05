import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from './common';
import { Icon, type IconName } from './Icon';

/** A modal dialog for a form, with a title row and a close button. */
export function Modal({
  title,
  icon,
  wide,
  onClose,
  children,
}: {
  title: string;
  icon: IconName;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={`dialog${wide ? ' dialog--wide' : ''}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="dialog__body">
        <div className="dialog__head">
          <span className="dialog__icon tone-maroon">
            <Icon name={icon} size={24} />
          </span>
          <h2>{title}</h2>
          <IconButton
            icon="close"
            label={t('common.close')}
            className="dialog__close"
            onClick={onClose}
          />
        </div>
        {children}
      </div>
    </dialog>
  );
}
