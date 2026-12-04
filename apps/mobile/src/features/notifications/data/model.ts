/** What a notification is about. Title and body come from i18n `notifications.types.<type>`. */
export const notificationTypes = [
  'kudos',
  'kudosReaction',
  'badge',
  'challengeRank',
  'challengeNew',
  'rankUp',
  'water',
  'streak',
  'announcement',
] as const;
export type NotificationType = (typeof notificationTypes)[number];

export const notificationFilters = ['all', 'kudos', 'badges', 'challenges', 'reminders'] as const;
export type NotificationFilter = (typeof notificationFilters)[number];

const filterOf: Record<NotificationType, NotificationFilter> = {
  kudos: 'kudos',
  kudosReaction: 'kudos',
  badge: 'badges',
  challengeRank: 'challenges',
  challengeNew: 'challenges',
  rankUp: 'challenges',
  water: 'reminders',
  streak: 'reminders',
  announcement: 'all',
};

export const matchesFilter = (type: NotificationType, filter: NotificationFilter) =>
  filter === 'all' || filterOf[type] === filter;

export interface AppNotification {
  id: string;
  type: NotificationType;
  /** UTC ISO time. */
  createdAt: string;
  read: boolean;
  /** Values for the i18n strings, e.g. a colleague's name or a rank. Never shown raw. */
  params: Record<string, string | number>;
  /** Initials of the colleague who caused it, for kudos. */
  actorInitials: string | null;
  /** Coins earned with it, if any. */
  coins: number | null;
  /** What it opens: a kudos post, challenge or colleague id, depending on the type. */
  targetId: string | null;
  /** For kudos: the sender, so "Thank back" can address them. */
  actorId: string | null;
}

export const notificationPrefKeys = [
  'kudos',
  'badges',
  'challenges',
  'goal',
  'water',
  'news',
  'quietHours',
] as const;
export type NotificationPrefKey = (typeof notificationPrefKeys)[number];
export type NotificationPrefs = Record<NotificationPrefKey, boolean>;

export const notificationErrorCodes = ['network'] as const;
export type NotificationErrorCode = (typeof notificationErrorCodes)[number];

export class NotificationError extends Error {
  constructor(readonly code: NotificationErrorCode) {
    super(code);
    this.name = 'NotificationError';
  }
}
