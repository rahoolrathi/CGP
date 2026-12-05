import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { apiGet, apiPut } from '../../lib/apiClient';
import { CoinIcon } from '../../ui/brand';
import { ErrorAlert, PageHead, Segments, SkeletonCards, Switch } from '../../ui/common';
import { useFeedback } from '../../ui/feedback';
import { Icon, isIconName } from '../../ui/Icon';
import { Medal } from '../../ui/Medal';

const badgeSchema = z.object({
  id: z.string(),
  category: z.string(),
  tier: z.string(),
  icon: z.string(),
  coins: z.number(),
  target: z.number(),
  unit: z.string(),
  isEnabled: z.boolean(),
  earnedCount: z.number(),
});

const categories = ['steps', 'streaks', 'challenges', 'kudos'] as const;
const key = ['admin', 'badges'] as const;

export function BadgesPage() {
  const { t, i18n } = useTranslation();
  const { toast } = useFeedback();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<string>('all');
  const badges = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => apiGet('/admin/badges', z.array(badgeSchema), signal),
  });
  const toggle = useMutation({
    mutationFn: ({ id, isEnabled }: { id: string; isEnabled: boolean }) =>
      apiPut(`/admin/badges/${encodeURIComponent(id)}/enabled`, { isEnabled }),
    onSuccess: (_, { isEnabled }) => {
      toast(t(isEnabled ? 'admin.badges.turnedOn' : 'admin.badges.turnedOff'));
      return queryClient.invalidateQueries({ queryKey: key });
    },
  });
  const n = (value: number) => value.toLocaleString(i18n.language);
  const list = badges.data ?? [];
  const shown = filter === 'all' ? list : list.filter((b) => b.category === filter);

  return (
    <section className="page">
      <PageHead
        icon="award"
        title={t('admin.badges.title')}
        count={badges.data ? list.length : undefined}
      >
        <Segments
          label={t('admin.badges.category')}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t('badges.filters.all') },
            ...categories.map((c) => ({ value: c, label: t(`badges.filters.${c}`) })),
          ]}
        />
      </PageHead>

      <ErrorAlert error={toggle.error ?? badges.error} />

      <div className="medal-grid">
        {badges.isPending && <SkeletonCards count={10} height={250} />}
        {shown.map((badge) => {
          const name = t(`badges.items.${badge.id}.name`, { defaultValue: badge.id });
          return (
            <article key={badge.id} className="medal-card" data-off={!badge.isEnabled}>
              <span className="medal-card__switch">
                <Switch
                  label={`${name}: ${t('admin.badges.enabled')}`}
                  checked={badge.isEnabled}
                  disabled={toggle.isPending}
                  onChange={(isEnabled) => toggle.mutate({ id: badge.id, isEnabled })}
                />
              </span>
              <Medal
                category={badge.category}
                tier={badge.tier}
                icon={isIconName(badge.icon) ? badge.icon : 'award'}
                size={88}
              />
              <strong className="medal-card__name">{name}</strong>
              <span className="muted num">
                {n(badge.target)}{' '}
                {t(`badges.units.${badge.unit}`, { count: badge.target, defaultValue: badge.unit })}
              </span>
              <div className="medal-card__stats">
                <span title={t('admin.badges.coins')}>
                  <CoinIcon size={16} />
                  {n(badge.coins)}
                </span>
                <span title={t('admin.badges.earned')}>
                  <Icon name="users" size={16} />
                  {n(badge.earnedCount)}
                </span>
                <span>{t(`badges.tiers.${badge.tier}`, { defaultValue: badge.tier })}</span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
