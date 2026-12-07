import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';

/**
 * Session tokens. The short-lived access token lives only in memory; the rotating refresh
 * token is kept in the OS keystore (expo-secure-store), never in MMKV or logs.
 */
const REFRESH_KEY = 'cgb.refreshToken';
/** Refresh a little before the access token actually expires. */
const EARLY_MS = 30_000;

export const tokenResponseSchema = z.object({
  accessToken: z.string().min(1).max(4096),
  refreshToken: z.string().min(1).max(512),
  expiresIn: z.number().int().positive(),
});
export type TokenResponse = z.infer<typeof tokenResponseSchema>;

let access: { token: string; expiresAt: number } | null = null;
let refreshing: Promise<string | null> | null = null;
let onExpired: () => void = () => undefined;

/** Called when the server no longer accepts this phone's session. */
export function setSessionExpiredHandler(handler: () => void) {
  onExpired = handler;
}

export async function saveTokens(tokens: TokenResponse): Promise<void> {
  access = { token: tokens.accessToken, expiresAt: Date.now() + tokens.expiresIn * 1000 };
  await SecureStore.setItemAsync(REFRESH_KEY, tokens.refreshToken, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function clearTokens(): Promise<void> {
  access = null;
  await SecureStore.deleteItemAsync(REFRESH_KEY).catch(() => undefined);
}

/**
 * A valid access token, refreshing it first when it is missing or about to expire.
 * Null when there is no session. `exchange` posts the refresh token to the server.
 */
export async function getAccessToken(
  exchange: (refreshToken: string) => Promise<TokenResponse | 'rejected'>,
  force = false,
): Promise<string | null> {
  if (!force && access && access.expiresAt - EARLY_MS > Date.now()) return access.token;
  refreshing ??= (async () => {
    try {
      const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
      if (!refreshToken) {
        // Signed in on this phone before tokens were kept (or the keystore was wiped).
        onExpired();
        return null;
      }
      const result = await exchange(refreshToken);
      if (result === 'rejected') {
        // Expired, revoked or reused: the session is over on this phone.
        await clearTokens();
        onExpired();
        return null;
      }
      await saveTokens(result);
      return result.accessToken;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}
