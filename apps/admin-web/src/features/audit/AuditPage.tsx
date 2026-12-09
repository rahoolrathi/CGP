import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { apiGet } from '../../lib/apiClient';
import { formatDateTime } from '../../lib/format';
import {
  EmptyState,
  ErrorAlert,
  PageHead,
  Segments,
  SkeletonRows,
  type Tone,
} from '../../ui/common';
import { Icon, type IconName } from '../../ui/Icon';
import { Person } from '../../ui/people';

const entrySchema = z.object({
  id: z.string(),
  action: z.string(),
  target: z.string().nullable(),
  actorEmployeeId: z.string(),
  actorName: z.string(),
  occurredAt: z.string(),
});
const pageSchema = z.object({ items: z.array(entrySchema), nextCursor: z.string().nullable() });

const areas = [
  'employee',
  'department',
  'challenge',
  'announcement',
  'badge',
  'kudos',
  'coinSettings',
  'support',
] as const;
type Area = (typeof areas)[number];

const areaLook: Record<Area, { icon: IconName; tone: Tone }> = {
  employee: { icon: 'users', tone: 'maroon' },
  department: { icon: 'building', tone: 'blue' },
  challenge: { icon: 'flag', tone: 'gold' },
  announcement: { icon: 'megaphone', tone: 'success' },
  badge: { icon: 'award', tone: 'gold' },
  kudos: { icon: 'clap', tone: 'danger' },
  coinSettings: { icon: 'coins', tone: 'gold' },
  support: { icon: 'help', tone: 'success' },
};

const areaOf = (action: string): Area | undefined => areas.find((a) => action.startsWith(`${a}.`));

export function AuditPage() {
  const { t, i18n } = useTranslation();
  const [area, setArea] = useState<Area | 'all'>('all');
  const audit = useInfiniteQuery({
    queryKey: ['admin', 'audit'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      apiGet(
        `/admin/audit${pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : ''}`,
        pageSchema,
        signal,
      ),
    getNextPageParam: (last) => last.nextCursor,
  });
  const all = audit.data?.pages.flatMap((p) => p.items) ?? [];
  const items = area === 'all' ? all : all.filter((e) => areaOf(e.action) === area);
  const present = areas.filter((a) => all.some((e) => areaOf(e.action) === a));

  return (
    <section className="page">
      <PageHead icon="file" title={t('admin.audit.title')} />

      {present.length > 1 && (
        <Segments
          label={t('admin.audit.action')}
          value={area}
          onChange={setArea}
          options={[
            { value: 'all', label: t('admin.support.all') },
            ...present.map((a) => ({
              value: a,
              label: t(`admin.audit.areas.${a}`),
              count: all.filter((e) => areaOf(e.action) === a).length,
            })),
          ]}
        />
      )}

      <ErrorAlert error={audit.error} />

      <div className="table-wrap">
        <table className="table table--responsive">
          <thead>
            <tr>
              <th>{t('admin.audit.action')}</th>
              <th>{t('admin.audit.who')}</th>
              <th>{t('admin.audit.target')}</th>
              <th>{t('admin.audit.when')}</th>
            </tr>
          </thead>
          <tbody>
            {audit.isPending ? (
              <SkeletonRows columns={4} />
            ) : (
              items.map((entry) => {
                const look = areaLook[areaOf(entry.action) ?? 'employee'];
                return (
                  <tr key={entry.id}>
                    <td>
                      <span className="person">
                        <span className={`kpi__icon kpi__icon--sm tone-${look.tone}`}>
                          <Icon name={look.icon} size={18} />
                        </span>
                        <span className="person__name">
                          {t(`admin.audit.actions.${entry.action}`, { defaultValue: entry.action })}
                        </span>
                      </span>
                    </td>
                    <td data-label={t('admin.audit.who')}>
                      <Person
                        id={entry.actorEmployeeId}
                        name={entry.actorName}
                        sub={entry.actorEmployeeId}
                        size={32}
                      />
                    </td>
                    <td data-label={t('admin.audit.target')}>
                      {entry.target ? (
                        <code title={entry.target}>{shortTarget(entry.target)}</code>
                      ) : null}
                    </td>
                    <td className="muted num nowrap" data-label={t('admin.audit.when')}>
                      {formatDateTime(entry.occurredAt, i18n.language)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        {audit.data && items.length === 0 && (
          <EmptyState icon="file" title={t('admin.audit.empty')} />
        )}
      </div>

      {audit.hasNextPage && (
        <div className="pager">
          <button
            type="button"
            className="button button--ghost"
            disabled={audit.isFetchingNextPage}
            onClick={() => void audit.fetchNextPage()}
          >
            {t('admin.common.more')}
          </button>
        </div>
      )}
    </section>
  );
}

/** GUIDs are long; the first block is enough to tell rows apart (the full value is in the tooltip). */
function shortTarget(target: string) {
  return /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(target) ? `${target.slice(0, 8)}…` : target;
}
