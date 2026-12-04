import type { z } from 'zod';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
  ) {
    super(`Request failed with status ${status}`);
    this.name = 'ApiError';
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

let onSignedOut = () => {};
let refreshing: Promise<boolean> | null = null;

/** Called when the session has ended and the sign-in page should show. */
export function setSignedOutHandler(handler: () => void) {
  onSignedOut = handler;
}

function send(method: Method, path: string, body?: BodyInit, signal?: AbortSignal) {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (typeof body === 'string') headers['Content-Type'] = 'application/json';
  return fetch(`/api/v1${path}`, { method, body, headers, credentials: 'include', signal });
}

/** The access cookie lasts 15 minutes; one shared refresh renews it. */
function refreshSession() {
  refreshing ??= send('POST', '/auth/admin/refresh')
    .then((response) => response.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function request(method: Method, path: string, body?: BodyInit, signal?: AbortSignal) {
  let response = await send(method, path, body, signal);

  if (response.status === 401 && !path.startsWith('/auth/')) {
    if (await refreshSession()) {
      response = await send(method, path, body, signal);
    }
    if (response.status === 401) onSignedOut();
  }

  if (!response.ok) {
    const problem = (await response.json().catch(() => null)) as { code?: string } | null;
    throw new ApiError(response.status, problem?.code);
  }

  return response;
}

export async function apiGet<T>(path: string, schema: z.ZodType<T>, signal?: AbortSignal) {
  const response = await request('GET', path, undefined, signal);
  return schema.parse(await response.json());
}

export async function apiSend<T>(
  method: Method,
  path: string,
  schema: z.ZodType<T>,
  body?: unknown,
) {
  const response = await request(
    method,
    path,
    body === undefined ? undefined : JSON.stringify(body),
  );
  return schema.parse(await response.json());
}

export async function apiDelete(path: string) {
  await request('DELETE', path);
}

/** For endpoints that answer 204 No Content. */
export async function apiPost(path: string, body?: unknown) {
  await request('POST', path, body === undefined ? undefined : JSON.stringify(body));
}

export async function apiPut(path: string, body: unknown) {
  await request('PUT', path, JSON.stringify(body));
}

export async function apiUpload<T>(path: string, schema: z.ZodType<T>, file: File) {
  const form = new FormData();
  form.append('file', file);
  const response = await request('POST', path, form);
  return schema.parse(await response.json());
}
