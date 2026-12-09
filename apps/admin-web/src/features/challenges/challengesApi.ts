import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiDelete, apiGet, apiPost, apiSend } from '../../lib/apiClient';

export const challengeKinds = ['departmentRace', 'teamGoal', 'personalGoal'] as const;
export const challengeThemes = ['maroon', 'teal', 'gold'] as const;
export const emblemIcons = ['flag', 'mapPin', 'zap', 'trophy', 'star', 'footprints'] as const;
export const ruleKeys = [
  'averagePerPerson',
  'lateJoinCounts',
  'healthConnectOnly',
  'stepsPerKm',
  'postcardAtStops',
  'weekendTarget',
  'noRanking',
] as const;

const stopSchema = z.object({ name: z.string(), km: z.number() });
const rewardSchema = z.object({ place: z.number().nullable(), coins: z.number() });

const challengeSchema = z.object({
  id: z.string(),
  kind: z.enum(challengeKinds),
  titleEn: z.string(),
  titleAr: z.string(),
  startsOn: z.string(),
  endsOn: z.string(),
  status: z.enum(['active', 'upcoming', 'finished']),
  theme: z.enum(challengeThemes),
  icon: z.enum(emblemIcons),
  emblemText: z.string().nullable(),
  targetSteps: z.number().nullable(),
  targetKm: z.number().nullable(),
  route: z.array(stopSchema),
  rewards: z.array(rewardSchema),
  rules: z.array(z.string()),
  unlock: z.string().nullable(),
  entryCoins: z.number(),
  participantCount: z.number(),
  settled: z.boolean(),
});

export type AdminChallenge = z.infer<typeof challengeSchema>;
/** The title is typed once, in English or Arabic; the server translates it. */
export type ChallengeInput = Omit<
  AdminChallenge,
  'id' | 'status' | 'participantCount' | 'settled' | 'titleEn' | 'titleAr'
> & { title: string };

const key = ['admin', 'challenges'] as const;

export function useChallenges() {
  return useQuery({
    queryKey: key,
    queryFn: ({ signal }) => apiGet('/admin/challenges', z.array(challengeSchema), signal),
  });
}

function useChallengeMutation<T>(run: (value: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

export const useSaveChallenge = () =>
  useChallengeMutation(({ id, input }: { id: string | null; input: ChallengeInput }) =>
    id
      ? apiSend('PUT', `/admin/challenges/${id}`, challengeSchema, input)
      : apiSend('POST', '/admin/challenges', challengeSchema, input),
  );

export const useEndChallenge = () =>
  useChallengeMutation((id: string) => apiPost(`/admin/challenges/${id}/end`));

export const useDeleteChallenge = () =>
  useChallengeMutation((id: string) => apiDelete(`/admin/challenges/${id}`));
