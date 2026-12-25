/** A difference of two returns in percentage points, signed, 1 decimal: 0.052 → +5.2, −0.031 → −3.1 */
export function signedPoints(diff: number): string {
  const abs = Math.abs(diff * 100).toFixed(1);
  return Number(abs) === 0 ? abs : `${diff > 0 ? '+' : '−'}${abs}`;
}
