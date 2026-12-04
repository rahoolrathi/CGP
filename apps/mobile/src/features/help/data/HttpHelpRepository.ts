import { z } from 'zod';
import { ApiError, apiRequest } from '../../../shared/api';
import type { HelpRepository } from './HelpRepository';
import {
  HelpError,
  REPORT_MAX_LENGTH,
  REPORT_MIN_LENGTH,
  reportCategories,
  type ProblemReport,
} from './model';

/*
 * Planned API contract (under /api/v1, JSON, RFC 7807 errors with a `code`):
 *   POST /support/reports  ProblemReport (Idempotency-Key) -> { ticket }
 *        429 with code "tooMany" when the employee has sent too many reports today.
 */

const request = z.object({
  category: z.enum(reportCategories),
  message: z.string().trim().min(REPORT_MIN_LENGTH).max(REPORT_MAX_LENGTH),
  device: z
    .object({ app: z.string().max(20), build: z.string().max(20), os: z.string().max(20) })
    .nullable(),
});
const receipt = z.object({ ticket: z.string().regex(/^[A-Z0-9-]{3,20}$/) });

export class HttpHelpRepository implements HelpRepository {
  async report(report: ProblemReport, idempotencyKey: string) {
    try {
      return await apiRequest('POST', '/support/reports', receipt, request.parse(report), {
        idempotencyKey,
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) throw new HelpError('tooMany');
      throw new HelpError('network');
    }
  }
}
