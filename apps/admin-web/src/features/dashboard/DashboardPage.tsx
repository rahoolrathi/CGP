import { useTranslation } from 'react-i18next';
import { useErrorMessage } from '../../lib/useErrorMessage';
import { useDashboardCounts, type DashboardCounts } from './useDashboardCounts';
import { useSystemInfo } from './useSystemInfo';

const stats: (keyof DashboardCounts)[] = [
  'employees',
  'accounts',
  'syncedToday',
  'stepsToday',
  'activeChallenges',
  'kudosThisWeek',
  'openKudosReports',
  'openSupportReports',
  'flaggedDays',
];

export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const errorMessage = useErrorMessage();
  const { data, isPending, isError } = useSystemInfo();
  const counts = useDashboardCounts();

  const status = isPending
    ? t('common.loading')
    : isError
      ? t('admin.apiStatus.unavailable')
      : t('admin.apiStatus.healthy');

  return (
    <section className="page">
      <h1>{t('admin.dashboard.title')}</h1>
      <p className="muted">{t('admin.dashboard.subtitle')}</p>

      <div className="card" aria-live="polite">
        <span className="muted">{t('admin.apiStatus.label')}</span>
        <strong data-state={isError ? 'error' : isPending ? 'pending' : 'ok'}>{status}</strong>
        {data && <span className="muted">v{data.version}</span>}
      </div>

      {counts.isError && <p className="error">{errorMessage(counts.error)}</p>}
      <div className="stats">
        {stats.map((key) => (
          <div key={key} className="stat">
            <span className="muted">{t(`admin.dashboard.${key}`)}</span>
            <strong>{counts.data ? counts.data[key].toLocaleString(i18n.language) : '—'}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}
