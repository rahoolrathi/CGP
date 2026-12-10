import { qatarToday } from '../../../shared/dates';

/** Where coins came from or went. Each ledger entry kind belongs to one source. */
export const coinSources = ['challenges', 'kudos', 'steps'] as const;
export type CoinSource = (typeof coinSources)[number];

/**
 * One line of the coin ledger. The server sends the kind and its facts, never English,
 * and the app words it in the employee's language.
 */
export const coinEntryKinds = [
  'challengeEntry',
  'challengeReward',
  'challengeGoal',
  'challengeRefund',
  'kudosReceived',
  'kudosGiven',
  'dailyGoal',
  'streak',
  'badge',
] as const;
export type CoinEntryKind = (typeof coinEntryKinds)[number];

export const sourceOf: Record<CoinEntryKind, CoinSource> = {
  challengeEntry: 'challenges',
  challengeReward: 'challenges',
  challengeGoal: 'challenges',
  challengeRefund: 'challenges',
  kudosReceived: 'kudos',
  kudosGiven: 'kudos',
  dailyGoal: 'steps',
  streak: 'steps',
  badge: 'steps',
};

export interface CoinEntry {
  id: string;
  kind: CoinEntryKind;
  /** Positive when earned, negative when spent. Never zero. */
  amount: number;
  /** UTC instant, ISO 8601. */
  occurredAt: string;
  /** Balance straight after this entry, from the ledger. */
  balanceAfter: number;
  /** Challenge or colleague name, or the badge id for `badge`, when the kind has one. */
  subject: string | null;
  /** Finishing place for `challengeReward`. */
  place: number | null;
  /** Days in a row for `streak`. */
  days: number | null;
}

export const walletRanges = ['week', 'month', 'lastMonth', 'all'] as const;
export type WalletRange = (typeof walletRanges)[number];

export const coinFlows = ['all', 'in', 'out'] as const;
export type CoinFlow = (typeof coinFlows)[number];

export interface WalletQuery {
  range: WalletRange;
  source: CoinSource | 'all';
  flow: CoinFlow;
}

export interface WalletSummary {
  balance: number;
  dailyGiftCap: number;
  givenToday: number;
  /** Coins earned and spent in the range and source asked for (flow is ignored). */
  earned: number;
  spent: number;
}

export interface WalletPage {
  summary: WalletSummary;
  entries: CoinEntry[];
  nextCursor: string | null;
}

/** The Qatar calendar day of a UTC instant. */
export function qatarDay(iso: string): string {
  return qatarToday(new Date(iso));
}
