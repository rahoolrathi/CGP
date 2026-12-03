import type { RankingsRepository } from './RankingsRepository';
import {
  RankingError,
  type DepartmentDetail,
  type DepartmentEntry,
  type DepartmentRanking,
  type PeopleRanking,
  type PersonEntry,
  type RankedPerson,
  type RankingPeriod,
  type RankingScope,
} from './model';

const LATENCY_MS = 300;
const QATAR_OFFSET_MS = 3 * 60 * 60 * 1000;

const wait = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

interface FakeDepartment {
  id: string;
  name: string;
  shortName: string;
  memberCount: number;
}

const departments: FakeDepartment[] = [
  { id: 'fin', name: 'Finance', shortName: 'FI', memberCount: 32 },
  { id: 'ops', name: 'Operations', shortName: 'OP', memberCount: 54 },
  { id: 'it', name: 'IT', shortName: 'IT', memberCount: 41 },
  { id: 'hr', name: 'HR', shortName: 'HR', memberCount: 18 },
  { id: 'mkt', name: 'Marketing', shortName: 'MK', memberCount: 22 },
  { id: 'risk', name: 'Risk', shortName: 'RI', memberCount: 27 },
  { id: 'retail', name: 'Retail Banking', shortName: 'RB', memberCount: 61 },
  { id: 'treasury', name: 'Treasury', shortName: 'TR', memberCount: 15 },
];

/** [id, name, department, hides steps]. Ids starting `c-` match the Kudos directory. */
const roster: [string, string, string, boolean?][] = [
  ['c-fatima', 'Fatima Al-Kuwari', 'ops'],
  ['c-omar', 'Omar Haddad', 'it'],
  ['c-mariam', 'Mariam Al-Sulaiti', 'hr'],
  ['c-khalid', 'Khalid Al-Marri', 'fin'],
  ['c-sara', 'Sara Nair', 'mkt', true],
  ['c-yousef', 'Yousef Al-Emadi', 'fin'],
  ['c-noora', 'Noora Al-Mannai', 'fin'],
  ['c-hamad', 'Hamad Al-Kaabi', 'ops'],
  ['c-rania', 'Rania Saleh', 'it'],
  ['c-ali', 'Ali Al-Naimi', 'hr'],
  ['c-dana', 'Dana Fakhro', 'mkt'],
  ['c-jassim', 'Jassim Al-Obaidli', 'ops'],
  ['r-aisha', 'Aisha Al-Thani', 'risk'],
  ['r-mohammed', 'Mohammed Al-Sada', 'retail'],
  ['r-layla', 'Layla Hassan', 'treasury'],
  ['r-abdulla', 'Abdulla Al-Kubaisi', 'retail'],
  ['r-hessa', 'Hessa Al-Hajri', 'risk', true],
  ['r-faisal', 'Faisal Al-Mohannadi', 'treasury'],
  ['r-reem', 'Reem Al-Ansari', 'fin'],
  ['r-tariq', 'Tariq Mansour', 'it'],
  ['r-noor', 'Noor Al-Khater', 'retail'],
  ['r-saad', 'Saad Al-Dosari', 'ops'],
  ['r-maha', 'Maha Al-Rumaihi', 'hr'],
  ['r-ibrahim', 'Ibrahim Khalil', 'risk'],
  ['r-amal', 'Amal Al-Naemi', 'mkt'],
  ['r-nasser', 'Nasser Al-Attiyah', 'treasury'],
  ['r-huda', 'Huda Al-Shamari', 'retail'],
  ['r-ahmed', 'Ahmed Farouk', 'it'],
  ['r-shaikha', 'Shaikha Al-Misnad', 'fin', true],
  ['r-rashid', 'Rashid Al-Hamad', 'ops'],
  ['r-lina', 'Lina Aziz', 'mkt'],
  ['r-majid', 'Majid Al-Suwaidi', 'retail'],
  ['r-asma', 'Asma Al-Jaber', 'risk'],
  ['r-hassan', 'Hassan Qureshi', 'it'],
  ['r-muna', 'Muna Al-Baker', 'hr'],
  ['r-salem', 'Salem Al-Marzouqi', 'treasury'],
  ['r-wafa', 'Wafa Al-Kaabi', 'fin'],
  ['r-karim', 'Karim Nasser', 'retail'],
  ['r-jawaher', 'Jawaher Al-Thani', 'ops'],
  ['r-bilal', 'Bilal Rahman', 'it'],
];

function noise(seed: number): number {
  let x = Math.imul(seed, 2654435761) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
  return (x % 10_000) / 10_000;
}

interface Walker {
  person: RankedPerson;
  departmentId: string;
  hidden: boolean;
  isMe: boolean;
  steps: number;
  previous: number;
}

/**
 * In-memory stand-in for the Rankings API, seeded relative to today (Qatar).
 * It applies the server's privacy rule: hidden colleagues lose their id, name and steps
 * before anything leaves the "server", while still holding their place.
 */
export class FakeRankingsRepository implements RankingsRepository {
  private readonly me: RankedPerson & { departmentId: string };
  private readonly days: Record<RankingPeriod, number>;
  private readonly updatedAt: string;

  constructor(me: { id: string; fullName: string; departmentName: string }, now = new Date()) {
    const department = departments.find((d) => d.name === me.departmentName) ?? departments[0];
    this.me = {
      ...me,
      departmentName: department?.name ?? '',
      departmentId: department?.id ?? 'fin',
    };
    const qatar = new Date(now.getTime() + QATAR_OFFSET_MS);
    this.days = { today: 1, week: qatar.getUTCDay() + 1, month: qatar.getUTCDate() };
    this.updatedAt = new Date(now.getTime() - 10 * 60_000).toISOString();
  }

  async listPeople(period: RankingPeriod, scope: RankingScope): Promise<PeopleRanking> {
    await wait();
    const walkers = this.walkers(period).filter(
      (w) => scope === 'all' || w.departmentId === this.me.departmentId,
    );
    const ranked = rank(walkers, (w) => w.steps);
    const before = new Map(rank(walkers, (w) => w.previous).map((w) => [w.item, w.rank]));
    const entries: PersonEntry[] = ranked.map(({ item, rank: place }) => ({
      rank: place,
      move: (before.get(item) ?? place) - place,
      isMe: item.isMe,
      person: item.hidden && !item.isMe ? null : item.person,
      departmentName: item.person.departmentName,
      steps: item.hidden && !item.isMe ? null : item.steps,
    }));
    const mine = ranked.find((r) => r.item.isMe);
    const above = mine ? ranked[mine.rank - 2] : undefined;
    const below = mine ? ranked[mine.rank] : undefined;
    return clone({
      period,
      scope,
      updatedAt: this.updatedAt,
      departmentName: this.me.departmentName,
      entries,
      me: mine
        ? {
            rank: mine.rank,
            total: ranked.length,
            steps: mine.item.steps,
            move: (before.get(mine.item) ?? mine.rank) - mine.rank,
            hidden: mine.item.hidden,
            stepsToNext: above ? above.item.steps - mine.item.steps + 1 : null,
            lead: above ? null : mine.item.steps - (below?.item.steps ?? 0),
          }
        : null,
      nextCursor: null,
    });
  }

  async listDepartments(period: RankingPeriod): Promise<DepartmentRanking> {
    await wait();
    const walkers = this.walkers(period);
    return clone({
      period,
      updatedAt: this.updatedAt,
      entries: this.departmentEntries(walkers),
      mySteps: walkers.find((w) => w.isMe)?.steps ?? 0,
    });
  }

  async getDepartment(departmentId: string, period: RankingPeriod): Promise<DepartmentDetail> {
    await wait();
    const walkers = this.walkers(period);
    const department = this.departmentEntries(walkers).find((d) => d.id === departmentId);
    if (!department) throw new RankingError('notFound');
    const topWalkers = walkers
      .filter((w) => w.departmentId === departmentId && (!w.hidden || w.isMe))
      .sort((a, b) => b.steps - a.steps)
      .slice(0, 3)
      .map((w) => ({ person: w.person, steps: w.steps, isMe: w.isMe }));
    return clone({ department, topWalkers });
  }

  private walkers(period: RankingPeriod): Walker[] {
    const days = this.days[period];
    const salt = period === 'today' ? 11 : period === 'week' ? 23 : 37;
    const list: Walker[] = roster.map(([id, fullName, departmentId, hidden], index) => {
      const perDay = 4_200 + noise(index * 7 + salt) * 9_800;
      const before = perDay * (0.86 + noise(index * 7 + salt + 1) * 0.28);
      return {
        person: {
          id,
          fullName,
          departmentName: departments.find((d) => d.id === departmentId)?.name ?? '',
        },
        departmentId,
        hidden: !!hidden,
        isMe: false,
        steps: Math.round(perDay * days),
        previous: Math.round(before * days),
      };
    });
    const mePerDay = period === 'today' ? 7_820 : period === 'week' ? 9_310 : 9_150;
    list.push({
      person: {
        id: this.me.id,
        fullName: this.me.fullName,
        departmentName: this.me.departmentName,
      },
      departmentId: this.me.departmentId,
      hidden: false,
      isMe: true,
      steps: mePerDay * days,
      previous: Math.round(mePerDay * days * 0.93),
    });
    return list;
  }

  private departmentEntries(walkers: Walker[]): DepartmentEntry[] {
    const stats = departments.map((d) => {
      const members = walkers.filter((w) => w.departmentId === d.id);
      const count = Math.max(members.length, 1);
      // Hidden colleagues still count toward the average; they are never named.
      const average = members.reduce((sum, w) => sum + w.steps, 0) / count;
      const previous = members.reduce((sum, w) => sum + w.previous, 0) / count;
      return { d, average, previous };
    });
    const before = new Map(rank(stats, (s) => s.previous).map((s) => [s.item.d.id, s.rank]));
    return rank(stats, (s) => s.average).map(({ item, rank: place }) => ({
      rank: place,
      move: (before.get(item.d.id) ?? place) - place,
      id: item.d.id,
      name: item.d.name,
      shortName: item.d.shortName,
      memberCount: item.d.memberCount,
      averageSteps: Math.round(item.average),
      totalSteps: Math.round(item.average * item.d.memberCount),
      isMine: item.d.id === this.me.departmentId,
    }));
  }
}

function rank<T>(items: T[], score: (item: T) => number): { item: T; rank: number }[] {
  return [...items]
    .sort((a, b) => score(b) - score(a))
    .map((item, index) => ({ item, rank: index + 1 }));
}
