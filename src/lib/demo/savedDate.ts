/** Date and time saved data was taken, in the reader's locale (client-safe: no file access) */
export function formatSavedDate(iso: string, locale?: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
}
