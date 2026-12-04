import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { apiGet } from '../../lib/apiClient';

const countsSchema = z.object({
  employees: z.number(),
  accounts: z.number(),
  syncedToday: z.number(),
  stepsToday: z.number(),
  flaggedDays: z.number(),
  activeChallenges: z.number(),
  kudosThisWeek: z.number(),
  openKudosReports: z.number(),
  openSupportReports: z.number(),
});

export type DashboardCounts = z.infer<typeof countsSchema>;

export function useDashboardCounts() {
  return useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: ({ signal }) => apiGet('/admin/dashboard', countsSchema, signal),
    refetchInterval: 60_000,
  });
}
