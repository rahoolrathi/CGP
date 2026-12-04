import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useErrorMessage } from '../../lib/useErrorMessage';
import { ChallengeForm } from './ChallengeForm';
import {
  useChallenges,
  useDeleteChallenge,
  useEndChallenge,
  type AdminChallenge,
} from './challengesApi';

export function ChallengesPage() {
  const { t, i18n } = useTranslation();
  const errorMessage = useErrorMessage();
  const challenges = useChallenges();
  const end = useEndChallenge();
  const remove = useDeleteChallenge();
  const [editing, setEditing] = useState<AdminChallenge | 'new' | null>(null);
  const title = (c: AdminChallenge) => (i18n.language.startsWith('ar') ? c.titleAr : c.titleEn);
  const failure = end.error ?? remove.error;

  return (
    <section className="page">
      <h1>{t('admin.challenges.title')}</h1>
      <p className="muted">{t('admin.challenges.subtitle')}</p>

      {editing === null ? (
        <button type="button" className="button" onClick={() => setEditing('new')}>
          {t('admin.challenges.new')}
        </button>
      ) : (
        <ChallengeForm
          key={editing === 'new' ? 'new' : editing.id}
          editing={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      )}

      {failure && (
        <p role="alert" className="error">
          {errorMessage(failure)}
        </p>
      )}
      {challenges.isPending && <p className="muted">{t('common.loading')}</p>}
      {challenges.isError && <p className="error">{errorMessage(challenges.error)}</p>}
      {challenges.data?.length === 0 && <p className="muted">{t('admin.challenges.empty')}</p>}

      {challenges.data && challenges.data.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>{t('admin.challenges.titleEn')}</th>
              <th>{t('admin.challenges.kind')}</th>
              <th>{t('admin.challenges.startsOn')}</th>
              <th>{t('admin.challenges.endsOn')}</th>
              <th>{t('admin.challenges.status')}</th>
              <th>{t('admin.challenges.participants')}</th>
              <th>
                <span className="visually-hidden">{t('admin.challenges.edit')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {challenges.data.map((c) => (
              <tr key={c.id}>
                <td>{title(c)}</td>
                <td>{t(`admin.challenges.kinds.${c.kind}`)}</td>
                <td>{c.startsOn}</td>
                <td>{c.endsOn}</td>
                <td>
                  <span className="pill">
                    {c.settled
                      ? t('admin.challenges.settled')
                      : t(`admin.challenges.statuses.${c.status}`)}
                  </span>
                </td>
                <td>{c.participantCount.toLocaleString(i18n.language)}</td>
                <td className="table__actions">
                  {c.status !== 'finished' && (
                    <>
                      <button
                        type="button"
                        className="button button--ghost"
                        onClick={() => setEditing(c)}
                      >
                        {t('admin.challenges.edit')}
                      </button>
                      <button
                        type="button"
                        className="button button--ghost"
                        disabled={end.isPending}
                        onClick={() =>
                          window.confirm(t('admin.challenges.confirmEnd', { name: title(c) })) &&
                          end.mutate(c.id)
                        }
                      >
                        {t('admin.challenges.end')}
                      </button>
                    </>
                  )}
                  {c.participantCount === 0 && (
                    <button
                      type="button"
                      className="button button--danger"
                      disabled={remove.isPending}
                      onClick={() =>
                        window.confirm(t('admin.challenges.confirmDelete', { name: title(c) })) &&
                        remove.mutate(c.id)
                      }
                    >
                      {t('common.delete')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
