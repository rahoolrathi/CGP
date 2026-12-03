import { addDays, daysBetween, qatarToday } from '../../../shared/dates';
import type { CurrentEmployee } from '../../identity/currentEmployee';
import type { ChallengesRepository } from './ChallengesRepository';
import {
  ChallengeError,
  STEPS_PER_KM,
  type ChallengeDetail,
  type ChallengeList,
  type ChallengeSummary,
  type Standing,
} from './model';

const LATENCY_MS = 300;
const wait = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const departments: Record<string, { name: string; shortName: string; members: number }> = {
  fin: { name: 'Finance', shortName: 'FI', members: 32 },
  ops: { name: 'Operations', shortName: 'OP', members: 54 },
  it: { name: 'IT', shortName: 'IT', members: 41 },
  hr: { name: 'HR', shortName: 'HR', members: 18 },
  mkt: { name: 'Marketing', shortName: 'MK', members: 22 },
  risk: { name: 'Risk', shortName: 'RI', members: 27 },
  retail: { name: 'Retail Banking', shortName: 'RB', members: 61 },
  treasury: { name: 'Treasury', shortName: 'TR', members: 15 },
};

/** Average steps per joined member so far. */
const raceAverages: [string, number][] = [
  ['it', 29850],
  ['fin', 28940],
  ['ops', 28110],
  ['hr', 27400],
  ['treasury', 26980],
  ['mkt', 25700],
  ['risk', 24950],
  ['retail', 23800],
];
/** Kilometres each department has walked toward the team goal, without the employee. */
const teamKm: [string, number][] = [
  ['retail', 96],
  ['ops', 88],
  ['it', 71],
  ['fin', 33.1],
  ['risk', 36],
  ['mkt', 28],
  ['hr', 22],
  ['treasury', 17],
];
const route = [
  { name: 'Al Khor', km: 60 },
  { name: 'Al Ruwais', km: 130 },
  { name: 'Zubarah', km: 170 },
  { name: 'Dukhan', km: 260 },
  { name: 'Salwa', km: 340 },
  { name: 'Sealine', km: 470 },
  { name: 'Al Wakrah', km: 560 },
  { name: 'Doha', km: 600 },
];
const people = {
  khalid: { id: 'c-khalid', fullName: 'Khalid Al-Marri' },
  reem: { id: 'c-reem', fullName: 'Reem Al-Ansari' },
  omar: { id: 'c-omar', fullName: 'Omar Haddad' },
  fatima: { id: 'c-fatima', fullName: 'Fatima Al-Kuwari' },
  hamad: { id: 'c-hamad', fullName: 'Hamad Al-Kaabi' },
  layla: { id: 'c-layla', fullName: 'Layla Hassan' },
  dana: { id: 'c-dana', fullName: 'Dana Fakhro' },
  ali: { id: 'c-ali', fullName: 'Ali Al-Naimi' },
};
const myDailySteps = [9620, 8710, 9600, 10240, 7980, 11020, 9350];

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const round1 = (value: number) => Math.round(value * 10) / 10;

/**
 * In-memory challenges for building the screens before the backend exists. Dates are
 * relative to today in Qatar, so the data stays believable whenever the app runs.
 */
export class FakeChallengesRepository implements ChallengesRepository {
  private readonly joined = new Set<string>(['national-day']);
  private readonly reminders = new Set<string>();
  private readonly seenKeys = new Map<string, ChallengeSummary>();
  private readonly today = qatarToday();

  constructor(private readonly me: CurrentEmployee) {}

  async list(): Promise<ChallengeList> {
    await wait();
    return clone({ challenges: this.all(), updatedAt: new Date().toISOString() });
  }

  async getChallenge(id: string): Promise<ChallengeDetail> {
    await wait();
    const challenge = this.find(id);
    const joined = challenge.joined;
    let standings: Standing[] = [];
    if (challenge.kind === 'departmentRace' && challenge.status !== 'upcoming') {
      standings = raceAverages.map(([dep, value], i) => this.standing(i + 1, dep, value));
    } else if (challenge.kind === 'teamGoal' && challenge.status !== 'upcoming') {
      standings = teamKm
        .map(([dep, km]): [string, number] => [
          dep,
          dep === 'fin' && joined ? km + this.myKm() : km,
        ])
        .sort((a, b) => b[1] - a[1])
        .map(([dep, km], i) => this.standing(i + 1, dep, round1(km)));
    }
    return clone({
      challenge,
      standings,
      route: challenge.kind === 'teamGoal' ? route : [],
      whoIsIn:
        challenge.kind === 'personalGoal'
          ? [
              { ...people.fatima, departmentName: 'Operations' },
              { ...people.omar, departmentName: 'IT' },
              { ...people.khalid, departmentName: 'Finance' },
              { ...people.dana, departmentName: 'Marketing' },
              { ...people.reem, departmentName: 'Finance' },
              { ...people.ali, departmentName: 'HR' },
            ]
          : [],
      myDays: joined && challenge.status === 'active' ? this.myDays(challenge.startsOn) : [],
      myDepartmentJoined:
        challenge.kind === 'departmentRace' ? { joined: 25 + (joined ? 1 : 0), members: 32 } : null,
      rules:
        challenge.kind === 'departmentRace'
          ? ['averagePerPerson', 'lateJoinCounts', 'healthConnectOnly']
          : challenge.kind === 'teamGoal'
            ? ['stepsPerKm', 'postcardAtStops', 'healthConnectOnly']
            : ['weekendTarget', 'noRanking', 'healthConnectOnly'],
    } satisfies ChallengeDetail);
  }

  async join(id: string, idempotencyKey: string): Promise<ChallengeSummary> {
    return this.once(idempotencyKey, () => {
      const challenge = this.find(id);
      if (challenge.status === 'finished') throw new ChallengeError('closed');
      this.joined.add(id);
      return this.find(id);
    });
  }

  async leave(id: string, idempotencyKey: string): Promise<ChallengeSummary> {
    return this.once(idempotencyKey, () => {
      this.find(id);
      this.joined.delete(id);
      return this.find(id);
    });
  }

  async setReminder(id: string, on: boolean): Promise<ChallengeSummary> {
    await wait();
    const challenge = this.find(id);
    if (challenge.status !== 'upcoming') throw new ChallengeError('closed');
    if (on) this.reminders.add(id);
    else this.reminders.delete(id);
    return clone(this.find(id));
  }

  private async once(key: string, run: () => ChallengeSummary): Promise<ChallengeSummary> {
    await wait();
    const seen = this.seenKeys.get(key);
    if (seen) return clone(seen);
    const result = run();
    this.seenKeys.set(key, result);
    return clone(result);
  }

  private find(id: string): ChallengeSummary {
    const challenge = this.all().find((c) => c.id === id);
    if (!challenge) throw new ChallengeError('notFound');
    return challenge;
  }

  private standing(rank: number, dep: string, value: number): Standing {
    const d = departments[dep] ?? { name: dep, shortName: dep.slice(0, 2).toUpperCase() };
    return {
      rank,
      departmentId: dep,
      name: d.name,
      shortName: d.shortName,
      value,
      isMine: d.name === this.me.departmentName,
    };
  }

  private myDays(startsOn: string) {
    const days = Math.min(daysBetween(startsOn, this.today) + 1, myDailySteps.length);
    return Array.from({ length: Math.max(days, 0) }, (_, i) => ({
      date: addDays(startsOn, i),
      steps: myDailySteps[i] ?? 0,
    }));
  }

  private myKm(): number {
    return round1(sum(this.myDays(addDays(this.today, -2)).map((d) => d.steps)) / STEPS_PER_KM);
  }

  private all(): ChallengeSummary[] {
    const t = this.today;
    const is = (id: string) => this.joined.has(id);
    const fin = raceAverages.findIndex(([dep]) => dep === 'fin');
    const finAvg = raceAverages[fin]?.[1] ?? 0;
    const ahead = raceAverages[fin - 1];
    const doneKm = round1(sum(teamKm.map(([, km]) => km)) + (is('around-qatar') ? this.myKm() : 0));
    const nextStop = route.find((stop) => stop.km > doneKm) ?? null;
    const none = { place: null, total: null, reached: false };

    return [
      {
        id: 'national-day',
        kind: 'departmentRace',
        status: 'active',
        title: 'National Day Race',
        startsOn: addDays(t, -2),
        endsOn: addDays(t, 15),
        emblem: { theme: 'maroon', icon: 'flag', text: '18' },
        joined: is('national-day'),
        reminder: false,
        participantCount: 178 + (is('national-day') ? 1 : 0),
        participantPreview: [people.khalid, people.reem, people.omar],
        progress: {
          kind: 'departmentRace',
          myDepartment: {
            id: 'fin',
            name: this.me.departmentName,
            shortName: 'FI',
            rank: fin + 1,
            total: raceAverages.length,
            averageSteps: finAvg,
          },
          ahead: ahead
            ? { name: departments[ahead[0]]?.name ?? ahead[0], gap: ahead[1] - finAvg + 1 }
            : null,
        },
        result: null,
        unlock: 'National Day trophy banner',
      },
      {
        id: 'around-qatar',
        kind: 'teamGoal',
        status: 'active',
        title: 'Around Qatar',
        startsOn: addDays(t, -2),
        endsOn: addDays(t, 28),
        emblem: { theme: 'teal', icon: 'mapPin', text: null },
        joined: is('around-qatar'),
        reminder: false,
        participantCount: 198 + (is('around-qatar') ? 1 : 0),
        participantPreview: [people.fatima, people.hamad, people.layla],
        progress: { kind: 'teamGoal', doneKm, targetKm: 600, nextStop },
        result: null,
        unlock: 'Around Qatar ring style',
      },
      {
        id: 'weekend-20k',
        kind: 'personalGoal',
        status: 'active',
        title: 'Weekend 20K',
        startsOn: addDays(t, 1),
        endsOn: addDays(t, 2),
        emblem: { theme: 'gold', icon: 'zap', text: null },
        joined: is('weekend-20k'),
        reminder: false,
        participantCount: 64 + (is('weekend-20k') ? 1 : 0),
        participantPreview: [people.dana, people.ali, people.omar],
        progress: { kind: 'personalGoal', steps: 0, targetSteps: 20000 },
        result: null,
        unlock: 'Golden weekend ring style',
      },
      {
        id: 'new-year-streak',
        kind: 'departmentRace',
        status: 'upcoming',
        title: 'New Year Streak',
        startsOn: addDays(t, 29),
        endsOn: addDays(t, 59),
        emblem: { theme: 'maroon', icon: 'star', text: null },
        joined: false,
        reminder: this.reminders.has('new-year-streak'),
        participantCount: 0,
        participantPreview: [],
        progress: { kind: 'departmentRace', myDepartment: null, ahead: null },
        result: null,
        unlock: 'New Year celebration effect',
      },
      {
        id: 'sport-day',
        kind: 'teamGoal',
        status: 'upcoming',
        title: 'Sport Day Warm-up',
        startsOn: addDays(t, 61),
        endsOn: addDays(t, 68),
        emblem: { theme: 'teal', icon: 'footprints', text: null },
        joined: false,
        reminder: this.reminders.has('sport-day'),
        participantCount: 0,
        participantPreview: [],
        progress: { kind: 'teamGoal', doneKm: 0, targetKm: 750, nextStop: null },
        result: null,
        unlock: 'Sport Day sticker pack',
      },
      {
        id: 'november-move',
        kind: 'departmentRace',
        status: 'finished',
        title: 'November Move',
        startsOn: addDays(t, -32),
        endsOn: addDays(t, -3),
        emblem: { theme: 'maroon', icon: 'trophy', text: null },
        joined: true,
        reminder: false,
        participantCount: 201,
        participantPreview: [],
        progress: { kind: 'departmentRace', myDepartment: null, ahead: null },
        result: { place: 2, total: 8, reached: false },
        unlock: 'Silver team banner',
      },
      {
        id: 'walk-to-work',
        kind: 'teamGoal',
        status: 'finished',
        title: 'Walk to Work',
        startsOn: addDays(t, -24),
        endsOn: addDays(t, -20),
        emblem: { theme: 'teal', icon: 'footprints', text: null },
        joined: false,
        reminder: false,
        participantCount: 187,
        participantPreview: [],
        progress: { kind: 'teamGoal', doneKm: 1605, targetKm: 1500, nextStop: null },
        result: { ...none, reached: true },
        unlock: 'Commuter sticker pack',
      },
      {
        id: 'summer-steps',
        kind: 'departmentRace',
        status: 'finished',
        title: 'Summer Steps',
        startsOn: addDays(t, -150),
        endsOn: addDays(t, -120),
        emblem: { theme: 'gold', icon: 'trophy', text: null },
        joined: true,
        reminder: false,
        participantCount: 166,
        participantPreview: [],
        progress: { kind: 'departmentRace', myDepartment: null, ahead: null },
        result: { place: 5, total: 8, reached: false },
        unlock: null,
      },
    ];
  }
}
