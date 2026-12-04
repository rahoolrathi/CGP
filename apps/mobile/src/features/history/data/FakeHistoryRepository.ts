import { addDays, daysBetween, qatarToday } from '../../../shared/dates';
import type { HistoryRepository } from './HistoryRepository';
import { bestStreak, currentStreak, milestoneStatuses, reachedGoal } from './logic';
import {
  HistoryError,
  type CollectResult,
  type HistoryDay,
  type HistorySummary,
  type MetricGoals,
  type StreakSummary,
} from './model';
import { fakeLedger } from '../../../shared/coins/fakeLedger';

const LATENCY_MS = 300;
/** How far back the fake history goes. */
const HISTORY_DAYS = 120;
/** The fake user has kept the goal for this many days in a row, ending yesterday. */
const SEEDED_STREAK = 12;

const goals: MetricGoals = { steps: 10_000, distance: 7.5, active: 60, calories: 400 };

const wait = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Deterministic 0..1 from a date, so the same day always shows the same numbers. */
function noise(date: string): number {
  let x = Number(date.replaceAll('-', '')) * 2654435761;
  x = (x ^ (x >>> 13)) * 1274126177;
  return ((x >>> 0) % 10_000) / 10_000;
}

function makeDay(date: string, steps: number, isFlagged = false): HistoryDay {
  return {
    date,
    steps,
    distanceMeters: Math.round(steps * 0.75),
    activeMinutes: Math.round(steps / 110),
    caloriesKcal: Math.round(steps * 0.045),
    isFlagged,
  };
}

/**
 * In-memory stand-in for the History API, seeded with realistic data relative to today.
 * It applies the same rules the server will (a milestone pays once, only when reached,
 * idempotent collects), so the screen behaves the same when the real backend is plugged in.
 */
export class FakeHistoryRepository implements HistoryRepository {
  private readonly today: string;
  private readonly days: HistoryDay[];
  private readonly byDate: Map<string, HistoryDay>;
  private readonly collected = new Set<number>();
  private readonly seenKeys = new Map<string, CollectResult>();

  constructor(now = new Date()) {
    this.today = qatarToday(now);
    const first = addDays(this.today, -(HISTORY_DAYS - 1));
    this.days = Array.from({ length: HISTORY_DAYS }, (_, index) => {
      const date = addDays(first, index);
      const ago = daysBetween(date, this.today);
      const r = noise(date);
      if (ago === 0) return makeDay(date, 6_420);
      if (ago <= SEEDED_STREAK) return makeDay(date, 10_000 + Math.round(r * 5_400));
      if (ago === SEEDED_STREAK + 1) return makeDay(date, 4_310);
      // A long run earlier on, so "best streak" is beaten by nothing yet.
      if (ago >= 40 && ago < 61) return makeDay(date, 10_200 + Math.round(r * 4_000));
      if (ago === 61) return makeDay(date, 3_150);
      return makeDay(date, Math.round(2_500 + r * 11_000), ago === 17 || ago === 33);
    });
    this.byDate = new Map(this.days.map((day) => [day.date, day]));
  }

  async getSummary(): Promise<HistorySummary> {
    await wait();
    return clone({
      today: this.today,
      firstDay: this.days[0]?.date ?? this.today,
      goals,
      coinBalance: fakeLedger.balance(),
      streak: this.streak(),
    });
  }

  async listDays(from: string, to: string): Promise<HistoryDay[]> {
    await wait();
    return clone(this.days.filter((day) => day.date >= from && day.date <= to));
  }

  async collectStreakReward(days: number, idempotencyKey: string): Promise<CollectResult> {
    await wait();
    const seen = this.seenKeys.get(idempotencyKey);
    if (seen) return clone(seen);
    const milestone = this.streak().milestones.find((m) => m.days === days);
    if (!milestone) throw new HistoryError('notReady');
    if (milestone.status === 'collected') throw new HistoryError('alreadyCollected');
    if (milestone.status !== 'ready') throw new HistoryError('notReady');
    this.collected.add(days);
    fakeLedger.change(milestone.reward);
    const result: CollectResult = { coinBalance: fakeLedger.balance(), streak: this.streak() };
    this.seenKeys.set(idempotencyKey, result);
    return clone(result);
  }

  private streak(): StreakSummary {
    const current = currentStreak(this.byDate, this.today, goals);
    return {
      current,
      best: Math.max(bestStreak(this.days, goals), current),
      lastSevenDays: Array.from({ length: 7 }, (_, index) => {
        const date = addDays(this.today, index - 6);
        return { date, reached: reachedGoal(this.byDate.get(date), goals) };
      }),
      milestones: milestoneStatuses(current, this.collected),
    };
  }
}
