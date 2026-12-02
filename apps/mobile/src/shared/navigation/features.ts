import type { IconName } from '../ui/Icon';

/**
 * Every feature the app shell links to. Features not built yet open a "coming soon" screen,
 * so the navigation is complete today and each increment only swaps in the real screen.
 */
export const features = [
  'profile',
  'rankings',
  'kudos',
  'challenges',
  'history',
  'badges',
  'events',
  'coinShop',
  'notifications',
  'help',
  'about',
] as const;

export type FeatureId = (typeof features)[number];

export const featureIcons: Record<FeatureId, IconName> = {
  profile: 'user',
  rankings: 'trophy',
  kudos: 'heart',
  challenges: 'flag',
  history: 'calendar',
  badges: 'award',
  events: 'users',
  coinShop: 'bag',
  notifications: 'bell',
  help: 'help',
  about: 'info',
};

export function isFeatureId(value: unknown): value is FeatureId {
  return typeof value === 'string' && (features as readonly string[]).includes(value);
}
