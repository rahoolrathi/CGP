/** Department race: departments ranked by average steps per person who joined. */
export const challengeKinds = ['departmentRace', 'teamGoal', 'personalGoal'] as const;
export type ChallengeKind = (typeof challengeKinds)[number];

export const challengeStatuses = ['active', 'upcoming', 'finished'] as const;
export type ChallengeStatus = (typeof challengeStatuses)[number];

/** Colour family of the badge and banner. Admins pick one when they create a challenge. */
export const challengeThemes = ['maroon', 'teal', 'gold'] as const;
export type ChallengeTheme = (typeof challengeThemes)[number];

export const emblemIcons = ['flag', 'mapPin', 'zap', 'trophy', 'star', 'footprints'] as const;
export type EmblemIcon = (typeof emblemIcons)[number];

export interface Emblem {
  theme: ChallengeTheme;
  icon: EmblemIcon;
  /** Short text drawn instead of the icon, e.g. "18" for National Day. */
  text: string | null;
}

export interface ChallengePerson {
  id: string;
  fullName: string;
}

/** Where a challenge stands right now, by kind. */
export type ChallengeProgress =
  | {
      kind: 'departmentRace';
      /** Null when the employee's department has nobody in the race yet. */
      myDepartment: {
        id: string;
        name: string;
        shortName: string;
        rank: number;
        total: number;
        averageSteps: number;
      } | null;
      /** The department one place ahead, and the average steps needed to pass it. */
      ahead: { name: string; gap: number } | null;
    }
  | {
      kind: 'teamGoal';
      doneKm: number;
      targetKm: number;
      nextStop: { name: string; km: number } | null;
    }
  | { kind: 'personalGoal'; steps: number; targetSteps: number };

export interface ChallengeSummary {
  id: string;
  kind: ChallengeKind;
  status: ChallengeStatus;
  /** Admin-written, already in the reader's language. */
  title: string;
  /** Qatar calendar days, inclusive. */
  startsOn: string;
  endsOn: string;
  emblem: Emblem;
  joined: boolean;
  /** Upcoming only: the employee asked to be told when it starts. */
  reminder: boolean;
  participantCount: number;
  /** Up to three faces for the card. Colleagues who hide their steps are never included. */
  participantPreview: ChallengePerson[];
  progress: ChallengeProgress;
  /** Finished only. */
  result: { place: number | null; total: number | null; reached: boolean } | null;
  /** Cosmetic unlock for finishers, e.g. "National Day trophy banner". No cash value. */
  unlock: string | null;
  /** Coins it costs to join; 0 means free. Coins are recognition only, never cash. */
  entryCoins: number;
  /**
   * Coins CGB gives at the end, set by the admin. They never come from other people's
   * entry coins, so a challenge is not a wager.
   */
  rewards: CoinReward[];
  /** Finished only: coins this employee earned, or null if they did not take part. */
  coinsEarned: number | null;
}

/**
 * One reward line. `place` 1 to 3 goes to everyone in that place (a department race pays
 * each member of the department); null goes to everyone who reaches the goal.
 */
export interface CoinReward {
  place: number | null;
  coins: number;
}

export interface ChallengeList {
  challenges: ChallengeSummary[];
  /** The employee's coin balance, so the screens can tell what they can afford. */
  coinBalance: number;
  updatedAt: string;
}

/** What a join or leave returns: the changed challenge and the new balance. */
export interface ParticipationResult {
  challenge: ChallengeSummary;
  coinBalance: number;
}

/** Someone who joined. Steps are null for colleagues who hide them. */
export interface Participant {
  id: string;
  fullName: string;
  departmentName: string;
  steps: number | null;
  isMe: boolean;
}

export interface ParticipantPage {
  people: Participant[];
  /** Opaque; null on the last page. */
  nextCursor: string | null;
  /** Matches for the search, not only this page. */
  total: number;
}

export interface Standing {
  rank: number;
  departmentId: string;
  name: string;
  shortName: string;
  /** Average steps per person for a race, kilometres for a team goal. */
  value: number;
  isMine: boolean;
}

/** Rule lines are keys under `challenges.rules`, so the server never sends English. */
export const ruleKeys = [
  'averagePerPerson',
  'lateJoinCounts',
  'healthConnectOnly',
  'stepsPerKm',
  'postcardAtStops',
  'weekendTarget',
  'noRanking',
] as const;
export type RuleKey = (typeof ruleKeys)[number];

export interface ChallengeDetail {
  challenge: ChallengeSummary;
  /** Department race and team goal. */
  standings: Standing[];
  /** Team goal only, in order along the route. */
  route: { name: string; km: number }[];
  /** Personal goal: a few colleagues who joined. */
  whoIsIn: (ChallengePerson & { departmentName: string })[];
  /** The employee's own days in the challenge so far. Empty if they have not joined. */
  myDays: { date: string; steps: number }[];
  /** Department race: the employee's department, for the summary strip. */
  myDepartmentJoined: { joined: number; members: number } | null;
  rules: RuleKey[];
}

export const challengeErrorCodes = [
  'notFound',
  'closed',
  'notEnoughCoins',
  'network',
  'unknown',
] as const;
export type ChallengeErrorCode = (typeof challengeErrorCodes)[number];

export class ChallengeError extends Error {
  constructor(readonly code: ChallengeErrorCode) {
    super(code);
    this.name = 'ChallengeError';
  }
}

/** About 1,330 steps make a kilometre (0.75 m a step). */
export const STEPS_PER_KM = 1333;
