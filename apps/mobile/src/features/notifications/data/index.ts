import { HttpNotificationsRepository } from './HttpNotificationsRepository';
import type { NotificationsRepository } from './NotificationsRepository';

export const notificationsRepository: NotificationsRepository = new HttpNotificationsRepository();

export * from './model';
export type { NotificationsRepository } from './NotificationsRepository';
