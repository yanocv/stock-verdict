/** Money in the stock's own currency: yen without decimals, others with two. */
export function money(value: number | null, currency: string): string {
  if (value === null || !Number.isFinite(value)) {return '—';}
  const jpy = currency === 'JPY';
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: currency || 'USD',
    minimumFractionDigits: jpy ? 0 : 2,
    maximumFractionDigits: jpy ? 0 : 2,
  }).format(value);
}

export function percent(value: number | null, digits = 1): string {
  if (value === null || !Number.isFinite(value)) {return '—';}
  return `${value >= 0 ? '+' : ''}${(value * 100).toFixed(digits)}%`;
}

/** Today as YYYY-MM-DD in local time. */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
