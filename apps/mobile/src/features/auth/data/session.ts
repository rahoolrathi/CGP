import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { preferences } from '../../../shared/storage';
import { clearQueryCache } from '../../../shared/query/queryClient';
import { resetUserScope } from '../../../shared/userScope';

const employeeSchema = z.object({
  id: z.string().min(1).max(64),
  employeeId: z.string().min(1).max(32),
  fullName: z.string().min(1).max(120),
  departmentName: z.string().max(120),
  email: z.string().max(254),
});

export type SessionEmployee = z.infer<typeof employeeSchema>;

export interface SessionState {
  /** The first-install intro has been seen on this phone. */
  onboarded: boolean;
  /** Who is signed in. Holds no tokens: those belong in the secure store, never in MMKV. */
  employee: SessionEmployee | null;
}

function readEmployee(): SessionEmployee | null {
  const raw = preferences.get('currentEmployee');
  if (!raw) return null;
  try {
    const parsed = employeeSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

let state: SessionState = {
  onboarded: preferences.get('onboarded') === '1',
  employee: readEmployee(),
};
const listeners = new Set<() => void>();

/**
 * Health Connect setup right after sign-in: 'fresh' until Home has looked at it,
 * 'asking' while its permission dialog is open, 'store' while the person is away installing it
 * from the Play Store. Other prompts (notifications) wait so the two never overlap.
 */
export type HealthSetup = 'none' | 'fresh' | 'asking' | 'store';
let healthSetup: HealthSetup = 'none';

function set(patch: Partial<SessionState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

/** Cached server data and in-memory stores belong to the person signing out. */
function forgetUser() {
  clearQueryCache();
  resetUserScope();
}

export const sessionActions = {
  finishOnboarding() {
    preferences.set('onboarded', '1');
    set({ onboarded: true });
  },

  signedIn(employee: SessionEmployee) {
    // A different person on this phone: drop everything cached for the previous one.
    if (state.employee && state.employee.id !== employee.id) forgetUser();
    preferences.set('currentEmployee', JSON.stringify(employeeSchema.parse(employee)));
    healthSetup = 'fresh';
    set({ employee, onboarded: true });
  },

  healthSetup(): HealthSetup {
    return healthSetup;
  },

  setHealthSetup(next: HealthSetup) {
    healthSetup = next;
  },

  signOut() {
    preferences.remove('currentEmployee');
    forgetUser();
    healthSetup = 'none';
    set({ employee: null });
  },
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useSession(): SessionState {
  return useSyncExternalStore(subscribe, () => state);
}

export function getSession(): SessionState {
  return state;
}
