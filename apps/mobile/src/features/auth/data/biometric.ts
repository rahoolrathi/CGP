import * as SecureStore from 'expo-secure-store';
import { preferences } from '../../../shared/storage';

/*
 * Fingerprint sign-in. The password is kept in the OS keystore under a key that only opens
 * after a fingerprint or face match on this phone (and is wiped when the enrolled biometrics
 * change), then sent through the normal sign-in, so rate limits, lockout and revocation all
 * still apply. MMKV only records which employee turned it on.
 */
const KEY = 'cgb.biometricPassword';
const OPTIONS = (prompt: string): SecureStore.SecureStoreOptions => ({
  requireAuthentication: true,
  authenticationPrompt: prompt,
  keychainAccessible: SecureStore.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
});

export const biometric = {
  /** The phone has a fingerprint (or face) enrolled and a screen lock set. */
  supported(): boolean {
    try {
      return SecureStore.canUseBiometricAuthentication();
    } catch {
      return false;
    }
  },

  /** The employee who turned it on for this phone, if anyone. */
  employeeId(): string | null {
    return preferences.get('biometricEmployee') ?? null;
  },

  /** Whether this employee has already been asked after a sign-in, so we ask only once. */
  wasOffered(employeeId: string): boolean {
    return preferences.get('biometricOffered') === employeeId;
  },

  markOffered(employeeId: string) {
    preferences.set('biometricOffered', employeeId);
  },

  /** Asks for a fingerprint and stores the password behind it. False if it didn't happen. */
  async enable(employeeId: string, password: string, prompt: string): Promise<boolean> {
    try {
      await SecureStore.setItemAsync(KEY, password, OPTIONS(prompt));
      preferences.set('biometricEmployee', employeeId);
      preferences.set('biometricOffered', employeeId);
      return true;
    } catch {
      return false;
    }
  },

  /** Asks for a fingerprint and returns the stored password; null when cancelled or failed. */
  async unlock(prompt: string): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(KEY, OPTIONS(prompt));
    } catch {
      return null;
    }
  },

  /**
   * Forgets the stored password. `offerAgain` after a password change, so the next sign-in
   * asks again; not when the person turned it off themselves.
   */
  async disable(offerAgain = false): Promise<void> {
    preferences.remove('biometricEmployee');
    if (offerAgain) preferences.remove('biometricOffered');
    await SecureStore.deleteItemAsync(KEY, { requireAuthentication: true }).catch(() => undefined);
  },
};
