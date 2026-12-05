/** Number and date helpers that follow the current UI language. */
export function formatNumber(value: number, language: string) {
  return value.toLocaleString(language);
}

export function formatCompact(value: number, language: string) {
  return new Intl.NumberFormat(language, { notation: 'compact', maximumFractionDigits: 1 }).format(
    value,
  );
}

export function formatPercent(part: number, whole: number, language: string) {
  const ratio = whole > 0 ? part / whole : 0;
  return new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 }).format(
    ratio,
  );
}

/** "2026-12-05" (a calendar day, no time zone) shown as a short day and month. */
export function formatDay(isoDate: string, language: string) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  return new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(date);
}

export function formatDateTime(iso: string, language: string) {
  return new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Qatar',
  }).format(new Date(iso));
}

export function formatDate(iso: string, language: string) {
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'Asia/Qatar' }).format(
    new Date(iso),
  );
}
