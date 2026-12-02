import type { CollectResult, HistoryDay, HistorySummary } from './model';

/**
 * Everything the History screen needs from a data source.
 * `FakeHistoryRepository` implements it in memory today; `HttpHistoryRepository` calls the API.
 */
export interface HistoryRepository {
  /** Streak, milestones, badges, goals and coin balance. */
  getSummary(): Promise<HistorySummary>;
  /** Every day with data from `from` to `to` (inclusive, `yyyy-MM-dd`), oldest first. */
  listDays(from: string, to: string): Promise<HistoryDay[]>;
  /**
   * Collects the coins of a reached streak milestone. The idempotency key makes a retry safe:
   * the server pays a milestone once, however many times the request arrives.
   */
  collectStreakReward(days: number, idempotencyKey: string): Promise<CollectResult>;
}
