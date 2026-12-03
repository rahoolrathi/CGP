import { z } from 'zod';
import { ApiError, apiRequest } from '../../../shared/api';
import type { RankingsRepository } from './RankingsRepository';
import { RankingError, rankingErrorCodes, type RankingPeriod, type RankingScope } from './model';

/*
 * Planned API contract (all under /api/v1, JSON, RFC 7807 errors with a `code`).
 * Rankings are read from tables a scheduled job fills; nothing is ranked on request.
 * The server removes the id, name and steps of anyone who hides their steps.
 *   GET /rankings/people?period=week&scope=all&cursor=...  -> PeopleRanking
 *   GET /rankings/departments?period=week                  -> DepartmentRanking
 *   GET /rankings/departments/{id}?period=week             -> DepartmentDetail
 * Responses are validated with Zod, so a contract drift fails loudly instead of rendering junk.
 */

const period = z.enum(['today', 'week', 'month']);
const move = z.number().int().nullable();

const personSchema = z.object({
  id: z.string().min(1).max(64),
  fullName: z.string().min(1).max(120),
  departmentName: z.string().max(80),
});

const departmentSchema = z.object({
  rank: z.number().int().positive(),
  move,
  id: z.string().regex(/^[\w-]{1,64}$/),
  name: z.string().min(1).max(80),
  shortName: z.string().min(1).max(3),
  memberCount: z.number().int().nonnegative(),
  averageSteps: z.number().nonnegative(),
  totalSteps: z.number().nonnegative(),
  isMine: z.boolean(),
});

const peopleSchema = z.object({
  period,
  scope: z.enum(['all', 'department']),
  updatedAt: z.string(),
  departmentName: z.string(),
  entries: z.array(
    z.object({
      rank: z.number().int().positive(),
      move,
      isMe: z.boolean(),
      person: personSchema.nullable(),
      departmentName: z.string(),
      steps: z.number().int().nonnegative().nullable(),
    }),
  ),
  me: z
    .object({
      rank: z.number().int().positive(),
      total: z.number().int().positive(),
      steps: z.number().int().nonnegative(),
      move,
      hidden: z.boolean(),
      stepsToNext: z.number().int().nonnegative().nullable(),
      lead: z.number().int().nonnegative().nullable(),
    })
    .nullable(),
  nextCursor: z.string().nullable(),
});

const departmentsSchema = z.object({
  period,
  updatedAt: z.string(),
  entries: z.array(departmentSchema),
  mySteps: z.number().int().nonnegative(),
});

const departmentDetailSchema = z.object({
  department: departmentSchema,
  topWalkers: z
    .array(
      z.object({ person: personSchema, steps: z.number().int().nonnegative(), isMe: z.boolean() }),
    )
    .max(3),
});

async function call<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (error instanceof ApiError) {
      throw new RankingError(rankingErrorCodes.find((c) => c === error.code) ?? 'unknown');
    }
    throw new RankingError(error instanceof TypeError ? 'network' : 'unknown');
  }
}

export class HttpRankingsRepository implements RankingsRepository {
  listPeople(p: RankingPeriod, scope: RankingScope, cursor?: string | null) {
    const query = new URLSearchParams({ period: p, scope });
    if (cursor) query.set('cursor', cursor);
    return call(() => apiRequest('GET', `/rankings/people?${query.toString()}`, peopleSchema));
  }

  listDepartments(p: RankingPeriod) {
    return call(() => apiRequest('GET', `/rankings/departments?period=${p}`, departmentsSchema));
  }

  getDepartment(departmentId: string, p: RankingPeriod) {
    const id = encodeURIComponent(departmentId);
    return call(() =>
      apiRequest('GET', `/rankings/departments/${id}?period=${p}`, departmentDetailSchema),
    );
  }
}
