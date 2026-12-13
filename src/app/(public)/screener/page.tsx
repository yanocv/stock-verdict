import type { Metadata } from 'next';
import { PageShell } from '@/components/common/PageShell';
import { ScreenerView } from '@/features/screener/components/ScreenerView';
import { readSavedScan, screenerUsesSavedScan } from '@/lib/demo/savedData';

export const metadata: Metadata = { title: 'Nikkei 225 screener' };

/** Nikkei 225 screener: the saved scan first, a live scan off the live site (CALCULATIONS §1.2) */
export default async function ScreenerPage() {
  const saved = await readSavedScan();
  return (
    // Figma 01, Screener · wide: 48 px above the title, 56 px below the last section
    <PageShell className="pt-7 pb-10 md:pt-12 md:pb-14">
      <ScreenerView saved={saved} canRunLive={!screenerUsesSavedScan()} />
    </PageShell>
  );
}
