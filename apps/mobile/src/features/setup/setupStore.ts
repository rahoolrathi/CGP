import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { preferences } from '../../shared/storage';

/**
 * Who has finished (or skipped) the first-run setup on this phone. Kept per employee, so a
 * colleague signing in on a shared phone still gets it, and it survives sign-out.
 */
const doneSchema = z.array(z.string().min(1).max(64)).max(50);

function read(): string[] {
  const raw = preferences.get('setupDone');
  if (!raw) return [];
  try {
    const parsed = doneSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

let done = read();
const listeners = new Set<() => void>();

export const setupActions = {
  finish(employeeId: string) {
    if (done.includes(employeeId)) return;
    done = [...done, employeeId].slice(-50);
    preferences.set('setupDone', JSON.stringify(done));
    listeners.forEach((listener) => listener());
  },
};

export function isSetupDone(employeeId: string): boolean {
  return done.includes(employeeId);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useSetupDone(employeeId: string | undefined): boolean {
  return useSyncExternalStore(subscribe, () => (employeeId ? done.includes(employeeId) : true));
}
