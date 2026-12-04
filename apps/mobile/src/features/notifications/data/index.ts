import { FakeNotificationsRepository } from './FakeNotificationsRepository';
import { HttpNotificationsRepository } from './HttpNotificationsRepository';
import type { NotificationsRepository } from './NotificationsRepository';

/** Demo data by default; EXPO_PUBLIC_NOTIFICATIONS_SOURCE=api uses the real endpoints. */
function createRepository(): NotificationsRepository {
  if (process.env.EXPO_PUBLIC_NOTIFICATIONS_SOURCE === 'api') {
    return new HttpNotificationsRepository();
  }
  return new FakeNotificationsRepository();
}

export const notificationsRepository: NotificationsRepository = createRepository();

export * from './model';
export type { NotificationsRepository } from './NotificationsRepository';
