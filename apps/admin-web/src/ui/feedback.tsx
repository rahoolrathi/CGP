import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, type IconName } from './Icon';

interface ConfirmOptions {
  title: string;
  body?: string;
  confirmLabel: string;
  icon?: IconName;
  danger?: boolean;
  /** Ask for a short reason (for example, why a post is taken down). */
  reason?: { label: string; minLength: number };
}

export interface ConfirmResult {
  ok: boolean;
  reason: string;
}

type ToastKind = 'success' | 'error';

interface Feedback {
  confirm: (options: ConfirmOptions) => Promise<ConfirmResult>;
  toast: (message: string, kind?: ToastKind) => void;
}

const FeedbackContext = createContext<Feedback | null>(null);

interface Pending extends ConfirmOptions {
  resolve: (result: ConfirmResult) => void;
}

/** One confirm dialog and a toast stack for the whole admin web. */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [toasts, setToasts] = useState<{ id: number; message: string; kind: ToastKind }[]>([]);
  const nextId = useRef(0);

  const toast = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = (nextId.current += 1);
    setToasts((current) => [...current.slice(-2), { id, message, kind }]);
    window.setTimeout(() => setToasts((current) => current.filter((t) => t.id !== id)), 3500);
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<ConfirmResult>((resolve) => setPending({ ...options, resolve })),
    [],
  );

  const value = useMemo(() => ({ confirm, toast }), [confirm, toast]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      {pending && (
        <ConfirmDialog
          options={pending}
          onClose={(result) => {
            pending.resolve(result);
            setPending(null);
          }}
        />
      )}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.kind}`}>
            <span className="toast__icon">
              <Icon name={t.kind === 'success' ? 'tick' : 'alert'} size={18} />
            </span>
            {t.message}
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}

function ConfirmDialog({
  options,
  onClose,
}: {
  options: ConfirmOptions;
  onClose: (result: ConfirmResult) => void;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState('');

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onClose({ ok: true, reason: reason.trim() });
  };

  const tone = options.danger ? 'tone-danger' : 'tone-maroon';

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby="confirm-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose({ ok: false, reason: '' });
      }}
    >
      <form className="dialog__body" onSubmit={submit}>
        <div className="dialog__head">
          <span className={`dialog__icon ${tone}`}>
            <Icon name={options.icon ?? (options.danger ? 'trash' : 'help')} size={24} />
          </span>
          <h2 id="confirm-title">{options.title}</h2>
        </div>
        {options.body && <p className="muted">{options.body}</p>}
        {options.reason && (
          <label className="field">
            <span>{options.reason.label}</span>
            <textarea
              rows={3}
              value={reason}
              required
              minLength={options.reason.minLength}
              maxLength={300}
              autoFocus
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
        )}
        <div className="dialog__actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={() => onClose({ ok: false, reason: '' })}
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            className={`button${options.danger ? ' button--danger' : ''}`}
            autoFocus={!options.reason}
          >
            {options.confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function useFeedback() {
  const context = useContext(FeedbackContext);
  if (!context) throw new Error('useFeedback must be used inside FeedbackProvider');
  return context;
}
