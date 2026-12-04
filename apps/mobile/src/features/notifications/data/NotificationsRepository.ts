import type { AppNotification, NotificationPrefs } from './model';

export interface NotificationsRepository {
  /** Newest first, at most the last 30 days. */
  list(): Promise<AppNotification[]>;
  /** Marks the given ids read; with no ids, marks everything read. */
  markRead(ids?: string[]): Promise<void>;
  remove(id: string): Promise<void>;
  prefs(): Promise<NotificationPrefs>;
  savePrefs(patch: Partial<NotificationPrefs>): Promise<NotificationPrefs>;
}
