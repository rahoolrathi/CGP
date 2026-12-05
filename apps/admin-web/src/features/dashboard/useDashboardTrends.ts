import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { apiGet } from '../../lib/apiClient';

const trendsSchema = z.object({
  days: z.array(z.object({ date: z.string(), steps: z.number(), people: z.number() })),
  departments: z.array(z.object({ id: z.string(), name: z.string(), averageSteps: z.number() })),
});

export type DashboardTrends = z.infer<typeof trendsSchema>;

/** Steps for the last 14 days and department averages for the last 7. */
export function useDashboardTrends() {
  return useQuery({
    queryKey: ['admin', 'dashboard', 'trends'],
    queryFn: ({ signal }) => apiGet('/admin/dashboard/trends', trendsSchema, signal),
    refetchInterval: 5 * 60_000,
  });
}
