import { z } from 'zod';
import { apiRequest } from '../../shared/api';
import type { DayTotals } from './healthConnect';

const activityDaySchema = z.object({
  date: z.string(),
  steps: z.number(),
  distanceMeters: z.number(),
  activeMinutes: z.number(),
  caloriesKcal: z.number(),
  isFlagged: z.boolean(),
});

export type ActivityDay = z.infer<typeof activityDaySchema>;

/**
 * Saves daily totals. Days Health Connect has no step records for are left out, so a new phone,
 * a reinstall or a missing permission never sends zeros over saved days (the server also keeps
 * the higher count per day). Retrying is safe.
 */
export function syncActivity(employeeId: string, all: DayTotals[]) {
  const days = all.filter((d) => d.steps > 0 || d.source !== null);
  if (days.length === 0) return Promise.resolve([] as ActivityDay[]);
  return apiRequest(
    'PUT',
    `/employees/${employeeId}/activity`,
    z.array(activityDaySchema),
    {
      days,
    },
    { background: true },
  );
}

export function getActivity(employeeId: string) {
  return apiRequest('GET', `/employees/${employeeId}/activity`, z.array(activityDaySchema));
}
