import { Suspense } from 'react';
import { PageShell } from '@/components/common/PageShell';
import { HomeHeader } from '@/features/stock/components/HomeHeader';
import { StockCheck } from '@/features/stock/components/StockCheck';

/** Home: search a ticker, see the verdict (Home and Stock check in docs/04-screen-transitions.md) */
export default function HomePage() {
  return (
    // Centred until the Home screen is rebuilt from Figma (01 Open to everyone)
    <PageShell className="items-center">
      <HomeHeader />
      {/* useSearchParams needs a Suspense boundary when the page is prerendered */}
      <Suspense>
        <StockCheck />
      </Suspense>
    </PageShell>
  );
}
