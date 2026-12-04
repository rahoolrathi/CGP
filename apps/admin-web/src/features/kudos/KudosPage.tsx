import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useErrorMessage } from '../../lib/useErrorMessage';
import {
  kudosFilters,
  useHideComment,
  useHidePost,
  useKudosList,
  useKudosReports,
  useResolveReport,
  useRestorePost,
  type KudosFilter,
} from './kudosApi';

export function KudosPage() {
  const { t, i18n } = useTranslation();
  const errorMessage = useErrorMessage();
  const [filter, setFilter] = useState<KudosFilter>('reported');
  const posts = useKudosList(filter);
  const reports = useKudosReports();
  const hide = useHidePost();
  const restore = useRestorePost();
  const hideComment = useHideComment();
  const resolve = useResolveReport();
  const failure = hide.error ?? restore.error ?? hideComment.error ?? resolve.error;
  const when = (iso: string) => new Date(iso).toLocaleString(i18n.language);

  const takeDown = (id: string) => {
    const reason = window.prompt(t('admin.kudos.hideReason'))?.trim();
    if (reason && reason.length >= 3) hide.mutate({ id, reason });
  };

  const openReports = reports.data?.pages.flatMap((p) => p.items) ?? [];
  const items = posts.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section className="page">
      <h1>{t('admin.kudos.title')}</h1>
      <p className="muted">{t('admin.kudos.subtitle')}</p>
      {failure && (
        <p role="alert" className="error">
          {errorMessage(failure)}
        </p>
      )}

      <h2>{t('admin.kudos.reportsTitle')}</h2>
      {reports.isPending && <p className="muted">{t('common.loading')}</p>}
      {reports.data && openReports.length === 0 && (
        <p className="muted">{t('admin.kudos.empty')}</p>
      )}
      {openReports.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>{t('admin.kudos.message')}</th>
              <th>{t('admin.kudos.reporter')}</th>
              <th>{t('admin.kudos.reason')}</th>
              <th>{t('admin.kudos.posted')}</th>
              <th>
                <span className="visually-hidden">{t('admin.kudos.resolve')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {openReports.map((report) => (
              <tr key={report.id}>
                <td className="wrap">
                  {report.commentText ? (
                    <>
                      <span className="pill">{t('admin.kudos.comment')}</span> {report.commentText}
                    </>
                  ) : (
                    report.postMessage
                  )}
                </td>
                <td>{report.reporter.fullName}</td>
                <td className="wrap">{report.reason}</td>
                <td>{when(report.createdAt)}</td>
                <td className="table__actions">
                  {report.commentId ? (
                    <button
                      type="button"
                      className="button button--danger"
                      onClick={() =>
                        report.commentId &&
                        hideComment.mutate({ postId: report.postId, commentId: report.commentId })
                      }
                    >
                      {t('admin.kudos.hideComment')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="button button--danger"
                      onClick={() => takeDown(report.postId)}
                    >
                      {t('admin.kudos.hide')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => resolve.mutate(report.id)}
                  >
                    {t('admin.kudos.resolve')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="tabs" role="group">
        {kudosFilters.map((f) => (
          <button
            key={f}
            type="button"
            className="button button--ghost"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {t(`admin.kudos.filters.${f}`)}
          </button>
        ))}
      </div>
      {posts.isPending && <p className="muted">{t('common.loading')}</p>}
      {posts.isError && <p className="error">{errorMessage(posts.error)}</p>}
      {posts.data && items.length === 0 && <p className="muted">{t('admin.kudos.empty')}</p>}
      {items.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>{t('admin.kudos.author')}</th>
              <th>{t('admin.kudos.recipients')}</th>
              <th>{t('admin.kudos.message')}</th>
              <th>{t('admin.kudos.reports')}</th>
              <th>{t('admin.kudos.posted')}</th>
              <th>
                <span className="visually-hidden">{t('admin.kudos.hide')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((post) => (
              <tr key={post.id}>
                <td>{post.author.fullName}</td>
                <td>{post.recipients.map((r) => r.fullName).join(', ')}</td>
                <td className="wrap">
                  {post.message}
                  {post.hiddenAt && (
                    <div className="muted">
                      {t('admin.kudos.hidden', { reason: post.hiddenReason ?? '' })}
                    </div>
                  )}
                </td>
                <td>{post.openReports}</td>
                <td>{when(post.createdAt)}</td>
                <td className="table__actions">
                  {post.hiddenAt ? (
                    <button
                      type="button"
                      className="button button--ghost"
                      onClick={() => restore.mutate(post.id)}
                    >
                      {t('admin.kudos.restore')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="button button--danger"
                      onClick={() => takeDown(post.id)}
                    >
                      {t('admin.kudos.hide')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {posts.hasNextPage && (
        <div className="pager">
          <button
            type="button"
            className="button button--ghost"
            disabled={posts.isFetchingNextPage}
            onClick={() => void posts.fetchNextPage()}
          >
            {t('admin.kudos.loadMore')}
          </button>
        </div>
      )}
    </section>
  );
}
