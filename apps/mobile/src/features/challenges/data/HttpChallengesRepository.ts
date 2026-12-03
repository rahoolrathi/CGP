import { z } from 'zod';
import { ApiError, apiRequest } from '../../../shared/api';
import type { ChallengesRepository } from './ChallengesRepository';
import {
  ChallengeError,
  challengeErrorCodes,
  challengeKinds,
  challengeStatuses,
  challengeThemes,
  emblemIcons,
  ruleKeys,
} from './model';

/*
 * Planned API contract (all under /api/v1, JSON, RFC 7807 errors with a `code`).
 * Standings are read from tables a scheduled job fills; nothing is ranked on request.
 * Colleagues who hide their steps count toward totals but are never listed by name.
 *   GET    /challenges                          -> ChallengeList
 *   GET    /challenges/{id}                     -> ChallengeDetail
 *   POST   /challenges/{id}/participation       -> ParticipationResult (Idempotency-Key)
 *   DELETE /challenges/{id}/participation       -> ParticipationResult (Idempotency-Key)
 *   PUT    /challenges/{id}/reminder  { on }    -> ChallengeSummary
 *   GET    /challenges/{id}/participants?q=&cursor=&limit= -> ParticipantPage
 * Joining takes the entry coins from the append-only coin ledger in the same transaction;
 * a short balance fails with code `notEnoughCoins`. Rewards are paid by a job at the end.
 * Responses are validated with Zod, so a contract drift fails loudly instead of rendering junk.
 */

const id = z.string().regex(/^[\w-]{1,64}$/);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const count = z.number().int().nonnegative();
const person = z.object({ id, fullName: z.string().min(1).max(120) });

const progress = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('departmentRace'),
    myDepartment: z
      .object({
        id,
        name: z.string().min(1).max(80),
        shortName: z.string().min(1).max(3),
        rank: z.number().int().positive(),
        total: z.number().int().positive(),
        averageSteps: z.number().nonnegative(),
      })
      .nullable(),
    ahead: z.object({ name: z.string().max(80), gap: z.number().nonnegative() }).nullable(),
  }),
  z.object({
    kind: z.literal('teamGoal'),
    doneKm: z.number().nonnegative(),
    targetKm: z.number().positive(),
    nextStop: z.object({ name: z.string().max(80), km: z.number().nonnegative() }).nullable(),
  }),
  z.object({
    kind: z.literal('personalGoal'),
    steps: count,
    targetSteps: z.number().int().positive(),
  }),
]);

const summary = z.object({
  id,
  kind: z.enum(challengeKinds),
  status: z.enum(challengeStatuses),
  title: z.string().min(1).max(80),
  startsOn: day,
  endsOn: day,
  emblem: z.object({
    theme: z.enum(challengeThemes),
    icon: z.enum(emblemIcons),
    text: z.string().min(1).max(3).nullable(),
  }),
  joined: z.boolean(),
  reminder: z.boolean(),
  participantCount: count,
  participantPreview: z.array(person).max(3),
  progress,
  result: z
    .object({
      place: z.number().int().positive().nullable(),
      total: z.number().int().positive().nullable(),
      reached: z.boolean(),
    })
    .nullable(),
  unlock: z.string().max(80).nullable(),
  entryCoins: count,
  rewards: z
    .array(z.object({ place: z.number().int().min(1).max(3).nullable(), coins: count }))
    .max(4),
  coinsEarned: count.nullable(),
});

const list = z.object({
  challenges: z.array(summary).max(100),
  coinBalance: count,
  updatedAt: z.string(),
});
const participation = z.object({ challenge: summary, coinBalance: count });
const participantPage = z.object({
  people: z
    .array(
      z.object({
        id,
        fullName: z.string().min(1).max(120),
        departmentName: z.string().max(80),
        steps: count.nullable(),
        isMe: z.boolean(),
      }),
    )
    .max(100),
  nextCursor: z.string().max(200).nullable(),
  total: count,
});

const detail = z.object({
  challenge: summary,
  standings: z.array(
    z.object({
      rank: z.number().int().positive(),
      departmentId: id,
      name: z.string().min(1).max(80),
      shortName: z.string().min(1).max(3),
      value: z.number().nonnegative(),
      isMine: z.boolean(),
    }),
  ),
  route: z.array(z.object({ name: z.string().max(80), km: z.number().nonnegative() })).max(20),
  whoIsIn: z.array(person.extend({ departmentName: z.string().max(80) })).max(20),
  myDays: z.array(z.object({ date: day, steps: count })).max(62),
  myDepartmentJoined: z.object({ joined: count, members: count }).nullable(),
  // Unknown rule keys from a newer server are dropped rather than shown as raw keys.
  rules: z
    .array(z.string())
    .transform((keys) =>
      keys.filter((k): k is (typeof ruleKeys)[number] =>
        (ruleKeys as readonly string[]).includes(k),
      ),
    ),
});

async function call<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (error instanceof ApiError) {
      throw new ChallengeError(challengeErrorCodes.find((c) => c === error.code) ?? 'unknown');
    }
    throw new ChallengeError(error instanceof TypeError ? 'network' : 'unknown');
  }
}

const path = (challengeId: string) => `/challenges/${encodeURIComponent(challengeId)}`;

export class HttpChallengesRepository implements ChallengesRepository {
  list() {
    return call(() => apiRequest('GET', '/challenges', list));
  }

  getChallenge(challengeId: string) {
    return call(() => apiRequest('GET', path(challengeId), detail));
  }

  join(challengeId: string, idempotencyKey: string) {
    return call(() =>
      apiRequest(
        'POST',
        `${path(challengeId)}/participation`,
        participation,
        {},
        { idempotencyKey },
      ),
    );
  }

  leave(challengeId: string, idempotencyKey: string) {
    return call(() =>
      apiRequest('DELETE', `${path(challengeId)}/participation`, participation, undefined, {
        idempotencyKey,
      }),
    );
  }

  setReminder(challengeId: string, on: boolean) {
    return call(() => apiRequest('PUT', `${path(challengeId)}/reminder`, summary, { on }));
  }

  participants(
    challengeId: string,
    { query, cursor, limit }: { query: string; cursor: string | null; limit: number },
  ) {
    const params = new URLSearchParams({ limit: String(limit) });
    if (query.trim()) params.set('q', query.trim().slice(0, 60));
    if (cursor) params.set('cursor', cursor);
    return call(() =>
      apiRequest('GET', `${path(challengeId)}/participants?${params.toString()}`, participantPage),
    );
  }
}
