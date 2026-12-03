/** Badge type; each draws as its own medal shape. */
export const badgeCategories = ['steps', 'streaks', 'challenges', 'kudos'] as const;
export type BadgeCategory = (typeof badgeCategories)[number];

export const badgeTiers = ['bronze', 'silver', 'gold', 'special'] as const;
export type BadgeTier = (typeof badgeTiers)[number];

/** Icons a badge may use; all exist in the shared icon set. */
export const badgeIcons = [
  'footprints',
  'route',
  'mountain',
  'crown',
  'sun',
  'flame',
  'zap',
  'flag',
  'trophy',
  'users',
  'heart',
  'gift',
  'star',
] as const;
export type BadgeIcon = (typeof badgeIcons)[number];

export const badgeUnits = [
  'steps',
  'days',
  'mornings',
  'challenges',
  'wins',
  'races',
  'gifts',
  'kudos',
] as const;
export type BadgeUnit = (typeof badgeUnits)[number];

/**
 * `new`: earned, but the employee has not opened it yet; it plays the unlock reveal.
 * The server awards the coins when the badge is earned, not when it is opened.
 */
export const badgeStatuses = ['locked', 'new', 'earned'] as const;
export type BadgeStatus = (typeof badgeStatuses)[number];

export interface Badge {
  /** Stable key; the name and goal come from i18n `badges.items.<id>`. */
  id: string;
  category: BadgeCategory;
  tier: BadgeTier;
  icon: BadgeIcon;
  coins: number;
  status: BadgeStatus;
  /** Qatar day it was earned, `yyyy-MM-dd`. */
  earnedOn: string | null;
  progress: number;
  target: number;
  unit: BadgeUnit;
}

export interface BadgeList {
  badges: Badge[];
}

export const badgeErrorCodes = ['notFound', 'network'] as const;
export type BadgeErrorCode = (typeof badgeErrorCodes)[number];

export class BadgeError extends Error {
  constructor(readonly code: BadgeErrorCode) {
    super(code);
    this.name = 'BadgeError';
  }
}

export const badgeShare = (badge: Badge) =>
  badge.target > 0 ? Math.min(badge.progress / badge.target, 1) : 0;
