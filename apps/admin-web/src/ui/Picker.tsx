import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';

export interface PickerOption {
  value: string;
  label: string;
  /** Shown before the label, in the list and on the button (e.g. a department tile). */
  leading?: ReactNode;
}

interface PickerProps {
  value: string;
  options: PickerOption[];
  onChange: (value: string) => void;
  label: string;
  /** Shown when no option matches the value. */
  placeholder?: string;
  disabled?: boolean;
  /** 'field' looks like an input; 'pill' sits in toolbars; 'ghost' blends into table rows. */
  variant?: 'field' | 'pill' | 'ghost';
}

const SEARCH_FROM = 8;
const MENU_MAX_HEIGHT = 320;

/**
 * A select replacement: a button that opens a floating, searchable list. Rendered in a portal so
 * table and modal scroll areas never clip it. Inside a modal <dialog> the portal goes into the
 * dialog itself: anything outside a modal dialog is inert and drawn under its top layer. Keyboard: arrows, Home/End, Enter, Escape, typing.
 */
export function Picker({
  value,
  options,
  onChange,
  label,
  placeholder,
  disabled,
  variant = 'field',
}: PickerProps) {
  const { t } = useTranslation();
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [place, setPlace] = useState<{ top: number; left: number; width: number; up: boolean }>();

  const selected = options.find((o) => o.value === value);
  const searchable = options.length >= SEARCH_FROM;
  const shown = query.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
    : options;

  const close = useCallback((focusButton = true) => {
    setOpen(false);
    setQuery('');
    if (focusButton) buttonRef.current?.focus();
  }, []);

  const place_ = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const below = window.innerHeight - rect.bottom;
    const up = below < MENU_MAX_HEIGHT + 16 && rect.top > below;
    const width = Math.max(rect.width, 220);
    // In Arabic the menu lines up with the button's right edge.
    const rtl = document.documentElement.dir === 'rtl';
    const left = rtl ? rect.right - width : rect.left;
    setPlace({
      top: up ? rect.top - 6 : rect.bottom + 6,
      left: Math.max(8, Math.min(left, window.innerWidth - width - 8)),
      width,
      up,
    });
  }, []);

  const openMenu = () => {
    setHost(buttonRef.current?.closest('dialog') ?? null);
    place_();
    const index = options.findIndex((o) => o.value === value);
    setActive(index >= 0 ? index : 0);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    (searchable ? searchRef.current : menuRef.current)?.focus();
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) close(false);
    };
    const onMove = () => place_();
    document.addEventListener('mousedown', onDown);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [open, searchable, close, place_]);

  useEffect(() => {
    menuRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const choose = (option: PickerOption | undefined) => {
    if (!option) return;
    if (option.value !== value) onChange(option.value);
    close();
  };

  const onKey = (event: KeyboardEvent) => {
    const last = shown.length - 1;
    const keys: Record<string, () => void> = {
      ArrowDown: () => setActive((i) => Math.min(last, i + 1)),
      ArrowUp: () => setActive((i) => Math.max(0, i - 1)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => choose(shown[active]),
      Escape: () => close(),
      Tab: () => close(false),
    };
    const run = keys[event.key];
    if (run) {
      if (event.key !== 'Tab') event.preventDefault();
      // Escape closes only the menu, not the dialog around it.
      if (event.key === 'Escape') event.stopPropagation();
      run();
    } else if (!searchable && event.key.length === 1) {
      const from = (active + 1) % Math.max(1, shown.length);
      const order = [...shown.slice(from), ...shown.slice(0, from)];
      const hit = order.find((o) => o.label.toLowerCase().startsWith(event.key.toLowerCase()));
      if (hit) setActive(shown.indexOf(hit));
    }
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={`dropdown dropdown--${variant}`}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={(event) => {
          if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
            event.preventDefault();
            openMenu();
          }
        }}
      >
        {selected?.leading}
        <span className={`dropdown__value${selected ? '' : ' dropdown__value--empty'}`}>
          {selected?.label ?? placeholder ?? label}
        </span>
        <Icon name="chevronDown" size={16} className="dropdown__chevron" />
      </button>
      {open &&
        place &&
        createPortal(
          <div
            ref={menuRef}
            className={`dropdown-menu${place.up ? ' dropdown-menu--up' : ''}`}
            style={{
              top: place.up ? undefined : place.top,
              bottom: place.up ? window.innerHeight - place.top : undefined,
              left: place.left,
              minWidth: place.width,
            }}
            tabIndex={-1}
            onKeyDown={onKey}
          >
            {searchable && (
              <div className="dropdown-menu__search">
                <Icon name="search" size={16} />
                <input
                  ref={searchRef}
                  value={query}
                  placeholder={t('common.search')}
                  aria-label={t('common.search')}
                  aria-controls={`${id}-list`}
                  aria-activedescendant={shown[active] ? `${id}-${active}` : undefined}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setActive(0);
                  }}
                />
              </div>
            )}
            <div
              id={`${id}-list`}
              role="listbox"
              aria-label={label}
              className="dropdown-menu__list"
              aria-activedescendant={shown[active] ? `${id}-${active}` : undefined}
            >
              {shown.map((option, index) => (
                <div
                  key={option.value}
                  id={`${id}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={option.value === value}
                  className={`dropdown-menu__option${index === active ? ' is-active' : ''}`}
                  onMouseEnter={() => setActive(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(option)}
                >
                  {option.leading}
                  <span className="dropdown-menu__label">{option.label}</span>
                  {option.value === value && (
                    <Icon name="tick" size={16} className="dropdown-menu__tick" />
                  )}
                </div>
              ))}
              {shown.length === 0 && (
                <div className="dropdown-menu__empty">{t('common.noResults')}</div>
              )}
            </div>
          </div>,
          host ?? document.body,
        )}
    </>
  );
}
