import { useEffect, useSyncExternalStore } from 'react';
import { z } from 'zod';
import { apiRequest } from '../../../shared/api';
import { preferences } from '../../../shared/storage';

/**
 * The email domain sign-up codes go to. The backend decides it (WORK_EMAIL_DOMAIN), so it can be
 * switched for testing without a new app build. The last answer is kept for offline starts.
 */
export const DEFAULT_WORK_EMAIL_DOMAIN = 'cgb.gov.qa';

const domainSchema = z
  .string()
  .max(253)
  .regex(/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/);
const infoSchema = z.object({ workEmailDomain: domainSchema });

let domain = preferences.get('workEmailDomain') ?? DEFAULT_WORK_EMAIL_DOMAIN;
let inFlight = false;
const listeners = new Set<() => void>();

function refresh() {
  if (inFlight) return;
  inFlight = true;
  apiRequest('GET', '/system/info', infoSchema, undefined, { background: true })
    .then(
      (info) => {
        if (info.workEmailDomain === domain) return;
        domain = info.workEmailDomain;
        preferences.set('workEmailDomain', domain);
        listeners.forEach((l) => l());
      },
      () => undefined,
    )
    .finally(() => {
      inFlight = false;
    });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Current domain; asks the backend again each time a screen using it opens. */
export function useWorkEmailDomain(): string {
  useEffect(refresh, []);
  return useSyncExternalStore(subscribe, () => domain);
}
