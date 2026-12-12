import type { Metadata } from 'next';
import { PageShell } from '@/components/common/PageShell';
import { ScreenerHeader } from '@/features/screener/components/ScreenerHeader';
import { ScreenerScan } from '@/features/screener/components/ScreenerScan';

export const metadata: Metadata = { title: 'Nikkei screener' };

/** Nikkei 225 screener (CALCULATIONS §1.2 for the saved scan on the live site) */
export default function ScreenerPage() {
  return (
    <PageShell>
      <ScreenerHeader />
      <ScreenerScan />
    </PageShell>
  );
}
