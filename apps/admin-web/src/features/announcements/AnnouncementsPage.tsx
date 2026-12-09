import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDateTime, formatPercent } from '../../lib/format';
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
import { Icon } from '../../ui/Icon';
import { useDepartments } from '../departments/departmentsApi';
import { AnnouncementForm } from './AnnouncementForm';
import {
  useAnnouncements,
  useDeleteAnnouncement,
  useEndAnnouncement,
  type AdminAnnouncement,
} from './announcementsApi';

type Status = AdminAnnouncement['status'];

const statusTone: Record<Status, Tone> = { live: 'success', scheduled: 'blue', ended: 'neutral' };
const rowTone: Record<Status, Tone> = { live: 'gold', scheduled: 'blue', ended: 'neutral' };

export function AnnouncementsPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { confirm, toast } = useFeedback();
  const announcements = useAnnouncements();
  const departments = useDepartments();
  const end = useEndAnnouncement();
  const remove = useDeleteAnnouncement();
  const [composing, setComposing] = useState(false);
  const [filter, setFilter] = useState<Status | 'all'>('all');

  const list = announcements.data ?? [];
  const shown = filter === 'all' ? list : list.filter((a) => a.status === filter);
  const count = (status: Status) => list.filter((a) => a.status === status).length;
  const title = (a: AdminAnnouncement) => (lang.startsWith('ar') ? a.titleAr : a.titleEn);
  const deptName = new Map((departments.data ?? []).map((d) => [d.id, d.name]));
  const sent = list.filter((a) => a.publishedAt !== null && a.recipientCount > 0);
  const averageRead = sent.length
    ? formatPercent(
        sent.reduce((sum, a) => sum + a.readCount, 0),
        sent.reduce((sum, a) => sum + a.recipientCount, 0),
        lang,
      )
    : '–';

  const audience = (a: AdminAnnouncement) => {
    if (a.departmentIds.length === 0) return t('admin.announcements.everyone');
    if (a.departmentIds.length === 1) return deptName.get(a.departmentIds[0] ?? '') ?? '';
    return t('admin.announcements.departments', { count: a.departmentIds.length });
  };

  const endNow = async (a: AdminAnnouncement) => {
    const answer = await confirm({
      title: t('admin.announcements.end'),
      body: t('admin.announcements.confirmEnd', { name: title(a) }),
      confirmLabel: t('admin.announcements.end'),
      icon: 'eyeOff',
      danger: true,
    });
    if (answer.ok) end.mutate(a.id, { onSuccess: () => toast(t('admin.announcements.ended')) });
  };

  const deleteIt = async (a: AdminAnnouncement) => {
    const answer = await confirm({
      title: t('admin.announcements.confirmDelete', { name: title(a) }),
      body: t('admin.announcements.confirmDeleteBody'),
      confirmLabel: t('common.delete'),
      danger: true,
    });
    if (answer.ok)
      remove.mutate(a.id, { onSuccess: () => toast(t('admin.announcements.deleted')) });
  };

  return (
    <section className="page">
      <PageHead
        icon="megaphone"
        title={t('admin.announcements.title')}
        count={announcements.data ? list.length : undefined}
      >
        <button type="button" className="button" onClick={() => setComposing(true)}>
          <Icon name="plus" size={18} />
          {t('admin.announcements.new')}
        </button>
      </PageHead>

      <div className="kpis">
        <Kpi
          icon="megaphone"
          tone="success"
          label={t('admin.announcements.statuses.live')}
          value={count('live').toLocaleString(lang)}
        />
        <Kpi
          icon="clock"
          tone="blue"
          label={t('admin.announcements.statuses.scheduled')}
          value={count('scheduled').toLocaleString(lang)}
        />
        <Kpi
          icon="eye"
          tone="maroon"
          label={t('admin.announcements.averageRead')}
          value={averageRead}
        />
      </div>

      {list.length > 0 && (
        <Segments
          label={t('admin.announcements.status')}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t('admin.support.all') },
            ...(['live', 'scheduled', 'ended'] as const).map((s) => ({
              value: s,
              label: t(`admin.announcements.statuses.${s}`),
              count: count(s),
            })),
          ]}
        />
      )}

      <ErrorAlert error={end.error ?? remove.error ?? announcements.error} />

      {announcements.data && list.length === 0 ? (
        <EmptyState icon="megaphone" title={t('admin.announcements.empty')} />
      ) : (
        <div className="table-wrap">
          <table className="table table--responsive">
            <thead>
              <tr>
                <th>{t('admin.announcements.announcement')}</th>
                <th>{t('admin.announcements.audience')}</th>
                <th>{t('admin.announcements.status')}</th>
                <th>{t('admin.announcements.read')}</th>
                <th>
                  <span className="sr-only">{t('admin.announcements.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {announcements.isPending ? (
                <SkeletonRows columns={5} rows={4} />
              ) : (
                shown.map((a) => {
                  const percent = a.recipientCount
                    ? Math.round((a.readCount / a.recipientCount) * 100)
                    : 0;
                  return (
                    <tr key={a.id}>
                      <td>
                        <span className="person">
                          <span className={`kpi__icon kpi__icon--sm tone-${rowTone[a.status]}`}>
                            <Icon name="megaphone" size={18} />
                          </span>
                          <span className="person__text">
                            <span className="person__name announcement__title">
                              {title(a)}
                              {a.pinned && (
                                <span
                                  className="announcement__flag tone-gold"
                                  title={t('admin.announcements.pin')}
                                >
                                  <Icon name="mapPin" size={13} />
                                </span>
                              )}
                              {a.sendPush && (
                                <span
                                  className="announcement__flag tone-blue"
                                  title={t('admin.announcements.push')}
                                >
                                  <Icon name="bell" size={13} />
                                </span>
                              )}
                            </span>
                            <span className="person__sub num">
                              {t(
                                a.publishedAt
                                  ? 'admin.announcements.sentAt'
                                  : 'admin.announcements.sendsAt',
                                {
                                  when: formatDateTime(a.publishedAt ?? a.publishAt, lang),
                                },
                              )}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td data-label={t('admin.announcements.audience')}>{audience(a)}</td>
                      <td data-label={t('admin.announcements.status')}>
                        <Chip tone={statusTone[a.status]}>
                          {t(`admin.announcements.statuses.${a.status}`)}
                        </Chip>
                      </td>
                      <td data-label={t('admin.announcements.read')}>
                        {a.publishedAt ? (
                          <span
                            className="read-meter"
                            title={t('admin.announcements.readOf', {
                              read: a.readCount.toLocaleString(lang),
                              total: a.recipientCount.toLocaleString(lang),
                            })}
                          >
                            <span className="bar__track">
                              <span className="bar__fill" style={{ width: `${percent}%` }} />
                            </span>
                            <span className="num">
                              {formatPercent(a.readCount, a.recipientCount, lang)}
                            </span>
                          </span>
                        ) : (
                          <span className="muted">–</span>
                        )}
                      </td>
                      <td className="actions">
                        {a.status !== 'ended' && (
                          <IconButton
                            icon="eyeOff"
                            small
                            label={t('admin.announcements.end')}
                            disabled={end.isPending}
                            onClick={() => void endNow(a)}
                          />
                        )}
                        <IconButton
                          icon="trash"
                          small
                          variant="danger"
                          label={t('common.delete')}
                          disabled={remove.isPending}
                          onClick={() => void deleteIt(a)}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {composing && <AnnouncementForm onDone={() => setComposing(false)} />}
    </section>
  );
}

function Kpi({
  icon,
  tone,
  label,
  value,
}: {
  icon: 'megaphone' | 'clock' | 'eye';
  tone: Tone;
  label: string;
  value: string;
}) {
  return (
    <div className="kpi">
      <span className={`kpi__icon tone-${tone}`}>
        <Icon name={icon} size={24} />
      </span>
      <span className="kpi__label">{label}</span>
      <span className="kpi__value">{value}</span>
    </div>
  );
}
