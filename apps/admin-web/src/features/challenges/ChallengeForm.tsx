import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDay } from '../../lib/format';
import { CoinIcon } from '../../ui/brand';
import { ErrorAlert, IconButton } from '../../ui/common';
import { useFeedback } from '../../ui/feedback';
import { Icon, type IconName } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';
import {
  challengeKinds,
  challengeThemes,
  emblemIcons,
  ruleKeys,
  useSaveChallenge,
  type AdminChallenge,
  type ChallengeInput,
} from './challengesApi';
import { bannerStyle, Emblem, looks, qatarToday, timeLabel } from './look';

const places = [1, 2, 3] as const;

const kindIcons: Record<ChallengeInput['kind'], IconName> = {
  departmentRace: 'building',
  teamGoal: 'route',
  personalGoal: 'user',
};

function dayFromToday(offset: number) {
  const d = new Date(`${qatarToday()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

const blank = (): ChallengeInput => ({
  kind: 'departmentRace',
  titleEn: '',
  titleAr: '',
  startsOn: dayFromToday(1),
  endsOn: dayFromToday(14),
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
});

type Stop = { name: string; km: string };
type Errors = Partial<Record<'titleEn' | 'titleAr' | 'endsOn' | 'target' | 'route', string>>;

export function ChallengeForm({
  editing,
  onDone,
}: {
  editing: AdminChallenge | null;
  onDone: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { toast } = useFeedback();
  const save = useSaveChallenge();
  const [value, setValue] = useState<ChallengeInput>(editing ?? blank);
  const [stops, setStops] = useState<Stop[]>(() =>
    (editing?.route ?? []).map((s) => ({ name: s.name, km: String(s.km) })),
  );
  const [tried, setTried] = useState(false);
  const started = editing !== null && editing.status !== 'upcoming';
  const lang = i18n.language;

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

  const errors: Errors = {};
  if (value.titleEn.trim().length < 3) errors.titleEn = t('admin.form.minLength', { count: 3 });
  if (value.titleAr.trim().length < 3) errors.titleAr = t('admin.form.minLength', { count: 3 });
  if (value.endsOn < value.startsOn) errors.endsOn = t('admin.form.endAfterStart');
  if (value.kind === 'personalGoal' && !(value.targetSteps && value.targetSteps >= 1000)) {
    errors.target = t('admin.form.atLeast', { count: 1000 });
  }
  if (value.kind === 'teamGoal' && !(value.targetKm && value.targetKm >= 1)) {
    errors.target = t('admin.form.atLeast', { count: 1 });
  }
  if (value.kind === 'teamGoal' && stops.some((s) => !s.name.trim() || !(Number(s.km) > 0))) {
    errors.route = t('admin.form.stopInvalid');
  }
  const shown = (key: keyof Errors) => (tried ? errors[key] : undefined);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (Object.keys(errors).length > 0) return;
    const input: ChallengeInput = {
      ...value,
      titleEn: value.titleEn.trim(),
      titleAr: value.titleAr.trim(),
      targetSteps: value.kind === 'personalGoal' ? value.targetSteps : null,
      targetKm: value.kind === 'teamGoal' ? value.targetKm : null,
      route:
        value.kind === 'teamGoal'
          ? stops.map((s) => ({ name: s.name.trim(), km: Number(s.km) }))
          : [],
      rewards:
        value.kind === 'personalGoal'
          ? value.rewards.filter((r) => r.place === null)
          : value.rewards,
      emblemText: value.emblemText?.trim() || null,
      unlock: value.unlock?.trim() || null,
    };
    save.mutate(
      { id: editing?.id ?? null, input },
      {
        onSuccess: () => {
          toast(t('admin.challenges.saved'));
          onDone();
        },
      },
    );
  };

  const previewTitle =
    (lang.startsWith('ar') ? value.titleAr : value.titleEn) || t('admin.challenges.untitled');

  return (
    <Modal
      title={t(editing ? 'admin.challenges.edit' : 'admin.challenges.new')}
      icon={editing ? 'pencil' : 'flag'}
      wide
      onClose={onDone}
    >
      <form className="form-layout" onSubmit={submit} noValidate>
        <div>
          <Section icon="flag" title={t('admin.challenges.sections.basics')}>
            <div className="picker" role="radiogroup" aria-label={t('admin.challenges.kind')}>
              {challengeKinds.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  role="radio"
                  aria-checked={value.kind === kind}
                  aria-pressed={value.kind === kind}
                  disabled={editing !== null && value.kind !== kind}
                  className="picker__wide"
                  onClick={() => set('kind', kind)}
                >
                  <Icon name={kindIcons[kind]} size={18} />
                  {t(`admin.challenges.kinds.${kind}`)}
                </button>
              ))}
            </div>
            <div className="form-grid">
              <Field label={t('admin.challenges.titleEn')} error={shown('titleEn')}>
                <input
                  value={value.titleEn}
                  lang="en"
                  dir="ltr"
                  maxLength={80}
                  aria-invalid={!!shown('titleEn')}
                  onChange={(e) => set('titleEn', e.target.value)}
                />
              </Field>
              <Field label={t('admin.challenges.titleAr')} error={shown('titleAr')}>
                <input
                  value={value.titleAr}
                  lang="ar"
                  dir="rtl"
                  maxLength={80}
                  aria-invalid={!!shown('titleAr')}
                  onChange={(e) => set('titleAr', e.target.value)}
                />
              </Field>
            </div>
          </Section>

          <Section icon="calendar" title={t('admin.challenges.sections.schedule')}>
            <div className="form-grid">
              <Field label={t('admin.challenges.startsOn')}>
                <input
                  type="date"
                  value={value.startsOn}
                  disabled={started}
                  onChange={(e) => set('startsOn', e.target.value)}
                />
              </Field>
              <Field label={t('admin.challenges.endsOn')} error={shown('endsOn')}>
                <input
                  type="date"
                  value={value.endsOn}
                  min={value.startsOn}
                  aria-invalid={!!shown('endsOn')}
                  onChange={(e) => set('endsOn', e.target.value)}
                />
              </Field>
              {value.kind === 'personalGoal' && (
                <Field label={t('admin.challenges.targetSteps')} error={shown('target')}>
                  <input
                    type="number"
                    min={1000}
                    max={10000000}
                    step={500}
                    value={value.targetSteps ?? ''}
                    aria-invalid={!!shown('target')}
                    onChange={(e) =>
                      set('targetSteps', e.target.value ? Number(e.target.value) : null)
                    }
                  />
                </Field>
              )}
              {value.kind === 'teamGoal' && (
                <Field label={t('admin.challenges.targetKm')} error={shown('target')}>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    value={value.targetKm ?? ''}
                    aria-invalid={!!shown('target')}
                    onChange={(e) =>
                      set('targetKm', e.target.value ? Number(e.target.value) : null)
                    }
                  />
                </Field>
              )}
            </div>
          </Section>

          {value.kind === 'teamGoal' && (
            <Section icon="mapPin" title={t('admin.challenges.sections.route')}>
              <ol className="stops">
                {stops.map((stop, i) => (
                  <li key={i} className="stops__row">
                    <span className="stops__dot num">{(i + 1).toLocaleString(lang)}</span>
                    <input
                      aria-label={t('admin.challenges.stopName')}
                      placeholder={t('admin.challenges.stopName')}
                      value={stop.name}
                      maxLength={60}
                      onChange={(e) =>
                        setStops(
                          stops.map((s, j) => (j === i ? { ...s, name: e.target.value } : s)),
                        )
                      }
                    />
                    <input
                      aria-label={t('admin.challenges.stopKm')}
                      placeholder={t('admin.challenges.stopKm')}
                      type="number"
                      min={0.1}
                      step={0.1}
                      value={stop.km}
                      className="stops__km"
                      onChange={(e) =>
                        setStops(stops.map((s, j) => (j === i ? { ...s, km: e.target.value } : s)))
                      }
                    />
                    <IconButton
                      icon="trash"
                      small
                      variant="danger"
                      label={t('common.delete')}
                      onClick={() => setStops(stops.filter((_, j) => j !== i))}
                    />
                  </li>
                ))}
              </ol>
              {shown('route') && <span className="field__error">{shown('route')}</span>}
              <button
                type="button"
                className="button button--ghost button--sm"
                onClick={() => setStops([...stops, { name: '', km: '' }])}
              >
                <Icon name="plus" size={16} />
                {t('admin.challenges.addStop')}
              </button>
            </Section>
          )}

          <Section icon="star" title={t('admin.challenges.sections.look')}>
            <div className="form-grid form-grid--top">
              <Field label={t('admin.challenges.theme')}>
                <div className="picker" role="radiogroup" aria-label={t('admin.challenges.theme')}>
                  {challengeThemes.map((theme) => (
                    <button
                      key={theme}
                      type="button"
                      role="radio"
                      aria-checked={value.theme === theme}
                      aria-pressed={value.theme === theme}
                      aria-label={t(`admin.challenges.themes.${theme}`)}
                      title={t(`admin.challenges.themes.${theme}`)}
                      onClick={() => set('theme', theme)}
                    >
                      <span
                        className="swatch"
                        style={{
                          background: `linear-gradient(135deg, ${looks[theme].banner[0]}, ${looks[theme].banner[1]})`,
                        }}
                      />
                    </button>
                  ))}
                </div>
              </Field>
              <Field label={t('admin.challenges.icon')}>
                <div className="picker" role="radiogroup" aria-label={t('admin.challenges.icon')}>
                  {emblemIcons.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      role="radio"
                      aria-checked={value.icon === icon}
                      aria-pressed={value.icon === icon}
                      aria-label={icon}
                      onClick={() => set('icon', icon)}
                    >
                      <Icon name={icon} size={20} />
                    </button>
                  ))}
                </div>
              </Field>
              <Field label={t('admin.challenges.emblemText')}>
                <input
                  value={value.emblemText ?? ''}
                  maxLength={3}
                  className="input--short"
                  onChange={(e) => set('emblemText', e.target.value)}
                />
              </Field>
            </div>
          </Section>

          <Section icon="coins" title={t('admin.challenges.sections.coins')}>
            <div className="form-grid">
              <Field label={t('admin.challenges.entryCoins')}>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={value.entryCoins}
                  disabled={started}
                  onChange={(e) => set('entryCoins', Number(e.target.value))}
                />
              </Field>
              {value.kind !== 'personalGoal' &&
                places.map((place) => (
                  <Field key={place} label={t('admin.challenges.place', { place })}>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={reward(place)}
                      onChange={(e) => setReward(place, Number(e.target.value))}
                    />
                  </Field>
                ))}
              <Field label={t('admin.challenges.goalReward')}>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={reward(null)}
                  onChange={(e) => setReward(null, Number(e.target.value))}
                />
              </Field>
              <Field label={t('admin.challenges.unlock')}>
                <input
                  value={value.unlock ?? ''}
                  maxLength={80}
                  onChange={(e) => set('unlock', e.target.value)}
                />
              </Field>
            </div>
          </Section>

          <Section icon="checkAll" title={t('admin.challenges.rules')}>
            <div className="checks">
              {ruleKeys.map((rule) => (
                <label key={rule} className="check">
                  <input
                    type="checkbox"
                    checked={value.rules.includes(rule)}
                    onChange={() => toggleRule(rule)}
                  />
                  {t(`challenges.rules.${rule}`, { defaultValue: rule })}
                </label>
              ))}
            </div>
          </Section>

          <ErrorAlert error={save.error} />
          {tried && Object.keys(errors).length > 0 && (
            <p role="alert" className="alert">
              <Icon name="alert" />
              {t('admin.form.fixErrors')}
            </p>
          )}
        </div>

        <aside className="form-layout__preview">
          <article className="challenge">
            <div className="challenge__banner" style={bannerStyle(value.theme)}>
              <span className="challenge__tag">{t(`admin.challenges.kinds.${value.kind}`)}</span>
              <span className="challenge__when">
                {timeLabel({ ...value, status: editing?.status ?? 'upcoming' }, t)}
              </span>
              <Emblem
                theme={value.theme}
                icon={value.icon}
                text={value.emblemText?.trim() || null}
              />
            </div>
            <div className="challenge__body">
              <h3 className="challenge__title">{previewTitle}</h3>
              <div className="challenge__meta">
                <span className="challenge__dates">
                  <Icon name="calendar" size={16} />
                  {formatDay(value.startsOn, lang)} – {formatDay(value.endsOn, lang)}
                </span>
                {value.entryCoins > 0 && (
                  <span className="num">
                    <CoinIcon size={16} />
                    {value.entryCoins.toLocaleString(lang)}
                  </span>
                )}
              </div>
            </div>
          </article>
          <div className="dialog__actions">
            <button type="button" className="button button--ghost" onClick={onDone}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="button" disabled={save.isPending}>
              <Icon name="check" size={18} />
              {save.isPending ? t('common.saving') : t('admin.challenges.save')}
            </button>
          </div>
        </aside>
      </form>
    </Modal>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: IconName;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="form-section">
      <h3 className="form-section__title">
        <Icon name={icon} size={18} />
        {title}
      </h3>
      {children}
    </section>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && <span className="field__error">{error}</span>}
    </label>
  );
}
