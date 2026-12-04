import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { apiGet } from '../../lib/apiClient';
import { useErrorMessage } from '../../lib/useErrorMessage';

const entrySchema = z.object({
  id: z.string(),
  action: z.string(),
  target: z.string().nullable(),
  actorEmployeeId: z.string(),
  actorName: z.string(),
  occurredAt: z.string(),
});
const pageSchema = z.object({ items: z.array(entrySchema), nextCursor: z.string().nullable() });

export function AuditPage() {
  const { t, i18n } = useTranslation();
  const errorMessage = useErrorMessage();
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
  const items = audit.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section className="page">
      <h1>{t('admin.audit.title')}</h1>
      <p className="muted">{t('admin.audit.subtitle')}</p>
      {audit.isPending && <p className="muted">{t('common.loading')}</p>}
      {audit.isError && <p className="error">{errorMessage(audit.error)}</p>}
      {audit.data && items.length === 0 && <p className="muted">{t('admin.audit.empty')}</p>}
      {items.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>{t('admin.audit.when')}</th>
              <th>{t('admin.audit.who')}</th>
              <th>{t('admin.audit.action')}</th>
              <th>{t('admin.audit.target')}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((entry) => (
              <tr key={entry.id}>
                <td>{new Date(entry.occurredAt).toLocaleString(i18n.language)}</td>
                <td>
                  {entry.actorName} <span className="muted">({entry.actorEmployeeId})</span>
                </td>
                <td>
                  <code>{entry.action}</code>
                </td>
                <td>
                  <code>{entry.target ?? '—'}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {audit.hasNextPage && (
        <div className="pager">
          <button
            type="button"
            className="button button--ghost"
            disabled={audit.isFetchingNextPage}
            onClick={() => void audit.fetchNextPage()}
          >
            {t('common.next')}
          </button>
        </div>
      )}
    </section>
  );
}
