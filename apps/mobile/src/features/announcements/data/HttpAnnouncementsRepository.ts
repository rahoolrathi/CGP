import { z } from 'zod';
import { apiRequest } from '../../../shared/api';
import { announcementSchema, type Announcement } from './model';

/*
 * API contract (under /api/v1):
 *   GET  /announcements               -> { items: Announcement[] } (live ones for me, newest first)
 *   POST /announcements/{id}/read     -> 204
 *   POST /announcements/{id}/dismiss  -> 204 (hides the Home card; also counts as read)
 */

const list = z.object({ items: z.array(announcementSchema).max(20) });
const empty = z.unknown();

export class HttpAnnouncementsRepository {
  async list(): Promise<Announcement[]> {
    return (await apiRequest('GET', '/announcements', list)).items;
  }

  async markRead(id: string): Promise<void> {
    await apiRequest('POST', `/announcements/${encodeURIComponent(id)}/read`, empty, undefined, {
      background: true,
    });
  }

  async dismiss(id: string): Promise<void> {
    await apiRequest('POST', `/announcements/${encodeURIComponent(id)}/dismiss`, empty);
  }
}
