/** Release notes, newest first. Each item is an i18n key under `about.releases`. */
export const releases = [
  { version: '0.1.0', date: '2026-12-04', items: ['water', 'profile', 'badges', 'help'] },
  { version: '0.0.9', date: '2026-11-20', items: ['kudos', 'challenges'] },
  { version: '0.0.8', date: '2026-11-06', items: ['arabic', 'dark'] },
] as const;

export type AboutDoc = 'privacy' | 'terms';

/** Sections of the privacy notice and terms; text lives in i18n `about.<doc>.<section>`. */
export const docSections: Record<AboutDoc, readonly string[]> = {
  privacy: ['collect', 'why', 'choices', 'law'],
  terms: ['who', 'fairPlay', 'kudos', 'coins'],
};

/** Open-source packages shipped in the app, with their licence. Names are not translated. */
export const licences: readonly (readonly [string, string])[] = [
  ['React', 'MIT'],
  ['React Native', 'MIT'],
  ['Expo', 'MIT'],
  ['Expo Router', 'MIT'],
  ['react-native-svg', 'MIT'],
  ['react-native-mmkv', 'MIT'],
  ['react-native-health-connect', 'MIT'],
  ['react-native-safe-area-context', 'MIT'],
  ['react-native-screens', 'MIT'],
  ['i18next', 'MIT'],
  ['react-i18next', 'MIT'],
  ['Zod', 'MIT'],
];
