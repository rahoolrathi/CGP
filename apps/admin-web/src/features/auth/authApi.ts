import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { z } from 'zod';
import { ApiError, apiPost, apiSend } from '../../lib/apiClient';

const session = z.object({
  employee: z.object({
    id: z.string(),
    employeeId: z.string(),
    fullName: z.string(),
    departmentName: z.string(),
    email: z.string(),
  }),
});

export type AdminSession = z.infer<typeof session>;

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

export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { employeeId: string; password: string }) =>
      apiSend('POST', '/auth/admin/sign-in', session, body),
    onSuccess: (value) => queryClient.setQueryData(sessionKey, value),
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost('/auth/admin/sign-out'),
    onSettled: () => {
      queryClient.clear();
      queryClient.setQueryData(sessionKey, null);
    },
  });
}

export function useSignedOutHandler() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    queryClient.clear();
    queryClient.setQueryData(sessionKey, null);
  }, [queryClient]);
}
