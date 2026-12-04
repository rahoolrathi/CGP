export const helpTopics = [
  'sync',
  'healthConnect',
  'coins',
  'badges',
  'privacy',
  'account',
] as const;
export type HelpTopic = (typeof helpTopics)[number];

/** Screens an answer can link to. */
export type FaqLink = 'healthConnect' | 'badges' | 'privacy';

export interface Faq {
  /** Question and answer come from i18n `help.faq.<id>`. */
  id: string;
  topic: HelpTopic;
  link?: FaqLink;
}

export const faqs: readonly Faq[] = [
  { id: 'notUpdating', topic: 'sync', link: 'healthConnect' },
  { id: 'fewerThanWatch', topic: 'sync' },
  { id: 'whatWeRead', topic: 'healthConnect', link: 'healthConnect' },
  { id: 'flagged', topic: 'healthConnect' },
  { id: 'coinsFor', topic: 'coins' },
  { id: 'coinsCap', topic: 'coins' },
  { id: 'unlockBadge', topic: 'badges', link: 'badges' },
  { id: 'whoSees', topic: 'privacy', link: 'privacy' },
  { id: 'forgotPassword', topic: 'account' },
  { id: 'department', topic: 'account' },
];

export const reportCategories = ['steps', 'signIn', 'kudos', 'coins', 'other'] as const;
export type ReportCategory = (typeof reportCategories)[number];

export const REPORT_MIN_LENGTH = 5;
export const REPORT_MAX_LENGTH = 500;

export interface ProblemReport {
  category: ReportCategory;
  message: string;
  /** App version, build and Android version only. No steps, location or account data. */
  device: { app: string; build: string; os: string } | null;
}

export interface ReportReceipt {
  /** Short reference the employee can quote, e.g. "CGB-2418". */
  ticket: string;
}

export const helpErrorCodes = ['network', 'tooMany'] as const;
export type HelpErrorCode = (typeof helpErrorCodes)[number];

export class HelpError extends Error {
  constructor(readonly code: HelpErrorCode) {
    super(code);
    this.name = 'HelpError';
  }
}
