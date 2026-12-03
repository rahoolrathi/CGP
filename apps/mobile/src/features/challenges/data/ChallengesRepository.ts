import type {
  ChallengeDetail,
  ChallengeList,
  ChallengeSummary,
  ParticipantPage,
  ParticipationResult,
} from './model';

/**
 * Everything the Challenges screens need. One fake and one HTTP implementation;
 * screens only ever talk to this interface.
 */
export interface ChallengesRepository {
  /** Active, upcoming and finished challenges, with the employee's own state and coins. */
  list(): Promise<ChallengeList>;
  getChallenge(id: string): Promise<ChallengeDetail>;
  /**
   * Joins and takes the entry coins in one server transaction. Fails with
   * `notEnoughCoins` when the balance is too low. Idempotent per key.
   */
  join(id: string, idempotencyKey: string): Promise<ParticipationResult>;
  /** Leaves. Entry coins come back only if the challenge has not started. Idempotent per key. */
  leave(id: string, idempotencyKey: string): Promise<ParticipationResult>;
  /** Turns the "tell me when it starts" reminder on or off for an upcoming challenge. */
  setReminder(id: string, on: boolean): Promise<ChallengeSummary>;
  /** Who joined, searched by name or department on the server, a page at a time. */
  participants(
    id: string,
    options: { query: string; cursor: string | null; limit: number },
  ): Promise<ParticipantPage>;
}
