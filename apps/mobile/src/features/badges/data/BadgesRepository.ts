import type { Badge, BadgeList } from './model';

/** Badges are worked out by a scheduled job; the app only reads them. */
export interface BadgesRepository {
  list(): Promise<BadgeList>;
  /** Marks a `new` badge as seen after its reveal. Safe to repeat. */
  markSeen(badgeId: string): Promise<Badge>;
  /** Posts the badge to the Kudos wall. The key stops a retry posting twice. */
  share(badgeId: string, idempotencyKey: string): Promise<void>;
}
