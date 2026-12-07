import { HttpProfileRepository } from './HttpProfileRepository';
import type { ProfileRepository } from './ProfileRepository';

export const profileRepository: ProfileRepository = new HttpProfileRepository();

export * from './model';
export type { ProfileRepository } from './ProfileRepository';
