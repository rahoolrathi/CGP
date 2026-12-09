import { useSyncExternalStore } from 'react';
import { clearTokens } from '../../../shared/authTokens';
import { profileActions } from '../../profile/data/profileStore';
import { biometric } from './biometric';
import { getSession, sessionActions } from './session';

/** Why the server ended this phone's session; each has its own message. */
export type SessionEndReason =
  'accountRemoved' | 'selfDeleted' | 'signedOut' | 'passwordReset' | 'expired';

let reason: SessionEndReason | null = null;
/** Set while this person deletes their own account, so the server's "removed" event reads right. */
let selfDeleting = false;
const listeners = new Set<() => void>();

function set(next: SessionEndReason | null) {
  reason = next;
  listeners.forEach((l) => l());
}

/**
 * Ends the session on this phone at once: tokens and cached profile go, the app returns to
 * Sign in, and a sheet over it says why. Used for live server events (an admin removed the
 * account, another phone signed this one out, a password reset) and for a refused refresh.
 */
export const sessionEnd = {
  end(reason: SessionEndReason) {
    const why = reason === 'accountRemoved' && selfDeleting ? 'selfDeleted' : reason;
    const employee = getSession().employee;
    if (!employee) return;
    // The stored fingerprint password no longer works for a removed account or after a reset.
    if (
      (why === 'accountRemoved' || why === 'selfDeleted' || why === 'passwordReset') &&
      biometric.employeeId() === employee.employeeId
    ) {
      void biometric.disable(why === 'passwordReset');
    }
    void clearTokens();
    profileActions.clear();
    sessionActions.signOut();
    set(why);
  },

  /** The person is deleting their own account (true) or that attempt finished (false). */
  selfDeleting(active: boolean) {
    selfDeleting = active;
  },

  dismiss() {
    set(null);
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSessionEndReason(): SessionEndReason | null {
  return useSyncExternalStore(subscribe, () => reason);
}
