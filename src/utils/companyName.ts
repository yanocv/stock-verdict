import { japaneseNameOf } from '@/lib/search/japaneseNames';

/**
 * The name a page shows for a company (CALCULATIONS §7.6): on a page in
 * Japanese, a Nikkei 225 company's Japanese name (トヨタ自動車 for 7203.T);
 * otherwise the name it came with (Yahoo's, the Nikkei list's or a fixed one).
 */
export function companyName(ticker: string, name: string, locale: string): string {
  return (locale === 'ja' && japaneseNameOf(ticker)?.name) || name;
}
