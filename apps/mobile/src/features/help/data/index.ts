import { FakeHelpRepository } from './FakeHelpRepository';
import type { HelpRepository } from './HelpRepository';
import { HttpHelpRepository } from './HttpHelpRepository';

/** Demo data by default; EXPO_PUBLIC_HELP_SOURCE=api uses the real endpoint. */
function createRepository(): HelpRepository {
  if (process.env.EXPO_PUBLIC_HELP_SOURCE === 'api') return new HttpHelpRepository();
  return new FakeHelpRepository();
}

export const helpRepository: HelpRepository = createRepository();

export * from './model';
export type { HelpRepository } from './HelpRepository';
