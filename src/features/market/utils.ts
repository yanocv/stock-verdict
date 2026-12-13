/** Index level or exchange rate: FX to 2–4 decimals, indices over 1,000 without decimals */
export function formatIndexPrice(price: number, symbol: string): string {
  if (symbol.includes('=X')) {
    return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  }
  const decimals = price > 1000 ? 0 : 2;
  return price.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/**
 * SVG path for a sparkline: the closes spread evenly across `width`, lowest at
 * the bottom and highest at the top, with `pad` px kept free for the stroke.
 * A flat series is drawn through the middle. Empty with fewer than two points.
 */
export function sparkPath(values: readonly number[], width: number, height: number, pad = 1): string {
  if (values.length < 2) {
    return '';
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const step = width / (values.length - 1);
  const round = (n: number) => Math.round(n * 100) / 100;
  return values
    .map((v, i) => {
      const y = span === 0 ? height / 2 : pad + (1 - (v - min) / span) * (height - 2 * pad);
      return `${i === 0 ? 'M' : 'L'}${round(i * step)} ${round(y)}`;
    })
    .join(' ');
}
