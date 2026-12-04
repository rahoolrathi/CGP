import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiDelete, apiGet, apiPost } from '../../lib/apiClient';

const colleague = z.object({ id: z.string(), fullName: z.string(), departmentName: z.string() });

const itemSchema = z.object({
  id: z.string(),
  author: colleague,
  recipients: z.array(colleague),
  value: z.string(),
  message: z.string(),
  coins: z.number(),
  createdAt: z.string(),
  hiddenAt: z.string().nullable(),
  hiddenReason: z.string().nullable(),
  openReports: z.number(),
});

const reportSchema = z.object({
  id: z.string(),
  postId: z.string(),
  commentId: z.string().nullable(),
  commentText: z.string().nullable(),
  postMessage: z.string(),
  reporter: colleague,
  reason: z.string(),
  createdAt: z.string(),
  resolvedAt: z.string().nullable(),
});

const page = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), nextCursor: z.string().nullable() });

export const kudosFilters = ['all', 'reported', 'hidden'] as const;
export type KudosFilter = (typeof kudosFilters)[number];
export type KudosItem = z.infer<typeof itemSchema>;
export type KudosReport = z.infer<typeof reportSchema>;

const root = ['admin', 'kudos'] as const;

function withCursor(path: string, cursor: string | null) {
  return cursor
    ? `${path}${path.includes('?') ? '&' : '?'}cursor=${encodeURIComponent(cursor)}`
    : path;
}

export function useKudosList(filter: KudosFilter) {
  return useInfiniteQuery({
    queryKey: [...root, 'posts', filter],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      apiGet(withCursor(`/admin/kudos?status=${filter}`, pageParam), page(itemSchema), signal),
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useKudosReports() {
  return useInfiniteQuery({
    queryKey: [...root, 'reports'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      apiGet(withCursor('/admin/kudos/reports?open=true', pageParam), page(reportSchema), signal),
    getNextPageParam: (last) => last.nextCursor,
  });
}

function useModeration<T>(run: (value: T) => Promise<void>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: root }),
  });
}

export const useHidePost = () =>
  useModeration(({ id, reason }: { id: string; reason: string }) =>
    apiPost(`/admin/kudos/${id}/hide`, { reason }),
  );
export const useRestorePost = () =>
  useModeration((id: string) => apiPost(`/admin/kudos/${id}/restore`));
export const useHideComment = () =>
  useModeration(({ postId, commentId }: { postId: string; commentId: string }) =>
    apiDelete(`/admin/kudos/${postId}/comments/${commentId}`),
  );
export const useResolveReport = () =>
  useModeration((id: string) => apiPost(`/admin/kudos/reports/${id}/resolve`));
