import type { z } from 'zod';
import { getAccessToken, tokenResponseSchema, type TokenResponse } from './authTokens';

const baseUrl = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:5080').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
  ) {
    super(`Request failed with status ${status}`);
    this.name = 'ApiError';
  }
}

export interface RequestOptions {
  /** Sent as `Idempotency-Key` so the server can ignore a retried request. */
  idempotencyKey?: string;
  /** Sign-in, sign-up and reset calls go without the session's access token. */
  anonymous?: boolean;
}

/** Trades the refresh token for a new pair; 'rejected' when the server refuses it. */
async function exchange(refreshToken: string): Promise<TokenResponse | 'rejected'> {
  const response = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (response.status === 400 || response.status === 401) return 'rejected';
  if (!response.ok) throw new ApiError(response.status, undefined);
  return tokenResponseSchema.parse(await response.json());
}

function send(
  method: string,
  path: string,
  body: unknown,
  options: RequestOptions,
  token: string | null,
) {
  return fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function apiRequest<T>(
  method: 'GET' | 'PUT' | 'PATCH' | 'POST' | 'DELETE',
  path: string,
  schema: z.ZodType<T>,
  body?: unknown,
  options: RequestOptions = {},
): Promise<T> {
  const token = options.anonymous ? null : await getAccessToken(exchange);
  let response = await send(method, path, body, options, token);

  // The access token can be revoked or expire mid-flight: refresh once and retry.
  if (response.status === 401 && !options.anonymous) {
    const fresh = await getAccessToken(exchange, true);
    if (fresh) response = await send(method, path, body, options, fresh);
  }

  if (!response.ok) {
    const problem = (await response.json().catch(() => null)) as { code?: string } | null;
    throw new ApiError(response.status, problem?.code);
  }

  // 202 and 204 replies (and some 200s) carry no body.
  const text = await response.text();
  return schema.parse(text ? JSON.parse(text) : undefined);
}
