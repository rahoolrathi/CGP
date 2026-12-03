import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { preferences } from '../../../shared/storage';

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

function set(patch: Partial<SessionState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

export const sessionActions = {
  finishOnboarding() {
    preferences.set('onboarded', '1');
    set({ onboarded: true });
  },

  signedIn(employee: SessionEmployee) {
    preferences.set('currentEmployee', JSON.stringify(employeeSchema.parse(employee)));
    set({ employee, onboarded: true });
  },

  signOut() {
    preferences.remove('currentEmployee');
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
