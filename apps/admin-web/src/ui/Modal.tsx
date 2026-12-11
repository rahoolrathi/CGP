import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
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
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    // showModal focuses the close button; start in the form's first field instead.
    element
      .querySelector<HTMLElement>('input:not([type=file]):not([disabled]), select, textarea')
      ?.focus();
  }, []);

  // Portalled so the dialog never inherits layout or text styles from where it's opened (e.g. a table cell).
  return createPortal(
    <dialog
      ref={dialog}
      className={`dialog dialog--modal${wide ? ' dialog--wide' : ''}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="dialog__frame">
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
        {/* Only the content scrolls; the title row stays put, like an iOS sheet. */}
        <div className="dialog__scroll">{children}</div>
      </div>
    </dialog>,
    document.body,
  );
}
