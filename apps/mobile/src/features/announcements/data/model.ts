import { z } from 'zod';

export const announcementSchema = z.object({
  id: z.string().regex(/^[\w-]{1,64}$/),
  titleEn: z.string().max(80),
  titleAr: z.string().max(80),
  bodyEn: z.string().max(600),
  bodyAr: z.string().max(600),
  pinned: z.boolean(),
  forEveryone: z.boolean(),
  publishedAt: z.string().max(40),
  visibleUntil: z.string().max(10),
  read: z.boolean(),
  dismissed: z.boolean(),
});

export type Announcement = z.infer<typeof announcementSchema>;

/** The text in the reader's language. Admins always write both. */
export function announcementText(
  a: Pick<Announcement, 'titleEn' | 'titleAr' | 'bodyEn' | 'bodyAr'>,
  language: string,
) {
  const ar = language.startsWith('ar');
  return { title: ar ? a.titleAr : a.titleEn, body: ar ? a.bodyAr : a.bodyEn };
}
