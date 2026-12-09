import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSession, useSignOut } from '../features/auth/authApi';
import { setPendingSearch } from '../lib/globalSearch';
import { changeLanguage, currentLanguage } from '../lib/i18n';
import { preferences } from '../lib/preferences';
import { useTheme } from '../theme/ThemeProvider';
import { IconButton } from '../ui/common';
import { Icon } from '../ui/Icon';
import { Avatar } from '../ui/people';
import { routeHref, type Route } from './routes';
import { Sidebar } from './Sidebar';

export function AppShell({ route, children }: { route: Route; children: ReactNode }) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(() => preferences.get('sidebar') === 'collapsed');
  // On phones the sidebar is a drawer; it closes whenever the page changes.
  const [drawer, setDrawer] = useState(false);
  const [drawerRoute, setDrawerRoute] = useState(route);
  if (drawerRoute !== route) {
    setDrawerRoute(route);
    setDrawer(false);
  }

  useEffect(() => {
    if (!drawer) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setDrawer(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawer]);

  const toggle = () => {
    setCollapsed((was) => {
      preferences.set('sidebar', was ? 'open' : 'collapsed');
      return !was;
    });
  };

  return (
    <div className="shell" data-collapsed={collapsed} data-drawer={drawer}>
      <Sidebar current={route} collapsed={collapsed} onToggle={toggle} />
      <button
        type="button"
        className="shell__scrim"
        aria-label={t('admin.shell.closeMenu')}
        tabIndex={drawer ? 0 : -1}
        onClick={() => setDrawer(false)}
      />
      <div className="shell__column">
        <TopBar onMenu={() => setDrawer(true)} />
        <main className="shell__main" id="main">
          {children}
        </main>
      </div>
    </div>
  );
}

function TopBar({ onMenu }: { onMenu: () => void }) {
  const { t, i18n } = useTranslation();
  const { scheme, setPreference } = useTheme();
  const language = currentLanguage(i18n.language);
  const [query, setQuery] = useState('');

  const search = (event: FormEvent) => {
    event.preventDefault();
    const text = query.trim();
    setPendingSearch(text);
    setQuery('');
    if (window.location.hash === routeHref('employees')) {
      window.dispatchEvent(new CustomEvent('cgb:search', { detail: text }));
    } else {
      window.location.hash = routeHref('employees');
    }
  };

  return (
    <header className="topbar">
      <IconButton
        className="topbar__menu"
        icon="menu"
        label={t('admin.shell.openMenu')}
        variant="outlined"
        onClick={onMenu}
      />
      <form className="topbar__search" role="search" onSubmit={search}>
        <Icon name="search" size={18} />
        <input
          type="search"
          aria-label={t('admin.shell.search')}
          placeholder={t('admin.shell.search')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </form>
      <div className="topbar__end">
        <button
          type="button"
          className="lang-toggle"
          aria-label={t('common.language')}
          title={t(`settings.languages.${language === 'ar' ? 'en' : 'ar'}`)}
          onClick={() => void changeLanguage(language === 'ar' ? 'en' : 'ar')}
        >
          {language === 'ar' ? 'EN' : 'ع'}
        </button>
        <IconButton
          icon={scheme === 'dark' ? 'sun' : 'moon'}
          label={t(`settings.themes.${scheme === 'dark' ? 'light' : 'dark'}`)}
          variant="outlined"
          onClick={() => setPreference(scheme === 'dark' ? 'light' : 'dark')}
        />
        <UserMenu />
      </div>
    </header>
  );
}

function UserMenu() {
  const { t } = useTranslation();
  const session = useSession();
  const signOut = useSignOut();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const employee = session.data?.employee;

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !box.current?.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  if (!employee) return null;

  return (
    <div className="user" ref={box}>
      <button
        type="button"
        className="user__button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={employee.fullName}
        onClick={() => setOpen((v) => !v)}
      >
        <Avatar id={employee.id} name={employee.fullName} size={34} />
        <span className="user__name">{employee.fullName}</span>
        <Icon name="chevron" size={16} className="user__chevron" />
      </button>
      {open && (
        <div className="menu" role="menu">
          <div className="menu__head">
            <Avatar id={employee.id} name={employee.fullName} size={44} />
            <div>
              <strong>{employee.fullName}</strong>
              <span className="muted">{employee.employeeId}</span>
            </div>
          </div>
          <button
            type="button"
            role="menuitem"
            className="menu__item"
            disabled={signOut.isPending}
            onClick={() => signOut.mutate()}
          >
            <Icon name="logout" size={18} />
            {t('admin.signIn.signOut')}
          </button>
        </div>
      )}
    </div>
  );
}
