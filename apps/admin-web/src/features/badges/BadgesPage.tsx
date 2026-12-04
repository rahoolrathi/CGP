import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { apiGet, apiPut } from '../../lib/apiClient';
import { useErrorMessage } from '../../lib/useErrorMessage';

const badgeSchema = z.object({
  id: z.string(),
  category: z.string(),
  tier: z.string(),
  coins: z.number(),
  target: z.number(),
  unit: z.string(),
  isEnabled: z.boolean(),
  earnedCount: z.number(),
});

const key = ['admin', 'badges'] as const;

export function BadgesPage() {
  const { t, i18n } = useTranslation();
  const errorMessage = useErrorMessage();
  const queryClient = useQueryClient();
  const badges = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => apiGet('/admin/badges', z.array(badgeSchema), signal),
  });
  const toggle = useMutation({
    mutationFn: ({ id, isEnabled }: { id: string; isEnabled: boolean }) =>
      apiPut(`/admin/badges/${encodeURIComponent(id)}/enabled`, { isEnabled }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  const n = (value: number) => value.toLocaleString(i18n.language);

  return (
    <section className="page">
      <h1>{t('admin.badges.title')}</h1>
      <p className="muted">{t('admin.badges.subtitle')}</p>
      {toggle.isError && (
        <p role="alert" className="error">
          {errorMessage(toggle.error)}
        </p>
      )}
      {badges.isPending && <p className="muted">{t('common.loading')}</p>}
      {badges.isError && <p className="error">{errorMessage(badges.error)}</p>}
      {badges.data && (
        <table className="table">
          <thead>
            <tr>
              <th>{t('admin.badges.badge')}</th>
              <th>{t('admin.badges.category')}</th>
              <th>{t('admin.badges.tier')}</th>
              <th>{t('admin.badges.target')}</th>
              <th>{t('admin.badges.coins')}</th>
              <th>{t('admin.badges.earned')}</th>
              <th>{t('admin.badges.enabled')}</th>
            </tr>
          </thead>
          <tbody>
            {badges.data.map((badge) => (
              <tr key={badge.id}>
                <td>{t(`badges.items.${badge.id}.name`, { defaultValue: badge.id })}</td>
                <td>{badge.category}</td>
                <td>{badge.tier}</td>
                <td>
                  {n(badge.target)} {badge.unit}
                </td>
                <td>{n(badge.coins)}</td>
                <td>{n(badge.earnedCount)}</td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={t('admin.badges.enabled')}
                    checked={badge.isEnabled}
                    disabled={toggle.isPending}
                    onChange={(e) => toggle.mutate({ id: badge.id, isEnabled: e.target.checked })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
