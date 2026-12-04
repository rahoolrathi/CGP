import { addDays, firstOfMonth, monthOf, qatarToday, shiftMonth } from '../../../shared/dates';
import type { WalletRepository } from './WalletRepository';
import { qatarDay, sourceOf, type CoinEntry, type CoinEntryKind, type WalletQuery } from './model';
import { fakeLedger } from '../../../shared/coins/fakeLedger';

const START_BALANCE = 240;
const HOUR_MS = 60 * 60 * 1000;

interface Seed {
  daysAgo: number;
  /** Qatar clock hour, 0 to 23. */
  hour: number;
  kind: CoinEntryKind;
  amount: number;
  subject?: string;
  place?: number;
  days?: number;
}

/** Newest first, like the ledger. */
const SEEDS: Seed[] = [
  { daysAgo: 0, hour: 8, kind: 'challengeEntry', amount: -50, subject: 'Weekend 20K' },
  { daysAgo: 0, hour: 7, kind: 'kudosReceived', amount: 20, subject: 'Reem Al-Ansari' },
  { daysAgo: 0, hour: 6, kind: 'dailyGoal', amount: 10 },
  { daysAgo: 1, hour: 22, kind: 'challengeGoal', amount: 120, subject: 'Weekend 20K' },
  { daysAgo: 1, hour: 15, kind: 'kudosGiven', amount: -30, subject: 'Omar Haddad' },
  { daysAgo: 1, hour: 9, kind: 'challengeReward', amount: 200, subject: 'November Move', place: 2 },
  { daysAgo: 5, hour: 11, kind: 'challengeRefund', amount: 30, subject: 'Sport Day Walk' },
  { daysAgo: 5, hour: 9, kind: 'challengeEntry', amount: -30, subject: 'Sport Day Walk' },
  { daysAgo: 5, hour: 6, kind: 'streak', amount: 50, days: 7 },
  { daysAgo: 18, hour: 13, kind: 'kudosReceived', amount: 30, subject: 'Khalid Al-Marri' },
  {
    daysAgo: 34,
    hour: 9,
    kind: 'challengeReward',
    amount: 300,
    subject: 'October Climb',
    place: 1,
  },
  { daysAgo: 40, hour: 18, kind: 'kudosGiven', amount: -20, subject: 'Sara Al-Kuwari' },
];

/** In-memory ledger for development and tests. Same contract as the real API. */
export class FakeWalletRepository implements WalletRepository {
  private readonly entries: CoinEntry[];
  private readonly today: string;

  constructor(now = new Date()) {
    const today = qatarToday(now);
    let balance = START_BALANCE;
    this.entries = SEEDS.map((seed, i) => {
      const day = addDays(today, -seed.daysAgo);
      // A Qatar clock time on that day, stored as UTC like the server does.
      const at = Date.parse(`${day}T00:00:00Z`) + (seed.hour - 3) * HOUR_MS;
      const entry: CoinEntry = {
        id: `ledger-${i + 1}`,
        kind: seed.kind,
        amount: seed.amount,
        occurredAt: new Date(at).toISOString(),
        balanceAfter: balance,
        subject: seed.subject ?? null,
        place: seed.place ?? null,
        days: seed.days ?? null,
      };
      balance -= seed.amount;
      return entry;
    });
    this.today = today;
  }

  async page(query: WalletQuery, cursor: string | null, limit: number) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const inRange = this.entries.filter(
      (e) =>
        this.inRange(qatarDay(e.occurredAt), query.range) &&
        (query.source === 'all' || sourceOf[e.kind] === query.source),
    );
    const earned = inRange.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0);
    const spent = inRange.filter((e) => e.amount < 0).reduce((s, e) => s - e.amount, 0);
    const shown = inRange.filter(
      (e) => query.flow === 'all' || (query.flow === 'in' ? e.amount > 0 : e.amount < 0),
    );
    const start = cursor ? Number(cursor) : 0;
    const end = start + limit;
    return {
      summary: { balance: fakeLedger.balance(), dailyGiftCap: 50, givenToday: 10, earned, spent },
      entries: shown.slice(start, end),
      nextCursor: end < shown.length ? String(end) : null,
    };
  }

  private inRange(day: string, range: WalletQuery['range']) {
    const thisMonth = monthOf(this.today);
    switch (range) {
      case 'week':
        return day > addDays(this.today, -7);
      case 'month':
        return day >= firstOfMonth(thisMonth);
      case 'lastMonth':
        return day >= firstOfMonth(shiftMonth(thisMonth, -1)) && day < firstOfMonth(thisMonth);
      case 'all':
        return true;
    }
  }
}
