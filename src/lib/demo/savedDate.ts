import { formatDateTime } from '@/utils/format';

/** Date and time saved data was taken: 2026-12-10 16:05 (client-safe: no file access) */
export function formatSavedDate(iso: string): string {
  return formatDateTime(iso);
}
