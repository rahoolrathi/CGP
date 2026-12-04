import type { IconName } from '../ui/Icon';

/**
 * Every feature the app shell links to, with its menu icon.
 */
export const features = [
  'profile',
  'rankings',
  'kudos',
  'challenges',
  'history',
  'badges',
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
  notifications: 'bell',
  help: 'help',
  about: 'info',
};
