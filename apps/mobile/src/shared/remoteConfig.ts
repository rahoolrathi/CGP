import { AppState } from 'react-native';
import { z } from 'zod';
import { preferences } from './storage';

/**
 * Settings that can change without a new app build. The app ships with built-in values (from
 * the build's EXPO_PUBLIC_* variables), then reads a small JSON file (CONFIG_URL) at launch
 * and whenever it comes back to the foreground. The last good file is kept on the phone, so
 * the next launch starts with it straight away, even offline. Unknown or invalid fields are
 * ignored and the built-in value stays.
 *
 * Security: this file decides where the app sends sign-in tokens, so it is only read over
 * HTTPS, and a new API address is accepted only if it is HTTPS *and* its host is on the
 * allow-list built into the app (API_HOSTS). Anyone who could edit the file still can't send
 * the app to their own server. A development build pointed at a local API never follows it.
 * The file holds no secrets.
 */
const CONFIG_URL =
  process.env.EXPO_PUBLIC_CONFIG_URL ?? 'https://cgbsteps.cgbsteps.workers.dev/app-config.json';

const BUILT_IN_API = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:5080').replace(
  /\/$/,
  '',
);

/** A development build talking to a server on this computer or the local network. */
export const usesLocalApi =
  /^https?:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(BUILT_IN_API);

/**
 * Hosts (or parent domains) the API may move to without a new build: the built-in host plus
 * EXPO_PUBLIC_API_HOSTS (comma-separated, e.g. a future company domain). Not all of
 * up.railway.app: anyone can host an app there.
 */
const API_HOSTS = [hostOf(BUILT_IN_API), ...(process.env.EXPO_PUBLIC_API_HOSTS ?? '').split(',')]
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

function hostOf(url: string): string {
  return /^https?:\/\/([^/:?#]+)/i.exec(url)?.[1]?.toLowerCase() ?? '';
}

/**
 * The whole address, spelled out: https, a plain host name, an optional port and a simple path.
 * Nothing else is accepted, so no user name ("allowed.host@evil.com"), backslash, percent
 * escape, query or fragment can make the host the app connects to differ from the host
 * checked here. Parsed by hand: React Native's URL class is not a full implementation.
 */
const STRICT_API =
  /^https:\/\/((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63})(?::(\d{1,5}))?(\/[a-z0-9._~/-]*)?$/i;

/** Returns the host if the address passes the strict shape above, otherwise null. */
export function strictHost(url: string): string | null {
  const match = STRICT_API.exec(url);
  if (!match?.[1]) return null;
  if (match[2] && Number(match[2]) > 65535) return null;
  return match[1].toLowerCase();
}

export function allowedApi(url: string): boolean {
  const host = strictHost(url);
  return !!host && API_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

/** Web pages (privacy notice): https and no user name, so the shown host is the real one. */
const SAFE_PAGE = /^https:\/\/[a-z0-9.-]+(?::\d{1,5})?(?:[/?#][^\s@\\]*)?$/i;

const httpsUrl = z
  .string()
  .max(300)
  .refine((u) => SAFE_PAGE.test(u), 'https only, no user name')
  .transform((u) => u.replace(/\/$/, ''));

const fileSchema = z.object({
  apiUrl: z
    .string()
    .max(300)
    .transform((u) => u.replace(/\/$/, ''))
    .refine(allowedApi, 'host not allowed')
    .optional()
    .catch(undefined),
  privacyUrl: httpsUrl.optional().catch(undefined),
  supportEmail: z.string().max(120).email().optional().catch(undefined),
});

export interface AppConfig {
  apiUrl: string;
  privacyUrl: string;
  supportEmail: string;
}

const builtIn: AppConfig = {
  apiUrl: BUILT_IN_API,
  privacyUrl: process.env.EXPO_PUBLIC_PRIVACY_URL ?? 'https://cgb-steps-admin.vercel.app/privacy',
  supportEmail: process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() ?? '',
};

function merge(raw: unknown): AppConfig {
  const parsed = fileSchema.safeParse(raw);
  if (!parsed.success) return builtIn;
  const file = parsed.data;
  return {
    apiUrl: usesLocalApi ? builtIn.apiUrl : (file.apiUrl ?? builtIn.apiUrl),
    privacyUrl: file.privacyUrl ?? builtIn.privacyUrl,
    supportEmail: file.supportEmail ?? builtIn.supportEmail,
  };
}

function cached(): AppConfig {
  const saved = preferences.get('appConfig');
  if (!saved) return builtIn;
  try {
    return merge(JSON.parse(saved));
  } catch {
    return builtIn;
  }
}

let config: AppConfig = cached();

/** The current settings: the last good file if there is one, otherwise the built-in values. */
export function appConfig(): AppConfig {
  return config;
}

let inFlight: Promise<void> | null = null;

/** Reads the file again; failures keep the current values. */
export function refreshAppConfig(): Promise<void> {
  inFlight ??= (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(CONFIG_URL, {
        signal: controller.signal,
        headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
      });
      if (!response.ok) return;
      const raw: unknown = await response.json();
      if (!fileSchema.safeParse(raw).success) return;
      config = merge(raw);
      preferences.set('appConfig', JSON.stringify(raw));
    } catch {
      // Offline or the file is unreachable: keep what we have.
    } finally {
      clearTimeout(timer);
      inFlight = null;
    }
  })();
  return inFlight;
}

let started = false;

/** Call once at launch: reads the file now and each time the app returns to the foreground. */
export function startAppConfig() {
  if (started) return;
  started = true;
  void refreshAppConfig();
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void refreshAppConfig();
  });
}
