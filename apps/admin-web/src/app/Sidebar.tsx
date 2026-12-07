import { useTranslation } from 'react-i18next';
import { useDashboardCounts } from '../features/dashboard/useDashboardCounts';
import { BrandMark } from '../ui/brand';
import { IconButton } from '../ui/common';
import { Icon, type IconName } from '../ui/Icon';
import { routeHref, routes, type Route } from './routes';

const icons: Record<Route, IconName> = {
  dashboard: 'home',
  employees: 'users',
  departments: 'building',
  challenges: 'flag',
  announcements: 'megaphone',
  badges: 'award',
  kudos: 'clap',
  coins: 'coins',
  support: 'help',
  audit: 'file',
};

export function Sidebar({
  current,
  collapsed,
  onToggle,
}: {
  current: Route;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const { t, i18n } = useTranslation();
  const counts = useDashboardCounts();
  const badge: Partial<Record<Route, number>> = {
    kudos: counts.data?.openKudosReports,
    support: counts.data?.openSupportReports,
  };

  return (
    <nav className="sidebar" aria-label={t('admin.nav.label')}>
      <a className="sidebar__brand" href={routeHref('dashboard')}>
        <BrandMark />
      </a>
      {routes.map((route) => {
        const count = badge[route];
        return (
          <a
            key={route}
            href={routeHref(route)}
            className="sidebar__link"
            aria-current={route === current ? 'page' : undefined}
            title={collapsed ? t(`admin.nav.${route}`) : undefined}
          >
            <Icon name={icons[route]} size={22} />
            <span className="sidebar__label">{t(`admin.nav.${route}`)}</span>
            {count ? (
              <span className="sidebar__badge num" aria-label={t('admin.shell.open', { count })}>
                {count.toLocaleString(i18n.language)}
              </span>
            ) : null}
          </a>
        );
      })}
      <span className="sidebar__spacer" />
      <IconButton
        className="collapse-toggle"
        icon={collapsed ? 'arrowRight' : 'back'}
        label={t(collapsed ? 'admin.shell.expand' : 'admin.shell.collapse')}
        onClick={onToggle}
      />
    </nav>
  );
}
