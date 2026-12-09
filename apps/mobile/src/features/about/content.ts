export type AboutDoc = 'privacy' | 'terms';

/** Sections of the privacy notice and terms; text lives in i18n `about.<doc>.<section>`. */
export const docSections: Record<AboutDoc, readonly string[]> = {
  privacy: ['collect', 'optional', 'why', 'who', 'choices', 'law'],
  terms: ['who', 'fairPlay', 'kudos', 'coins'],
};

/** Full, public privacy notice (Google Play and Health Connect link to it too). */
export const PRIVACY_URL =
  process.env.EXPO_PUBLIC_PRIVACY_URL ?? 'https://cgb-steps-admin.vercel.app/privacy';
