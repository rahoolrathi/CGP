import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '../../lib/format';
import { CoinAmount } from '../../ui/brand';
import {
  Chip,
  EmptyState,
  ErrorAlert,
  IconButton,
  PageHead,
  Segments,
  SkeletonCards,
} from '../../ui/common';
import { useFeedback } from '../../ui/feedback';
import { Icon } from '../../ui/Icon';
import { Avatar, AvatarStack } from '../../ui/people';
import {
  useHideComment,
  useHidePost,
  useKudosList,
  useKudosReports,
  useResolveReport,
  useRestorePost,
  type KudosFilter,
  type KudosItem,
  type KudosReport,
} from './kudosApi';

export function KudosPage() {
  const { t, i18n } = useTranslation();
  const { confirm, toast } = useFeedback();
  const [filter, setFilter] = useState<KudosFilter>('reported');
  const posts = useKudosList(filter);
  const reports = useKudosReports();
  const hide = useHidePost();
  const restore = useRestorePost();
  const hideComment = useHideComment();
  const resolve = useResolveReport();
  const failure =
    hide.error ??
    restore.error ??
    hideComment.error ??
    resolve.error ??
    posts.error ??
    reports.error;

  const takeDown = async (id: string) => {
    const answer = await confirm({
      title: t('admin.kudos.hide'),
      confirmLabel: t('admin.kudos.hide'),
      icon: 'eyeOff',
      danger: true,
      reason: { label: t('admin.kudos.hideReason'), minLength: 3 },
    });
    if (!answer.ok) return;
    // Awaited rather than a mutate callback, so the toast shows even when the card leaves the list.
    try {
      await hide.mutateAsync({ id, reason: answer.reason });
      toast(t('admin.kudos.hiddenToast'));
    } catch {
      // Shown by the error alert.
    }
  };

  const removeComment = async (report: KudosReport) => {
    if (!report.commentId) return;
    const commentId = report.commentId;
    const answer = await confirm({
      title: t('admin.kudos.hideComment'),
      body: report.commentText ?? undefined,
      confirmLabel: t('admin.kudos.hideComment'),
      icon: 'eyeOff',
      danger: true,
    });
    if (answer.ok) {
      hideComment.mutate(
        { postId: report.postId, commentId },
        { onSuccess: () => toast(t('admin.kudos.hiddenToast')) },
      );
    }
  };

  const openReports = reports.data?.pages.flatMap((p) => p.items) ?? [];
  const items = posts.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section className="page">
      <PageHead icon="clap" title={t('admin.kudos.title')} />

      <ErrorAlert error={failure} />

      {openReports.length > 0 && (
        <>
          <div className="section-head">
            <h2>{t('admin.kudos.reportsTitle')}</h2>
            <Chip tone="gold">{openReports.length.toLocaleString(i18n.language)}</Chip>
          </div>
          <div className="report-list">
            {openReports.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                busy={hide.isPending || hideComment.isPending || resolve.isPending}
                onHide={() =>
                  void (report.commentId ? removeComment(report) : takeDown(report.postId))
                }
                onDismiss={() =>
                  resolve.mutate(report.id, { onSuccess: () => toast(t('admin.kudos.dismissed')) })
                }
              />
            ))}
          </div>
        </>
      )}

      <Segments
        label={t('admin.kudos.title')}
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'reported', label: t('admin.kudos.filters.reported') },
          { value: 'hidden', label: t('admin.kudos.filters.hidden') },
          { value: 'all', label: t('admin.kudos.filters.all') },
        ]}
      />

      {posts.data && items.length === 0 ? (
        <EmptyState
          icon={filter === 'reported' ? 'checkAll' : 'clap'}
          title={t('admin.kudos.empty')}
        />
      ) : (
        <div className="post-list">
          {posts.isPending && <SkeletonCards count={4} height={200} />}
          {items.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              busy={hide.isPending || restore.isPending}
              onHide={() => void takeDown(post.id)}
              onRestore={() =>
                restore.mutate(post.id, { onSuccess: () => toast(t('admin.kudos.restored')) })
              }
            />
          ))}
        </div>
      )}

      {posts.hasNextPage && (
        <div className="pager">
          <button
            type="button"
            className="button button--ghost"
            disabled={posts.isFetchingNextPage}
            onClick={() => void posts.fetchNextPage()}
          >
            {t('admin.common.more')}
          </button>
        </div>
      )}
    </section>
  );
}

function PostCard({
  post,
  busy,
  onHide,
  onRestore,
}: {
  post: KudosItem;
  busy: boolean;
  onHide: () => void;
  onRestore: () => void;
}) {
  const { t, i18n } = useTranslation();
  const names = post.recipients.map((r) => r.fullName);
  return (
    <article
      className="post"
      data-hidden={!!post.hiddenAt}
      data-reported={post.openReports > 0 && !post.hiddenAt}
    >
      <div className="post__head">
        <Avatar id={post.author.id} name={post.author.fullName} size={44} />
        <div className="post__who">
          <div className="person__name">
            <b>{post.author.fullName}</b>
            <Icon name="arrowRight" size={14} className="muted post__arrow" />
            {names.slice(0, 2).join(i18n.language.startsWith('ar') ? '، ' : ', ')}
            {names.length > 2 && ` +${(names.length - 2).toLocaleString(i18n.language)}`}
          </div>
          <div className="person__sub">{post.author.departmentName}</div>
        </div>
        <AvatarStack people={post.recipients} size={30} />
      </div>
      <div className="post__chips">
        <span className="chip chip--plain tone-maroon">
          <Icon name="star" size={13} />
          {t(`kudos.values.${post.value}`, { defaultValue: post.value })}
        </span>
        {post.openReports > 0 && (
          <span className="chip chip--plain tone-gold">
            <Icon name="flag" size={13} />
            {post.openReports.toLocaleString(i18n.language)}
          </span>
        )}
        {post.coins > 0 && (
          <CoinAmount value={post.coins.toLocaleString(i18n.language)} prefix="+" />
        )}
      </div>
      <p className="post__message">{post.message}</p>
      {post.hiddenAt && (
        <p className="alert alert--quiet">
          <Icon name="eyeOff" size={18} />
          {post.hiddenReason}
        </p>
      )}
      <div className="post__foot">
        <Icon name="clock" size={14} />
        <span className="num">{formatDateTime(post.createdAt, i18n.language)}</span>
        <span className="actions">
          {post.hiddenAt ? (
            <IconButton
              icon="undo"
              small
              variant="outlined"
              label={t('admin.kudos.restore')}
              disabled={busy}
              onClick={onRestore}
            />
          ) : (
            <IconButton
              icon="eyeOff"
              small
              variant="danger"
              label={t('admin.kudos.hide')}
              disabled={busy}
              onClick={onHide}
            />
          )}
        </span>
      </div>
    </article>
  );
}

function ReportCard({
  report,
  busy,
  onHide,
  onDismiss,
}: {
  report: KudosReport;
  busy: boolean;
  onHide: () => void;
  onDismiss: () => void;
}) {
  const { t, i18n } = useTranslation();
  return (
    <article className="report">
      <span className="report__icon tone-gold">
        <Icon name={report.commentId ? 'message' : 'flag'} size={20} />
      </span>
      <div className="report__body">
        <div className="person__name">
          <b>{report.reporter.fullName}</b> <span className="muted">· {report.reason}</span>
        </div>
        <p className="report__quote">{report.commentText ?? report.postMessage}</p>
        <span className="person__sub num">{formatDateTime(report.createdAt, i18n.language)}</span>
      </div>
      <div className="actions">
        <IconButton
          icon="eyeOff"
          small
          variant="danger"
          label={report.commentId ? t('admin.kudos.hideComment') : t('admin.kudos.hide')}
          disabled={busy}
          onClick={onHide}
        />
        <IconButton
          icon="close"
          small
          variant="outlined"
          label={t('admin.kudos.resolve')}
          disabled={busy}
          onClick={onDismiss}
        />
      </div>
    </article>
  );
}
