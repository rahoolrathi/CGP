import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useErrorMessage } from '../../lib/useErrorMessage';
import {
  challengeKinds,
  challengeThemes,
  emblemIcons,
  ruleKeys,
  useSaveChallenge,
  type AdminChallenge,
  type ChallengeInput,
} from './challengesApi';

const places = [1, 2, 3] as const;

function today(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

const blank: ChallengeInput = {
  kind: 'departmentRace',
  titleEn: '',
  titleAr: '',
  startsOn: today(1),
  endsOn: today(14),
  theme: 'maroon',
  icon: 'flag',
  emblemText: null,
  targetSteps: null,
  targetKm: null,
  route: [],
  rewards: [],
  rules: ['averagePerPerson', 'healthConnectOnly'],
  unlock: null,
  entryCoins: 0,
};

const routeText = (route: ChallengeInput['route']) =>
  route.map((s) => `${s.name}, ${s.km}`).join('\n');

function parseRoute(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const at = line.lastIndexOf(',');
      return { name: line.slice(0, at).trim(), km: Number(line.slice(at + 1)) };
    });
}

export function ChallengeForm({
  editing,
  onDone,
}: {
  editing: AdminChallenge | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const save = useSaveChallenge();
  const [value, setValue] = useState<ChallengeInput>(editing ?? blank);
  const [route, setRoute] = useState(routeText(value.route));
  const started = editing !== null && editing.status !== 'upcoming';

  const set = <K extends keyof ChallengeInput>(field: K, next: ChallengeInput[K]) =>
    setValue((current) => ({ ...current, [field]: next }));
  const reward = (place: number | null) => value.rewards.find((r) => r.place === place)?.coins ?? 0;
  const setReward = (place: number | null, coins: number) =>
    set('rewards', [
      ...value.rewards.filter((r) => r.place !== place),
      ...(coins > 0 ? [{ place, coins }] : []),
    ]);
  const toggleRule = (rule: string) =>
    set(
      'rules',
      value.rules.includes(rule) ? value.rules.filter((r) => r !== rule) : [...value.rules, rule],
    );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input: ChallengeInput = {
      ...value,
      route: value.kind === 'teamGoal' ? parseRoute(route) : [],
      rewards:
        value.kind === 'personalGoal'
          ? value.rewards.filter((r) => r.place === null)
          : value.rewards,
      emblemText: value.emblemText?.trim() || null,
      unlock: value.unlock?.trim() || null,
    };
    save.mutate({ id: editing?.id ?? null, input }, { onSuccess: onDone });
  };

  return (
    <form className="card form-grid" onSubmit={submit}>
      <h2 style={{ gridColumn: '1 / -1' }}>
        {t(editing ? 'admin.challenges.edit' : 'admin.challenges.new')}
      </h2>
      <label className="field">
        <span>{t('admin.challenges.kind')}</span>
        <select
          value={value.kind}
          disabled={editing !== null}
          onChange={(e) => set('kind', e.target.value as ChallengeInput['kind'])}
        >
          {challengeKinds.map((kind) => (
            <option key={kind} value={kind}>
              {t(`admin.challenges.kinds.${kind}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>{t('admin.challenges.titleEn')}</span>
        <input
          value={value.titleEn}
          onChange={(e) => set('titleEn', e.target.value)}
          required
          minLength={3}
          maxLength={80}
        />
      </label>
      <label className="field">
        <span>{t('admin.challenges.titleAr')}</span>
        <input
          dir="rtl"
          lang="ar"
          value={value.titleAr}
          onChange={(e) => set('titleAr', e.target.value)}
          required
          minLength={3}
          maxLength={80}
        />
      </label>
      <label className="field">
        <span>{t('admin.challenges.startsOn')}</span>
        <input
          type="date"
          value={value.startsOn}
          disabled={started}
          onChange={(e) => set('startsOn', e.target.value)}
          required
        />
      </label>
      <label className="field">
        <span>{t('admin.challenges.endsOn')}</span>
        <input
          type="date"
          value={value.endsOn}
          min={value.startsOn}
          onChange={(e) => set('endsOn', e.target.value)}
          required
        />
      </label>
      <label className="field">
        <span>{t('admin.challenges.entryCoins')}</span>
        <input
          type="number"
          min={0}
          max={10000}
          value={value.entryCoins}
          disabled={started}
          onChange={(e) => set('entryCoins', Number(e.target.value))}
        />
      </label>
      {value.kind === 'personalGoal' && (
        <label className="field">
          <span>{t('admin.challenges.targetSteps')}</span>
          <input
            type="number"
            min={1000}
            max={10000000}
            step={500}
            value={value.targetSteps ?? ''}
            onChange={(e) => set('targetSteps', e.target.value ? Number(e.target.value) : null)}
            required
          />
        </label>
      )}
      {value.kind === 'teamGoal' && (
        <label className="field">
          <span>{t('admin.challenges.targetKm')}</span>
          <input
            type="number"
            min={1}
            max={100000}
            value={value.targetKm ?? ''}
            onChange={(e) => set('targetKm', e.target.value ? Number(e.target.value) : null)}
            required
          />
        </label>
      )}
      <label className="field">
        <span>{t('admin.challenges.theme')}</span>
        <select
          value={value.theme}
          onChange={(e) => set('theme', e.target.value as ChallengeInput['theme'])}
        >
          {challengeThemes.map((theme) => (
            <option key={theme} value={theme}>
              {theme}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>{t('admin.challenges.icon')}</span>
        <select
          value={value.icon}
          onChange={(e) => set('icon', e.target.value as ChallengeInput['icon'])}
        >
          {emblemIcons.map((icon) => (
            <option key={icon} value={icon}>
              {icon}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>{t('admin.challenges.emblemText')}</span>
        <input
          value={value.emblemText ?? ''}
          maxLength={3}
          onChange={(e) => set('emblemText', e.target.value)}
        />
      </label>
      <label className="field">
        <span>{t('admin.challenges.unlock')}</span>
        <input
          value={value.unlock ?? ''}
          maxLength={80}
          onChange={(e) => set('unlock', e.target.value)}
        />
      </label>
      {value.kind === 'teamGoal' && (
        <label className="field" style={{ gridColumn: '1 / -1' }}>
          <span>{t('admin.challenges.route')}</span>
          <textarea rows={4} value={route} onChange={(e) => setRoute(e.target.value)} />
        </label>
      )}
      <fieldset className="field" style={{ gridColumn: '1 / -1' }}>
        <legend>{t('admin.challenges.rewards')}</legend>
        <div className="form-row">
          {value.kind !== 'personalGoal' &&
            places.map((place) => (
              <label key={place} className="field">
                <span>{t('admin.challenges.place', { place })}</span>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={reward(place)}
                  onChange={(e) => setReward(place, Number(e.target.value))}
                />
              </label>
            ))}
          <label className="field">
            <span>{t('admin.challenges.goalReward')}</span>
            <input
              type="number"
              min={0}
              max={10000}
              value={reward(null)}
              onChange={(e) => setReward(null, Number(e.target.value))}
            />
          </label>
        </div>
        <p className="muted">{t('admin.challenges.coinsNote')}</p>
      </fieldset>
      <fieldset className="field" style={{ gridColumn: '1 / -1' }}>
        <legend>{t('admin.challenges.rules')}</legend>
        <div className="checks">
          {ruleKeys.map((rule) => (
            <label key={rule}>
              <input
                type="checkbox"
                checked={value.rules.includes(rule)}
                onChange={() => toggleRule(rule)}
              />{' '}
              {t(`challenges.rules.${rule}`, { defaultValue: rule })}
            </label>
          ))}
        </div>
      </fieldset>
      {save.isError && (
        <p role="alert" className="error">
          {errorMessage(save.error)}
        </p>
      )}
      <div className="form-row">
        <button type="submit" className="button" disabled={save.isPending}>
          {save.isPending ? t('common.saving') : t('admin.challenges.save')}
        </button>
        <button type="button" className="button button--ghost" onClick={onDone}>
          {t('common.cancel')}
        </button>
      </div>
    </form>
  );
}
