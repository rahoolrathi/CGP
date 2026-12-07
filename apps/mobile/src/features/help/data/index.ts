import type { HelpRepository } from './HelpRepository';
import { HttpHelpRepository } from './HttpHelpRepository';

export const helpRepository: HelpRepository = new HttpHelpRepository();

export * from './model';
export type { HelpRepository } from './HelpRepository';
