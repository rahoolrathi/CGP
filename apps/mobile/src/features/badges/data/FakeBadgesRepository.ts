import { addDays, qatarToday } from '../../../shared/dates';
import type { BadgesRepository } from './BadgesRepository';
import { BadgeError, type Badge } from './model';

type Seed = Omit<Badge, 'earnedOn'> & { earnedDaysAgo?: number };

const SEEDS: Seed[] = [
  {
    id: 'first10k',
    category: 'steps',
    tier: 'bronze',
    icon: 'footprints',
    coins: 20,
    status: 'earned',
    earnedDaysAgo: 80,
    progress: 1,
    target: 1,
    unit: 'days',
  },
  {
    id: 'club100k',
    category: 'steps',
    tier: 'silver',
    icon: 'route',
    coins: 50,
    status: 'earned',
    earnedDaysAgo: 62,
    progress: 100_000,
    target: 100_000,
    unit: 'steps',
  },
  {
    id: 'halfMillion',
    category: 'steps',
    tier: 'gold',
    icon: 'mountain',
    coins: 100,
    status: 'new',
    earnedDaysAgo: 0,
    progress: 500_000,
    target: 500_000,
    unit: 'steps',
  },
  {
    id: 'million',
    category: 'steps',
    tier: 'gold',
    icon: 'crown',
    coins: 200,
    status: 'locked',
    progress: 512_400,
    target: 1_000_000,
    unit: 'steps',
  },
  {
    id: 'earlyBird',
    category: 'steps',
    tier: 'silver',
    icon: 'sun',
    coins: 50,
    status: 'locked',
    progress: 6,
    target: 10,
    unit: 'mornings',
  },
  {
    id: 'streak3',
    category: 'streaks',
    tier: 'bronze',
    icon: 'flame',
    coins: 20,
    status: 'earned',
    earnedDaysAgo: 78,
    progress: 3,
    target: 3,
    unit: 'days',
  },
  {
    id: 'streak7',
    category: 'streaks',
    tier: 'silver',
    icon: 'flame',
    coins: 50,
    status: 'earned',
    earnedDaysAgo: 5,
    progress: 7,
    target: 7,
    unit: 'days',
  },
  {
    id: 'streak30',
    category: 'streaks',
    tier: 'gold',
    icon: 'zap',
    coins: 150,
    status: 'locked',
    progress: 12,
    target: 30,
    unit: 'days',
  },
  {
    id: 'firstChallenge',
    category: 'challenges',
    tier: 'bronze',
    icon: 'flag',
    coins: 20,
    status: 'earned',
    earnedDaysAgo: 63,
    progress: 1,
    target: 1,
    unit: 'challenges',
  },
  {
    id: 'podium',
    category: 'challenges',
    tier: 'silver',
    icon: 'trophy',
    coins: 75,
    status: 'earned',
    earnedDaysAgo: 1,
    progress: 1,
    target: 1,
    unit: 'challenges',
  },
  {
    id: 'champion',
    category: 'challenges',
    tier: 'gold',
    icon: 'crown',
    coins: 150,
    status: 'locked',
    progress: 0,
    target: 1,
    unit: 'wins',
  },
  {
    id: 'teamPlayer',
    category: 'challenges',
    tier: 'special',
    icon: 'users',
    coins: 100,
    status: 'locked',
    progress: 3,
    target: 5,
    unit: 'races',
  },
  {
    id: 'firstKudos',
    category: 'kudos',
    tier: 'bronze',
    icon: 'heart',
    coins: 20,
    status: 'earned',
    earnedDaysAgo: 74,
    progress: 1,
    target: 1,
    unit: 'kudos',
  },
  {
    id: 'generous',
    category: 'kudos',
    tier: 'silver',
    icon: 'gift',
    coins: 50,
    status: 'locked',
    progress: 14,
    target: 20,
    unit: 'gifts',
  },
  {
    id: 'appreciated',
    category: 'kudos',
    tier: 'gold',
    icon: 'star',
    coins: 100,
    status: 'locked',
    progress: 21,
    target: 50,
    unit: 'kudos',
  },
];

/** In-memory badges for development and tests. Same contract as the real API. */
export class FakeBadgesRepository implements BadgesRepository {
  private badges: Badge[];

  constructor(now = new Date()) {
    const today = qatarToday(now);
    this.badges = SEEDS.map(({ earnedDaysAgo, ...seed }) => ({
      ...seed,
      earnedOn: earnedDaysAgo === undefined ? null : addDays(today, -earnedDaysAgo),
    }));
  }

  async list() {
    await delay();
    return { badges: this.badges };
  }

  async markSeen(badgeId: string) {
    await delay();
    const badge = this.find(badgeId);
    const seen: Badge = badge.status === 'new' ? { ...badge, status: 'earned' } : badge;
    this.badges = this.badges.map((b) => (b.id === badgeId ? seen : b));
    return seen;
  }

  async share(badgeId: string) {
    await delay();
    if (this.find(badgeId).status === 'locked') throw new BadgeError('notFound');
  }

  private find(badgeId: string) {
    const badge = this.badges.find((b) => b.id === badgeId);
    if (!badge) throw new BadgeError('notFound');
    return badge;
  }
}

const delay = () => new Promise((resolve) => setTimeout(resolve, 250));
