import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiDelete, apiGet, apiPost, apiSend } from '../../lib/apiClient';

export const announcementStatuses = ['scheduled', 'live', 'ended'] as const;

const announcementSchema = z.object({
  id: z.string(),
  titleEn: z.string(),
  titleAr: z.string(),
  bodyEn: z.string(),
  bodyAr: z.string(),
  departmentIds: z.array(z.string()),
  pinned: z.boolean(),
  sendPush: z.boolean(),
  publishAt: z.string(),
  visibleUntil: z.string(),
  status: z.enum(announcementStatuses),
  publishedAt: z.string().nullable(),
  recipientCount: z.number().int().nonnegative(),
  readCount: z.number().int().nonnegative(),
  createdAt: z.string(),
});

export type AdminAnnouncement = z.infer<typeof announcementSchema>;

/** Title and body are typed once, in English or Arabic; the server translates them. */
export interface AnnouncementInput {
  title: string;
  body: string;
  /** Empty sends to everyone. */
  departmentIds: string[];
  pinned: boolean;
  sendPush: boolean;
  /** ISO instant; null sends now. */
  publishAt: string | null;
  /** Qatar day, yyyy-mm-dd. */
  visibleUntil: string;
}

const key = ['admin', 'announcements'] as const;

export function useAnnouncements() {
  return useQuery({
    queryKey: key,
    queryFn: ({ signal }) => apiGet('/admin/announcements', z.array(announcementSchema), signal),
  });
}

function useAnnouncementMutation<T, R>(run: (value: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

export const useCreateAnnouncement = () =>
  useAnnouncementMutation((input: AnnouncementInput) =>
    apiSend('POST', '/admin/announcements', announcementSchema, input),
  );

export const useEndAnnouncement = () =>
  useAnnouncementMutation((id: string) => apiPost(`/admin/announcements/${id}/end`));

export const useDeleteAnnouncement = () =>
  useAnnouncementMutation((id: string) => apiDelete(`/admin/announcements/${id}`));
