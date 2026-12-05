import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDay } from '../../lib/format';
import {
  Chip,
  EmptyState,
  ErrorAlert,
  IconButton,
  PageHead,
  Segments,
  SkeletonCards,
  type Tone,
} from '../../ui/common';
import { CoinIcon } from '../../ui/brand';
import { useFeedback } from '../../ui/feedback';
import { Icon } from '../../ui/Icon';
import { ChallengeForm } from './ChallengeForm';
import {
  useChallenges,
  useDeleteChallenge,
  useEndChallenge,
  type AdminChallenge,
} from './challengesApi';
import { bannerStyle, Emblem, timeLabel } from './look';

type Filter = 'all' | AdminChallenge['status'];

const statusTone: Record<AdminChallenge['status'], Tone> = {
  active: 'success',
  upcoming: 'blue',
  finished: 'neutral',
};

export function ChallengesPage() {
  const { t, i18n } = useTranslation();
  const { confirm, toast } = useFeedback();
  const challenges = useChallenges();
  const end = useEndChallenge();
  const remove = useDeleteChallenge();
  const [editing, setEditing] = useState<AdminChallenge | 'new' | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const lang = i18n.language;
  const title = (c: AdminChallenge) => (lang.startsWith('ar') ? c.titleAr : c.titleEn);
  const list = challenges.data ?? [];
  const shown = filter === 'all' ? list : list.filter((c) => c.status === filter);
  const count = (status: AdminChallenge['status']) =>
    list.filter((c) => c.status === status).length;

  const endNow = async (c: AdminChallenge) => {
    const answer = await confirm({
      title: t('admin.challenges.end'),
      body: t('admin.challenges.confirmEnd', { name: title(c) }),
      confirmLabel: t('admin.challenges.end'),
      icon: 'flag',
      danger: true,
    });
    if (answer.ok) end.mutate(c.id, { onSuccess: () => toast(t('admin.challenges.ended')) });
  };

  const deleteIt = async (c: AdminChallenge) => {
    const answer = await confirm({
      title: t('admin.challenges.confirmDelete', { name: title(c) }),
      confirmLabel: t('common.delete'),
      danger: true,
    });
    if (answer.ok) remove.mutate(c.id, { onSuccess: () => toast(t('admin.challenges.deleted')) });
  };

  return (
    <section className="page">
      <PageHead
        icon="flag"
        title={t('admin.challenges.title')}
        count={challenges.data ? list.length : undefined}
      >
        <button type="button" className="button" onClick={() => setEditing('new')}>
          <Icon name="plus" size={18} />
          {t('admin.challenges.new')}
        </button>
      </PageHead>

      {list.length > 0 && (
        <Segments
          label={t('admin.challenges.status')}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t('admin.support.all') },
            {
              value: 'active',
              label: t('admin.challenges.statuses.active'),
              count: count('active'),
            },
            {
              value: 'upcoming',
              label: t('admin.challenges.statuses.upcoming'),
              count: count('upcoming'),
            },
            {
              value: 'finished',
              label: t('admin.challenges.statuses.finished'),
              count: count('finished'),
            },
          ]}
        />
      )}

      <ErrorAlert error={end.error ?? remove.error ?? challenges.error} />

      {challenges.data && list.length === 0 ? (
        <EmptyState icon="flag" title={t('admin.challenges.empty')} />
      ) : (
        <div className="challenge-grid">
          {challenges.isPending && <SkeletonCards count={3} height={320} />}
          {shown.map((c) => (
            <article key={c.id} className="challenge">
              <div className="challenge__banner" style={bannerStyle(c.theme)}>
                <span className="challenge__tag">{t(`admin.challenges.kinds.${c.kind}`)}</span>
                <span className="challenge__when">{timeLabel(c, t)}</span>
                <Emblem theme={c.theme} icon={c.icon} text={c.emblemText} />
              </div>
              <div className="challenge__body">
                <h2 className="challenge__title">{title(c)}</h2>
                <div className="challenge__meta">
                  <span className="challenge__dates">
                    <Icon name="calendar" size={16} />
                    {formatDay(c.startsOn, lang)} – {formatDay(c.endsOn, lang)}
                  </span>
                  <span className="num">
                    <Icon name="users" size={16} />
                    {c.participantCount.toLocaleString(lang)}
                  </span>
                  {c.targetSteps !== null && (
                    <span className="num">
                      <Icon name="footprints" size={16} />
                      {c.targetSteps.toLocaleString(lang)}
                    </span>
                  )}
                  {c.targetKm !== null && (
                    <span className="num">
                      <Icon name="route" size={16} />
                      {t('admin.challenges.km', { km: c.targetKm.toLocaleString(lang) })}
                    </span>
                  )}
                  {c.entryCoins > 0 && (
                    <span className="num">
                      <CoinIcon size={16} />
                      {c.entryCoins.toLocaleString(lang)}
                    </span>
                  )}
                </div>
                <div className="challenge__foot">
                  <Chip tone={c.settled ? 'gold' : statusTone[c.status]}>
                    {c.settled
                      ? t('admin.challenges.settled')
                      : t(`admin.challenges.statuses.${c.status}`)}
                  </Chip>
                  {c.status !== 'finished' && (
                    <>
                      <IconButton
                        icon="pencil"
                        small
                        label={t('admin.challenges.edit')}
                        onClick={() => setEditing(c)}
                      />
                      <IconButton
                        icon="flag"
                        small
                        label={t('admin.challenges.end')}
                        disabled={end.isPending}
                        onClick={() => void endNow(c)}
                      />
                    </>
                  )}
                  {c.participantCount === 0 && (
                    <IconButton
                      icon="trash"
                      variant="danger"
                      small
                      label={t('common.delete')}
                      disabled={remove.isPending}
                      onClick={() => void deleteIt(c)}
                    />
                  )}
                </div>
              </div>
            </article>
          ))}
          {challenges.data && filter !== 'finished' && (
            <button
              type="button"
              className="challenge challenge--new"
              onClick={() => setEditing('new')}
            >
              <span className="empty__art">
                <Icon name="plus" size={28} />
              </span>
              {t('admin.challenges.new')}
            </button>
          )}
        </div>
      )}

      {editing !== null && (
        <ChallengeForm
          key={editing === 'new' ? 'new' : editing.id}
          editing={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      )}
    </section>
  );
}
