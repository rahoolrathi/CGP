import { useTranslation } from 'react-i18next';
import { routeHref, type Route } from '../../app/routes';
import { formatCompact, formatDay, formatNumber, formatPercent } from '../../lib/format';
import { AreaChart } from '../../ui/charts';
import { Chip, EmptyState, ErrorAlert, PageHead, Skeleton, type Tone } from '../../ui/common';
import { Icon, type IconName } from '../../ui/Icon';
import { DepartmentTile } from '../../ui/people';
import { useDashboardCounts, type DashboardCounts } from './useDashboardCounts';
import { useDashboardTrends, type DashboardTrends } from './useDashboardTrends';
import { useSystemInfo } from './useSystemInfo';

interface Kpi {
  key: keyof DashboardCounts;
  icon: IconName;
  tone: Tone;
  route: Route;
}

const kpis: Kpi[] = [
  { key: 'employees', icon: 'users', tone: 'maroon', route: 'employees' },
  { key: 'accounts', icon: 'idCard', tone: 'success', route: 'employees' },
  { key: 'activeChallenges', icon: 'flag', tone: 'gold', route: 'challenges' },
  { key: 'kudosThisWeek', icon: 'clap', tone: 'blue', route: 'kudos' },
];

const attention: Kpi[] = [
  { key: 'openKudosReports', icon: 'flag', tone: 'danger', route: 'kudos' },
  { key: 'openSupportReports', icon: 'help', tone: 'gold', route: 'support' },
  { key: 'flaggedDays', icon: 'alert', tone: 'neutral', route: 'audit' },
];

export function DashboardPage() {
  const { t } = useTranslation();
  const counts = useDashboardCounts();
  const trends = useDashboardTrends();
  const system = useSystemInfo();

  return (
    <section className="page">
      <PageHead icon="home" title={t('admin.dashboard.title')}>
        <Chip tone={system.isError ? 'danger' : 'success'}>
          {system.isError ? t('admin.apiStatus.unavailable') : t('admin.apiStatus.healthy')}
          {system.data && <span className="muted num">v{system.data.version}</span>}
        </Chip>
      </PageHead>

      <ErrorAlert error={counts.error ?? trends.error} />

      <Hero counts={counts.data} trends={trends.data} />

      <div className="kpis">
        {kpis.map((kpi) => (
          <KpiTile key={kpi.key} kpi={kpi} counts={counts.data} />
        ))}
      </div>

      <div className="grid-2">
        <StepsCard trends={trends.data} pending={trends.isPending} />
        <DepartmentsCard trends={trends.data} pending={trends.isPending} />
      </div>

      <div className="kpis">
        {attention.map((kpi) => (
          <KpiTile key={kpi.key} kpi={kpi} counts={counts.data} />
        ))}
      </div>
    </section>
  );
}

function Hero({ counts, trends }: { counts?: DashboardCounts; trends?: DashboardTrends }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const days = trends?.days ?? [];
  const finished = days.slice(0, -1);
  const average = finished.length
    ? finished.reduce((sum, d) => sum + d.steps, 0) / finished.length
    : 0;

  return (
    <div className="hero">
      <div>
        <span className="hero__label">
          <Icon name="footprints" size={16} /> {t('admin.dashboard.stepsToday')}
        </span>
        <div className="hero__value">
          {counts ? formatNumber(counts.stepsToday, lang) : <Skeleton width={180} height={44} />}
        </div>
        <div className="meter" role="img" aria-label={t('admin.dashboard.participation')}>
          <span
            style={{
              width: counts
                ? `${Math.min(100, (counts.syncedToday / Math.max(1, counts.accounts)) * 100)}%`
                : 0,
            }}
          />
        </div>
        <span className="hero__label">
          {counts
            ? t('admin.dashboard.syncedOf', {
                synced: formatNumber(counts.syncedToday, lang),
                total: formatNumber(counts.accounts, lang),
              })
            : ' '}
        </span>
      </div>
      <div className="hero__aside">
        <div>
          <span className="hero__label">{t('admin.dashboard.dailyAverage')}</span>
          <div>
            <strong className="num">{trends ? formatCompact(average, lang) : ' '}</strong>
          </div>
        </div>
        <div>
          <span className="hero__label">{t('admin.dashboard.signedUpShare')}</span>
          <div>
            <strong className="num">
              {counts ? formatPercent(counts.accounts, counts.employees, lang) : ' '}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiTile({ kpi, counts }: { kpi: Kpi; counts?: DashboardCounts }) {
  const { t, i18n } = useTranslation();
  return (
    <a className="kpi" href={routeHref(kpi.route)}>
      <span className={`kpi__icon tone-${kpi.tone}`}>
        <Icon name={kpi.icon} size={24} />
      </span>
      <span className="kpi__label">{t(`admin.dashboard.${kpi.key}`)}</span>
      <span className="kpi__value">
        {counts ? (
          formatNumber(counts[kpi.key], i18n.language)
        ) : (
          <Skeleton width={64} height={24} />
        )}
      </span>
    </a>
  );
}

function StepsCard({ trends, pending }: { trends?: DashboardTrends; pending: boolean }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  return (
    <div className="card">
      <div className="card__head">
        <h2>{t('admin.dashboard.stepsChart')}</h2>
        <Icon name="activity" className="muted" />
      </div>
      {pending ? (
        <Skeleton height={240} />
      ) : (
        <AreaChart
          points={(trends?.days ?? []).slice(0, -1).map((d) => ({
            label: formatDay(d.date, lang),
            value: d.steps,
          }))}
          format={(v) => formatNumber(v, lang)}
        />
      )}
    </div>
  );
}

function DepartmentsCard({ trends, pending }: { trends?: DashboardTrends; pending: boolean }) {
  const { t, i18n } = useTranslation();
  const departments = (trends?.departments ?? []).slice(0, 6);
  const max = Math.max(1, ...departments.map((d) => d.averageSteps));
  return (
    <div className="card">
      <div className="card__head">
        <h2>{t('admin.dashboard.departmentsChart')}</h2>
        <Icon name="trophy" className="muted" />
      </div>
      {pending ? (
        <Skeleton height={240} />
      ) : departments.length === 0 ? (
        <EmptyState icon="building" title={t('admin.dashboard.noDepartmentSteps')} />
      ) : (
        <ol className="bars">
          {departments.map((d) => (
            <li key={d.id} className="bar">
              <DepartmentTile id={d.id} name={d.name} size={32} />
              <span className="person__text">
                <span className="bar__name">{d.name}</span>
                <span className="bar__track">
                  <span
                    className="bar__fill"
                    style={{ width: `${(d.averageSteps / max) * 100}%` }}
                  />
                </span>
              </span>
              <span className="bar__value num">{formatCompact(d.averageSteps, i18n.language)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
