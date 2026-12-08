export const nationalities = ['QA', 'PK', 'IN', 'EG', 'JO', 'PH', 'GB', 'OT'] as const;
export type Nationality = (typeof nationalities)[number];

export const genders = ['male', 'female'] as const;
export type Gender = (typeof genders)[number];

export const activityLevels = ['low', 'light', 'active', 'very'] as const;
export type ActivityLevel = (typeof activityLevels)[number];

export const interests = [
  'walk',
  'run',
  'cycle',
  'football',
  'padel',
  'swim',
  'yoga',
  'gym',
  'hike',
] as const;
export type Interest = (typeof interests)[number];

/**
 * Optional details the employee adds about themselves. Health fields are personal data:
 * only the employee sees them, and every field can be left empty.
 */
export interface ProfileDetails {
  nationality: Nationality | null;
  /** `yyyy-MM-dd` */
  dateOfBirth: string | null;
  gender: Gender | null;
  heightCm: number | null;
  weightKg: number | null;
  activity: ActivityLevel | null;
  interests: Interest[];
}

export interface ProfileSettings {
  dailyGoal: number;
  /** Enforced by the server: rankings and kudos never show this employee's step counts. */
  hideSteps: boolean;
}

export interface ProfileStats {
  totalSteps: number;
  bestStreak: number;
  /** Place in the company ranking this week; null while hidden or not ranked. */
  rank: number | null;
}

export interface Device {
  id: string;
  name: string;
  /** ISO time it was last used. */
  lastActiveAt: string;
  current: boolean;
}

export interface Profile {
  details: ProfileDetails;
  settings: ProfileSettings;
  stats: ProfileStats;
  devices: Device[];
  /** A short-lived signed URL; null when no photo is set. Re-fetch the profile once it expires. */
  photoUrl: string | null;
}

export const GOAL_MIN = 2_000;
export const GOAL_MAX = 30_000;
export const GOAL_STEP = 500;
export const HEIGHT_RANGE = { min: 120, max: 220 } as const;
export const WEIGHT_RANGE = { min: 35, max: 200 } as const;

export type ProfileErrorCode = 'network' | 'invalid';

export class ProfileError extends Error {
  constructor(readonly code: ProfileErrorCode) {
    super(code);
    this.name = 'ProfileError';
  }
}

/** Whole years between the date of birth and today (both `yyyy-MM-dd`). */
export function ageOn(dateOfBirth: string | null, today: string): number | null {
  if (!dateOfBirth) return null;
  const [by, bm, bd] = dateOfBirth.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  if (!by || !bm || !bd || !ty || !tm || !td) return null;
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age;
}

export function bmiOf(heightCm: number | null, weightKg: number | null): number | null {
  if (!heightCm || !weightKg) return null;
  return Math.round((weightKg / Math.pow(heightCm / 100, 2)) * 10) / 10;
}

export type BmiBand = 'under' | 'healthy' | 'over' | 'high';

export function bmiBand(bmi: number): BmiBand {
  if (bmi < 18.5) return 'under';
  if (bmi < 25) return 'healthy';
  if (bmi < 30) return 'over';
  return 'high';
}

/** Share of the optional details filled in, plus the first one still missing. */
export function completion(details: ProfileDetails): { share: number; missing: string | null } {
  const checks: [boolean, string][] = [
    [!!details.nationality, 'nationality'],
    [!!details.dateOfBirth, 'dateOfBirth'],
    [!!details.gender, 'gender'],
    [!!details.heightCm, 'height'],
    [!!details.weightKg, 'weight'],
    [!!details.activity, 'activity'],
    [details.interests.length > 0, 'interests'],
  ];
  // Name and email come from HR, so they always count as done.
  const done = checks.filter(([ok]) => ok).length + 2;
  return {
    share: done / (checks.length + 2),
    missing: checks.find(([ok]) => !ok)?.[1] ?? null,
  };
}

/** Rough daily water target: 35 ml per kg, rounded to 100 ml, 1.5 to 4 litres. */
export function suggestedWaterMl(weightKg: number | null): number {
  if (!weightKg) return 2_500;
  return Math.min(Math.max(Math.round((weightKg * 35) / 100) * 100, 1_500), 4_000);
}
