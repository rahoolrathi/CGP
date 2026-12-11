import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { z } from 'zod';
import { ApiError, apiPost, apiSend } from '../../lib/apiClient';

const session = z.object({
  employee: z.object({
    id: z.string(),
    employeeId: z.string(),
    fullName: z.string(),
    departmentName: z.string(),
    email: z.string().nullable(),
  }),
});

export type AdminSession = z.infer<typeof session>;

const signInStep = z.object({
  status: z.enum(['enrolRequired', 'codeRequired']),
  mfaTicket: z.string(),
});

const enrolment = z.object({ secret: z.string(), otpauthUri: z.string() });

const mfaSession = session.extend({ recoveryCodes: z.array(z.string()).nullish() });

export type SignInStep = z.infer<typeof signInStep>;
export type MfaSession = z.infer<typeof mfaSession>;

const sessionKey = ['session'] as const;

/** Restores the session from the refresh cookie; null when signed out. */
export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: async () => {
      try {
        return await apiSend('POST', '/auth/admin/refresh', session);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: Infinity,
    retry: false,
  });
}

/** Step 1: password. Answers whether the admin must enrol or enter a code. */
export function useSignIn() {
  return useMutation({
    mutationFn: (body: { employeeId: string; password: string }) =>
      apiSend('POST', '/auth/admin/sign-in', signInStep, body),
  });
}

/** Step 2 (first sign-in only): a new authenticator secret. */
export function useEnrol() {
  return useMutation({
    mutationFn: (mfaTicket: string) =>
      apiSend('POST', '/auth/admin/mfa/enrol', enrolment, { mfaTicket }),
  });
}

/** Step 3: the code. Sets the cookies; recovery codes come back only on first enrolment. */
export function useVerifyCode() {
  return useMutation({
    mutationFn: (body: { mfaTicket: string; code: string }) =>
      apiSend('POST', '/auth/admin/mfa/verify', mfaSession, body),
  });
}

/** Shows the dashboard for a verified session. */
export function useStartSession() {
  const queryClient = useQueryClient();
  return useCallback(
    (value: AdminSession) =>
      queryClient.setQueryData<AdminSession>(sessionKey, { employee: value.employee }),
    [queryClient],
  );
}

/**
 * Clears cached data but keeps the session query itself: clear() would detach the observers that
 * gate the app, so they'd never see the null and the dashboard would stay up until a reload.
 */
function endSession(queryClient: QueryClient) {
  queryClient.setQueryData(sessionKey, null);
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionKey[0] });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost('/auth/admin/sign-out'),
    onSettled: () => endSession(queryClient),
  });
}

export function useSignedOutHandler() {
  const queryClient = useQueryClient();
  return useCallback(() => endSession(queryClient), [queryClient]);
}
