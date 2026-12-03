import { addDays, qatarToday } from '../../../shared/dates';
import type { WaterRepository } from './WaterRepository';
import { totalMl, type WaterEntry, type WaterSettings } from './model';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const PAST_WEEK = [2_400, 2_600, 1_900, 2_550, 2_100, 2_700];

function at(hours: number, minutes: number): string {
  const d = new Date();
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

/** Demo data until the water API ships. */
export class FakeWaterRepository implements WaterRepository {
  private settings: WaterSettings = { goalMl: 2_500, reminders: true };
  private entries: WaterEntry[] = [
    { id: 'w1', ml: 250, at: at(7, 40) },
    { id: 'w2', ml: 500, at: at(10, 15) },
    { id: 'w3', ml: 150, at: at(12, 30) },
    { id: 'w4', ml: 250, at: at(14, 5) },
  ].filter((e) => new Date(e.at).getTime() <= Date.now());
  private keys = new Map<string, WaterEntry>();

  async overview() {
    await wait(300);
    const today = qatarToday();
    const week = PAST_WEEK.map((ml, i) => ({
      date: addDays(today, i - PAST_WEEK.length),
      ml,
      goalMl: this.settings.goalMl,
    }));
    week.push({ date: today, ml: totalMl(this.entries), goalMl: this.settings.goalMl });
    let streak = 0;
    for (let i = week.length - 2; i >= 0 && (week[i]?.ml ?? 0) >= (week[i]?.goalMl ?? 1); i--)
      streak++;
    return {
      date: today,
      entries: [...this.entries],
      week,
      settings: { ...this.settings },
      streak,
    };
  }

  async add(ml: number, idempotencyKey: string) {
    await wait(250);
    const seen = this.keys.get(idempotencyKey);
    if (seen) return seen;
    const entry = { id: `w${Date.now()}`, ml, at: new Date().toISOString() };
    this.entries.push(entry);
    this.keys.set(idempotencyKey, entry);
    return entry;
  }

  async remove(entryId: string) {
    await wait(200);
    this.entries = this.entries.filter((e) => e.id !== entryId);
  }

  async saveSettings(patch: Partial<WaterSettings>) {
    await wait(250);
    this.settings = { ...this.settings, ...patch };
    return { ...this.settings };
  }
}
