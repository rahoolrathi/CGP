import type { ProfileRepository } from './ProfileRepository';
import type { Profile, ProfileDetails, ProfileSettings } from './model';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

/** Demo data until the profile API ships. */
export class FakeProfileRepository implements ProfileRepository {
  private profile: Profile = {
    details: {
      nationality: 'QA',
      dateOfBirth: '1995-04-12',
      gender: 'male',
      heightCm: 172,
      weightKg: 72,
      activity: 'light',
      interests: ['walk', 'padel', 'football'],
    },
    settings: { dailyGoal: 10_000, hideSteps: false },
    stats: { totalSteps: 1_284_300, bestStreak: 21, rank: 14 },
    devices: [
      { id: 'this', name: 'Android', lastActiveAt: hoursAgo(0), current: true },
      { id: 'old', name: 'Galaxy A54', lastActiveAt: hoursAgo(72), current: false },
    ],
  };

  async get() {
    await wait(350);
    return clone(this.profile);
  }

  async saveDetails(details: ProfileDetails) {
    await wait(600);
    this.profile.details = clone(details);
    return clone(details);
  }

  async saveSettings(patch: Partial<ProfileSettings>) {
    await wait(300);
    this.profile.settings = { ...this.profile.settings, ...patch };
    if (this.profile.settings.hideSteps) this.profile.stats.rank = null;
    else this.profile.stats.rank ??= 14;
    return { ...this.profile.settings };
  }

  async removeDevice(deviceId: string) {
    await wait(400);
    this.profile.devices = this.profile.devices.filter((d) => d.id !== deviceId || d.current);
  }
}
