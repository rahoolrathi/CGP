import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { apiGet, apiPost } from '../../lib/apiClient';
import { useErrorMessage } from '../../lib/useErrorMessage';

const reportSchema = z.object({
  id: z.string(),
  ticket: z.string(),
  employeeId: z.string(),
  fullName: z.string(),
  departmentName: z.string(),
  category: z.enum(['steps', 'signIn', 'kudos', 'coins', 'other']),
  message: z.string(),
  device: z.object({ app: z.string(), build: z.string(), os: z.string() }).nullable(),
  createdAt: z.string(),
  resolvedAt: z.string().nullable(),
});
const pageSchema = z.object({ items: z.array(reportSchema), nextCursor: z.string().nullable() });
const root = ['admin', 'support'] as const;

export function SupportPage() {
  const { t, i18n } = useTranslation();
  const errorMessage = useErrorMessage();
  const queryClient = useQueryClient();
  const [openOnly, setOpenOnly] = useState(true);
  const reports = useInfiniteQuery({
    queryKey: [...root, openOnly],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      apiGet(
        `/admin/support/reports?open=${openOnly}${pageParam ? `&cursor=${pageParam}` : ''}`,
        pageSchema,
        signal,
      ),
    getNextPageParam: (last) => last.nextCursor,
  });
  const resolve = useMutation({
    mutationFn: (id: string) => apiPost(`/admin/support/reports/${id}/resolve`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: root }),
  });
  const items = reports.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section className="page">
      <h1>{t('admin.support.title')}</h1>
      <p className="muted">{t('admin.support.subtitle')}</p>
      <div className="toolbar">
        <label>
          <input
            type="checkbox"
            checked={openOnly}
            onChange={(e) => setOpenOnly(e.target.checked)}
          />{' '}
          {t('admin.support.openOnly')}
        </label>
      </div>
      {resolve.isError && (
        <p role="alert" className="error">
          {errorMessage(resolve.error)}
        </p>
      )}
      {reports.isPending && <p className="muted">{t('common.loading')}</p>}
      {reports.isError && <p className="error">{errorMessage(reports.error)}</p>}
      {reports.data && items.length === 0 && <p className="muted">{t('admin.support.empty')}</p>}
      {items.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>{t('admin.support.ticket')}</th>
              <th>{t('admin.support.employee')}</th>
              <th>{t('admin.support.category')}</th>
              <th>{t('admin.support.message')}</th>
              <th>{t('admin.support.device')}</th>
              <th>{t('admin.support.received')}</th>
              <th>
                <span className="visually-hidden">{t('admin.support.resolve')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((report) => (
              <tr key={report.id}>
                <td>{report.ticket}</td>
                <td>
                  {report.fullName}
                  <div className="muted">
                    {report.employeeId} · {report.departmentName}
                  </div>
                </td>
                <td>{t(`admin.support.categories.${report.category}`)}</td>
                <td className="wrap">{report.message}</td>
                <td>
                  {report.device
                    ? `${report.device.app} (${report.device.build}) · ${report.device.os}`
                    : '—'}
                </td>
                <td>{new Date(report.createdAt).toLocaleString(i18n.language)}</td>
                <td className="table__actions">
                  {report.resolvedAt ? (
                    <span className="pill">{t('admin.support.resolved')}</span>
                  ) : (
                    <button
                      type="button"
                      className="button button--ghost"
                      disabled={resolve.isPending}
                      onClick={() => resolve.mutate(report.id)}
                    >
                      {t('admin.support.resolve')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {reports.hasNextPage && (
        <div className="pager">
          <button
            type="button"
            className="button button--ghost"
            onClick={() => void reports.fetchNextPage()}
          >
            {t('common.next')}
          </button>
        </div>
      )}
    </section>
  );
}
