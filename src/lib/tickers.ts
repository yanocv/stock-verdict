/** "7203" → "7203.T"; other symbols upper-cased. */
export function normalizeTicker(ticker: string): string {
  const t = ticker.trim();
  return /^\d{4}$/.test(t) ? `${t}.T` : t.toUpperCase();
}
