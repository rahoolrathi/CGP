import { z } from 'zod';
import { apiRequest } from '../../../shared/api';
import type { ProfileRepository } from './ProfileRepository';
import {
  activityLevels,
  genders,
  GOAL_MAX,
  GOAL_MIN,
  HEIGHT_RANGE,
  interests,
  nationalities,
  ProfileError,
  WEIGHT_RANGE,
  type ProfileDetails,
  type ProfileSettings,
} from './model';

/*
 * Planned API contract (under /api/v1, JSON, RFC 7807 errors with a `code`):
 *   GET    /me/profile            -> Profile
 *   PUT    /me/profile/details    ProfileDetails -> ProfileDetails
 *   PATCH  /me/settings           Partial<ProfileSettings> -> ProfileSettings
 *   DELETE /me/devices/{id}       -> 204 (revokes that phone's refresh tokens)
 * The server enforces hideSteps on every ranking and kudos response.
 */

const details = z.object({
  nationality: z.enum(nationalities).nullable(),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  gender: z.enum(genders).nullable(),
  heightCm: z.number().int().min(HEIGHT_RANGE.min).max(HEIGHT_RANGE.max).nullable(),
  weightKg: z.number().min(WEIGHT_RANGE.min).max(WEIGHT_RANGE.max).nullable(),
  activity: z.enum(activityLevels).nullable(),
  interests: z.array(z.enum(interests)).max(interests.length),
});
const settings = z.object({
  dailyGoal: z.number().int().min(GOAL_MIN).max(GOAL_MAX),
  hideSteps: z.boolean(),
});
const profile = z.object({
  details,
  settings,
  stats: z.object({
    totalSteps: z.number().int().nonnegative(),
    bestStreak: z.number().int().nonnegative(),
    rank: z.number().int().positive().nullable(),
  }),
  devices: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        name: z.string().max(80),
        lastActiveAt: z.string().max(40),
        current: z.boolean(),
      }),
    )
    .max(20),
  photoUrl: z.string().max(2_000).nullable(),
});
const photoResponse = z.object({ photoUrl: z.string().max(2_000).nullable() });
const empty = z.unknown();

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch {
    throw new ProfileError('network');
  }
}

export class HttpProfileRepository implements ProfileRepository {
  get() {
    return call(() => apiRequest('GET', '/me/profile', profile));
  }

  saveDetails(value: ProfileDetails) {
    return call(() => apiRequest('PUT', '/me/profile/details', details, details.parse(value)));
  }

  saveSettings(patch: Partial<ProfileSettings>) {
    return call(() =>
      apiRequest('PATCH', '/me/settings', settings, settings.partial().parse(patch)),
    );
  }

  async removeDevice(deviceId: string) {
    await call(() => apiRequest('DELETE', `/me/devices/${encodeURIComponent(deviceId)}`, empty));
  }

  async setPhoto(base64: string, contentType: string) {
    const result = await call(() =>
      apiRequest('PUT', '/me/profile/photo', photoResponse, { base64, contentType }),
    );
    return result.photoUrl;
  }

  async removePhoto() {
    await call(() => apiRequest('DELETE', '/me/profile/photo', empty));
  }
}
