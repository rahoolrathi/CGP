import { z } from 'zod';
import { apiRequest } from '../../../shared/api';
import type { NotificationsRepository } from './NotificationsRepository';
import {
  NotificationError,
  notificationPrefKeys,
  notificationTypes,
  type NotificationPrefKey,
  type NotificationPrefs,
} from './model';

/*
 * Planned API contract (under /api/v1, JSON, RFC 7807 errors with a `code`):
 *   GET    /notifications              -> { items: AppNotification[] } (newest first, 30 days)
 *   POST   /notifications/read         { ids?: string[] } -> 204 (no ids: all)
 *   DELETE /notifications/{id}         -> 204
 *   GET    /notifications/preferences  -> NotificationPrefs
 *   PATCH  /notifications/preferences  Partial<NotificationPrefs> -> NotificationPrefs
 */

const id = z.string().regex(/^[\w-]{1,64}$/);
const item = z.object({
  id,
  type: z.enum(notificationTypes),
  createdAt: z.string().max(40),
  read: z.boolean(),
  params: z.record(z.string().max(40), z.union([z.string().max(600), z.number()])),
  actorInitials: z.string().max(3).nullable(),
  coins: z.number().int().nonnegative().nullable(),
  targetId: id.nullable(),
  actorId: id.nullable(),
});
const list = z.object({ items: z.array(item).max(200) });
const prefs = z.object(
  Object.fromEntries(notificationPrefKeys.map((k) => [k, z.boolean()])) as Record<
    NotificationPrefKey,
    z.ZodBoolean
  >,
);
const empty = z.unknown();

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch {
    throw new NotificationError('network');
  }
}

export class HttpNotificationsRepository implements NotificationsRepository {
  async list() {
    return (await call(() => apiRequest('GET', '/notifications', list))).items;
  }

  async markRead(ids?: string[]) {
    await call(() =>
      apiRequest('POST', '/notifications/read', empty, ids ? { ids } : {}, { background: true }),
    );
  }

  async remove(notificationId: string) {
    await call(() =>
      apiRequest('DELETE', `/notifications/${encodeURIComponent(notificationId)}`, empty),
    );
  }

  prefs() {
    return call(() => apiRequest('GET', '/notifications/preferences', prefs));
  }

  savePrefs(patch: Partial<NotificationPrefs>) {
    return call(() =>
      apiRequest('PATCH', '/notifications/preferences', prefs, prefs.partial().parse(patch)),
    );
  }
}
