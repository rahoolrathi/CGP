export type AboutDoc = 'privacy' | 'terms';

/** Sections of the privacy notice and terms; text lives in i18n `about.<doc>.<section>`. */
export const docSections: Record<AboutDoc, readonly string[]> = {
  privacy: ['collect', 'why', 'choices', 'law'],
  terms: ['who', 'fairPlay', 'kudos', 'coins'],
};
