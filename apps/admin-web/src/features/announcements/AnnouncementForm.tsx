import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDay } from '../../lib/format';
import { ErrorAlert, Switch } from '../../ui/common';
import { useFeedback } from '../../ui/feedback';
import { Icon, type IconName } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';
import { qatarToday } from '../challenges/look';
import { useDepartments } from '../departments/departmentsApi';
import { useCreateAnnouncement, type AnnouncementInput } from './announcementsApi';

type Lang = 'en' | 'ar';
type Errors = Partial<Record<'en' | 'ar' | 'until' | 'sendAt', string>>;

/** Qatar has no daylight saving, so its offset is always +03:00. */
const QATAR_OFFSET = '+03:00';

function dayFromToday(offset: number) {
  const d = new Date(`${qatarToday()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

export function AnnouncementForm({ onDone }: { onDone: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { toast } = useFeedback();
  const departments = useDepartments();
  const create = useCreateAnnouncement();
  const [tab, setTab] = useState<Lang>(lang.startsWith('ar') ? 'ar' : 'en');
  const [text, setText] = useState({ titleEn: '', titleAr: '', bodyEn: '', bodyAr: '' });
  const [audience, setAudience] = useState<string[]>([]);
  const [pinned, setPinned] = useState(true);
  const [until, setUntil] = useState(dayFromToday(7));
  const [sendPush, setSendPush] = useState(true);
  const [scheduled, setScheduled] = useState(false);
  const [sendAt, setSendAt] = useState(`${dayFromToday(1)}T09:00`);
  const [tried, setTried] = useState(false);

  // Placeholders and the preview speak the language being written, not the admin's UI language.
  const tt = i18n.getFixedT(tab);
  const titleKey = tab === 'en' ? 'titleEn' : 'titleAr';
  const bodyKey = tab === 'en' ? 'bodyEn' : 'bodyAr';
  const dir = tab === 'ar' ? 'rtl' : 'ltr';
  const all = departments.data ?? [];
  const reach =
    audience.length === 0
      ? all.reduce((sum, d) => sum + d.employeeCount, 0)
      : all.filter((d) => audience.includes(d.id)).reduce((sum, d) => sum + d.employeeCount, 0);
  const sendDay = scheduled ? sendAt.slice(0, 10) : qatarToday();

  const missing = (l: Lang) =>
    (l === 'en' ? text.titleEn : text.titleAr).trim().length < 3 ||
    (l === 'en' ? text.bodyEn : text.bodyAr).trim().length < 3;
  const errors: Errors = {};
  if (missing('en')) errors.en = t('admin.announcements.needText');
  if (missing('ar')) errors.ar = t('admin.announcements.needText');
  if (until < sendDay) errors.until = t('admin.form.endAfterStart');
  if (scheduled && new Date(`${sendAt}:00${QATAR_OFFSET}`) <= new Date()) {
    errors.sendAt = t('admin.announcements.inFuture');
  }

  const toggleDept = (id: string) =>
    setAudience((current) =>
      current.includes(id) ? current.filter((d) => d !== id) : [...current, id],
    );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (Object.keys(errors).length > 0) {
      if (errors.en && !errors.ar) setTab('en');
      else if (errors.ar && !errors.en) setTab('ar');
      return;
    }
    const input: AnnouncementInput = {
      titleEn: text.titleEn.trim(),
      titleAr: text.titleAr.trim(),
      bodyEn: text.bodyEn.trim(),
      bodyAr: text.bodyAr.trim(),
      departmentIds: audience,
      pinned,
      sendPush,
      publishAt: scheduled ? new Date(`${sendAt}:00${QATAR_OFFSET}`).toISOString() : null,
      visibleUntil: until,
    };
    create.mutate(input, {
      onSuccess: () => {
        toast(
          t(scheduled ? 'admin.announcements.scheduledToast' : 'admin.announcements.published'),
        );
        onDone();
      },
    });
  };

  const previewTitle = text[titleKey].trim() || tt('admin.announcements.titlePlaceholder');
  const previewBody = text[bodyKey].trim() || tt('admin.announcements.messagePlaceholder');

  return (
    <Modal title={t('admin.announcements.newTitle')} icon="megaphone" wide onClose={onDone}>
      <form className="form-layout" onSubmit={submit} noValidate>
        <div>
          <Section icon="compose" title={t('admin.announcements.message')}>
            <div className="segments" role="tablist" aria-label={t('common.language')}>
              {(['en', 'ar'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  role="tab"
                  className="segment"
                  aria-selected={tab === l}
                  aria-pressed={tab === l}
                  lang={l}
                  onClick={() => setTab(l)}
                >
                  {l === 'en' ? 'English' : 'العربية'}
                  {tried && errors[l] && <span className="lang-dot" aria-label={errors[l]} />}
                </button>
              ))}
            </div>
            <Field label={t('admin.announcements.titleLabel')}>
              <input
                key={`t-${tab}`}
                value={text[titleKey]}
                lang={tab}
                dir={dir}
                maxLength={80}
                placeholder={tt('admin.announcements.titlePlaceholder')}
                aria-invalid={tried && !!errors[tab]}
                onChange={(e) => setText({ ...text, [titleKey]: e.target.value })}
              />
            </Field>
            <Field
              label={t('admin.announcements.messageLabel')}
              error={tried ? errors[tab] : undefined}
            >
              <textarea
                key={`b-${tab}`}
                rows={4}
                value={text[bodyKey]}
                lang={tab}
                dir={dir}
                maxLength={600}
                placeholder={tt('admin.announcements.messagePlaceholder')}
                aria-invalid={tried && !!errors[tab]}
                onChange={(e) => setText({ ...text, [bodyKey]: e.target.value })}
              />
            </Field>
          </Section>

          <Section icon="users" title={t('admin.announcements.audience')}>
            <div
              className="chip-picker"
              role="group"
              aria-label={t('admin.announcements.audience')}
            >
              <button
                type="button"
                aria-pressed={audience.length === 0}
                onClick={() => setAudience([])}
              >
                {audience.length === 0 && <Icon name="check" size={14} />}
                {t('admin.announcements.everyone')}
              </button>
              {all.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={audience.includes(d.id)}
                  onClick={() => toggleDept(d.id)}
                >
                  {audience.includes(d.id) && <Icon name="check" size={14} />}
                  {d.name}
                </button>
              ))}
            </div>
            <span className="muted num">{t('admin.announcements.reach', { count: reach })}</span>
          </Section>

          <Section icon="sliders" title={t('admin.announcements.options')}>
            <div className="option-list">
              <div className="option-row">
                <span className="option-row__icon tone-gold">
                  <Icon name="mapPin" size={18} />
                </span>
                <span className="option-row__label">{t('admin.announcements.pin')}</span>
                <Switch
                  checked={pinned}
                  onChange={setPinned}
                  label={t('admin.announcements.pin')}
                />
              </div>
              <div className="option-row">
                <span className="option-row__icon tone-maroon">
                  <Icon name="calendar" size={18} />
                </span>
                <span className="option-row__label">{t('admin.announcements.until')}</span>
                <input
                  type="date"
                  value={until}
                  min={sendDay}
                  aria-label={t('admin.announcements.until')}
                  aria-invalid={tried && !!errors.until}
                  onChange={(e) => setUntil(e.target.value)}
                />
              </div>
              {tried && errors.until && <span className="field__error">{errors.until}</span>}
              <div className="option-row">
                <span className="option-row__icon tone-blue">
                  <Icon name="bell" size={18} />
                </span>
                <span className="option-row__label">{t('admin.announcements.push')}</span>
                <Switch
                  checked={sendPush}
                  onChange={setSendPush}
                  label={t('admin.announcements.push')}
                />
              </div>
              <div className="option-row">
                <span className="option-row__icon tone-neutral">
                  <Icon name="clock" size={18} />
                </span>
                <span className="option-row__label">{t('admin.announcements.schedule')}</span>
                {scheduled && (
                  <input
                    type="datetime-local"
                    value={sendAt}
                    aria-label={t('admin.announcements.sendAt')}
                    aria-invalid={tried && !!errors.sendAt}
                    onChange={(e) => setSendAt(e.target.value)}
                  />
                )}
                <Switch
                  checked={scheduled}
                  onChange={setScheduled}
                  label={t('admin.announcements.schedule')}
                />
              </div>
              {tried && errors.sendAt && <span className="field__error">{errors.sendAt}</span>}
            </div>
          </Section>

          <ErrorAlert error={create.error} />
        </div>

        <aside className="form-layout__preview">
          <div
            className="phone-preview"
            dir={dir}
            lang={tab}
            aria-label={t('admin.announcements.preview')}
          >
            <div className="phone-preview__hero" />
            {sendPush && (
              <div className="phone-preview__push">
                <strong>{previewTitle}</strong>
                <span>{previewBody}</span>
              </div>
            )}
            {pinned && (
              <div className="phone-preview__card">
                <span className="phone-preview__tile">
                  <Icon name="megaphone" size={16} />
                </span>
                <span>
                  <strong>{previewTitle}</strong>
                  <span>{previewBody}</span>
                </span>
              </div>
            )}
            <span className="phone-preview__ghost" />
            <span className="phone-preview__ghost" />
          </div>
          <p className="muted phone-preview__note">
            {t('admin.announcements.visibleUntil', { day: formatDay(until, lang) })}
          </p>
          <div className="dialog__actions">
            <button type="button" className="button button--ghost" onClick={onDone}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="button" disabled={create.isPending}>
              <Icon name={scheduled ? 'clock' : 'send'} size={18} />
              {create.isPending
                ? t('common.saving')
                : t(
                    scheduled
                      ? 'admin.announcements.scheduleButton'
                      : 'admin.announcements.publish',
                    { count: reach },
                  )}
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
