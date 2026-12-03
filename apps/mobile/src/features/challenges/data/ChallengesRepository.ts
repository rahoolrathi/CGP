import type { ChallengeDetail, ChallengeList, ChallengeSummary } from './model';

/**
 * Everything the Challenges screens need. One fake and one HTTP implementation;
 * screens only ever talk to this interface.
 */
export interface ChallengesRepository {
  /** Active, upcoming and finished challenges, with the employee's own state. */
  list(): Promise<ChallengeList>;
  getChallenge(id: string): Promise<ChallengeDetail>;
  /** Idempotent: a retried join with the same key changes nothing. */
  join(id: string, idempotencyKey: string): Promise<ChallengeSummary>;
  leave(id: string, idempotencyKey: string): Promise<ChallengeSummary>;
  /** Turns the "tell me when it starts" reminder on or off for an upcoming challenge. */
  setReminder(id: string, on: boolean): Promise<ChallengeSummary>;
}
