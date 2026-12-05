import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { apiGet, apiSend } from '../../lib/apiClient';
import { CoinIcon } from '../../ui/brand';
import { ErrorAlert, PageHead, Skeleton, type Tone } from '../../ui/common';
import { useFeedback } from '../../ui/feedback';
import { Icon, type IconName } from '../../ui/Icon';

const settingsSchema = z.object({
  dailyGoalReward: z.number(),
  dailyGiftCap: z.number(),
  maxGiftRecipients: z.number(),
  streak7Reward: z.number(),
  streak15Reward: z.number(),
  streak30Reward: z.number(),
});

type CoinSettings = z.infer<typeof settingsSchema>;
type Field = {
  key: keyof CoinSettings;
  min: number;
  max: number;
  icon: IconName;
  tone: Tone;
  coins: boolean;
};

const groups: { title: string; icon: IconName; fields: Field[] }[] = [
  {
    title: 'earn',
    icon: 'footprints',
    fields: [
      { key: 'dailyGoalReward', min: 0, max: 1000, icon: 'check', tone: 'success', coins: true },
      { key: 'streak7Reward', min: 0, max: 10000, icon: 'flame', tone: 'gold', coins: true },
      { key: 'streak15Reward', min: 0, max: 10000, icon: 'flame', tone: 'gold', coins: true },
      { key: 'streak30Reward', min: 0, max: 10000, icon: 'flame', tone: 'maroon', coins: true },
    ],
  },
  {
    title: 'gift',
    icon: 'gift',
    fields: [
      { key: 'dailyGiftCap', min: 0, max: 10000, icon: 'gift', tone: 'blue', coins: true },
      { key: 'maxGiftRecipients', min: 1, max: 20, icon: 'users', tone: 'neutral', coins: false },
    ],
  },
];

const key = ['admin', 'coin-settings'] as const;

export function CoinSettingsPage() {
  const { t } = useTranslation();
  const settings = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => apiGet('/admin/coin-settings', settingsSchema, signal),
  });

  return (
    <section className="page">
      <PageHead icon="coins" title={t('admin.coins.title')} />
      <div className="coin-banner">
        <CoinIcon size={44} />
        <span>{t('admin.coins.subtitle')}</span>
      </div>
      <ErrorAlert error={settings.error} />
      {settings.isPending && <Skeleton height={360} />}
      {settings.data && <CoinSettingsForm initial={settings.data} />}
    </section>
  );
}

function CoinSettingsForm({ initial }: { initial: CoinSettings }) {
  const { t } = useTranslation();
  const { toast } = useFeedback();
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial);
  const dirty = (Object.keys(value) as (keyof CoinSettings)[]).some((k) => value[k] !== saved[k]);
  const save = useMutation({
    mutationFn: (next: CoinSettings) =>
      apiSend('PUT', '/admin/coin-settings', settingsSchema, next),
    onSuccess: (result) => {
      queryClient.setQueryData(key, result);
      setSaved(result);
      setValue(result);
      toast(t('admin.coins.saved'));
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(value);
  };

  return (
    <form className="page" onSubmit={submit}>
      {groups.map((group) => (
        <section key={group.title} className="card">
          <div className="card__head">
            <h2 className="form-section__title">
              <Icon name={group.icon} size={20} />
              {t(`admin.coins.groups.${group.title}`)}
            </h2>
          </div>
          <div className="coin-form">
            {group.fields.map((field) => (
              <div key={field.key} className="coin-field">
                <span className={`kpi__icon kpi__icon--sm tone-${field.tone}`}>
                  <Icon name={field.icon} size={18} />
                </span>
                <label htmlFor={`coin-${field.key}`}>{t(`admin.coins.${field.key}`)}</label>
                <span className="coin-field__input">
                  {field.coins && <CoinIcon size={18} />}
                  <input
                    id={`coin-${field.key}`}
                    type="number"
                    min={field.min}
                    max={field.max}
                    required
                    value={value[field.key]}
                    onChange={(e) =>
                      setValue((current) => ({ ...current, [field.key]: Number(e.target.value) }))
                    }
                  />
                </span>
              </div>
            ))}
          </div>
        </section>
      ))}
      <ErrorAlert error={save.error} />
      <div className="save-bar" data-dirty={dirty}>
        <button
          type="button"
          className="button button--ghost"
          disabled={!dirty}
          onClick={() => setValue(saved)}
        >
          <Icon name="undo" size={18} />
          {t('common.undo')}
        </button>
        <button type="submit" className="button" disabled={!dirty || save.isPending}>
          <Icon name="check" size={18} />
          {save.isPending ? t('common.saving') : t('admin.coins.save')}
        </button>
      </div>
    </form>
  );
}
