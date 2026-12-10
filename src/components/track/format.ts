export const signedPct = (v: number | null): string => (v === null ? '—' : `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}%`);
export const pctClass = (v: number | null): string => (v === null ? '' : v >= 0 ? 'text-green-600' : 'text-red-500');
