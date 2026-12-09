import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { apiGet, apiPost } from '../../lib/apiClient';
import { formatDateTime } from '../../lib/format';
import {
  Chip,
  EmptyState,
  ErrorAlert,
  IconButton,
  PageHead,
  Segments,
  SkeletonRows,
  type Tone,
} from '../../ui/common';
import { useFeedback } from '../../ui/feedback';
import { Icon, type IconName } from '../../ui/Icon';
import { Person } from '../../ui/people';

const categories = ['steps', 'signIn', 'kudos', 'coins', 'other'] as const;
type Category = (typeof categories)[number];

const reportSchema = z.object({
  id: z.string(),
  ticket: z.string(),
  employeeId: z.string(),
  fullName: z.string(),
  departmentName: z.string(),
  category: z.enum(categories),
  message: z.string(),
  device: z.object({ app: z.string(), build: z.string(), os: z.string() }).nullable(),
  createdAt: z.string(),
  resolvedAt: z.string().nullable(),
});
const pageSchema = z.object({ items: z.array(reportSchema), nextCursor: z.string().nullable() });
const root = ['admin', 'support'] as const;

const categoryLook: Record<Category, { icon: IconName; tone: Tone }> = {
  steps: { icon: 'footprints', tone: 'maroon' },
  signIn: { icon: 'lock', tone: 'blue' },
  kudos: { icon: 'clap', tone: 'gold' },
  coins: { icon: 'coins', tone: 'gold' },
  other: { icon: 'message', tone: 'neutral' },
};

export function SupportPage() {
  const { t, i18n } = useTranslation();
  const { toast } = useFeedback();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const openOnly = filter === 'open';
  const reports = useInfiniteQuery({
    queryKey: [...root, openOnly],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      apiGet(
        `/admin/support/reports?open=${openOnly}${pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : ''}`,
        pageSchema,
        signal,
      ),
    getNextPageParam: (last) => last.nextCursor,
  });
  const resolve = useMutation({
    mutationFn: (id: string) => apiPost(`/admin/support/reports/${id}/resolve`),
    onSuccess: () => {
      toast(t('admin.support.resolvedToast'));
      return queryClient.invalidateQueries({ queryKey: root });
    },
  });
  const items = reports.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section className="page">
      <PageHead icon="help" title={t('admin.support.title')}>
        <Segments
          label={t('admin.support.title')}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'open', label: t('admin.support.open') },
            { value: 'all', label: t('admin.support.all') },
          ]}
        />
      </PageHead>

      <ErrorAlert error={resolve.error ?? reports.error} />

      <div className="table-wrap">
        <table className="table table--responsive">
          <thead>
            <tr>
              <th>{t('admin.support.employee')}</th>
              <th>{t('admin.support.category')}</th>
              <th>{t('admin.support.message')}</th>
              <th>{t('admin.support.received')}</th>
              <th>
                <span className="visually-hidden">{t('admin.support.resolve')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {reports.isPending ? (
              <SkeletonRows columns={5} />
            ) : (
              items.map((report) => {
                const look = categoryLook[report.category];
                return (
                  <tr key={report.id}>
                    <td>
                      <Person
                        id={report.employeeId}
                        name={report.fullName}
                        sub={`${report.employeeId} · ${report.departmentName}`}
                      />
                    </td>
                    <td data-label={t('admin.support.category')}>
                      <span className={`chip chip--plain tone-${look.tone}`}>
                        <Icon name={look.icon} size={14} />
                        {t(`admin.support.categories.${report.category}`)}
                      </span>
                    </td>
                    <td className="wrap cell-full">
                      {report.message}
                      <div className="cell-meta">
                        <code>{report.ticket}</code>
                        {report.device && (
                          <span dir="ltr">
                            <Icon name="phone" size={13} /> {report.device.app}{' '}
                            {report.device.build} · {report.device.os}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="muted num nowrap" data-label={t('admin.support.received')}>
                      {formatDateTime(report.createdAt, i18n.language)}
                    </td>
                    <td className="actions">
                      {report.resolvedAt ? (
                        <Chip tone="success">{t('admin.support.resolved')}</Chip>
                      ) : (
                        <IconButton
                          icon="check"
                          variant="outlined"
                          small
                          label={t('admin.support.resolve')}
                          disabled={resolve.isPending}
                          onClick={() => resolve.mutate(report.id)}
                        />
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        {reports.data && items.length === 0 && (
          <EmptyState icon="checkAll" title={t('admin.support.empty')} />
        )}
      </div>

      {reports.hasNextPage && (
        <div className="pager">
          <button
            type="button"
            className="button button--ghost"
            disabled={reports.isFetchingNextPage}
            onClick={() => void reports.fetchNextPage()}
          >
            {t('admin.common.more')}
          </button>
        </div>
      )}
    </section>
  );
}
