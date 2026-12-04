import type { NotificationsRepository } from './NotificationsRepository';
import type { AppNotification, NotificationPrefs } from './model';

const LATENCY_MS = 350;
const wait = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Demo inbox, timed relative to now so the Today / Yesterday / Earlier groups fill. */
export class FakeNotificationsRepository implements NotificationsRepository {
  private items: AppNotification[];
  private settings: NotificationPrefs = {
    kudos: true,
    badges: true,
    challenges: true,
    goal: true,
    water: true,
    news: true,
    quietHours: true,
  };

  constructor(now = Date.now()) {
    const at = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();
    const base = { read: false, actorInitials: null, coins: null, targetId: null, actorId: null };
    this.items = [
      {
        ...base,
        id: 'n-1',
        type: 'kudos',
        createdAt: at(12),
        params: { name: 'Fatima Al-Kuwari' },
        actorInitials: 'FK',
        actorId: 'c-fatima',
        coins: 10,
        targetId: 'k-4',
      },
      {
        ...base,
        id: 'n-2',
        type: 'badge',
        createdAt: at(95),
        params: { badgeId: 'halfMillion' },
        coins: 100,
      },
      {
        ...base,
        id: 'n-3',
        type: 'challengeRank',
        createdAt: at(160),
        params: { department: 'Finance', rank: 1 },
        targetId: 'national-day',
      },
      {
        ...base,
        id: 'n-4',
        type: 'water',
        createdAt: at(220),
        read: true,
        params: { ml: 1150, goal: 2500 },
      },
      {
        ...base,
        id: 'n-5',
        type: 'streak',
        createdAt: at(60 * 26),
        read: true,
        params: { days: 12, steps: 2100 },
      },
      {
        ...base,
        id: 'n-6',
        type: 'kudosReaction',
        createdAt: at(60 * 31),
        read: true,
        params: { name: 'Omar Haddad' },
        actorInitials: 'OH',
        targetId: 'k-3',
      },
      {
        ...base,
        id: 'n-7',
        type: 'rankUp',
        createdAt: at(60 * 36),
        read: true,
        params: { rank: 14, places: 6 },
      },
      {
        ...base,
        id: 'n-8',
        type: 'announcement',
        createdAt: at(60 * 24 * 3),
        read: true,
        params: { title: 'Corniche walk', body: 'Friday 7:00 · Gate 2' },
      },
      {
        ...base,
        id: 'n-9',
        type: 'challengeNew',
        createdAt: at(60 * 24 * 4),
        read: true,
        params: { challenge: 'Around Qatar' },
        targetId: 'around-qatar',
      },
    ];
  }

  async list() {
    await wait();
    return clone(this.items);
  }

  async markRead(ids?: string[]) {
    await wait();
    this.items = this.items.map((n) => (!ids || ids.includes(n.id) ? { ...n, read: true } : n));
  }

  async remove(id: string) {
    await wait();
    this.items = this.items.filter((n) => n.id !== id);
  }

  async prefs() {
    await wait();
    return { ...this.settings };
  }

  async savePrefs(patch: Partial<NotificationPrefs>) {
    await wait();
    this.settings = { ...this.settings, ...patch };
    return { ...this.settings };
  }
}
