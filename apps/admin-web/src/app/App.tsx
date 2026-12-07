import { useEffect, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { SignInPage } from '../features/auth/SignInPage';
import { StepUpDialog } from '../features/auth/StepUpDialog';
import { useSession, useSignedOutHandler } from '../features/auth/authApi';
import { AnnouncementsPage } from '../features/announcements/AnnouncementsPage';
import { AuditPage } from '../features/audit/AuditPage';
import { BadgesPage } from '../features/badges/BadgesPage';
import { ChallengesPage } from '../features/challenges/ChallengesPage';
import { CoinSettingsPage } from '../features/coins/CoinSettingsPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { DepartmentsPage } from '../features/departments/DepartmentsPage';
import { EmployeesPage } from '../features/employees/EmployeesPage';
import { KudosPage } from '../features/kudos/KudosPage';
import { SupportPage } from '../features/support/SupportPage';
import { setSignedOutHandler } from '../lib/apiClient';
import { BrandTile } from '../ui/brand';
import { AppProviders } from './AppProviders';
import { AppShell } from './AppShell';
import { useRoute, type Route } from './routes';

const pages: Record<Route, ComponentType> = {
  dashboard: DashboardPage,
  employees: EmployeesPage,
  departments: DepartmentsPage,
  challenges: ChallengesPage,
  announcements: AnnouncementsPage,
  badges: BadgesPage,
  kudos: KudosPage,
  coins: CoinSettingsPage,
  support: SupportPage,
  audit: AuditPage,
};

export function App() {
  return (
    <AppProviders>
      <SessionGate />
    </AppProviders>
  );
}

function SessionGate() {
  const { t } = useTranslation();
  const route = useRoute();
  const session = useSession();
  const signedOut = useSignedOutHandler();
  const Page = pages[route];

  useEffect(() => setSignedOutHandler(signedOut), [signedOut]);

  if (session.isPending)
    return (
      <div className="boot" aria-label={t('common.loading')}>
        <BrandTile size={56} />
      </div>
    );
  if (!session.data) return <SignInPage />;

  return (
    <AppShell route={route}>
      <Page />
      <StepUpDialog />
    </AppShell>
  );
}
