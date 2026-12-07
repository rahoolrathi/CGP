import type { BadgesRepository } from './BadgesRepository';
import { HttpBadgesRepository } from './HttpBadgesRepository';

export const badgesRepository: BadgesRepository = new HttpBadgesRepository();

export * from './model';
export type { BadgesRepository } from './BadgesRepository';
