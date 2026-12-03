/**
 * Rankings domain types shared by the screen and every data source (fake today, HTTP later).
 * They mirror the planned `/api/v1/rankings` contract. Rankings are precomputed by a job,
 * never on request, and privacy is applied by the server: a colleague who hides their steps
 * arrives here with no id, name or steps at all, so the app cannot leak them.
 */

export const rankingPeriods = ['today', 'week', 'month'] as const;
export type RankingPeriod = (typeof rankingPeriods)[number];

export const rankingScopes = ['all', 'department'] as const;
export type RankingScope = (typeof rankingScopes)[number];

export interface RankedPerson {
  id: string;
  fullName: string;
  departmentName: string;
}

export interface PersonEntry {
  rank: number;
  /** Places moved since the previous period: positive is up. Null when new. */
  move: number | null;
  isMe: boolean;
  /** Null when the colleague hides their steps (never null for me). */
  person: RankedPerson | null;
  departmentName: string;
  steps: number | null;
}

export interface MyRank {
  rank: number;
  total: number;
  steps: number;
  move: number | null;
  /** My steps are hidden from colleagues; I still see them. */
  hidden: boolean;
  /** Steps needed to pass the person one place above, or null when I lead. */
  stepsToNext: number | null;
  /** My lead over number 2 when I am first. */
  lead: number | null;
}

export interface PeopleRanking {
  period: RankingPeriod;
  scope: RankingScope;
  /** ISO 8601 UTC time the ranking job last ran. */
  updatedAt: string;
  departmentName: string;
  entries: PersonEntry[];
  /** Null until I have steps in this period. */
  me: MyRank | null;
  nextCursor: string | null;
}

export interface DepartmentEntry {
  rank: number;
  move: number | null;
  id: string;
  name: string;
  /** Two letters for the tile, e.g. "FI". */
  shortName: string;
  memberCount: number;
  averageSteps: number;
  totalSteps: number;
  isMine: boolean;
}

export interface DepartmentRanking {
  period: RankingPeriod;
  updatedAt: string;
  entries: DepartmentEntry[];
  /** My steps in this period, to compare with my department's average. */
  mySteps: number;
}

export interface DepartmentDetail {
  department: DepartmentEntry;
  /** Up to 3 colleagues who show their steps. */
  topWalkers: { person: RankedPerson; steps: number; isMe: boolean }[];
}

export const rankingErrorCodes = ['notFound', 'network', 'unknown'] as const;
export type RankingErrorCode = (typeof rankingErrorCodes)[number];

export class RankingError extends Error {
  constructor(readonly code: RankingErrorCode) {
    super(code);
    this.name = 'RankingError';
  }
}
