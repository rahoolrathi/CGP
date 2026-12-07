import type { TFunction } from 'i18next';

/** "Just now", "5 min ago", "2 h ago", "3 days ago": short, for cards. */
export function timeAgo(iso: string, t: TFunction, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return t('announcements.ago.now');
  if (minutes < 60) return t('announcements.ago.minutes', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('announcements.ago.hours', { count: hours });
  return t('announcements.ago.days', { count: Math.floor(hours / 24) });
}
