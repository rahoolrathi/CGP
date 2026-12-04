import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { apiGet, apiSend } from '../../lib/apiClient';
import { useErrorMessage } from '../../lib/useErrorMessage';

const settingsSchema = z.object({
  dailyGoalReward: z.number(),
  dailyGiftCap: z.number(),
  maxGiftRecipients: z.number(),
  streak7Reward: z.number(),
  streak15Reward: z.number(),
  streak30Reward: z.number(),
});

type CoinSettings = z.infer<typeof settingsSchema>;
const fields: { key: keyof CoinSettings; max: number; min: number }[] = [
  { key: 'dailyGoalReward', min: 0, max: 1000 },
  { key: 'dailyGiftCap', min: 0, max: 10000 },
  { key: 'maxGiftRecipients', min: 1, max: 20 },
  { key: 'streak7Reward', min: 0, max: 10000 },
  { key: 'streak15Reward', min: 0, max: 10000 },
  { key: 'streak30Reward', min: 0, max: 10000 },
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
      <h1>{t('admin.coins.title')}</h1>
      <p className="muted">{t('admin.coins.subtitle')}</p>
      {settings.isPending && <p className="muted">{t('common.loading')}</p>}
      {settings.data && <CoinSettingsForm initial={settings.data} />}
    </section>
  );
}

function CoinSettingsForm({ initial }: { initial: CoinSettings }) {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const queryClient = useQueryClient();
  const [value, setValue] = useState(initial);
  const save = useMutation({
    mutationFn: (next: CoinSettings) =>
      apiSend('PUT', '/admin/coin-settings', settingsSchema, next),
    onSuccess: (saved) => queryClient.setQueryData(key, saved),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(value);
  };

  return (
    <form className="card form-grid" onSubmit={submit}>
      {fields.map(({ key: field, min, max }) => (
        <label key={field} className="field">
          <span>{t(`admin.coins.${field}`)}</span>
          <input
            type="number"
            min={min}
            max={max}
            required
            value={value[field]}
            onChange={(e) =>
              setValue((current) => ({ ...current, [field]: Number(e.target.value) }))
            }
          />
        </label>
      ))}
      {save.isError && (
        <p role="alert" className="error">
          {errorMessage(save.error)}
        </p>
      )}
      <div className="form-row">
        <button type="submit" className="button" disabled={save.isPending}>
          {save.isPending ? t('common.saving') : t('admin.coins.save')}
        </button>
        {save.isSuccess && (
          <span className="muted" role="status">
            {t('admin.coins.saved')}
          </span>
        )}
      </div>
    </form>
  );
}
